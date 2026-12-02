import { api } from '../api/client';
import type { ImportTripRequest, TripDetail } from '../api/types';
import { getDatabase } from '../db/database';
import { MAX_AMOUNT } from '../util/format';

/**
 * Two-phase sync: push local changes, then pull the server's state.
 *
 * ## Conflict policy
 *
 * Local-dirty-wins-until-pushed. A pull never overwrites a row still marked `dirty`, so an edit
 * made offline survives a refresh that happens before it has been uploaded. Once pushed, the
 * server's copy is authoritative. Between two devices this is effectively last-writer-wins, which
 * is the right trade for a trip planner: the alternative — surfacing conflicts to a traveller with
 * intermittent signal — costs more than the rare lost edit.
 *
 * ## Why guest trips use a different path
 *
 * A trip with no `server_id` has never existed server-side, so it is uploaded whole through
 * `POST /api/trips/import` in one transaction. Replaying it as ~20 separate creates would risk a
 * half-imported trip that a retry then duplicates. Trips that already have a `server_id` sync
 * their changed children individually, because only those rows changed.
 */

export type SyncResult = {
  imported: number;
  pushed: number;
  pulled: number;
  /** Local changes the server refused for good, and that were therefore discarded. */
  dropped: number;
  /** What to tell the user about dropped changes or trips that could not be uploaded, if anything. */
  notice: string | null;
  /**
   * Why the sync did not complete: no connection, an expired session, or a temporary server error
   * (5xx, 408, 429). The affected changes stay pending for the next sync. Changes dropped before
   * the failure are still reported in `notice`.
   */
  error: string | null;
};

const now = () => new Date().toISOString();

/**
 * Tracks one push. A row the server refuses for good is dropped and the push carries on; a row
 * that hit a temporary server problem is left dirty for the next sync, and the first such error is
 * reported once the rest of the sync has run.
 */
type PushState = {
  pushed: number;
  dropped: number;
  refusals: string[];
  importFailures: string[];
  deferred: unknown;
};

function statusOf(e: unknown): number | undefined {
  return (e as { status?: number } | null)?.status;
}

/**
 * A 4xx the same request will always get again: invalid, forbidden (a locked trip, a viewer), not
 * found, or a conflict. 401 is a session problem, and 408/429 are worth retrying, so neither counts.
 */
function isPermanentRefusal(status: number | undefined): boolean {
  return (
    status !== undefined &&
    status >= 400 &&
    status < 500 &&
    status !== 401 &&
    status !== 408 &&
    status !== 429
  );
}

/**
 * Runs one row's request.
 *
 * - Success: returns `{ value }`.
 * - Permanent refusal: runs `onRefused` (which discards the local change so it stops being retried;
 *   the pull then restores the server's copy), counts it as dropped, and returns null. A 404 on a
 *   delete is the goal already reached, so `goneIsFine` keeps it out of the dropped count, as does
 *   `kept` for a change `onRefused` keeps on the device instead of discarding.
 * - 5xx, 408, 429: leaves the row dirty for the next sync and returns null.
 * - Anything else (no connection, 401): throws, aborting the sync with every change kept.
 */
async function attempt<T>(
  state: PushState,
  run: () => Promise<T>,
  onRefused: (message: string) => Promise<unknown>,
  options: { goneIsFine?: boolean; kept?: boolean } = {},
): Promise<{ value: T } | null> {
  try {
    return { value: await run() };
  } catch (e) {
    const status = statusOf(e);
    if (isPermanentRefusal(status)) {
      const message = e instanceof Error ? e.message : 'Refused by the server';
      await onRefused(message);
      if (!options.kept && !(options.goneIsFine && status === 404)) {
        state.dropped += 1;
        state.refusals.push(message);
      }
      return null;
    }
    if (status !== undefined && status !== 401) {
      state.deferred ??= e;
      return null;
    }
    throw e;
  }
}

function buildNotice(state: PushState): string | null {
  const parts: string[] = [];
  if (state.dropped > 0) {
    const n = state.dropped;
    parts.push(
      `${n} change${n === 1 ? " wasn't" : "s weren't"} accepted by the server and ${
        n === 1 ? 'was' : 'were'
      } undone: ${state.refusals[0]}`,
    );
  }
  parts.push(...state.importFailures);
  return parts.length > 0 ? parts.join('\n') : null;
}

const errorMessage = (e: unknown) => (e instanceof Error ? e.message : 'Sync failed.');

/**
 * Never throws for a network or server failure: it comes back in `error`, alongside the notice of
 * anything already dropped, so a failure part-way cannot hide that some edits were discarded.
 */
export async function runSync(): Promise<SyncResult> {
  const state: PushState = { pushed: 0, dropped: 0, refusals: [], importFailures: [], deferred: null };
  let imported = 0;
  let pulled = 0;
  let failure: unknown = null;
  try {
    imported = await importGuestTrips(state);
    await pushDirtyRows(state);
    // Runs even after refusals: it is what puts the server's copy back in place of a dropped
    // change, such as a locked trip's status after an offline attempt to reopen it.
    pulled = await pullFromServer();
  } catch (e) {
    failure = e;
  }
  failure ??= state.deferred;
  return {
    imported,
    pushed: state.pushed,
    pulled,
    dropped: state.dropped,
    notice: buildNotice(state),
    error: failure ? errorMessage(failure) : null,
  };
}

// ---------------------------------------------------------------------------- push: guest trips

/**
 * Uploads every trip that exists only on this device, then records the server ids it was given so
 * subsequent edits sync as ordinary updates rather than importing a second copy.
 */
async function importGuestTrips(state: PushState): Promise<number> {
  const db = await getDatabase();

  const trips = await db.getAllAsync<{
    id: string;
    title: string;
    destination: string | null;
    description: string | null;
    start_date: string | null;
    end_date: string | null;
    base_currency: string | null;
    budget_limit: number | null;
  }>(
    `SELECT id, title, destination, description, start_date, end_date, base_currency, budget_limit
       FROM trips WHERE server_id IS NULL AND deleted = 0`,
  );

  let count = 0;

  for (const trip of trips) {
    const days = await db.getAllAsync<{
      id: string;
      date: string | null;
      title: string | null;
      position: number;
    }>(
      'SELECT id, date, title, position FROM days WHERE trip_id = ? AND deleted = 0 ORDER BY position ASC',
      trip.id,
    );

    const payloadDays: ImportTripRequest['days'] = [];
    for (const day of days) {
      const activities = await db.getAllAsync<{
        id: string;
        title: string;
        category: string | null;
        time: string | null;
        notes: string | null;
        address: string | null;
        lat: number | null;
        lng: number | null;
        cost: number | null;
        position: number;
      }>(
        'SELECT * FROM activities WHERE day_id = ? AND deleted = 0 ORDER BY position ASC',
        day.id,
      );

      payloadDays.push({
        clientId: day.id,
        date: day.date,
        title: day.title,
        position: day.position,
        activities: activities.map((a) => ({
          clientId: a.id,
          title: a.title,
          category: a.category,
          time: a.time,
          notes: a.notes,
          address: a.address,
          lat: a.lat,
          lng: a.lng,
          cost: a.cost,
          position: a.position,
        })),
      });
    }

    const expenses = await db.getAllAsync<{
      id: string;
      title: string | null;
      amount: number | null;
      currency: string | null;
      category: string | null;
      spent_at: string | null;
    }>(
      'SELECT id, title, amount, currency, category, spent_at FROM expenses WHERE trip_id = ? AND deleted = 0',
      trip.id,
    );

    // A refused import keeps the trip on the device: it is the user's only copy, and an edit (say,
    // a smaller amount) can make the next attempt succeed. The other trips still go ahead.
    const result = await attempt(
      state,
      () =>
        api.importTrip({
          clientId: trip.id,
          title: trip.title,
          destination: trip.destination,
          description: trip.description,
          startDate: trip.start_date,
          endDate: trip.end_date,
          baseCurrency: trip.base_currency,
          budgetLimit: trip.budget_limit,
          days: payloadDays,
          expenses: expenses
            // Anything the server would reject is left out so it cannot sink the whole import.
            // Left behind unsynced, it is pushed on its own, refused, and reported as dropped.
            .filter(
              (e) =>
                !!e.title && typeof e.amount === 'number' && e.amount > 0 && e.amount <= MAX_AMOUNT,
            )
            .map((e) => ({
              clientId: e.id,
              title: e.title as string,
              amount: e.amount as number,
              currency: e.currency,
              category: e.category,
              spentAt: e.spent_at,
            })),
        }),
      async (message) => {
        state.importFailures.push(
          `"${trip.title}" couldn't be uploaded and is still only on this device: ${message}`,
        );
      },
      { kept: true },
    );
    if (!result) continue;
    const response = result.value;

    // Record the mapping in one transaction: a crash mid-way would otherwise leave some rows
    // pointing at the server and others ready to import again.
    await db.withExclusiveTransactionAsync(async (tx) => {
      await tx.runAsync(
        'UPDATE trips SET server_id = ?, dirty = 0, updated_at = ? WHERE id = ?',
        response.tripId,
        now(),
        trip.id,
      );
      for (const mapping of response.days) {
        await tx.runAsync(
          'UPDATE days SET server_id = ?, dirty = 0 WHERE id = ?',
          mapping.serverId,
          mapping.clientId,
        );
      }
      for (const mapping of response.activities) {
        await tx.runAsync(
          'UPDATE activities SET server_id = ?, dirty = 0 WHERE id = ?',
          mapping.serverId,
          mapping.clientId,
        );
      }
      for (const mapping of response.expenses) {
        await tx.runAsync(
          'UPDATE expenses SET server_id = ?, dirty = 0 WHERE id = ?',
          mapping.serverId,
          mapping.clientId,
        );
      }
    });

    count += 1;
  }

  return count;
}

// ---------------------------------------------------------------------------- push: dirty rows

/**
 * Pushes changes to trips the server already knows about. Deletes first, then creates/updates.
 *
 * Every row goes through `attempt`, so a change the server refuses for good — a day added to a
 * locked trip, a viewer's edit, an invalid amount — is discarded on its own instead of stopping
 * the rows (and trips) after it. A refused create removes the device-only row; a refused edit or
 * delete clears the row's pending state, and the pull that follows puts the server's copy back.
 */
async function pushDirtyRows(state: PushState): Promise<void> {
  const db = await getDatabase();

  // --- deletions (children before parents, so a cascade never orphans a pending call)
  //
  // A refused delete is dropped like any other change: removing the tombstone lets the pull bring
  // the row back, which is what the server still has.
  const pushDelete = async (
    table: string,
    rows: { id: string; server_id: string; trip_server_id: string }[],
    call: (row: { server_id: string; trip_server_id: string }) => Promise<unknown>,
  ) => {
    for (const row of rows) {
      // `table` is a literal from the calls below, never user input.
      const forget = () => db.runAsync(`DELETE FROM ${table} WHERE id = ?`, row.id);
      if (await attempt(state, () => call(row), forget, { goneIsFine: true })) {
        await forget();
        state.pushed += 1;
      }
    }
  };

  await pushDelete(
    'activities',
    await db.getAllAsync<{ id: string; server_id: string; trip_server_id: string }>(
      `SELECT a.id, a.server_id, t.server_id AS trip_server_id
         FROM activities a
         JOIN days d ON d.id = a.day_id
         JOIN trips t ON t.id = d.trip_id
        WHERE a.deleted = 1 AND a.dirty = 1 AND a.server_id IS NOT NULL AND t.server_id IS NOT NULL`,
    ),
    (row) => api.deleteActivity(row.trip_server_id, row.server_id),
  );

  await pushDelete(
    'days',
    await db.getAllAsync<{ id: string; server_id: string; trip_server_id: string }>(
      `SELECT d.id, d.server_id, t.server_id AS trip_server_id
         FROM days d JOIN trips t ON t.id = d.trip_id
        WHERE d.deleted = 1 AND d.dirty = 1 AND d.server_id IS NOT NULL AND t.server_id IS NOT NULL`,
    ),
    (row) => api.deleteDay(row.trip_server_id, row.server_id),
  );

  await pushDelete(
    'expenses',
    await db.getAllAsync<{ id: string; server_id: string; trip_server_id: string }>(
      `SELECT e.id, e.server_id, t.server_id AS trip_server_id
         FROM expenses e JOIN trips t ON t.id = e.trip_id
        WHERE e.deleted = 1 AND e.dirty = 1 AND e.server_id IS NOT NULL AND t.server_id IS NOT NULL`,
    ),
    (row) => api.deleteExpense(row.trip_server_id, row.server_id),
  );

  await pushDelete(
    'packing_items',
    await db.getAllAsync<{ id: string; server_id: string; trip_server_id: string }>(
      `SELECT p.id, p.server_id, t.server_id AS trip_server_id
         FROM packing_items p JOIN trips t ON t.id = p.trip_id
        WHERE p.deleted = 1 AND p.dirty = 1 AND p.server_id IS NOT NULL AND t.server_id IS NOT NULL`,
    ),
    (row) => api.deletePacking(row.trip_server_id, row.server_id),
  );

  await pushDelete(
    'notes',
    await db.getAllAsync<{ id: string; server_id: string; trip_server_id: string }>(
      `SELECT n.id, n.server_id, t.server_id AS trip_server_id
         FROM notes n JOIN trips t ON t.id = n.trip_id
        WHERE n.deleted = 1 AND n.dirty = 1 AND n.server_id IS NOT NULL AND t.server_id IS NOT NULL`,
    ),
    (row) => api.deleteNote(row.trip_server_id, row.server_id),
  );

  await pushDelete(
    'members',
    await db.getAllAsync<{ id: string; server_id: string; trip_server_id: string }>(
      `SELECT m.id, m.server_id, t.server_id AS trip_server_id
         FROM members m JOIN trips t ON t.id = m.trip_id
        WHERE m.deleted = 1 AND m.dirty = 1 AND m.server_id IS NOT NULL AND t.server_id IS NOT NULL`,
    ),
    (row) => api.removeMember(row.trip_server_id, row.server_id),
  );

  await pushDelete(
    'trips',
    await db.getAllAsync<{ id: string; server_id: string; trip_server_id: string }>(
      `SELECT id, server_id, server_id AS trip_server_id
         FROM trips WHERE deleted = 1 AND dirty = 1 AND server_id IS NOT NULL`,
    ),
    (row) => api.deleteTrip(row.server_id),
  );

  // --- new days on existing trips
  //
  // The server appends a created day, so the device's order is sent afterwards through the reorder
  // endpoint for every trip whose days were created or changed (moved) here.
  const dayOrderTrips = new Set<string>();

  const newDays = await db.getAllAsync<{
    id: string;
    trip_id: string;
    trip_server_id: string;
    date: string | null;
    title: string | null;
  }>(
    `SELECT d.id, d.trip_id, t.server_id AS trip_server_id, d.date, d.title
       FROM days d JOIN trips t ON t.id = d.trip_id
      WHERE d.server_id IS NULL AND d.deleted = 0 AND t.server_id IS NOT NULL`,
  );
  for (const row of newDays) {
    // The local id doubles as the idempotency key, so a retry after a lost response resolves to
    // the day the server already created rather than adding a second one. A refused day takes its
    // device-only activities with it (ON DELETE CASCADE).
    const created = await attempt(
      state,
      () => api.createDay(row.trip_server_id, row.date, row.title, row.id),
      () => db.runAsync('DELETE FROM days WHERE id = ?', row.id),
    );
    if (!created) continue;
    await db.runAsync('UPDATE days SET server_id = ?, dirty = 0 WHERE id = ?', created.value.id, row.id);
    dayOrderTrips.add(row.trip_id);
    state.pushed += 1;
  }

  const changedDays = await db.getAllAsync<{
    id: string;
    trip_id: string;
    server_id: string;
    trip_server_id: string;
    date: string | null;
    title: string | null;
  }>(
    `SELECT d.id, d.trip_id, d.server_id, t.server_id AS trip_server_id, d.date, d.title
       FROM days d JOIN trips t ON t.id = d.trip_id
      WHERE d.dirty = 1 AND d.deleted = 0 AND d.server_id IS NOT NULL AND t.server_id IS NOT NULL`,
  );
  for (const row of changedDays) dayOrderTrips.add(row.trip_id);

  // --- day order, before the field edits below: a cleared title is reset to "Day N" from the
  // day's position at the time, so the position has to be right first.
  const dayOrderDeferred = new Set<string>();
  for (const tripId of dayOrderTrips) {
    const trip = await db.getFirstAsync<{ server_id: string }>(
      'SELECT server_id FROM trips WHERE id = ?',
      tripId,
    );
    const ids = await db.getAllAsync<{ server_id: string }>(
      `SELECT server_id FROM days
        WHERE trip_id = ? AND deleted = 0 AND server_id IS NOT NULL ORDER BY position ASC`,
      tripId,
    );
    if (!trip) continue;
    const pushed = await pushOrder(state, ids, (orderedIds) =>
      api.reorderDays(trip.server_id, orderedIds),
    );
    if (pushed === 'deferred') {
      // Every day stays (or becomes) dirty so the next sync sends the order again.
      await db.runAsync(
        'UPDATE days SET dirty = 1 WHERE trip_id = ? AND deleted = 0 AND server_id IS NOT NULL',
        tripId,
      );
      dayOrderDeferred.add(tripId);
    }
  }

  // --- edits on days that already exist server-side
  //
  // Position is left out: the order went through the reorder call above. A cleared date or title
  // has to be spelled out, because null means "leave unchanged" to this endpoint.
  for (const row of changedDays) {
    if (dayOrderDeferred.has(row.trip_id)) continue;
    const updated = await attempt(
      state,
      () =>
        api.updateDay(row.trip_server_id, row.server_id, {
          date: row.date,
          clearDate: row.date === null,
          title: row.title ?? '',
        }),
      () => db.runAsync('UPDATE days SET dirty = 0 WHERE id = ?', row.id),
    );
    if (!updated) continue;
    await db.runAsync('UPDATE days SET dirty = 0 WHERE id = ?', row.id);
    state.pushed += 1;
  }

  // --- new activities on existing days
  //
  // Like days, created and moved activities land at the end of their day server-side, so each
  // touched day's order is sent once the creates and edits are done.
  const activityOrderDays = new Set<string>();

  const newActivities = await db.getAllAsync<{
    id: string;
    day_id: string;
    trip_server_id: string;
    day_server_id: string;
    title: string;
    category: string | null;
    time: string | null;
    notes: string | null;
    cost: number | null;
  }>(
    `SELECT a.id, a.day_id, t.server_id AS trip_server_id, d.server_id AS day_server_id,
            a.title, a.category, a.time, a.notes, a.cost
       FROM activities a
       JOIN days d ON d.id = a.day_id
       JOIN trips t ON t.id = d.trip_id
      WHERE a.server_id IS NULL AND a.deleted = 0
        AND d.server_id IS NOT NULL AND t.server_id IS NOT NULL`,
  );
  for (const row of newActivities) {
    const created = await attempt(
      state,
      () =>
        api.createActivity(row.trip_server_id, row.day_server_id, {
          title: row.title,
          category: row.category,
          time: row.time,
          notes: row.notes,
          cost: row.cost,
          clientId: row.id,
        }),
      () => db.runAsync('DELETE FROM activities WHERE id = ?', row.id),
    );
    if (!created) continue;
    await db.runAsync(
      'UPDATE activities SET server_id = ?, dirty = 0 WHERE id = ?',
      created.value.id,
      row.id,
    );
    activityOrderDays.add(row.day_id);
    state.pushed += 1;
  }

  // --- edits and moves on activities that already exist server-side
  //
  // One PUT carries the whole row: the edit sheet can change any field, and the dirty flag does
  // not record which one, so sending everything is both simpler and correct. `dayId` moves the
  // activity between days. Position is left out; the reorder below sets it.
  const changedActivities = await db.getAllAsync<{
    id: string;
    day_id: string;
    server_id: string;
    trip_server_id: string;
    day_server_id: string | null;
    title: string;
    category: string | null;
    time: string | null;
    notes: string | null;
    address: string | null;
    lat: number | null;
    lng: number | null;
    cost: number | null;
  }>(
    `SELECT a.id, a.day_id, a.server_id, t.server_id AS trip_server_id, d.server_id AS day_server_id,
            a.title, a.category, a.time, a.notes, a.address, a.lat, a.lng, a.cost
       FROM activities a
       JOIN days d ON d.id = a.day_id
       JOIN trips t ON t.id = d.trip_id
      WHERE a.dirty = 1 AND a.deleted = 0 AND a.server_id IS NOT NULL AND t.server_id IS NOT NULL`,
  );
  for (const row of changedActivities) {
    const updated = await attempt(
      state,
      () =>
        api.updateActivity(row.trip_server_id, row.server_id, {
          title: row.title,
          category: row.category,
          time: row.time,
          notes: row.notes,
          address: row.address,
          // Not editable on the device, but the server clears whatever is left out.
          lat: row.lat,
          lng: row.lng,
          cost: row.cost,
          dayId: row.day_server_id,
        }),
      () => db.runAsync('UPDATE activities SET dirty = 0 WHERE id = ?', row.id),
    );
    if (!updated) continue;
    await db.runAsync('UPDATE activities SET dirty = 0 WHERE id = ?', row.id);
    activityOrderDays.add(row.day_id);
    state.pushed += 1;
  }

  for (const dayId of activityOrderDays) {
    const day = await db.getFirstAsync<{ server_id: string; trip_server_id: string }>(
      `SELECT d.server_id, t.server_id AS trip_server_id
         FROM days d JOIN trips t ON t.id = d.trip_id WHERE d.id = ?`,
      dayId,
    );
    const ids = await db.getAllAsync<{ server_id: string }>(
      `SELECT server_id FROM activities
        WHERE day_id = ? AND deleted = 0 AND server_id IS NOT NULL ORDER BY position ASC`,
      dayId,
    );
    if (!day) continue;
    const pushed = await pushOrder(state, ids, (orderedIds) =>
      api.reorderActivities(day.trip_server_id, day.server_id, orderedIds),
    );
    if (pushed === 'deferred') {
      // The activities' full-row updates are idempotent, so marking them dirty is a safe way to
      // have the next sync send this day's order again.
      await db.runAsync(
        'UPDATE activities SET dirty = 1 WHERE day_id = ? AND deleted = 0 AND server_id IS NOT NULL',
        dayId,
      );
    }
  }

  // --- new expenses on existing trips
  const newExpenses = await db.getAllAsync<{
    id: string;
    trip_server_id: string;
    title: string | null;
    amount: number | null;
    currency: string | null;
    category: string | null;
    spent_at: string | null;
  }>(
    `SELECT e.id, t.server_id AS trip_server_id, e.title, e.amount, e.currency, e.category, e.spent_at
       FROM expenses e JOIN trips t ON t.id = e.trip_id
      WHERE e.server_id IS NULL AND e.deleted = 0 AND t.server_id IS NOT NULL`,
  );
  for (const row of newExpenses) {
    if (!row.title || !row.amount || row.amount <= 0) {
      // Not valid server-side; drop the dirty flag so it stops being retried every sync.
      await db.runAsync('UPDATE expenses SET dirty = 0 WHERE id = ?', row.id);
      continue;
    }
    const title = row.title;
    const amount = row.amount;
    const created = await attempt(
      state,
      () =>
        api.createExpense(row.trip_server_id, {
          title,
          amount,
          currency: row.currency,
          category: row.category,
          spentAt: row.spent_at,
          clientId: row.id,
        }),
      () => db.runAsync('DELETE FROM expenses WHERE id = ?', row.id),
    );
    if (!created) continue;
    await db.runAsync(
      'UPDATE expenses SET server_id = ?, dirty = 0 WHERE id = ?',
      created.value.id,
      row.id,
    );
    state.pushed += 1;
  }

  // --- edits to expenses the server already has
  const changedExpenses = await db.getAllAsync<{
    id: string;
    server_id: string;
    trip_server_id: string;
    title: string | null;
    amount: number | null;
    currency: string | null;
    category: string | null;
    spent_at: string | null;
    paid_by_member_id: string | null;
  }>(
    `SELECT e.id, e.server_id, t.server_id AS trip_server_id, e.title, e.amount, e.currency,
            e.category, e.spent_at, e.paid_by_member_id
       FROM expenses e JOIN trips t ON t.id = e.trip_id
      WHERE e.dirty = 1 AND e.deleted = 0 AND e.server_id IS NOT NULL AND t.server_id IS NOT NULL`,
  );
  for (const row of changedExpenses) {
    // paid_by_member_id holds a local member id; the server only understands its own. A member
    // that has not been pushed yet has no server id, so the field is omitted and set on a later
    // sync once the member exists server-side.
    const paidBy = row.paid_by_member_id
      ? (
          await db.getFirstAsync<{ server_id: string | null }>(
            'SELECT server_id FROM members WHERE id = ?',
            row.paid_by_member_id,
          )
        )?.server_id ?? null
      : null;

    const updated = await attempt(
      state,
      () =>
        api.updateExpense(row.trip_server_id, row.server_id, {
          title: row.title,
          amount: row.amount,
          currency: row.currency,
          category: row.category,
          spentAt: row.spent_at,
          paidByMemberId: paidBy,
        }),
      () => db.runAsync('UPDATE expenses SET dirty = 0 WHERE id = ?', row.id),
    );
    if (!updated) continue;
    await db.runAsync('UPDATE expenses SET dirty = 0 WHERE id = ?', row.id);
    state.pushed += 1;
  }

  // --- new members on existing trips
  const newMembers = await db.getAllAsync<{
    id: string;
    trip_server_id: string;
    name: string | null;
    email: string | null;
    role: string | null;
  }>(
    `SELECT m.id, t.server_id AS trip_server_id, m.name, m.email, m.role
       FROM members m JOIN trips t ON t.id = m.trip_id
      WHERE m.server_id IS NULL AND m.deleted = 0 AND m.dirty = 1 AND t.server_id IS NOT NULL`,
  );
  for (const row of newMembers) {
    const added = await attempt(
      state,
      () =>
        api.addMember(row.trip_server_id, {
          name: row.name,
          email: row.email,
          role: row.role,
          // The advance was already written locally as an advance expense that syncs on its own;
          // sending it here too would have the server record it a second time.
          advanceAmount: null,
        }),
      () => db.runAsync('DELETE FROM members WHERE id = ?', row.id),
    );
    if (!added) continue;

    const serverId = await findCreatedMember(row, added.value.members ?? []);
    await db.runAsync(
      'UPDATE members SET server_id = ?, dirty = 0 WHERE id = ?',
      serverId,
      row.id,
    );
    state.pushed += 1;
  }

  // --- member edits
  //
  // The backend exposes no update-member endpoint, so an edit to a member the server already knows
  // cannot be pushed. The flag is cleared so it stops being retried; the next pull restores the
  // server's version. Guest members — the ones created on this device — are unaffected, because
  // they are still being created above with their edited values.
  await db.runAsync(
    'UPDATE members SET dirty = 0 WHERE dirty = 1 AND deleted = 0 AND server_id IS NOT NULL',
  );

  // --- packing items
  const newPacking = await db.getAllAsync<{
    id: string;
    trip_server_id: string;
    name: string;
    category: string | null;
    quantity: number;
    packed: number;
  }>(
    `SELECT p.id, t.server_id AS trip_server_id, p.name, p.category, p.quantity, p.packed
       FROM packing_items p JOIN trips t ON t.id = p.trip_id
      WHERE p.server_id IS NULL AND p.deleted = 0 AND t.server_id IS NOT NULL`,
  );
  for (const row of newPacking) {
    const created = await attempt(
      state,
      () =>
        api.createPacking(row.trip_server_id, {
          name: row.name,
          category: row.category,
          quantity: row.quantity,
        }),
      () => db.runAsync('DELETE FROM packing_items WHERE id = ?', row.id),
    );
    if (!created) continue;
    // Create does not carry the packed flag, so an item ticked off before its first sync stays
    // dirty and the edit pass just below sends the flag. The server id is saved first, so a failed
    // follow-up never re-creates the item.
    await db.runAsync(
      'UPDATE packing_items SET server_id = ?, dirty = ? WHERE id = ?',
      created.value.id,
      row.packed === 1 ? 1 : 0,
      row.id,
    );
    state.pushed += 1;
  }

  const changedPacking = await db.getAllAsync<{
    id: string;
    server_id: string;
    trip_server_id: string;
    name: string;
    category: string | null;
    packed: number;
    quantity: number;
  }>(
    `SELECT p.id, p.server_id, t.server_id AS trip_server_id, p.name, p.category, p.packed, p.quantity
       FROM packing_items p JOIN trips t ON t.id = p.trip_id
      WHERE p.dirty = 1 AND p.deleted = 0 AND p.server_id IS NOT NULL AND t.server_id IS NOT NULL`,
  );
  for (const row of changedPacking) {
    const updated = await attempt(
      state,
      () =>
        api.updatePacking(row.trip_server_id, row.server_id, {
          name: row.name,
          category: row.category,
          packed: row.packed === 1,
          quantity: row.quantity,
        }),
      () => db.runAsync('UPDATE packing_items SET dirty = 0 WHERE id = ?', row.id),
    );
    if (!updated) continue;
    await db.runAsync('UPDATE packing_items SET dirty = 0 WHERE id = ?', row.id);
    state.pushed += 1;
  }

  // --- notes
  const newNotes = await db.getAllAsync<{
    id: string;
    trip_server_id: string;
    title: string | null;
    content: string | null;
  }>(
    `SELECT n.id, t.server_id AS trip_server_id, n.title, n.content
       FROM notes n JOIN trips t ON t.id = n.trip_id
      WHERE n.server_id IS NULL AND n.deleted = 0 AND t.server_id IS NOT NULL`,
  );
  for (const row of newNotes) {
    const created = await attempt(
      state,
      () =>
        api.createNote(row.trip_server_id, {
          title: row.title ?? '',
          content: row.content ?? '',
        }),
      () => db.runAsync('DELETE FROM notes WHERE id = ?', row.id),
    );
    if (!created) continue;
    await db.runAsync(
      'UPDATE notes SET server_id = ?, dirty = 0 WHERE id = ?',
      created.value.id,
      row.id,
    );
    state.pushed += 1;
  }

  const changedNotes = await db.getAllAsync<{
    id: string;
    server_id: string;
    trip_server_id: string;
    title: string | null;
    content: string | null;
  }>(
    `SELECT n.id, n.server_id, t.server_id AS trip_server_id, n.title, n.content
       FROM notes n JOIN trips t ON t.id = n.trip_id
      WHERE n.dirty = 1 AND n.deleted = 0 AND n.server_id IS NOT NULL AND t.server_id IS NOT NULL`,
  );
  for (const row of changedNotes) {
    const updated = await attempt(
      state,
      () =>
        api.updateNote(row.trip_server_id, row.server_id, {
          title: row.title,
          content: row.content,
        }),
      () => db.runAsync('UPDATE notes SET dirty = 0 WHERE id = ?', row.id),
    );
    if (!updated) continue;
    await db.runAsync('UPDATE notes SET dirty = 0 WHERE id = ?', row.id);
    state.pushed += 1;
  }

  // --- trip field edits
  const dirtyTrips = await db.getAllAsync<{
    id: string;
    server_id: string;
    title: string;
    destination: string | null;
    description: string | null;
    start_date: string | null;
    end_date: string | null;
    base_currency: string | null;
    budget_limit: number | null;
    status: string | null;
  }>(
    `SELECT id, server_id, title, destination, description, start_date, end_date,
            base_currency, budget_limit, status
       FROM trips WHERE dirty = 1 AND deleted = 0 AND server_id IS NOT NULL`,
  );
  for (const row of dirtyTrips) {
    // A refusal clears the flag, so the pull that follows restores the server's trip — for an
    // owner who reopened a locked trip offline, its locked status.
    const settle = () => db.runAsync('UPDATE trips SET dirty = 0 WHERE id = ?', row.id);

    // Null means "leave unchanged" to this endpoint, so a cleared field is sent as its explicit
    // empty value: "" resets the destination to "Somewhere", "" clears the description, and a
    // budget of 0 clears the limit.
    const fields = await attempt(
      state,
      () =>
        api.updateTrip(row.server_id, {
          title: row.title,
          destination: row.destination ?? '',
          description: row.description ?? '',
          startDate: row.start_date,
          endDate: row.end_date,
          baseCurrency: row.base_currency,
          budgetLimit: row.budget_limit ?? 0,
        }),
      settle,
    );
    if (!fields) continue;

    // Status lives behind its own endpoint, and it must go second: FINISHED and CANCELLED lock the
    // trip server-side, after which the field update above would be rejected.
    if (row.status) {
      const status = row.status;
      const changed = await attempt(
        state,
        () =>
          api.updateTripStatus(row.server_id, {
            status,
            startDate: row.start_date,
            endDate: row.end_date,
          }),
        settle,
      );
      if (!changed) continue;
    }
    await settle();
    state.pushed += 1;
  }
}

/**
 * Sends the device's order for one trip's days or one day's activities: every row the server
 * knows, in local position order.
 *
 * Returns 'deferred' when the server had a temporary problem, so the caller can arrange a retry. A
 * refusal is dropped like any other change; the pull then restores the server's order.
 */
async function pushOrder(
  state: PushState,
  rows: { server_id: string }[],
  send: (orderedIds: string[]) => Promise<unknown>,
): Promise<'done' | 'deferred'> {
  // One row has only one possible order.
  if (rows.length < 2) return 'done';
  let refused = false;
  const sent = await attempt(
    state,
    () => send(rows.map((r) => r.server_id)),
    async () => {
      refused = true;
    },
  );
  return sent || refused ? 'done' : 'deferred';
}

/**
 * Picks the server id of the member `addMember` just created.
 *
 * The endpoint returns the whole trip rather than the new member and takes no idempotency key, so
 * the member has to be recognised. Members whose server id this device already holds are ruled out
 * first — otherwise a second guest with the same name would be matched to the first one's id —
 * and the rest are matched on email (lower-cased by the server) or, for a guest without one, on
 * the trimmed name. Of several candidates the last, most recently added, wins.
 */
async function findCreatedMember(
  row: { name: string | null; email: string | null },
  members: { id: string; name?: string | null; email?: string | null }[],
): Promise<string | null> {
  const db = await getDatabase();
  const known = new Set(
    (
      await db.getAllAsync<{ server_id: string }>(
        'SELECT server_id FROM members WHERE server_id IS NOT NULL',
      )
    ).map((m) => m.server_id),
  );
  const fresh = members.filter((m) => !known.has(m.id));

  const email = row.email?.trim().toLowerCase() || null;
  const name = row.name?.trim() || null;
  const candidates = email
    ? fresh.filter((m) => (m.email ?? '').trim().toLowerCase() === email)
    : fresh.filter((m) => !m.email && (m.name ?? '').trim() === name);

  const match = candidates[candidates.length - 1] ?? (fresh.length === 1 ? fresh[0] : undefined);
  return match?.id ?? null;
}

// ---------------------------------------------------------------------------- pull

/** Replaces local copies of server-known trips, leaving anything still dirty untouched. */
async function pullFromServer(): Promise<number> {
  const db = await getDatabase();
  const summaries = await api.listTrips();
  const serverTripIds = new Set(summaries.map((t) => t.id));

  // Drop trips that vanished server-side (deleted on another device). Guest trips — server_id
  // NULL — are not on the server by definition and must survive this.
  const localSynced = await db.getAllAsync<{ id: string; server_id: string }>(
    'SELECT id, server_id FROM trips WHERE server_id IS NOT NULL AND deleted = 0',
  );
  for (const row of localSynced) {
    if (!serverTripIds.has(row.server_id)) {
      await db.runAsync('DELETE FROM trips WHERE id = ?', row.id);
    }
  }

  let pulled = 0;
  for (const summary of summaries) {
    const detail = await api.getTrip(summary.id);
    await upsertServerTrip(detail);
    pulled += 1;
  }
  return pulled;
}

async function upsertServerTrip(detail: TripDetail): Promise<void> {
  const db = await getDatabase();

  const existing = await db.getFirstAsync<{ id: string; dirty: number }>(
    'SELECT id, dirty FROM trips WHERE server_id = ?',
    detail.id,
  );

  // A trip with unpushed local changes is left entirely alone; the next push resolves it.
  if (existing?.dirty === 1) return;

  const localTripId = existing?.id ?? detail.id;

  await db.withExclusiveTransactionAsync(async (tx) => {
    await tx.runAsync(
      `INSERT INTO trips (id, server_id, title, destination, description, cover_url, start_date,
                          end_date, base_currency, budget_limit, role, status, locked, dirty, deleted, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?)
       ON CONFLICT(id) DO UPDATE SET
         server_id = excluded.server_id,
         title = excluded.title,
         destination = excluded.destination,
         description = excluded.description,
         cover_url = excluded.cover_url,
         start_date = excluded.start_date,
         end_date = excluded.end_date,
         base_currency = excluded.base_currency,
         budget_limit = excluded.budget_limit,
         role = excluded.role,
         status = excluded.status,
         locked = excluded.locked,
         dirty = 0,
         deleted = 0,
         updated_at = excluded.updated_at`,
      localTripId,
      detail.id,
      detail.title ?? 'Untitled trip',
      detail.destination ?? null,
      detail.description ?? null,
      detail.coverUrl ?? null,
      detail.startDate ?? null,
      detail.endDate ?? null,
      detail.baseCurrency ?? null,
      detail.budgetLimit ?? null,
      detail.role ?? 'VIEWER',
      detail.status ?? null,
      detail.locked ? 1 : 0,
      now(),
    );

    // Children are replaced wholesale. Only clean rows are removed, so a day or activity created
    // offline is not wiped out by a pull that happens before it has been pushed.
    await tx.runAsync(
      `DELETE FROM activities WHERE dirty = 0 AND day_id IN (
         SELECT id FROM days WHERE trip_id = ?)`,
      localTripId,
    );
    await tx.runAsync('DELETE FROM days WHERE trip_id = ? AND dirty = 0', localTripId);
    await tx.runAsync('DELETE FROM expenses WHERE trip_id = ? AND dirty = 0', localTripId);
    await tx.runAsync('DELETE FROM packing_items WHERE trip_id = ? AND dirty = 0', localTripId);
    await tx.runAsync('DELETE FROM notes WHERE trip_id = ? AND dirty = 0', localTripId);
    // Members used to be replaced wholesale. Since v2 they can be created on the device, so a
    // member still waiting to be pushed has to survive the pull like every other dirty row.
    await tx.runAsync('DELETE FROM members WHERE trip_id = ? AND dirty = 0', localTripId);

    for (const day of detail.days ?? []) {
      await tx.runAsync(
        `INSERT OR REPLACE INTO days (id, server_id, trip_id, date, title, position, dirty, deleted, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 0, 0, ?)`,
        day.id,
        day.id,
        localTripId,
        day.date ?? null,
        day.title ?? null,
        day.position ?? 0,
        now(),
      );

      for (const activity of day.activities ?? []) {
        await tx.runAsync(
          `INSERT OR REPLACE INTO activities (id, server_id, day_id, title, category, time, notes,
                                              address, lat, lng, cost, position, dirty, deleted, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?)`,
          activity.id,
          activity.id,
          day.id,
          activity.title ?? 'Untitled',
          activity.category ?? null,
          activity.time ?? null,
          activity.notes ?? null,
          activity.address ?? null,
          activity.lat ?? null,
          activity.lng ?? null,
          activity.cost ?? null,
          activity.position ?? 0,
          now(),
        );
      }
    }

    for (const expense of detail.expenses ?? []) {
      await tx.runAsync(
        `INSERT OR REPLACE INTO expenses (id, server_id, trip_id, title, amount, currency, category,
                                          spent_at, advance, paid_by_member_id, paid_by_name,
                                          dirty, deleted, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?)`,
        expense.id,
        expense.id,
        localTripId,
        expense.title ?? null,
        expense.amount ?? null,
        expense.currency ?? null,
        expense.category ?? null,
        expense.spentAt ?? null,
        expense.advance ? 1 : 0,
        expense.paidByMemberId ?? null,
        expense.paidByName ?? null,
        now(),
      );
    }

    for (const member of detail.members ?? []) {
      await tx.runAsync(
        `INSERT OR REPLACE INTO members (id, server_id, trip_id, name, email, role, registered,
                                         advance_amount, dirty, deleted, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, NULL, 0, 0, ?)`,
        member.id,
        member.id,
        localTripId,
        member.name ?? null,
        member.email ?? null,
        member.role ?? null,
        member.registered ? 1 : 0,
        now(),
      );
    }

    for (const item of detail.packingItems ?? []) {
      await tx.runAsync(
        `INSERT OR REPLACE INTO packing_items (id, server_id, trip_id, name, category, packed,
                                               quantity, position, dirty, deleted, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?)`,
        item.id,
        item.id,
        localTripId,
        item.name ?? 'Item',
        item.category ?? null,
        item.packed ? 1 : 0,
        item.quantity ?? 1,
        0,
        now(),
      );
    }

    for (const note of detail.notes ?? []) {
      await tx.runAsync(
        `INSERT OR REPLACE INTO notes (id, server_id, trip_id, title, content, dirty, deleted, updated_at)
         VALUES (?, ?, ?, ?, ?, 0, 0, ?)`,
        note.id,
        note.id,
        localTripId,
        note.title ?? null,
        note.content ?? null,
        note.updatedAt ?? now(),
      );
    }
  });
}
