package com.tripplanner.model;

import jakarta.persistence.*;
import org.hibernate.annotations.DynamicUpdate;
import java.time.Instant;

/**
 * {@code @DynamicUpdate}: an UPDATE writes only the columns that changed. Concurrent writers that
 * touch different fields (a profile edit and a password reset, say) therefore cannot overwrite each
 * other's columns with the values they happened to load.
 */
@Entity
@Table(name = "users")
@DynamicUpdate
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private String id;

    @Column(nullable = false, unique = true)
    private String email;

    @Column(nullable = false)
    private String name;

    /** Null for Google-only accounts. */
    private String password;

    @Column(unique = true)
    private String googleId;

    /** LOCAL, GOOGLE, or BOTH */
    @Column(nullable = false)
    private String authProvider = "LOCAL";

    @Column(columnDefinition = "TEXT")
    private String avatarUrl;

    @Column(nullable = false)
    private boolean superAdmin = false;

    /** Frozen users can log in and view, but cannot create/edit/delete. */
    @Column(nullable = false)
    private boolean frozen = false;

    @Column(nullable = false)
    private int failedLoginAttempts = 0;

    private Instant lockedUntil;

    /**
     * Access tokens issued before this instant are rejected. Bumped on password change and
     * forced sign-out so already-issued stateless tokens can be revoked.
     */
    @Column(nullable = false)
    private Instant sessionsValidFrom = Instant.now();

    @Column(nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getPassword() { return password; }
    public void setPassword(String password) { this.password = password; }
    public String getGoogleId() { return googleId; }
    public void setGoogleId(String googleId) { this.googleId = googleId; }
    public String getAuthProvider() { return authProvider; }
    public void setAuthProvider(String authProvider) { this.authProvider = authProvider; }
    public String getAvatarUrl() { return avatarUrl; }
    public void setAvatarUrl(String avatarUrl) { this.avatarUrl = avatarUrl; }
    public boolean isSuperAdmin() { return superAdmin; }
    public void setSuperAdmin(boolean superAdmin) { this.superAdmin = superAdmin; }
    public boolean isFrozen() { return frozen; }
    public void setFrozen(boolean frozen) { this.frozen = frozen; }
    public int getFailedLoginAttempts() { return failedLoginAttempts; }
    public void setFailedLoginAttempts(int failedLoginAttempts) { this.failedLoginAttempts = failedLoginAttempts; }
    public Instant getLockedUntil() { return lockedUntil; }
    public void setLockedUntil(Instant lockedUntil) { this.lockedUntil = lockedUntil; }
    public Instant getSessionsValidFrom() { return sessionsValidFrom; }
    public void setSessionsValidFrom(Instant sessionsValidFrom) { this.sessionsValidFrom = sessionsValidFrom; }

    /** Millisecond session epoch embedded in access tokens. */
    public long sessionEpochMs() {
        return sessionsValidFrom == null ? 0L : sessionsValidFrom.toEpochMilli();
    }

    /**
     * Revokes every access token issued so far for this account. Tokens minted after this call
     * carry the new epoch and stay valid, so a caller can immediately re-issue for itself.
     */
    public void revokeExistingSessions() {
        Instant next = Instant.now();
        if (sessionsValidFrom != null && !next.isAfter(sessionsValidFrom)) {
            next = sessionsValidFrom.plusMillis(1);
        }
        this.sessionsValidFrom = next;
    }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
