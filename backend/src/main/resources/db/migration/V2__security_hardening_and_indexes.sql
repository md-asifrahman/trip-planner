-- Security constraints, indexes, and catch-up DDL for databases created before Flyway.
--
-- Every statement is idempotent, because this file runs against two very different starting
-- points: a brand-new database that has just run V1, and a database that Hibernate built with
-- ddl-auto=update and that was baselined at V1 without running it.
--
-- This replaces com.tripplanner.config.SchemaPatches, which applied the same statements at startup
-- but logged and swallowed any failure — so a database that silently missed a patch would keep
-- serving traffic with, for example, token revocation quietly broken.

-- 1. Columns that older databases may not have --------------------------------
ALTER TABLE users ADD COLUMN IF NOT EXISTS super_admin boolean DEFAULT FALSE;
UPDATE users SET super_admin = FALSE WHERE super_admin IS NULL;
ALTER TABLE users ALTER COLUMN super_admin SET DEFAULT FALSE;
ALTER TABLE users ALTER COLUMN super_admin SET NOT NULL;

ALTER TABLE users ADD COLUMN IF NOT EXISTS frozen boolean DEFAULT FALSE;
UPDATE users SET frozen = FALSE WHERE frozen IS NULL;
ALTER TABLE users ALTER COLUMN frozen SET DEFAULT FALSE;
ALTER TABLE users ALTER COLUMN frozen SET NOT NULL;

ALTER TABLE users ADD COLUMN IF NOT EXISTS failed_login_attempts integer DEFAULT 0;
UPDATE users SET failed_login_attempts = 0 WHERE failed_login_attempts IS NULL;
ALTER TABLE users ALTER COLUMN failed_login_attempts SET DEFAULT 0;
ALTER TABLE users ALTER COLUMN failed_login_attempts SET NOT NULL;

ALTER TABLE users ADD COLUMN IF NOT EXISTS locked_until timestamp(6) with time zone;

ALTER TABLE users ADD COLUMN IF NOT EXISTS sessions_valid_from timestamp(6) with time zone;
ALTER TABLE users ALTER COLUMN sessions_valid_from TYPE timestamp(6) with time zone;
UPDATE users
   SET sessions_valid_from = COALESCE(sessions_valid_from, created_at, now())
 WHERE sessions_valid_from IS NULL;
ALTER TABLE users ALTER COLUMN sessions_valid_from SET NOT NULL;

ALTER TABLE users ALTER COLUMN avatar_url TYPE TEXT;

ALTER TABLE trips ADD COLUMN IF NOT EXISTS status varchar(255);
UPDATE trips SET status = 'ACTIVE' WHERE status IS NULL OR status = '';
ALTER TABLE trips ALTER COLUMN status SET DEFAULT 'ACTIVE';
ALTER TABLE trips ALTER COLUMN status SET NOT NULL;

ALTER TABLE trips ADD COLUMN IF NOT EXISTS share_token varchar(255);

-- 2. Enum value constraints ---------------------------------------------------
-- ddl-auto=update does not refresh a CHECK constraint when the Java enum gains a value.
ALTER TABLE trip_members DROP CONSTRAINT IF EXISTS trip_members_role_check;
ALTER TABLE trip_members ADD CONSTRAINT trip_members_role_check
    CHECK (role IN ('OWNER', 'EDITOR', 'VIEWER', 'GUEST'));

ALTER TABLE trips DROP CONSTRAINT IF EXISTS trips_status_check;
ALTER TABLE trips ADD CONSTRAINT trips_status_check
    CHECK (status IN ('ACTIVE', 'FINISHED', 'CANCELLED', 'POSTPONED'));

-- 3. Identity uniqueness enforced by the database ------------------------------
-- The application lowercases every email it writes; this makes duplicates impossible even under
-- concurrent signup or a future code path that forgets to normalise.
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_uk ON users (lower(email));

-- A Google subject may identify at most one account (prevents linking hijack).
CREATE UNIQUE INDEX IF NOT EXISTS users_google_id_uk ON users (google_id)
    WHERE google_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS trips_share_token_uk ON trips (share_token)
    WHERE share_token IS NOT NULL;

-- 4. Membership integrity and access-check performance -------------------------
-- Every authorisation decision looks up (trip_id, user_id); make it unique and indexed.
CREATE UNIQUE INDEX IF NOT EXISTS trip_members_trip_user_uk ON trip_members (trip_id, user_id)
    WHERE user_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS trip_members_user_idx ON trip_members (user_id);
CREATE INDEX IF NOT EXISTS expenses_paid_by_member_idx ON expenses (paid_by_member_id);
CREATE INDEX IF NOT EXISTS expense_splits_user_updated_idx
    ON expense_splits (user_id, updated_at DESC);

-- 5. Deleting an account must not be blocked by leftover memberships -----------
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
       AND con.confdeltype <> 'c'
     LIMIT 1;

    IF fk_name IS NOT NULL THEN
        EXECUTE format('ALTER TABLE trip_members DROP CONSTRAINT %I', fk_name);
        ALTER TABLE trip_members
            ADD CONSTRAINT trip_members_user_fk
            FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE;
    END IF;
END $$;

-- Post-deploy, run once as a superuser to apply least privilege to the app role:
--   REVOKE ALL ON SCHEMA public FROM PUBLIC;
--   GRANT CONNECT ON DATABASE <db> TO <app_role>;
--   GRANT USAGE ON SCHEMA public TO <app_role>;
--   GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO <app_role>;
-- The application role must not be the database owner and must not have DDL rights.
