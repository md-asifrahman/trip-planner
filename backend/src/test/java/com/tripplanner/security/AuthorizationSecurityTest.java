package com.tripplanner.security;

import com.tripplanner.model.User;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Horizontal and vertical privilege-escalation coverage against the real endpoints. */
class AuthorizationSecurityTest extends SecurityTestSupport {

    @Test
    @DisplayName("protected endpoints deny anonymous access by default")
    void defaultDeny() throws Exception {
        for (String path : new String[]{
                "/api/auth/me", "/api/trips", "/api/trips/stops",
                "/api/admin/users", "/api/admin/settings"}) {
            mvc.perform(get(path)).andExpect(status().isUnauthorized());
        }
        mvc.perform(get("/api/settings/defaults")).andExpect(status().isOk());
    }

    @Test
    @DisplayName("vertical escalation: a normal user cannot reach admin endpoints")
    void verticalEscalationBlocked() throws Exception {
        User normal = persistUser(uniqueEmail("normal"), STRONG_PASSWORD, false, false);
        User victim = persistUser(uniqueEmail("victim"), STRONG_PASSWORD, false, false);

        mvc.perform(get("/api/admin/users").header("Authorization", bearer(normal)))
                .andExpect(status().isForbidden());

        mvc.perform(postJson("/api/admin/users", Map.of(
                        "email", uniqueEmail("created"), "name", "New", "password", STRONG_PASSWORD))
                        .header("Authorization", bearer(normal)))
                .andExpect(status().isForbidden());

        mvc.perform(put("/api/admin/users/" + victim.getId() + "/freeze")
                        .header("Authorization", bearer(normal))
                        .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("frozen", true))))
                .andExpect(status().isForbidden());

        mvc.perform(delete("/api/admin/users/" + victim.getId())
                        .header("Authorization", bearer(normal)))
                .andExpect(status().isForbidden());

        // The victim still exists and is untouched.
        assertThat(userRepository.findById(victim.getId())).isPresent();
        assertThat(userRepository.findById(victim.getId()).orElseThrow().isFrozen()).isFalse();
    }

    @Test
    @DisplayName("a user cannot grant themselves the super-admin flag through the profile endpoint")
    void massAssignmentOnProfileBlocked() throws Exception {
        User normal = persistUser(uniqueEmail("mass"), STRONG_PASSWORD, false, false);

        mvc.perform(put("/api/auth/me")
                        .header("Authorization", bearer(normal))
                        .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of(
                                "name", "Renamed",
                                "superAdmin", true,
                                "frozen", false,
                                "email", "attacker@example.test",
                                "password", "Injected!Pass1"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.superAdmin").value(false));

        User reloaded = userRepository.findById(normal.getId()).orElseThrow();
        assertThat(reloaded.isSuperAdmin()).isFalse();
        assertThat(reloaded.getEmail()).isEqualTo(normal.getEmail());
        assertThat(passwordEncoder.matches("Injected!Pass1", reloaded.getPassword())).isFalse();
    }

    @Test
    @DisplayName("a super admin can list users, and the listing excludes credentials")
    void superAdminAccess() throws Exception {
        User admin = persistUser(uniqueEmail("admin"), STRONG_PASSWORD, true, false);
        persistUser(uniqueEmail("member"), STRONG_PASSWORD, false, false);

        String body = mvc.perform(get("/api/admin/users").header("Authorization", bearer(admin)))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        assertThat(body).doesNotContain("$2a$").doesNotContain("$2b$").doesNotContain("password");
    }

    @Test
    @DisplayName("horizontal escalation: another user's trip is not readable or writable")
    void horizontalEscalationBlocked() throws Exception {
        User owner = persistUser(uniqueEmail("owner"), STRONG_PASSWORD, false, false);
        User outsider = persistUser(uniqueEmail("outsider"), STRONG_PASSWORD, false, false);

        String created = mvc.perform(postJson("/api/trips", Map.of(
                        "title", "Private trip", "destination", "Lisbon", "baseCurrency", "EUR"))
                        .header("Authorization", bearer(owner)))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        String tripId = json.readTree(created).get("id").asText();

        // Reading, updating and deleting by id are all denied for a non-member.
        mvc.perform(get("/api/trips/" + tripId).header("Authorization", bearer(outsider)))
                .andExpect(status().isForbidden());
        mvc.perform(put("/api/trips/" + tripId)
                        .header("Authorization", bearer(outsider))
                        .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("title", "Hijacked"))))
                .andExpect(status().isForbidden());
        mvc.perform(delete("/api/trips/" + tripId).header("Authorization", bearer(outsider)))
                .andExpect(status().isForbidden());

        // And it does not appear in their own listing.
        mvc.perform(get("/api/trips").header("Authorization", bearer(outsider)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));

        // The owner is unaffected.
        mvc.perform(get("/api/trips/" + tripId).header("Authorization", bearer(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Private trip"));
    }

    @Test
    @DisplayName("unknown ids are refused rather than probed")
    void unknownResourceIsNotEnumerable() throws Exception {
        User user = persistUser(uniqueEmail("probe"), STRONG_PASSWORD, false, false);

        int status = mvc.perform(get("/api/trips/00000000-0000-0000-0000-000000000000")
                        .header("Authorization", bearer(user)))
                .andReturn().getResponse().getStatus();

        assertThat(status).isIn(403, 404);
    }

    @Test
    @DisplayName("the district map's stop list only contains the caller's own trips")
    void stopListIsScopedToMembership() throws Exception {
        User owner = persistUser(uniqueEmail("mapowner"), STRONG_PASSWORD, false, false);
        User outsider = persistUser(uniqueEmail("mapoutsider"), STRONG_PASSWORD, false, false);

        String ownerTrip = createTripWithStop(owner, "Sylhet", 24.8949, 91.8687);
        createTripWithStop(outsider, "Khulna", 22.8456, 89.5403);

        mvc.perform(get("/api/trips/stops").header("Authorization", bearer(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].tripId").value(ownerTrip))
                .andExpect(jsonPath("$[0].lat").value(24.8949))
                .andExpect(jsonPath("$[0].lng").value(91.8687));
    }

    @Test
    @DisplayName("a client id from another trip is refused, never resolved to that trip's row (MEM-15, SYNC-09)")
    void clientIdsAreScopedToTheTrip() throws Exception {
        User owner = persistUser(uniqueEmail("cidowner"), STRONG_PASSWORD, false, false);
        User outsider = persistUser(uniqueEmail("cidoutsider"), STRONG_PASSWORD, false, false);
        String dayCid = java.util.UUID.randomUUID().toString();
        String activityCid = java.util.UUID.randomUUID().toString();
        String expenseCid = java.util.UUID.randomUUID().toString();

        String ownerTrip = createTrip(owner, "Private");
        String ownerDay = idOf(mvc.perform(postJson("/api/trips/" + ownerTrip + "/days",
                        Map.of("clientId", dayCid, "title", "Secret day"))
                        .header("Authorization", bearer(owner)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        String ownerActivity = idOf(mvc.perform(postJson("/api/trips/" + ownerTrip + "/days/" + ownerDay + "/activities",
                        Map.of("clientId", activityCid, "title", "Secret stop", "notes", "door code 4821"))
                        .header("Authorization", bearer(owner)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        String ownerExpense = idOf(mvc.perform(postJson("/api/trips/" + ownerTrip + "/expenses",
                        Map.of("clientId", expenseCid, "title", "Secret hotel", "amount", 120))
                        .header("Authorization", bearer(owner)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());

        // The outsider replays those client ids against a trip of their own.
        String outsiderTrip = createTrip(outsider, "Mine");
        String outsiderDay = idOf(mvc.perform(postJson("/api/trips/" + outsiderTrip + "/days", Map.of())
                        .header("Authorization", bearer(outsider)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());

        String[] replies = {
                mvc.perform(postJson("/api/trips/" + outsiderTrip + "/days", Map.of("clientId", dayCid))
                                .header("Authorization", bearer(outsider)))
                        .andExpect(status().isConflict()).andReturn().getResponse().getContentAsString(),
                mvc.perform(postJson("/api/trips/" + outsiderTrip + "/days/" + outsiderDay + "/activities",
                                Map.of("clientId", activityCid, "title", "Probe"))
                                .header("Authorization", bearer(outsider)))
                        .andExpect(status().isConflict()).andReturn().getResponse().getContentAsString(),
                mvc.perform(postJson("/api/trips/" + outsiderTrip + "/expenses",
                                Map.of("clientId", expenseCid, "title", "Probe", "amount", 1))
                                .header("Authorization", bearer(outsider)))
                        .andExpect(status().isConflict()).andReturn().getResponse().getContentAsString(),
        };
        for (String reply : replies) {
            assertThat(reply).doesNotContain("Secret", "4821", ownerDay, ownerActivity, ownerExpense);
        }

        // A retry on the owner's own trip still resolves to the row created the first time (SYNC-07).
        mvc.perform(postJson("/api/trips/" + ownerTrip + "/days", Map.of("clientId", dayCid))
                        .header("Authorization", bearer(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(ownerDay));
        mvc.perform(postJson("/api/trips/" + ownerTrip + "/days/" + ownerDay + "/activities",
                        Map.of("clientId", activityCid, "title", "Secret stop"))
                        .header("Authorization", bearer(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(ownerActivity));
        mvc.perform(postJson("/api/trips/" + ownerTrip + "/expenses",
                        Map.of("clientId", expenseCid, "title", "Secret hotel", "amount", 120))
                        .header("Authorization", bearer(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(ownerExpense));
    }

    private String createTrip(User user, String title) throws Exception {
        return idOf(mvc.perform(postJson("/api/trips", Map.of(
                        "title", title, "destination", "Dhaka", "baseCurrency", "BDT"))
                        .header("Authorization", bearer(user)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
    }

    private String idOf(String body) throws Exception {
        return json.readTree(body).get("id").asText();
    }

    /** Creates a trip with one day holding one located stop, and returns the trip id. */
    private String createTripWithStop(User user, String destination, double lat, double lng) throws Exception {
        String trip = mvc.perform(postJson("/api/trips", Map.of(
                        "title", destination + " trip", "destination", destination, "baseCurrency", "BDT"))
                        .header("Authorization", bearer(user)))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        String tripId = json.readTree(trip).get("id").asText();

        String day = mvc.perform(postJson("/api/trips/" + tripId + "/days", Map.of())
                        .header("Authorization", bearer(user)))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        String dayId = json.readTree(day).get("id").asText();

        mvc.perform(postJson("/api/trips/" + tripId + "/days/" + dayId + "/activities", Map.of(
                        "title", "Stop", "lat", lat, "lng", lng))
                        .header("Authorization", bearer(user)))
                .andExpect(status().isOk());
        // A stop without coordinates must not appear in the list.
        mvc.perform(postJson("/api/trips/" + tripId + "/days/" + dayId + "/activities", Map.of("title", "Unplaced"))
                        .header("Authorization", bearer(user)))
                .andExpect(status().isOk());
        return tripId;
    }
}
