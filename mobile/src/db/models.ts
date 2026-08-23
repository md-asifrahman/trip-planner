/**
 * Shapes returned by the local repository.
 *
 * These are what the UI renders, deliberately separate from the wire types in `src/api/types.ts`:
 * a local row has an `id` that is a client UUID plus a nullable `serverId`, and screens should
 * never have to care which of the two they are holding.
 */

/** Trip lifecycle, mirroring the backend's values. FINISHED and CANCELLED also lock the trip. */
export type TripStatus = 'ACTIVE' | 'FINISHED' | 'CANCELLED' | 'POSTPONED';

export type LocalTrip = {
  id: string;
  serverId: string | null;
  title: string;
  destination: string | null;
  description: string | null;
  coverUrl: string | null;
  startDate: string | null;
  endDate: string | null;
  baseCurrency: string | null;
  budgetLimit: number | null;
  /** OWNER for anything created on this device; mirrors the server's role once synced. */
  role: string;
  status: string | null;
  locked: boolean;
  /** True while this trip has local changes the server has not accepted. */
  dirty: boolean;
  updatedAt: string;
};

export type LocalActivity = {
  id: string;
  serverId: string | null;
  dayId: string;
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

export type LocalDay = {
  id: string;
  serverId: string | null;
  tripId: string;
  date: string | null;
  title: string | null;
  position: number;
  activities: LocalActivity[];
};

export type LocalExpense = {
  id: string;
  serverId: string | null;
  tripId: string;
  title: string | null;
  amount: number | null;
  currency: string | null;
  category: string | null;
  spentAt: string | null;
  advance: boolean;
  paidByMemberId: string | null;
  paidByName: string | null;
};

export type LocalMember = {
  id: string;
  serverId: string | null;
  tripId: string;
  name: string | null;
  email: string | null;
  role: string | null;
  registered: boolean;
  /** Money this member fronted before the trip. Mirrored as an advance expense, as on the web. */
  advanceAmount: number | null;
  dirty: boolean;
};

export type LocalPackingItem = {
  id: string;
  serverId: string | null;
  tripId: string;
  name: string;
  category: string | null;
  packed: boolean;
  quantity: number;
  position: number;
};

export type LocalNote = {
  id: string;
  serverId: string | null;
  tripId: string;
  title: string | null;
  content: string | null;
  updatedAt: string;
};

export type LocalTripDetail = LocalTrip & {
  days: LocalDay[];
  expenses: LocalExpense[];
  members: LocalMember[];
  packingItems: LocalPackingItem[];
  notes: LocalNote[];
};
