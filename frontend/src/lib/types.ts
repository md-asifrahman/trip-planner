export type User = {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string | null;
  authProvider?: string | null;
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
};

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
  userId: string;
  name: string;
  email: string;
  role: string;
};

export type Expense = {
  id: string;
  title: string;
  amount: number;
  currency: string;
  category: string;
  date: string;
  paidById?: string | null;
  paidByName?: string | null;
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
  members: Member[];
  days: Day[];
  expenses: Expense[];
  packingItems: PackingItem[];
  notes: Note[];
};
