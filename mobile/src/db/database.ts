import * as SQLite from 'expo-sqlite';

/**
 * The device-local database. It is the app's only read path — screens never call the API directly
 * — so everything works identically online and offline.
 *
 * Every syncable row carries four columns of sync metadata:
 *
 * - `server_id`  the id the backend assigned, or NULL while the row exists only on this device.
 * - `dirty`      1 when the row has local changes the server has not accepted yet.
 * - `deleted`    1 for a tombstone: hidden from the UI, kept until the delete reaches the server.
 * - `updated_at` when the row last changed locally.
 *
 * Tombstones matter: a plain DELETE would be indistinguishable from "never existed", so a row
 * deleted offline would silently come back on the next pull.
 */

const DATABASE_NAME = 'wanderly.db';

const MIGRATIONS: string[] = [
  // v1 — initial offline schema.
  `
  CREATE TABLE trips (
    id            TEXT PRIMARY KEY NOT NULL,
    server_id     TEXT UNIQUE,
    title         TEXT NOT NULL,
    destination   TEXT,
    description   TEXT,
    cover_url     TEXT,
    start_date    TEXT,
    end_date      TEXT,
    base_currency TEXT,
    budget_limit  REAL,
    role          TEXT NOT NULL DEFAULT 'OWNER',
    status        TEXT,
    locked        INTEGER NOT NULL DEFAULT 0,
    dirty         INTEGER NOT NULL DEFAULT 1,
    deleted       INTEGER NOT NULL DEFAULT 0,
    updated_at    TEXT NOT NULL
  );

  CREATE TABLE days (
    id         TEXT PRIMARY KEY NOT NULL,
    server_id  TEXT UNIQUE,
    trip_id    TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    date       TEXT,
    title      TEXT,
    position   INTEGER NOT NULL DEFAULT 0,
    dirty      INTEGER NOT NULL DEFAULT 1,
    deleted    INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE activities (
    id         TEXT PRIMARY KEY NOT NULL,
    server_id  TEXT UNIQUE,
    day_id     TEXT NOT NULL REFERENCES days(id) ON DELETE CASCADE,
    title      TEXT NOT NULL,
    category   TEXT,
    time       TEXT,
    notes      TEXT,
    address    TEXT,
    lat        REAL,
    lng        REAL,
    cost       REAL,
    position   INTEGER NOT NULL DEFAULT 0,
    dirty      INTEGER NOT NULL DEFAULT 1,
    deleted    INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE expenses (
    id                TEXT PRIMARY KEY NOT NULL,
    server_id         TEXT UNIQUE,
    trip_id           TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    title             TEXT,
    amount            REAL,
    currency          TEXT,
    category          TEXT,
    spent_at          TEXT,
    advance           INTEGER NOT NULL DEFAULT 0,
    paid_by_member_id TEXT,
    paid_by_name      TEXT,
    dirty             INTEGER NOT NULL DEFAULT 1,
    deleted           INTEGER NOT NULL DEFAULT 0,
    updated_at        TEXT NOT NULL
  );

  -- Members are pulled from the server for display and never edited offline, so they carry no
  -- sync metadata: a pull simply replaces them.
  CREATE TABLE members (
    id         TEXT PRIMARY KEY NOT NULL,
    server_id  TEXT UNIQUE,
    trip_id    TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    name       TEXT,
    email      TEXT,
    role       TEXT,
    registered INTEGER NOT NULL DEFAULT 0
  );

  -- Small key/value side table. Holds owner_user_id: the account the rows above belong to, or
  -- absent while the data is guest-owned. Sign-in compares against it to decide whether the local
  -- database is this user's to keep or someone else's to discard.
  CREATE TABLE meta (
    key   TEXT PRIMARY KEY NOT NULL,
    value TEXT
  );

  CREATE INDEX idx_days_trip       ON days(trip_id);
  CREATE INDEX idx_activities_day  ON activities(day_id);
  CREATE INDEX idx_expenses_trip   ON expenses(trip_id);
  CREATE INDEX idx_members_trip    ON members(trip_id);
  CREATE INDEX idx_trips_dirty     ON trips(dirty);
  `,

  // v2 — the rest of what a trip holds on the web: a packing list, free-form notes, and members
  // that can be added on the device instead of only arriving from a pull.
  `
  CREATE TABLE packing_items (
    id         TEXT PRIMARY KEY NOT NULL,
    server_id  TEXT UNIQUE,
    trip_id    TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    name       TEXT NOT NULL,
    category   TEXT,
    packed     INTEGER NOT NULL DEFAULT 0,
    quantity   INTEGER NOT NULL DEFAULT 1,
    position   INTEGER NOT NULL DEFAULT 0,
    dirty      INTEGER NOT NULL DEFAULT 1,
    deleted    INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE notes (
    id         TEXT PRIMARY KEY NOT NULL,
    server_id  TEXT UNIQUE,
    trip_id    TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    title      TEXT,
    content    TEXT,
    dirty      INTEGER NOT NULL DEFAULT 1,
    deleted    INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  );

  -- Members gain the same sync metadata as everything else. Before v2 they were pull-only, so a
  -- guest trip had nobody to split a bill between; now they can be created offline and pushed.
  -- Rows that predate this migration came from a pull, hence dirty = 0.
  ALTER TABLE members ADD COLUMN advance_amount REAL;
  ALTER TABLE members ADD COLUMN dirty      INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE members ADD COLUMN deleted    INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE members ADD COLUMN updated_at TEXT;

  CREATE INDEX idx_packing_trip ON packing_items(trip_id);
  CREATE INDEX idx_notes_trip   ON notes(trip_id);
  `,
];

let database: SQLite.SQLiteDatabase | null = null;

export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (database) return database;

  const db = await SQLite.openDatabaseAsync(DATABASE_NAME);

  // ON DELETE CASCADE is per-connection in SQLite and off by default.
  await db.execAsync('PRAGMA foreign_keys = ON;');

  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;

  for (let version = current; version < MIGRATIONS.length; version += 1) {
    await db.withExclusiveTransactionAsync(async (tx) => {
      await tx.execAsync(MIGRATIONS[version]);
      // PRAGMA does not accept bound parameters, and `version` is a loop index, not user input.
      await tx.execAsync(`PRAGMA user_version = ${version + 1}`);
    });
  }

  database = db;
  return db;
}

/**
 * Drops every local row. Used on sign-out so the next account on this device cannot see the
 * previous one's trips.
 */
export async function wipeDatabase(): Promise<void> {
  const db = await getDatabase();
  await db.withExclusiveTransactionAsync(async (tx) => {
    // Children first: foreign keys are enforced on this connection.
    await tx.execAsync(`
      DELETE FROM activities;
      DELETE FROM days;
      DELETE FROM expenses;
      DELETE FROM packing_items;
      DELETE FROM notes;
      DELETE FROM members;
      DELETE FROM trips;
      DELETE FROM meta;
    `);
  });
}
