-- Wanderly security hardening — schema changes
--
-- Apply this before deploying the security-hardening branch. It is idempotent and safe to re-run.
-- In development these same statements are applied automatically by
-- com.tripplanner.config.SchemaPatches; in production run this file explicitly and set
-- JPA_DDL_AUTO=validate so Hibernate never mutates the live schema.
--
-- Target: PostgreSQL 14+

BEGIN;

-- 1. Stateless token revocation ------------------------------------------------
-- Access tokens carry the session epoch they were minted against. Bumping this column
-- invalidates every token issued earlier (password change, forced sign-out).
-- TIMESTAMPTZ, matching the entity's Instant mapping: a local-time column would shift the
-- comparison by the server's UTC offset and could accept tokens that should be revoked.
ALTER TABLE users ADD COLUMN IF NOT EXISTS sessions_valid_from TIMESTAMP(6) WITH TIME ZONE;
ALTER TABLE users ALTER COLUMN sessions_valid_from TYPE TIMESTAMP(6) WITH TIME ZONE;
UPDATE users
   SET sessions_valid_from = COALESCE(sessions_valid_from, created_at, now())
 WHERE sessions_valid_from IS NULL;
ALTER TABLE users ALTER COLUMN sessions_valid_from SET NOT NULL;

-- 2. Account-status columns ----------------------------------------------------
ALTER TABLE users ADD COLUMN IF NOT EXISTS super_admin BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS frozen BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS failed_login_attempts INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS locked_until TIMESTAMP(6) WITH TIME ZONE;

-- 3. Identity uniqueness enforced by the database ------------------------------
-- The application lowercases every email it writes; this makes duplicates impossible
-- even under concurrent signup or a future code path that forgets to normalise.
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_uk ON users (lower(email));

-- A Google subject may identify at most one account (prevents linking hijack).
CREATE UNIQUE INDEX IF NOT EXISTS users_google_id_uk ON users (google_id)
    WHERE google_id IS NOT NULL;

-- 4. Membership integrity and access-check performance -------------------------
-- Every authorisation decision looks up (trip_id, user_id); make it unique and indexed.
CREATE UNIQUE INDEX IF NOT EXISTS trip_members_trip_user_uk ON trip_members (trip_id, user_id)
    WHERE user_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS trip_members_user_idx ON trip_members (user_id);
CREATE INDEX IF NOT EXISTS expenses_paid_by_member_idx ON expenses (paid_by_member_id);

-- 5. Deleting an account must not be blocked by leftover memberships -----------
-- Account deletion previously depended entirely on application code removing membership rows
-- first; a missed path would abort the delete. The database now enforces the intent.
DO $$
DECLARE fk_name text;
BEGIN
    SELECT con.conname INTO fk_name
      FROM pg_constraint con
      JOIN pg_class rel ON rel.oid = con.conrelid
      JOIN pg_attribute att ON att.attrelid = rel.oid AND att.attnum = ANY (con.conkey)
     WHERE rel.relname = 'trip_members'
       AND con.contype = 'f'
       AND att.attname = 'user_id'
     LIMIT 1;

    IF fk_name IS NOT NULL THEN
        EXECUTE format('ALTER TABLE trip_members DROP CONSTRAINT %I', fk_name);
    END IF;

    ALTER TABLE trip_members
        ADD CONSTRAINT trip_members_user_fk
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE;
END $$;

-- 6. Enum value constraints ----------------------------------------------------
ALTER TABLE trip_members DROP CONSTRAINT IF EXISTS trip_members_role_check;
ALTER TABLE trip_members ADD CONSTRAINT trip_members_role_check
    CHECK (role IN ('OWNER', 'EDITOR', 'VIEWER', 'GUEST'));

ALTER TABLE trips DROP CONSTRAINT IF EXISTS trips_status_check;
ALTER TABLE trips ADD CONSTRAINT trips_status_check
    CHECK (status IN ('ACTIVE', 'FINISHED', 'CANCELLED', 'POSTPONED'));

COMMIT;

-- Post-deploy, run once as a superuser to apply least privilege to the app role:
--   REVOKE ALL ON SCHEMA public FROM PUBLIC;
--   GRANT CONNECT ON DATABASE <db> TO <app_role>;
--   GRANT USAGE ON SCHEMA public TO <app_role>;
--   GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO <app_role>;
-- The application role must not be the database owner and must not have DDL rights
-- once JPA_DDL_AUTO=validate.
