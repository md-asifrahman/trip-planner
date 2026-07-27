package com.tripplanner.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * Hibernate ddl-auto=update does not refresh PostgreSQL enum check constraints
 * when Java enums gain new values. Apply idempotent patches here.
 */
@Component
@Order(1)
public class SchemaPatches implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(SchemaPatches.class);

    private final JdbcTemplate jdbc;

    public SchemaPatches(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public void run(ApplicationArguments args) {
        patchTripMembersRoleCheck();
        patchUsersAvatarUrlColumn();
        patchTripsStatusColumn();
        patchUsersAdminFlags();
        patchUsersSessionEpoch();
        patchSecurityConstraints();
    }

    private void patchTripMembersRoleCheck() {
        try {
            jdbc.execute("ALTER TABLE trip_members DROP CONSTRAINT IF EXISTS trip_members_role_check");
            jdbc.execute(
                    "ALTER TABLE trip_members ADD CONSTRAINT trip_members_role_check "
                            + "CHECK (role IN ('OWNER', 'EDITOR', 'VIEWER', 'GUEST'))"
            );
            log.info("Ensured trip_members_role_check includes GUEST");
        } catch (Exception ex) {
            log.warn("Could not patch trip_members_role_check: {}", ex.getMessage());
        }
    }

    private void patchUsersAvatarUrlColumn() {
        try {
            jdbc.execute("ALTER TABLE users ALTER COLUMN avatar_url TYPE TEXT");
            log.info("Ensured users.avatar_url is TEXT");
        } catch (Exception ex) {
            log.warn("Could not patch users.avatar_url: {}", ex.getMessage());
        }
    }

    private void patchTripsStatusColumn() {
        try {
            jdbc.execute("ALTER TABLE trips ADD COLUMN IF NOT EXISTS status VARCHAR(255)");
            jdbc.execute("UPDATE trips SET status = 'ACTIVE' WHERE status IS NULL OR status = ''");
            jdbc.execute("ALTER TABLE trips ALTER COLUMN status SET DEFAULT 'ACTIVE'");
            jdbc.execute("ALTER TABLE trips ALTER COLUMN status SET NOT NULL");
            jdbc.execute("ALTER TABLE trips DROP CONSTRAINT IF EXISTS trips_status_check");
            jdbc.execute(
                    "ALTER TABLE trips ADD CONSTRAINT trips_status_check "
                            + "CHECK (status IN ('ACTIVE', 'FINISHED', 'CANCELLED', 'POSTPONED'))"
            );
            log.info("Ensured trips.status column");
        } catch (Exception ex) {
            log.warn("Could not patch trips.status: {}", ex.getMessage());
        }
    }

    private void patchUsersAdminFlags() {
        try {
            jdbc.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS super_admin BOOLEAN DEFAULT FALSE");
            jdbc.execute("UPDATE users SET super_admin = FALSE WHERE super_admin IS NULL");
            jdbc.execute("ALTER TABLE users ALTER COLUMN super_admin SET DEFAULT FALSE");
            jdbc.execute("ALTER TABLE users ALTER COLUMN super_admin SET NOT NULL");

            jdbc.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS frozen BOOLEAN DEFAULT FALSE");
            jdbc.execute("UPDATE users SET frozen = FALSE WHERE frozen IS NULL");
            jdbc.execute("ALTER TABLE users ALTER COLUMN frozen SET DEFAULT FALSE");
            jdbc.execute("ALTER TABLE users ALTER COLUMN frozen SET NOT NULL");
            log.info("Ensured users.super_admin and users.frozen columns");
        } catch (Exception ex) {
            log.warn("Could not patch users admin flags: {}", ex.getMessage());
        }
    }

    /** Backing column for stateless token revocation (see User#sessionsValidFrom). */
    private void patchUsersSessionEpoch() {
        try {
            jdbc.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS"
                    + " sessions_valid_from TIMESTAMP(6) WITH TIME ZONE");
            // Must match the entity's Instant mapping, otherwise the revocation comparison is
            // evaluated against a local-time value and shifts by the server's UTC offset.
            jdbc.execute("ALTER TABLE users ALTER COLUMN sessions_valid_from"
                    + " TYPE TIMESTAMP(6) WITH TIME ZONE");
            jdbc.execute("UPDATE users SET sessions_valid_from = COALESCE(sessions_valid_from, created_at, now())"
                    + " WHERE sessions_valid_from IS NULL");
            jdbc.execute("ALTER TABLE users ALTER COLUMN sessions_valid_from SET NOT NULL");
            log.info("Ensured users.sessions_valid_from column");
        } catch (Exception ex) {
            log.warn("Could not patch users.sessions_valid_from: {}", ex.getMessage());
        }
    }

    /**
     * Enforces at the database level what the application also checks, so a missed code path or a
     * concurrent request cannot create duplicate identities.
     */
    private void patchSecurityConstraints() {
        try {
            // Case-insensitive email uniqueness (the application lowercases, this guarantees it).
            jdbc.execute("CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_uk ON users (lower(email))");
            jdbc.execute("CREATE UNIQUE INDEX IF NOT EXISTS users_google_id_uk ON users (google_id)"
                    + " WHERE google_id IS NOT NULL");
            // One membership row per (trip, user); also the index behind every access check.
            jdbc.execute("CREATE UNIQUE INDEX IF NOT EXISTS trip_members_trip_user_uk"
                    + " ON trip_members (trip_id, user_id) WHERE user_id IS NOT NULL");
            jdbc.execute("CREATE INDEX IF NOT EXISTS trip_members_user_idx ON trip_members (user_id)");
            jdbc.execute("CREATE INDEX IF NOT EXISTS expenses_paid_by_member_idx"
                    + " ON expenses (paid_by_member_id)");
            log.info("Ensured security-related unique constraints and indexes");
        } catch (Exception ex) {
            log.warn("Could not patch security constraints: {}", ex.getMessage());
        }
    }
}
