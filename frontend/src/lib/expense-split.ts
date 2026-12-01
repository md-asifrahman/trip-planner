import { api } from "@/lib/api";

export type SplitMember = {
  id: string;
  name: string;
};

export type SplitExpense = {
  id: string;
  title: string;
  amount: number;
  paidById: string;
};

export type SplitBalance = {
  memberId: string;
  name: string;
  paid: number;
  share: number;
  /** Positive = should receive money; negative = owes. */
  net: number;
};

export type SplitTransfer = {
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  amount: number;
};

export type SplitResult = {
  total: number;
  sharePerPerson: number;
  memberCount: number;
  balances: SplitBalance[];
  transfers: SplitTransfer[];
};

export type SplitDraft = {
  title: string;
  currency: string;
  members: SplitMember[];
  expenses: SplitExpense[];
  updatedAt: string;
};

export type ExpenseSplitSummary = {
  id: string;
  title: string;
  currency: string;
  memberCount: number;
  expenseCount: number;
  total: number;
  updatedAt: string;
};

export type ExpenseSplitDetail = {
  id: string;
  title: string;
  currency: string;
  members: SplitMember[];
  expenses: SplitExpense[];
  createdAt: string;
  updatedAt: string;
};

const KEY = "wanderly-expense-split";

export function emptySplitDraft(currency = "USD"): SplitDraft {
  return {
    title: "",
    currency,
    members: [],
    expenses: [],
    updatedAt: new Date().toISOString(),
  };
}

export function loadSplitDraft(): SplitDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SplitDraft;
    if (!parsed || typeof parsed !== "object") return null;
    return {
      ...emptySplitDraft(),
      ...parsed,
      title: typeof parsed.title === "string" ? parsed.title : "",
      members: Array.isArray(parsed.members) ? parsed.members : [],
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
    };
  } catch {
    return null;
  }
}

export function saveSplitDraft(draft: SplitDraft) {
  const next = { ...draft, updatedAt: new Date().toISOString() };
  localStorage.setItem(KEY, JSON.stringify(next));
  return next;
}

export function clearSplitDraft() {
  localStorage.removeItem(KEY);
}

export function splitHasContent(draft: SplitDraft | null | undefined) {
  if (!draft) return false;
  return Boolean(
    draft.title.trim() ||
      draft.members.some((m) => m.name.trim()) ||
      draft.expenses.some((e) => e.amount > 0)
  );
}

export function splitReadyToSave(draft: SplitDraft | null | undefined) {
  if (!draft) return false;
  return draft.members.some((m) => m.name.trim()) && draft.expenses.some((e) => e.amount > 0);
}

function round2(n: number) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/** Equal-split settlement: who paid vs fair share, plus suggested repayments. */
export function calculateSplit(members: SplitMember[], expenses: SplitExpense[]): SplitResult {
  const people = members.filter((m) => m.name.trim());
  const memberCount = Math.max(people.length, 1);
  const validExpenses = expenses.filter(
    (e) => e.amount > 0 && people.some((m) => m.id === e.paidById)
  );
  const total = round2(validExpenses.reduce((s, e) => s + e.amount, 0));
  const sharePerPerson = people.length === 0 ? 0 : round2(total / memberCount);

  const paidBy = new Map<string, number>();
  for (const e of validExpenses) {
    paidBy.set(e.paidById, (paidBy.get(e.paidById) || 0) + e.amount);
  }

  const balances: SplitBalance[] = people
    .map((m) => {
      const paid = round2(paidBy.get(m.id) || 0);
      const net = people.length === 0 || total <= 0 ? 0 : round2(paid - sharePerPerson);
      return {
        memberId: m.id,
        name: m.name.trim(),
        paid,
        share: sharePerPerson,
        net,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));

  return {
    total,
    sharePerPerson,
    memberCount: people.length,
    balances,
    transfers: total > 0.009 ? suggestTransfers(balances) : [],
  };
}

function suggestTransfers(balances: SplitBalance[]): SplitTransfer[] {
  type Node = { id: string; name: string; net: number };
  const debtors: Node[] = [];
  const creditors: Node[] = [];
  for (const b of balances) {
    if (b.net < -0.009) debtors.push({ id: b.memberId, name: b.name, net: b.net });
    else if (b.net > 0.009) creditors.push({ id: b.memberId, name: b.name, net: b.net });
  }
  debtors.sort((a, b) => a.net - b.net);
  creditors.sort((a, b) => b.net - a.net);

  const transfers: SplitTransfer[] = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const amount = round2(Math.min(-debtor.net, creditor.net));
    if (amount <= 0) break;
    transfers.push({
      fromId: debtor.id,
      fromName: debtor.name,
      toId: creditor.id,
      toName: creditor.name,
      amount,
    });
    debtor.net = round2(debtor.net + amount);
    creditor.net = round2(creditor.net - amount);
    if (debtor.net >= -0.009) i += 1;
    if (creditor.net <= 0.009) j += 1;
  }
  return transfers;
}

/**
 * Splits a translated template such as "{from} pays {amount} to {to}" and swaps each placeholder for
 * the matching node, so rich content (e.g. <strong>) can sit wherever the language puts it.
 */
export function fillTemplate<T>(template: string, nodes: Record<string, T>): (string | T)[] {
  return template
    .split(/(\{\w+\})/)
    .filter(Boolean)
    .map((part) => {
      const key = part.match(/^\{(\w+)\}$/)?.[1];
      return key && key in nodes ? nodes[key] : part;
    });
}

/** `untitled` is the title saved when the draft has none (pass a translated one from the UI). */
export async function createExpenseSplit(token: string, draft: SplitDraft, untitled = "Untitled split") {
  return api<ExpenseSplitDetail>(
    "/api/splits",
    {
      method: "POST",
      body: JSON.stringify({
        title: draft.title.trim() || untitled,
        currency: draft.currency,
        members: draft.members,
        expenses: draft.expenses,
      }),
    },
    token
  );
}

export async function updateExpenseSplit(
  token: string,
  id: string,
  draft: SplitDraft,
  untitled = "Untitled split"
) {
  return api<ExpenseSplitDetail>(
    `/api/splits/${id}`,
    {
      method: "PUT",
      body: JSON.stringify({
        title: draft.title.trim() || untitled,
        currency: draft.currency,
        members: draft.members,
        expenses: draft.expenses,
      }),
    },
    token
  );
}

export async function listExpenseSplits(token: string) {
  return api<ExpenseSplitSummary[]>("/api/splits", {}, token);
}

export async function getExpenseSplit(token: string, id: string) {
  return api<ExpenseSplitDetail>(`/api/splits/${id}`, {}, token);
}

export async function deleteExpenseSplit(token: string, id: string) {
  return api(`/api/splits/${id}`, { method: "DELETE" }, token);
}
