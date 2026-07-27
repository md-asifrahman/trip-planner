export type User = {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string | null;
  authProvider?: string | null;
  createdAt?: string | null;
  superAdmin?: boolean;
  frozen?: boolean;
  hasPassword?: boolean;
  googleLinked?: boolean;
};

export type TripSummary = {
  id: string;
  title: string;
  destination: string;
  description?: string | null;
  coverUrl?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  baseCurrency: string;
  budgetLimit?: number | null;
  centerLat?: number | null;
  centerLng?: number | null;
  updatedAt: string;
  role: string;
  status?: string | null;
  locked?: boolean;
};

export type TripLifecycleStatus = "ACTIVE" | "FINISHED" | "CANCELLED" | "POSTPONED";

export type Activity = {
  id: string;
  dayId: string;
  title: string;
  category: string;
  time?: string | null;
  notes?: string | null;
  address?: string | null;
  lat?: number | null;
  lng?: number | null;
  cost?: number | null;
  position: number;
};

export type Day = {
  id: string;
  date?: string | null;
  title?: string | null;
  position: number;
  activities: Activity[];
};

export type Member = {
  id: string;
  userId?: string | null;
  name: string;
  email?: string | null;
  role: string;
  registered: boolean;
};

export type Expense = {
  id: string;
  title: string;
  amount: number;
  currency: string;
  category: string;
  spentAt: string;
  advance?: boolean;
  paidByMemberId?: string | null;
  paidByName?: string | null;
  paidByRegistered?: boolean;
};

export type MemberBalance = {
  memberId: string;
  userId?: string | null;
  name: string;
  email?: string | null;
  role: string;
  registered: boolean;
  advanceAmount: number;
  paid: number;
  share: number;
  net: number;
};

export type SuggestedTransfer = {
  fromMemberId: string;
  fromName: string;
  toMemberId: string;
  toName: string;
  amount: number;
};

export type Settlement = {
  currency: string;
  total: number;
  advancesTotal: number;
  otherTotal: number;
  sharePerPerson: number;
  memberCount: number;
  balances: MemberBalance[];
  transfers: SuggestedTransfer[];
};

export type PackingItem = {
  id: string;
  name: string;
  category: string;
  packed: boolean;
  quantity: number;
};

export type Note = {
  id: string;
  title: string;
  content: string;
  updatedAt: string;
};

export type TripDetail = {
  id: string;
  title: string;
  destination: string;
  description?: string | null;
  coverUrl?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  baseCurrency: string;
  budgetLimit?: number | null;
  centerLat?: number | null;
  centerLng?: number | null;
  createdAt: string;
  updatedAt: string;
  role: string;
  status?: string | null;
  locked?: boolean;
  members: Member[];
  days: Day[];
  expenses: Expense[];
  packingItems: PackingItem[];
  notes: Note[];
};
