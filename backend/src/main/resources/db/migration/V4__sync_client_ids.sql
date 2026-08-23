-- Idempotency keys for the mobile sync path.
--
-- The mobile client creates rows locally first and uploads them later, so every create it sends
-- may be a retry of one the server already applied: if a response is lost to a timeout or a
-- dropped connection, the device cannot tell "the server never got it" from "the server got it and
-- I missed the reply". Without a key to recognise the repeat, the retry creates a duplicate.
--
-- client_id is the UUID the device generated for its own copy of the row. It is unique per table,
-- so a repeated create resolves to the row already stored instead of a second one.
--
-- Nullable on purpose: rows created by the web app have no client id, and existing rows keep NULL.
-- Postgres unique indexes ignore NULLs, so any number of rows may have none.
--
-- Statements are idempotent to match the convention in V2 — this file must be safe to re-run
-- against databases that reached this point by different routes.

ALTER TABLE trips      ADD COLUMN IF NOT EXISTS client_id varchar(64);
ALTER TABLE days       ADD COLUMN IF NOT EXISTS client_id varchar(64);
ALTER TABLE activities ADD COLUMN IF NOT EXISTS client_id varchar(64);
ALTER TABLE expenses   ADD COLUMN IF NOT EXISTS client_id varchar(64);

-- Unique rather than a plain index: the constraint is the point. A concurrent duplicate import
-- (two devices, or a retry racing the original) must fail at the database rather than depend on
-- the service happening to check first.
CREATE UNIQUE INDEX IF NOT EXISTS ux_trips_client_id      ON trips (client_id);
CREATE UNIQUE INDEX IF NOT EXISTS ux_days_client_id       ON days (client_id);
CREATE UNIQUE INDEX IF NOT EXISTS ux_activities_client_id ON activities (client_id);
CREATE UNIQUE INDEX IF NOT EXISTS ux_expenses_client_id   ON expenses (client_id);
