import * as Crypto from 'expo-crypto';

import { nowLocalDateTime } from '../util/format';
import { getDatabase } from './database';
import type {
  LocalActivity,
  LocalDay,
  LocalExpense,
  LocalMember,
  LocalNote,
  LocalPackingItem,
  LocalTrip,
  LocalTripDetail,
  TripStatus,
} from './models';

const now = () => new Date().toISOString();
const newId = () => Crypto.randomUUID();

/** SQLite has no boolean type; 0/1 integers are converted at this boundary and nowhere else. */
const bool = (value: number | null | undefined) => value === 1;

type TripRow = {
  id: string;
  server_id: string | null;
  title: string;
  destination: string | null;
  description: string | null;
  cover_url: string | null;
  start_date: string | null;
  end_date: string | null;
  base_currency: string | null;
  budget_limit: number | null;
  role: string;
  status: string | null;
  locked: number;
  dirty: number;
  deleted: number;
  updated_at: string;
};

type DayRow = {
  id: string;
  server_id: string | null;
  trip_id: string;
  date: string | null;
  title: string | null;
  position: number;
};

type ActivityRow = {
  id: string;
  server_id: string | null;
  day_id: string;
  title: string;
  category: string | null;
  time: string | null;
  notes: string | null;
  address: string | null;
  lat: number | null;
  lng: number | null;
  cost: number | null;
  position: number;
};

type ExpenseRow = {
  id: string;
  server_id: string | null;
  trip_id: string;
  title: string | null;
  amount: number | null;
  currency: string | null;
  category: string | null;
  spent_at: string | null;
  advance: number;
  paid_by_member_id: string | null;
  paid_by_name: string | null;
};

type MemberRow = {
  id: string;
  server_id: string | null;
  trip_id: string;
  name: string | null;
  email: string | null;
  role: string | null;
  registered: number;
  advance_amount: number | null;
  dirty: number;
};

type PackingRow = {
  id: string;
  server_id: string | null;
  trip_id: string;
  name: string;
  category: string | null;
  packed: number;
  quantity: number;
  position: number;
};

type NoteRow = {
  id: string;
  server_id: string | null;
  trip_id: string;
  title: string | null;
  content: string | null;
  updated_at: string;
};

const toTrip = (row: TripRow): LocalTrip => ({
  id: row.id,
  serverId: row.server_id,
  title: row.title,
  destination: row.destination,
  description: row.description,
  coverUrl: row.cover_url,
  startDate: row.start_date,
  endDate: row.end_date,
  baseCurrency: row.base_currency,
  budgetLimit: row.budget_limit,
  role: row.role,
  status: row.status,
  locked: bool(row.locked),
  dirty: bool(row.dirty),
  updatedAt: row.updated_at,
});

const toDay = (row: DayRow, activities: LocalActivity[]): LocalDay => ({
  id: row.id,
  serverId: row.server_id,
  tripId: row.trip_id,
  date: row.date,
  title: row.title,
  position: row.position,
  activities,
});

const toActivity = (row: ActivityRow): LocalActivity => ({
  id: row.id,
  serverId: row.server_id,
  dayId: row.day_id,
  title: row.title,
  category: row.category,
  time: row.time,
  notes: row.notes,
  address: row.address,
  lat: row.lat,
  lng: row.lng,
  cost: row.cost,
  position: row.position,
});

const toExpense = (row: ExpenseRow): LocalExpense => ({
  id: row.id,
  serverId: row.server_id,
  tripId: row.trip_id,
  title: row.title,
  amount: row.amount,
  currency: row.currency,
  category: row.category,
  spentAt: row.spent_at,
  advance: bool(row.advance),
  paidByMemberId: row.paid_by_member_id,
  paidByName: row.paid_by_name,
});

const toMember = (row: MemberRow): LocalMember => ({
  id: row.id,
  serverId: row.server_id,
  tripId: row.trip_id,
  name: row.name,
  email: row.email,
  role: row.role,
  registered: bool(row.registered),
  advanceAmount: row.advance_amount,
  dirty: bool(row.dirty),
});

const toPackingItem = (row: PackingRow): LocalPackingItem => ({
  id: row.id,
  serverId: row.server_id,
  tripId: row.trip_id,
  name: row.name,
  category: row.category,
  packed: bool(row.packed),
  quantity: row.quantity,
  position: row.position,
});

const toNote = (row: NoteRow): LocalNote => ({
  id: row.id,
  serverId: row.server_id,
  tripId: row.trip_id,
  title: row.title,
  content: row.content,
  updatedAt: row.updated_at,
});

// ---------------------------------------------------------------------------- reads

export async function listTrips(): Promise<LocalTrip[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<TripRow>(
    'SELECT * FROM trips WHERE deleted = 0 ORDER BY COALESCE(start_date, updated_at) DESC',
  );
  return rows.map(toTrip);
}

export async function getTripDetail(tripId: string): Promise<LocalTripDetail | null> {
  const db = await getDatabase();

  const tripRow = await db.getFirstAsync<TripRow>(
    'SELECT * FROM trips WHERE id = ? AND deleted = 0',
    tripId,
  );
  if (!tripRow) return null;

  const dayRows = await db.getAllAsync<DayRow>(
    'SELECT * FROM days WHERE trip_id = ? AND deleted = 0 ORDER BY position ASC',
    tripId,
  );
  const activityRows = await db.getAllAsync<ActivityRow>(
    `SELECT a.* FROM activities a
       JOIN days d ON d.id = a.day_id
      WHERE d.trip_id = ? AND a.deleted = 0 AND d.deleted = 0
      ORDER BY a.position ASC`,
    tripId,
  );
  const expenseRows = await db.getAllAsync<ExpenseRow>(
    'SELECT * FROM expenses WHERE trip_id = ? AND deleted = 0 ORDER BY spent_at DESC',
    tripId,
  );
  const memberRows = await db.getAllAsync<MemberRow>(
    'SELECT * FROM members WHERE trip_id = ? AND deleted = 0',
    tripId,
  );
  const packingRows = await db.getAllAsync<PackingRow>(
    'SELECT * FROM packing_items WHERE trip_id = ? AND deleted = 0 ORDER BY position ASC',
    tripId,
  );
  const noteRows = await db.getAllAsync<NoteRow>(
    'SELECT * FROM notes WHERE trip_id = ? AND deleted = 0 ORDER BY updated_at DESC',
    tripId,
  );

  const activitiesByDay = new Map<string, LocalActivity[]>();
  for (const row of activityRows) {
    const list = activitiesByDay.get(row.day_id) ?? [];
    list.push(toActivity(row));
    activitiesByDay.set(row.day_id, list);
  }

  return {
    ...toTrip(tripRow),
    days: dayRows.map((row) => toDay(row, activitiesByDay.get(row.id) ?? [])),
    expenses: expenseRows.map(toExpense),
    members: memberRows.map(toMember),
    packingItems: packingRows.map(toPackingItem),
    notes: noteRows.map(toNote),
  };
}

/** Number of local changes not yet accepted by the server; drives the sync badge. */
export async function countPendingChanges(): Promise<number> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ total: number }>(`
    SELECT
      (SELECT COUNT(*) FROM trips         WHERE dirty = 1)
    + (SELECT COUNT(*) FROM days          WHERE dirty = 1)
    + (SELECT COUNT(*) FROM activities    WHERE dirty = 1)
    + (SELECT COUNT(*) FROM expenses      WHERE dirty = 1)
    + (SELECT COUNT(*) FROM packing_items WHERE dirty = 1)
    + (SELECT COUNT(*) FROM notes         WHERE dirty = 1)
    + (SELECT COUNT(*) FROM members       WHERE dirty = 1) AS total
  `);
  return row?.total ?? 0;
}

// ---------------------------------------------------------------------------- ownership

const OWNER_KEY = 'owner_user_id';

/** The account the local rows belong to, or null while the data is guest-owned. */
export async function getDataOwner(): Promise<string | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ value: string | null }>(
    'SELECT value FROM meta WHERE key = ?',
    OWNER_KEY,
  );
  return row?.value ?? null;
}

export async function setDataOwner(userId: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    'INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    OWNER_KEY,
    userId,
  );
}

// ---------------------------------------------------------------------------- writes
//
// Every write marks the row dirty and stamps updated_at. Nothing here touches the network: the
// sync engine picks dirty rows up later, which is what makes an offline edit indistinguishable
// from an online one at the call site.

export async function createTrip(input: {
  title: string;
  destination?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  baseCurrency?: string | null;
  budgetLimit?: number | null;
}): Promise<string> {
  const db = await getDatabase();
  const id = newId();
  await db.runAsync(
    `INSERT INTO trips (id, title, destination, start_date, end_date, base_currency, budget_limit,
                        role, dirty, deleted, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'OWNER', 1, 0, ?)`,
    id,
    input.title,
    input.destination ?? null,
    input.startDate ?? null,
    input.endDate ?? null,
    input.baseCurrency ?? null,
    input.budgetLimit ?? null,
    now(),
  );
  return id;
}

/**
 * Applies a partial edit to a trip.
 *
 * Only the keys actually present in `changes` are written, so passing `{ destination: null }`
 * clears the destination while omitting the key leaves it alone. That distinction matters for an
 * edit form: the earlier COALESCE-based version could set a field but never empty one.
 */
export async function updateTrip(
  tripId: string,
  changes: {
    title?: string;
    destination?: string | null;
    description?: string | null;
    startDate?: string | null;
    endDate?: string | null;
    baseCurrency?: string | null;
    budgetLimit?: number | null;
  },
): Promise<void> {
  const columns: Record<string, string> = {
    title: 'title',
    destination: 'destination',
    description: 'description',
    startDate: 'start_date',
    endDate: 'end_date',
    baseCurrency: 'base_currency',
    budgetLimit: 'budget_limit',
  };

  const assignments: string[] = [];
  const values: (string | number | null)[] = [];
  for (const [key, column] of Object.entries(columns)) {
    if (!(key in changes)) continue;
    assignments.push(`${column} = ?`);
    values.push((changes as Record<string, string | number | null | undefined>)[key] ?? null);
  }
  if (assignments.length === 0) return;

  const db = await getDatabase();
  await db.runAsync(
    `UPDATE trips SET ${assignments.join(', ')}, dirty = 1, updated_at = ? WHERE id = ?`,
    ...values,
    now(),
    tripId,
  );
}

/**
 * Moves a trip through its lifecycle. FINISHED and CANCELLED lock the trip the same way the web
 * app does, so the itinerary and budget become read-only without anything being deleted.
 */
export async function setTripStatus(tripId: string, status: TripStatus): Promise<void> {
  const db = await getDatabase();
  const locked = status === 'FINISHED' || status === 'CANCELLED';
  await db.runAsync(
    'UPDATE trips SET status = ?, locked = ?, dirty = 1, updated_at = ? WHERE id = ?',
    status,
    locked ? 1 : 0,
    now(),
    tripId,
  );
}

/**
 * Copies a trip, its days, and its activities into a fresh guest trip.
 *
 * Expenses are deliberately not copied: they record what was actually spent on the original trip,
 * and carrying them over would make the new trip's budget wrong from the first screen. The packing
 * list is copied, unpacked, because that is the part worth reusing.
 */
export async function duplicateTrip(tripId: string, title: string): Promise<string | null> {
  const db = await getDatabase();
  const source = await db.getFirstAsync<TripRow>(
    'SELECT * FROM trips WHERE id = ? AND deleted = 0',
    tripId,
  );
  if (!source) return null;

  const newTripId = newId();
  const timestamp = now();

  await db.withExclusiveTransactionAsync(async (tx) => {
    await tx.runAsync(
      `INSERT INTO trips (id, title, destination, description, start_date, end_date, base_currency,
                          budget_limit, role, dirty, deleted, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'OWNER', 1, 0, ?)`,
      newTripId,
      title,
      source.destination,
      source.description,
      source.start_date,
      source.end_date,
      source.base_currency,
      source.budget_limit,
      timestamp,
    );

    const days = await tx.getAllAsync<DayRow>(
      'SELECT * FROM days WHERE trip_id = ? AND deleted = 0 ORDER BY position ASC',
      tripId,
    );
    for (const day of days) {
      const newDayId = newId();
      await tx.runAsync(
        `INSERT INTO days (id, trip_id, date, title, position, dirty, deleted, updated_at)
         VALUES (?, ?, ?, ?, ?, 1, 0, ?)`,
        newDayId,
        newTripId,
        day.date,
        day.title,
        day.position,
        timestamp,
      );

      const activities = await tx.getAllAsync<ActivityRow>(
        'SELECT * FROM activities WHERE day_id = ? AND deleted = 0 ORDER BY position ASC',
        day.id,
      );
      for (const activity of activities) {
        await tx.runAsync(
          `INSERT INTO activities (id, day_id, title, category, time, notes, address, lat, lng,
                                   cost, position, dirty, deleted, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, ?)`,
          newId(),
          newDayId,
          activity.title,
          activity.category,
          activity.time,
          activity.notes,
          activity.address,
          activity.lat,
          activity.lng,
          activity.cost,
          activity.position,
          timestamp,
        );
      }
    }

    const packing = await tx.getAllAsync<PackingRow>(
      'SELECT * FROM packing_items WHERE trip_id = ? AND deleted = 0 ORDER BY position ASC',
      tripId,
    );
    for (const item of packing) {
      await tx.runAsync(
        `INSERT INTO packing_items (id, trip_id, name, category, packed, quantity, position,
                                    dirty, deleted, updated_at)
         VALUES (?, ?, ?, ?, 0, ?, ?, 1, 0, ?)`,
        newId(),
        newTripId,
        item.name,
        item.category,
        item.quantity,
        item.position,
        timestamp,
      );
    }
  });

  return newTripId;
}

/**
 * Deletes a trip. A trip that never reached the server can go immediately; one the server knows
 * about becomes a tombstone until the delete is pushed.
 */
export async function deleteTrip(tripId: string): Promise<void> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ server_id: string | null }>(
    'SELECT server_id FROM trips WHERE id = ?',
    tripId,
  );
  if (!row) return;

  if (row.server_id) {
    await db.runAsync(
      'UPDATE trips SET deleted = 1, dirty = 1, updated_at = ? WHERE id = ?',
      now(),
      tripId,
    );
  } else {
    await db.runAsync('DELETE FROM trips WHERE id = ?', tripId);
  }
}

export async function addDay(
  tripId: string,
  date: string | null,
  title: string | null,
): Promise<string> {
  const db = await getDatabase();
  const id = newId();
  const row = await db.getFirstAsync<{ next: number }>(
    'SELECT COALESCE(MAX(position) + 1, 0) AS next FROM days WHERE trip_id = ? AND deleted = 0',
    tripId,
  );
  await db.runAsync(
    `INSERT INTO days (id, trip_id, date, title, position, dirty, deleted, updated_at)
     VALUES (?, ?, ?, ?, ?, 1, 0, ?)`,
    id,
    tripId,
    date,
    title,
    row?.next ?? 0,
    now(),
  );
  return id;
}

export async function deleteDay(dayId: string): Promise<void> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ server_id: string | null }>(
    'SELECT server_id FROM days WHERE id = ?',
    dayId,
  );
  if (!row) return;

  if (row.server_id) {
    await db.runAsync('UPDATE days SET deleted = 1, dirty = 1, updated_at = ? WHERE id = ?', now(), dayId);
    // The server cascades the delete, so local children go with it rather than lingering as
    // tombstones that would each try to push a delete for an already-removed row.
    await db.runAsync('DELETE FROM activities WHERE day_id = ?', dayId);
  } else {
    await db.runAsync('DELETE FROM days WHERE id = ?', dayId);
  }
}

export async function addActivity(
  dayId: string,
  input: { title: string; time?: string | null; cost?: number | null; notes?: string | null },
): Promise<string> {
  const db = await getDatabase();
  const id = newId();
  const row = await db.getFirstAsync<{ next: number }>(
    'SELECT COALESCE(MAX(position) + 1, 0) AS next FROM activities WHERE day_id = ? AND deleted = 0',
    dayId,
  );
  await db.runAsync(
    `INSERT INTO activities (id, day_id, title, time, cost, notes, position, dirty, deleted, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1, 0, ?)`,
    id,
    dayId,
    input.title,
    input.time ?? null,
    input.cost ?? null,
    input.notes ?? null,
    row?.next ?? 0,
    now(),
  );
  return id;
}

/**
 * Reorders one activity within its day by swapping positions with its neighbour, then renumbering
 * so positions stay a dense 0..n-1 sequence.
 */
export async function moveActivity(activityId: string, direction: -1 | 1): Promise<void> {
  const db = await getDatabase();
  const activity = await db.getFirstAsync<{ day_id: string; position: number }>(
    'SELECT day_id, position FROM activities WHERE id = ? AND deleted = 0',
    activityId,
  );
  if (!activity) return;

  const siblings = await db.getAllAsync<{ id: string }>(
    'SELECT id FROM activities WHERE day_id = ? AND deleted = 0 ORDER BY position ASC',
    activity.day_id,
  );
  const index = siblings.findIndex((s) => s.id === activityId);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= siblings.length) return;

  const reordered = [...siblings];
  [reordered[index], reordered[target]] = [reordered[target], reordered[index]];

  const timestamp = now();
  await db.withTransactionAsync(async () => {
    for (let position = 0; position < reordered.length; position += 1) {
      await db.runAsync(
        'UPDATE activities SET position = ?, dirty = 1, updated_at = ? WHERE id = ?',
        position,
        timestamp,
        reordered[position].id,
      );
    }
  });
}

export async function deleteActivity(activityId: string): Promise<void> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ server_id: string | null }>(
    'SELECT server_id FROM activities WHERE id = ?',
    activityId,
  );
  if (!row) return;

  if (row.server_id) {
    await db.runAsync(
      'UPDATE activities SET deleted = 1, dirty = 1, updated_at = ? WHERE id = ?',
      now(),
      activityId,
    );
  } else {
    await db.runAsync('DELETE FROM activities WHERE id = ?', activityId);
  }
}

export async function addExpense(
  tripId: string,
  input: {
    title: string;
    amount: number;
    currency?: string | null;
    category?: string | null;
    spentAt: string;
    paidByMemberId?: string | null;
    paidByName?: string | null;
  },
): Promise<string> {
  const db = await getDatabase();
  const id = newId();
  await db.runAsync(
    `INSERT INTO expenses (id, trip_id, title, amount, currency, category, spent_at,
                           advance, paid_by_member_id, paid_by_name, dirty, deleted, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, 1, 0, ?)`,
    id,
    tripId,
    input.title,
    input.amount,
    input.currency ?? null,
    input.category ?? null,
    input.spentAt,
    input.paidByMemberId ?? null,
    input.paidByName ?? null,
    now(),
  );
  return id;
}

export async function deleteExpense(expenseId: string): Promise<void> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ server_id: string | null }>(
    'SELECT server_id FROM expenses WHERE id = ?',
    expenseId,
  );
  if (!row) return;

  if (row.server_id) {
    await db.runAsync(
      'UPDATE expenses SET deleted = 1, dirty = 1, updated_at = ? WHERE id = ?',
      now(),
      expenseId,
    );
  } else {
    await db.runAsync('DELETE FROM expenses WHERE id = ?', expenseId);
  }
}

/**
 * Marks a row as deleted, or removes it outright when the server never saw it.
 *
 * Every table below needs the same two-branch tombstone logic, so it lives here once rather than
 * being repeated per entity. `table` is a literal from the call sites in this module, never user
 * input, so interpolating it into the statement is safe.
 */
async function softDelete(table: string, id: string): Promise<void> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ server_id: string | null }>(
    `SELECT server_id FROM ${table} WHERE id = ?`,
    id,
  );
  if (!row) return;

  if (row.server_id) {
    await db.runAsync(
      `UPDATE ${table} SET deleted = 1, dirty = 1, updated_at = ? WHERE id = ?`,
      now(),
      id,
    );
  } else {
    await db.runAsync(`DELETE FROM ${table} WHERE id = ?`, id);
  }
}

// ---------------------------------------------------------------------------- days

export async function updateDay(
  dayId: string,
  changes: { date?: string | null; title?: string | null },
): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    'UPDATE days SET date = ?, title = ?, dirty = 1, updated_at = ? WHERE id = ?',
    changes.date ?? null,
    changes.title ?? null,
    now(),
    dayId,
  );
}

/** Swaps a day with its neighbour and renumbers, the same dense-position scheme activities use. */
export async function moveDay(dayId: string, direction: -1 | 1): Promise<void> {
  const db = await getDatabase();
  const day = await db.getFirstAsync<{ trip_id: string }>(
    'SELECT trip_id FROM days WHERE id = ? AND deleted = 0',
    dayId,
  );
  if (!day) return;

  const siblings = await db.getAllAsync<{ id: string }>(
    'SELECT id FROM days WHERE trip_id = ? AND deleted = 0 ORDER BY position ASC',
    day.trip_id,
  );
  const index = siblings.findIndex((s) => s.id === dayId);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= siblings.length) return;

  const reordered = [...siblings];
  [reordered[index], reordered[target]] = [reordered[target], reordered[index]];

  const timestamp = now();
  await db.withTransactionAsync(async () => {
    for (let position = 0; position < reordered.length; position += 1) {
      await db.runAsync(
        'UPDATE days SET position = ?, dirty = 1, updated_at = ? WHERE id = ?',
        position,
        timestamp,
        reordered[position].id,
      );
    }
  });
}

/**
 * Fills the itinerary with one day per date between the trip's start and end, skipping dates that
 * already have a day. Building a two-week trip a day at a time is the tedious part of planning.
 */
export async function generateDays(tripId: string): Promise<number> {
  const db = await getDatabase();
  const trip = await db.getFirstAsync<{ start_date: string | null; end_date: string | null }>(
    'SELECT start_date, end_date FROM trips WHERE id = ? AND deleted = 0',
    tripId,
  );
  if (!trip?.start_date || !trip?.end_date) return 0;

  const existing = await db.getAllAsync<{ date: string | null }>(
    'SELECT date FROM days WHERE trip_id = ? AND deleted = 0',
    tripId,
  );
  const taken = new Set(existing.map((d) => d.date).filter(Boolean));

  const start = new Date(`${trip.start_date}T00:00:00`);
  const end = new Date(`${trip.end_date}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return 0;

  // A month of days is already more than anyone plans day-by-day; the cap stops a typo in the end
  // date from inserting thousands of rows.
  const MAX_DAYS = 60;
  const dates: string[] = [];
  for (const cursor = new Date(start); cursor <= end && dates.length < MAX_DAYS; cursor.setDate(cursor.getDate() + 1)) {
    const iso = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(
      cursor.getDate(),
    ).padStart(2, '0')}`;
    if (!taken.has(iso)) dates.push(iso);
  }
  if (dates.length === 0) return 0;

  const row = await db.getFirstAsync<{ next: number }>(
    'SELECT COALESCE(MAX(position) + 1, 0) AS next FROM days WHERE trip_id = ? AND deleted = 0',
    tripId,
  );
  let position = row?.next ?? 0;
  const timestamp = now();

  await db.withTransactionAsync(async () => {
    for (const date of dates) {
      await db.runAsync(
        `INSERT INTO days (id, trip_id, date, title, position, dirty, deleted, updated_at)
         VALUES (?, ?, ?, NULL, ?, 1, 0, ?)`,
        newId(),
        tripId,
        date,
        position,
        timestamp,
      );
      position += 1;
    }
  });

  return dates.length;
}

// ---------------------------------------------------------------------------- activities

export async function updateActivity(
  activityId: string,
  changes: {
    title?: string;
    category?: string | null;
    time?: string | null;
    notes?: string | null;
    address?: string | null;
    cost?: number | null;
  },
): Promise<void> {
  const columns: Record<string, string> = {
    title: 'title',
    category: 'category',
    time: 'time',
    notes: 'notes',
    address: 'address',
    cost: 'cost',
  };

  const assignments: string[] = [];
  const values: (string | number | null)[] = [];
  for (const [key, column] of Object.entries(columns)) {
    if (!(key in changes)) continue;
    assignments.push(`${column} = ?`);
    values.push((changes as Record<string, string | number | null | undefined>)[key] ?? null);
  }
  if (assignments.length === 0) return;

  const db = await getDatabase();
  await db.runAsync(
    `UPDATE activities SET ${assignments.join(', ')}, dirty = 1, updated_at = ? WHERE id = ?`,
    ...values,
    now(),
    activityId,
  );
}

/** Moves an activity to another day, appending it at the end of that day's list. */
export async function moveActivityToDay(activityId: string, dayId: string): Promise<void> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ next: number }>(
    'SELECT COALESCE(MAX(position) + 1, 0) AS next FROM activities WHERE day_id = ? AND deleted = 0',
    dayId,
  );
  await db.runAsync(
    'UPDATE activities SET day_id = ?, position = ?, dirty = 1, updated_at = ? WHERE id = ?',
    dayId,
    row?.next ?? 0,
    now(),
    activityId,
  );
}

// ---------------------------------------------------------------------------- expenses

export async function updateExpense(
  expenseId: string,
  changes: {
    title?: string;
    amount?: number;
    currency?: string | null;
    category?: string | null;
    spentAt?: string | null;
    paidByMemberId?: string | null;
    paidByName?: string | null;
  },
): Promise<void> {
  const columns: Record<string, string> = {
    title: 'title',
    amount: 'amount',
    currency: 'currency',
    category: 'category',
    spentAt: 'spent_at',
    paidByMemberId: 'paid_by_member_id',
    paidByName: 'paid_by_name',
  };

  const assignments: string[] = [];
  const values: (string | number | null)[] = [];
  for (const [key, column] of Object.entries(columns)) {
    if (!(key in changes)) continue;
    assignments.push(`${column} = ?`);
    values.push((changes as Record<string, string | number | null | undefined>)[key] ?? null);
  }
  if (assignments.length === 0) return;

  const db = await getDatabase();
  await db.runAsync(
    `UPDATE expenses SET ${assignments.join(', ')}, dirty = 1, updated_at = ? WHERE id = ?`,
    ...values,
    now(),
    expenseId,
  );
}

// ---------------------------------------------------------------------------- members

/**
 * Adds someone to the trip. A member with only a name is a guest: counted in the split, unable to
 * log in. An advance is recorded as an advance expense under that member, matching the backend,
 * so the money shows up in the budget rather than only in the member row.
 */
export async function addMember(
  tripId: string,
  input: { name: string | null; email?: string | null; role?: string | null; advanceAmount?: number | null },
): Promise<string> {
  const db = await getDatabase();
  const id = newId();
  const timestamp = now();

  await db.runAsync(
    `INSERT INTO members (id, trip_id, name, email, role, registered, advance_amount,
                          dirty, deleted, updated_at)
     VALUES (?, ?, ?, ?, ?, 0, ?, 1, 0, ?)`,
    id,
    tripId,
    input.name,
    input.email ?? null,
    input.role ?? 'EDITOR',
    input.advanceAmount ?? null,
    timestamp,
  );

  if (input.advanceAmount && input.advanceAmount > 0) {
    const trip = await db.getFirstAsync<{ base_currency: string | null }>(
      'SELECT base_currency FROM trips WHERE id = ?',
      tripId,
    );
    await db.runAsync(
      `INSERT INTO expenses (id, trip_id, title, amount, currency, category, spent_at,
                             advance, paid_by_member_id, paid_by_name, dirty, deleted, updated_at)
       VALUES (?, ?, ?, ?, ?, 'advance', ?, 1, ?, ?, 1, 0, ?)`,
      newId(),
      tripId,
      'Advance',
      input.advanceAmount,
      trip?.base_currency ?? null,
      // Device-local time, like every other expense; slicing the UTC timestamp could land the
      // advance on the previous or next day.
      nowLocalDateTime(),
      id,
      input.name,
      timestamp,
    );
  }

  return id;
}

export async function updateMember(
  memberId: string,
  changes: { name?: string | null; email?: string | null; role?: string | null },
): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `UPDATE members SET name = ?, email = ?, role = ?, dirty = 1, updated_at = ? WHERE id = ?`,
    changes.name ?? null,
    changes.email ?? null,
    changes.role ?? null,
    now(),
    memberId,
  );
}

/**
 * Removes a member. Expenses they paid keep their name so the history stays readable, but the
 * member link is cleared: leaving it would make the settlement charge a share to somebody who is
 * no longer on the trip.
 */
export async function deleteMember(memberId: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    'UPDATE expenses SET paid_by_member_id = NULL, dirty = 1, updated_at = ? WHERE paid_by_member_id = ?',
    now(),
    memberId,
  );
  await softDelete('members', memberId);
}

// ---------------------------------------------------------------------------- packing

export async function addPackingItem(
  tripId: string,
  input: { name: string; category?: string | null; quantity?: number },
): Promise<string> {
  const db = await getDatabase();
  const id = newId();
  const row = await db.getFirstAsync<{ next: number }>(
    'SELECT COALESCE(MAX(position) + 1, 0) AS next FROM packing_items WHERE trip_id = ? AND deleted = 0',
    tripId,
  );
  await db.runAsync(
    `INSERT INTO packing_items (id, trip_id, name, category, packed, quantity, position,
                                dirty, deleted, updated_at)
     VALUES (?, ?, ?, ?, 0, ?, ?, 1, 0, ?)`,
    id,
    tripId,
    input.name,
    input.category ?? 'general',
    input.quantity ?? 1,
    row?.next ?? 0,
    now(),
  );
  return id;
}

/** Adds several items at once, skipping names already on the list, for the starter templates. */
export async function addPackingItems(
  tripId: string,
  items: { name: string; category: string }[],
): Promise<number> {
  const db = await getDatabase();
  const existing = await db.getAllAsync<{ name: string }>(
    'SELECT name FROM packing_items WHERE trip_id = ? AND deleted = 0',
    tripId,
  );
  const taken = new Set(existing.map((i) => i.name.trim().toLowerCase()));
  const fresh = items.filter((i) => !taken.has(i.name.trim().toLowerCase()));
  if (fresh.length === 0) return 0;

  const row = await db.getFirstAsync<{ next: number }>(
    'SELECT COALESCE(MAX(position) + 1, 0) AS next FROM packing_items WHERE trip_id = ? AND deleted = 0',
    tripId,
  );
  let position = row?.next ?? 0;
  const timestamp = now();

  await db.withTransactionAsync(async () => {
    for (const item of fresh) {
      await db.runAsync(
        `INSERT INTO packing_items (id, trip_id, name, category, packed, quantity, position,
                                    dirty, deleted, updated_at)
         VALUES (?, ?, ?, ?, 0, 1, ?, 1, 0, ?)`,
        newId(),
        tripId,
        item.name,
        item.category,
        position,
        timestamp,
      );
      position += 1;
    }
  });

  return fresh.length;
}

export async function updatePackingItem(
  itemId: string,
  changes: { name?: string; category?: string | null; packed?: boolean; quantity?: number },
): Promise<void> {
  const assignments: string[] = [];
  const values: (string | number | null)[] = [];

  if ('name' in changes) {
    assignments.push('name = ?');
    values.push(changes.name ?? '');
  }
  if ('category' in changes) {
    assignments.push('category = ?');
    values.push(changes.category ?? null);
  }
  if ('packed' in changes) {
    assignments.push('packed = ?');
    values.push(changes.packed ? 1 : 0);
  }
  if ('quantity' in changes) {
    assignments.push('quantity = ?');
    values.push(Math.max(1, changes.quantity ?? 1));
  }
  if (assignments.length === 0) return;

  const db = await getDatabase();
  await db.runAsync(
    `UPDATE packing_items SET ${assignments.join(', ')}, dirty = 1, updated_at = ? WHERE id = ?`,
    ...values,
    now(),
    itemId,
  );
}

export async function togglePackingItem(itemId: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    'UPDATE packing_items SET packed = 1 - packed, dirty = 1, updated_at = ? WHERE id = ?',
    now(),
    itemId,
  );
}

export const deletePackingItem = (itemId: string) => softDelete('packing_items', itemId);

/** Unchecks everything — the "getting ready for the trip home" reset. */
export async function resetPacking(tripId: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    'UPDATE packing_items SET packed = 0, dirty = 1, updated_at = ? WHERE trip_id = ? AND deleted = 0 AND packed = 1',
    now(),
    tripId,
  );
}

// ---------------------------------------------------------------------------- notes

export async function addNote(
  tripId: string,
  input: { title: string; content: string },
): Promise<string> {
  const db = await getDatabase();
  const id = newId();
  await db.runAsync(
    `INSERT INTO notes (id, trip_id, title, content, dirty, deleted, updated_at)
     VALUES (?, ?, ?, ?, 1, 0, ?)`,
    id,
    tripId,
    input.title,
    input.content,
    now(),
  );
  return id;
}

export async function updateNote(
  noteId: string,
  changes: { title?: string; content?: string },
): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    'UPDATE notes SET title = ?, content = ?, dirty = 1, updated_at = ? WHERE id = ?',
    changes.title ?? null,
    changes.content ?? null,
    now(),
    noteId,
  );
}

export const deleteNote = (noteId: string) => softDelete('notes', noteId);
