/**
 * Wire types mirroring `com.tripplanner.dto.*` on the Spring Boot backend.
 *
 * Dates arrive as the strings the server sends — `LocalDate` as `2026-08-17`, `LocalDateTime` as
 * `2026-08-17T10:00:00`, `Instant` as ISO-8601 — and are parsed only where they are formatted for
 * display (see `src/util/format.ts`).
 */

export type UserResponse = {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string | null;
  authProvider?: string | null;
  createdAt?: string | null;
  superAdmin: boolean;
  frozen: boolean;
  hasPassword: boolean;
  googleLinked: boolean;
};

export type AuthResponse = { token: string; user: UserResponse };

export type AuthConfigResponse = {
  googleEnabled: boolean;
  googleClientId?: string | null;
};

export type TripSummary = {
  id: string;
  title?: string | null;
  destination?: string | null;
  description?: string | null;
  coverUrl?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  baseCurrency?: string | null;
  budgetLimit?: number | null;
  centerLat?: number | null;
  centerLng?: number | null;
  updatedAt?: string | null;
  role?: string | null;
  status?: string | null;
  locked: boolean;
};

export type MemberResponse = {
  id: string;
  userId?: string | null;
  name?: string | null;
  email?: string | null;
  role?: string | null;
  registered: boolean;
};

export type ActivityResponse = {
  id: string;
  dayId?: string | null;
  title?: string | null;
  category?: string | null;
  time?: string | null;
  notes?: string | null;
  address?: string | null;
  lat?: number | null;
  lng?: number | null;
  cost?: number | null;
  position: number;
};

export type DayResponse = {
  id: string;
  date?: string | null;
  title?: string | null;
  position: number;
  activities: ActivityResponse[];
};

export type ExpenseResponse = {
  id: string;
  title?: string | null;
  amount?: number | null;
  currency?: string | null;
  category?: string | null;
  spentAt?: string | null;
  advance: boolean;
  paidByMemberId?: string | null;
  paidByName?: string | null;
  paidByRegistered: boolean;
};

export type PackingResponse = {
  id: string;
  name?: string | null;
  category?: string | null;
  packed: boolean;
  quantity: number;
};

export type NoteResponse = {
  id: string;
  title?: string | null;
  content?: string | null;
  updatedAt?: string | null;
};

export type TripDetail = TripSummary & {
  createdAt?: string | null;
  members: MemberResponse[];
  days: DayResponse[];
  expenses: ExpenseResponse[];
  packingItems: PackingResponse[];
  notes: NoteResponse[];
};

export type MemberBalance = {
  memberId: string;
  userId?: string | null;
  name?: string | null;
  email?: string | null;
  role?: string | null;
  registered: boolean;
  advanceAmount: number;
  paid: number;
  share: number;
  net: number;
};

export type SuggestedTransfer = {
  fromMemberId: string;
  fromName?: string | null;
  toMemberId: string;
  toName?: string | null;
  amount: number;
};

export type SettlementResponse = {
  currency?: string | null;
  total: number;
  advancesTotal: number;
  otherTotal: number;
  sharePerPerson: number;
  memberCount: number;
  balances: MemberBalance[];
  transfers: SuggestedTransfer[];
};

export type CreateTripRequest = {
  title: string;
  destination?: string | null;
  description?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  baseCurrency?: string | null;
  budgetLimit?: number | null;
};

/**
 * `clientId` is the row's local UUID, sent as an idempotency key.
 *
 * A dropped response leaves the device unable to tell whether the server stored the row, so it
 * retries; the key lets the server recognise the repeat and return the original row instead of
 * creating a duplicate.
 */
export type CreateActivityRequest = {
  title: string;
  category?: string | null;
  time?: string | null;
  notes?: string | null;
  cost?: number | null;
  clientId?: string;
};

/** Payload for `POST /api/trips/import` — a whole guest-built trip in one transactional call. */
export type ImportTripRequest = {
  clientId: string;
  title: string;
  destination?: string | null;
  description?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  baseCurrency?: string | null;
  budgetLimit?: number | null;
  days: {
    clientId: string;
    date?: string | null;
    title?: string | null;
    position: number;
    activities: {
      clientId: string;
      title: string;
      category?: string | null;
      time?: string | null;
      notes?: string | null;
      address?: string | null;
      lat?: number | null;
      lng?: number | null;
      cost?: number | null;
      position: number;
    }[];
  }[];
  expenses: {
    clientId: string;
    title: string;
    amount: number;
    currency?: string | null;
    category?: string | null;
    spentAt?: string | null;
  }[];
};

export type IdMapping = { clientId: string; serverId: string };

export type ImportTripResponse = {
  clientId: string;
  tripId: string;
  days: IdMapping[];
  activities: IdMapping[];
  expenses: IdMapping[];
};

/** `clientId` is the idempotency key; see {@link CreateActivityRequest}. */
export type CreateExpenseRequest = {
  title: string;
  amount: number;
  currency?: string | null;
  category?: string | null;
  spentAt?: string | null;
  paidByMemberId?: string | null;
  clientId?: string;
};

/**
 * Null or absent fields are left unchanged, except the dates, which are always applied. To clear a
 * field send `destination: ""` (resets to "Somewhere"), `description: ""` or `budgetLimit: 0`.
 */
export type UpdateTripRequest = {
  title?: string | null;
  destination?: string | null;
  description?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  baseCurrency?: string | null;
  budgetLimit?: number | null;
};

export type UpdateTripStatusRequest = {
  status: string;
  startDate?: string | null;
  endDate?: string | null;
};

/**
 * Null or absent fields are left unchanged. `clearDate: true` removes the date, `title: ""` resets
 * the title to "Day N", and `position` moves the day to that index, renumbering the others.
 */
export type UpdateDayRequest = {
  date?: string | null;
  title?: string | null;
  position?: number | null;
  clearDate?: boolean;
};

/**
 * Full replacement of an activity. The server clears every optional field (time, notes, address,
 * lat/lng, cost) that is missing or null, so always send the row's current values.
 */
export type UpdateActivityRequest = {
  title?: string | null;
  category?: string | null;
  time?: string | null;
  notes?: string | null;
  address?: string | null;
  lat?: number | null;
  lng?: number | null;
  cost?: number | null;
  position?: number | null;
  dayId?: string | null;
};

export type UpdateExpenseRequest = {
  title?: string | null;
  amount?: number | null;
  currency?: string | null;
  category?: string | null;
  spentAt?: string | null;
  paidByMemberId?: string | null;
};

export type AddMemberRequest = {
  name?: string | null;
  email?: string | null;
  role?: string | null;
  advanceAmount?: number | null;
};

export type CreatePackingRequest = {
  name: string;
  category?: string | null;
  quantity?: number | null;
};

export type UpdatePackingRequest = {
  name?: string | null;
  category?: string | null;
  packed?: boolean | null;
  quantity?: number | null;
};

export type CreateNoteRequest = { title: string; content: string };

export type UpdateNoteRequest = { title?: string | null; content?: string | null };
