package com.tripplanner.security;

import com.tripplanner.model.User;
import com.tripplanner.repository.TripMemberRepository;
import com.tripplanner.repository.UserRepository;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * Authenticates STOMP CONNECT with the same access token as the REST API, authorises each
 * SUBSCRIBE against trip membership, and refuses every SEND.
 *
 * <p>Without this the broker endpoint was reachable anonymously, so anyone who learned a trip id
 * could observe that the trip was being modified.
 *
 * <p>Only the server publishes live updates. Clients never send messages, and a SEND to
 * /topic/trips/{id} would otherwise go straight to the broker and make every open page of that
 * trip reload (RT-04), so all client SEND frames are rejected.
 */
@Component
public class StompAuthChannelInterceptor implements ChannelInterceptor {

    private static final String TRIP_TOPIC_PREFIX = "/topic/trips/";

    private final JwtService jwtService;
    private final UserRepository userRepository;
    private final TripMemberRepository tripMemberRepository;

    public StompAuthChannelInterceptor(
            JwtService jwtService,
            UserRepository userRepository,
            TripMemberRepository tripMemberRepository) {
        this.jwtService = jwtService;
        this.userRepository = userRepository;
        this.tripMemberRepository = tripMemberRepository;
    }

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor =
                MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (accessor == null || accessor.getCommand() == null) {
            return message;
        }

        if (StompCommand.CONNECT.equals(accessor.getCommand())) {
            User user = authenticate(accessor);
            List<SimpleGrantedAuthority> authorities = user.isSuperAdmin()
                    ? List.of(new SimpleGrantedAuthority(JwtAuthFilter.ROLE_USER),
                              new SimpleGrantedAuthority(JwtAuthFilter.ROLE_SUPER_ADMIN))
                    : List.of(new SimpleGrantedAuthority(JwtAuthFilter.ROLE_USER));
            accessor.setUser(new UsernamePasswordAuthenticationToken(user, null, authorities));
            return message;
        }

        if (StompCommand.SUBSCRIBE.equals(accessor.getCommand())) {
            authorizeSubscription(accessor);
        }

        if (StompCommand.SEND.equals(accessor.getCommand())) {
            throw new IllegalArgumentException("Clients cannot publish realtime updates");
        }

        return message;
    }

    private User authenticate(StompHeaderAccessor accessor) {
        String token = firstHeader(accessor, "Authorization");
        if (token != null && token.startsWith("Bearer ")) {
            token = token.substring(7).trim();
        }
        if (token == null || token.isBlank()) {
            throw new IllegalArgumentException("Authentication required for realtime updates");
        }
        Claims claims;
        try {
            claims = jwtService.parseAccessToken(token);
        } catch (JwtException | IllegalArgumentException ex) {
            throw new IllegalArgumentException("Invalid realtime credentials");
        }
        User user = userRepository.findById(claims.getSubject())
                .orElseThrow(() -> new IllegalArgumentException("Invalid realtime credentials"));
        if (jwtService.getSessionEpoch(claims) < user.sessionEpochMs()) {
            throw new IllegalArgumentException("Invalid realtime credentials");
        }
        return user;
    }

    private void authorizeSubscription(StompHeaderAccessor accessor) {
        String destination = accessor.getDestination();
        if (destination == null || !destination.startsWith(TRIP_TOPIC_PREFIX)) {
            throw new IllegalArgumentException("Subscription is not allowed");
        }
        if (!(accessor.getUser() instanceof UsernamePasswordAuthenticationToken auth)
                || !(auth.getPrincipal() instanceof User user)) {
            throw new IllegalArgumentException("Authentication required for realtime updates");
        }
        String tripId = destination.substring(TRIP_TOPIC_PREFIX.length());
        if (tripId.isBlank() || tripId.contains("/")) {
            throw new IllegalArgumentException("Subscription is not allowed");
        }
        if (!tripMemberRepository.existsByTripIdAndUserId(tripId, user.getId())) {
            throw new IllegalArgumentException("Subscription is not allowed");
        }
    }

    private String firstHeader(StompHeaderAccessor accessor, String name) {
        List<String> values = accessor.getNativeHeader(name);
        return values == null || values.isEmpty() ? null : values.get(0);
    }
}
