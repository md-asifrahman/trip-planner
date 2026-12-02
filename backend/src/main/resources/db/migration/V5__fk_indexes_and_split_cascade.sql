-- 1. Index the foreign keys every trip load filters on --------------------------
-- Postgres does not index a foreign key column automatically. Loading a trip reads its days,
-- activities, expenses, packing items and notes by these columns, and deleting a trip cascades
-- through them, so without an index each of those is a sequential scan of the whole table.
CREATE INDEX IF NOT EXISTS days_trip_idx           ON days (trip_id, position);
CREATE INDEX IF NOT EXISTS activities_day_idx      ON activities (day_id, position);
CREATE INDEX IF NOT EXISTS expenses_trip_idx       ON expenses (trip_id, spent_at DESC);
CREATE INDEX IF NOT EXISTS packing_items_trip_idx  ON packing_items (trip_id);
CREATE INDEX IF NOT EXISTS notes_trip_idx          ON notes (trip_id);
-- trip_members_trip_user_uk (V2) is partial (user_id IS NOT NULL), so it cannot serve a lookup of
-- every member of a trip, guests included.
CREATE INDEX IF NOT EXISTS trip_members_trip_idx   ON trip_members (trip_id);

-- 2. Deleting an account must not be blocked by the splits it saved ------------
-- expense_splits.user_id was created without ON DELETE, so an admin could not delete anyone who
-- had saved a split (ADM-09). The service now deletes them explicitly; the cascade makes the
-- database agree, so no other path can leave the account undeletable. Idempotent like V2 step 5.
DO $$
DECLARE fk_name text;
BEGIN
    SELECT con.conname INTO fk_name
      FROM pg_constraint con
      JOIN pg_class rel ON rel.oid = con.conrelid
      JOIN pg_attribute att ON att.attrelid = rel.oid AND att.attnum = ANY (con.conkey)
     WHERE rel.relname = 'expense_splits'
       AND con.contype = 'f'
       AND att.attname = 'user_id'
       AND con.confdeltype <> 'c'
     LIMIT 1;

    IF fk_name IS NOT NULL THEN
        EXECUTE format('ALTER TABLE expense_splits DROP CONSTRAINT %I', fk_name);
        ALTER TABLE expense_splits
            ADD CONSTRAINT expense_splits_user_fk
            FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE;
    END IF;
END $$;
