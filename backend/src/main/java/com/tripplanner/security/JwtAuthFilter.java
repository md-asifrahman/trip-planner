package com.tripplanner.security;

import com.tripplanner.model.User;
import com.tripplanner.repository.UserRepository;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;
import java.util.Optional;

/**
 * Authenticates requests from a Bearer access token.
 *
 * <p>The account is re-read on every request so freezing, deleting or de-privileging a user takes
 * effect immediately instead of at token expiry, and the token's session epoch is compared with the
 * account's so revoked tokens are refused.
 */
@Component
public class JwtAuthFilter extends OncePerRequestFilter {

    public static final String ROLE_USER = "ROLE_USER";
    public static final String ROLE_SUPER_ADMIN = "ROLE_SUPER_ADMIN";

    private static final String BEARER_PREFIX = "Bearer ";

    private final JwtService jwtService;
    private final UserRepository userRepository;
    private final SecurityAuditLogger audit;

    public JwtAuthFilter(JwtService jwtService, UserRepository userRepository, SecurityAuditLogger audit) {
        this.jwtService = jwtService;
        this.userRepository = userRepository;
        this.audit = audit;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {
        if (SecurityContextHolder.getContext().getAuthentication() == null) {
            resolveToken(request).ifPresent(token -> authenticate(request, token));
        }
        filterChain.doFilter(request, response);
    }

    private Optional<String> resolveToken(HttpServletRequest request) {
        String header = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (header == null || !header.startsWith(BEARER_PREFIX)) {
            return Optional.empty();
        }
        String token = header.substring(BEARER_PREFIX.length()).trim();
        return token.isEmpty() ? Optional.empty() : Optional.of(token);
    }

    private void authenticate(HttpServletRequest request, String token) {
        Claims claims;
        try {
            claims = jwtService.parseAccessToken(token);
        } catch (JwtException | IllegalArgumentException ex) {
            // Never log the token itself; only the reason class.
            audit.tokenRejected(request, ex.getClass().getSimpleName());
            return;
        }

        User user = userRepository.findById(claims.getSubject()).orElse(null);
        if (user == null) {
            audit.tokenRejected(request, "unknown-subject");
            return;
        }
        if (jwtService.getSessionEpoch(claims) < user.sessionEpochMs()) {
            audit.tokenRejected(request, "revoked-session");
            return;
        }

        List<SimpleGrantedAuthority> authorities = user.isSuperAdmin()
                ? List.of(new SimpleGrantedAuthority(ROLE_USER), new SimpleGrantedAuthority(ROLE_SUPER_ADMIN))
                : List.of(new SimpleGrantedAuthority(ROLE_USER));

        UsernamePasswordAuthenticationToken auth =
                new UsernamePasswordAuthenticationToken(user, null, authorities);
        auth.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
        SecurityContextHolder.getContext().setAuthentication(auth);
    }
}
