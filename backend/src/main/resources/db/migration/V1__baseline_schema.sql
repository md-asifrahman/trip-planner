-- Wanderly baseline schema (PostgreSQL 14+).
--
-- This is the schema Hibernate used to create on its own via ddl-auto=update. It is now owned by
-- Flyway so that production can run with ddl-auto=validate and the application role needs no DDL
-- rights.
--
-- Databases that already exist from the ddl-auto era are baselined at this version
-- (spring.flyway.baseline-on-migrate=true), so this file does not run against them — V2 carries
-- the idempotent catch-up statements that such databases still need.

CREATE TABLE users (
    id                    varchar(255) NOT NULL,
    email                 varchar(255) NOT NULL UNIQUE,
    name                  varchar(255) NOT NULL,
    password              varchar(255),
    google_id             varchar(255) UNIQUE,
    auth_provider         varchar(255) NOT NULL,
    avatar_url            TEXT,
    super_admin           boolean NOT NULL DEFAULT FALSE,
    frozen                boolean NOT NULL DEFAULT FALSE,
    failed_login_attempts integer NOT NULL DEFAULT 0,
    locked_until          timestamp(6) with time zone,
    -- Access tokens carry the epoch they were minted against; bumping this revokes every token
    -- issued earlier. Must be timestamptz to match the entity's Instant mapping, otherwise the
    -- comparison shifts by the server's UTC offset.
    sessions_valid_from   timestamp(6) with time zone NOT NULL,
    created_at            timestamp(6) with time zone NOT NULL,
    PRIMARY KEY (id)
);

CREATE TABLE trips (
    id            varchar(255) NOT NULL,
    title         varchar(255) NOT NULL,
    destination   varchar(255) NOT NULL,
    description   varchar(2000),
    cover_url     varchar(255),
    start_date    date,
    end_date      date,
    base_currency varchar(255) NOT NULL,
    budget_limit  float(53),
    center_lat    float(53),
    center_lng    float(53),
    status        varchar(255) NOT NULL DEFAULT 'ACTIVE',
    share_token   varchar(255) UNIQUE,
    created_at    timestamp(6) with time zone NOT NULL,
    updated_at    timestamp(6) with time zone,
    PRIMARY KEY (id),
    CONSTRAINT trips_status_check
        CHECK (status IN ('ACTIVE', 'FINISHED', 'CANCELLED', 'POSTPONED'))
);

CREATE TABLE trip_members (
    id          varchar(255) NOT NULL,
    trip_id     varchar(255) NOT NULL,
    user_id     varchar(255),
    guest_name  varchar(255),
    guest_email varchar(255),
    role        varchar(255) NOT NULL,
    joined_at   timestamp(6) with time zone NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT trip_members_role_check
        CHECK (role IN ('OWNER', 'EDITOR', 'VIEWER', 'GUEST')),
    CONSTRAINT trip_members_trip_fk FOREIGN KEY (trip_id) REFERENCES trips (id),
    -- Deleting an account must not be blocked by leftover membership rows.
    CONSTRAINT trip_members_user_fk FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE days (
    id       varchar(255) NOT NULL,
    trip_id  varchar(255) NOT NULL,
    date     date,
    title    varchar(255),
    position integer NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT days_trip_fk FOREIGN KEY (trip_id) REFERENCES trips (id)
);

CREATE TABLE activities (
    id       varchar(255) NOT NULL,
    day_id   varchar(255) NOT NULL,
    title    varchar(255) NOT NULL,
    category varchar(255) NOT NULL,
    time     varchar(255),
    notes    varchar(2000),
    address  varchar(255),
    lat      float(53),
    lng      float(53),
    cost     float(53),
    position integer NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT activities_day_fk FOREIGN KEY (day_id) REFERENCES days (id)
);

CREATE TABLE expenses (
    id                 varchar(255) NOT NULL,
    trip_id            varchar(255) NOT NULL,
    paid_by_member_id  varchar(255),
    title              varchar(255) NOT NULL,
    amount             float(53) NOT NULL,
    currency           varchar(255) NOT NULL,
    category           varchar(255) NOT NULL,
    -- LocalDateTime on the entity: intentionally without time zone.
    spent_at           timestamp(6) NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT expenses_trip_fk FOREIGN KEY (trip_id) REFERENCES trips (id),
    CONSTRAINT expenses_member_fk FOREIGN KEY (paid_by_member_id) REFERENCES trip_members (id)
);

CREATE TABLE packing_items (
    id       varchar(255) NOT NULL,
    trip_id  varchar(255) NOT NULL,
    name     varchar(255) NOT NULL,
    category varchar(255) NOT NULL,
    packed   boolean NOT NULL,
    quantity integer NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT packing_items_trip_fk FOREIGN KEY (trip_id) REFERENCES trips (id)
);

CREATE TABLE notes (
    id         varchar(255) NOT NULL,
    trip_id    varchar(255) NOT NULL,
    title      varchar(255) NOT NULL,
    content    varchar(10000),
    updated_at timestamp(6) with time zone,
    PRIMARY KEY (id),
    CONSTRAINT notes_trip_fk FOREIGN KEY (trip_id) REFERENCES trips (id)
);

CREATE TABLE expense_splits (
    id            varchar(255) NOT NULL,
    user_id       varchar(255) NOT NULL,
    title         varchar(120) NOT NULL,
    currency      varchar(16) NOT NULL,
    members_json  TEXT NOT NULL,
    expenses_json TEXT NOT NULL,
    created_at    timestamp(6) with time zone NOT NULL,
    updated_at    timestamp(6) with time zone NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT expense_splits_user_fk FOREIGN KEY (user_id) REFERENCES users (id)
);

CREATE TABLE app_settings (
    setting_key   varchar(100) NOT NULL,
    setting_value varchar(2000) NOT NULL,
    PRIMARY KEY (setting_key)
);
