package com.tripplanner.security;

import com.tripplanner.model.User;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.messaging.Message;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.MessageBuilder;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Who may listen to, and who may publish on, a trip's live-update channel. */
class RealtimeSecurityTest extends SecurityTestSupport {

    @Autowired private StompAuthChannelInterceptor interceptor;

    @Test
    @DisplayName("clients cannot publish on a trip's live-update channel, not even its own members (RT-04)")
    void clientsCannotPublish() throws Exception {
        User owner = persistUser(uniqueEmail("rtowner"), STRONG_PASSWORD, false, false);
        String tripId = createTrip(owner);

        for (String destination : List.of("/topic/trips/" + tripId, "/app/anything", "/topic/other")) {
            Message<byte[]> send = frame(StompCommand.SEND, destination, owner);
            assertThatThrownBy(() -> interceptor.preSend(send, null))
                    .isInstanceOf(IllegalArgumentException.class);
        }
    }

    @Test
    @DisplayName("members can subscribe to their trip's updates and outsiders cannot (RT-03)")
    void onlyMembersSubscribe() throws Exception {
        User owner = persistUser(uniqueEmail("rtmember"), STRONG_PASSWORD, false, false);
        User outsider = persistUser(uniqueEmail("rtoutsider"), STRONG_PASSWORD, false, false);
        String tripId = createTrip(owner);

        Message<byte[]> allowed = frame(StompCommand.SUBSCRIBE, "/topic/trips/" + tripId, owner);
        assertThat(interceptor.preSend(allowed, null)).isSameAs(allowed);

        Message<byte[]> refused = frame(StompCommand.SUBSCRIBE, "/topic/trips/" + tripId, outsider);
        assertThatThrownBy(() -> interceptor.preSend(refused, null))
                .isInstanceOf(IllegalArgumentException.class);
    }

    private Message<byte[]> frame(StompCommand command, String destination, User user) {
        StompHeaderAccessor accessor = StompHeaderAccessor.create(command);
        accessor.setDestination(destination);
        accessor.setUser(new UsernamePasswordAuthenticationToken(user, null, List.of()));
        accessor.setLeaveMutable(true);
        return MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());
    }

    private String createTrip(User user) throws Exception {
        String body = mvc.perform(postJson("/api/trips", Map.of(
                        "title", "Live trip", "destination", "Dhaka", "baseCurrency", "BDT"))
                        .header("Authorization", bearer(user)))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return json.readTree(body).get("id").asText();
    }
}
