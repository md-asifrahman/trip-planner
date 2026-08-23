import type { LocalExpense, LocalMember } from '../db/models';

/**
 * Computes the budget split on the device.
 *
 * The backend has a `/settlement` endpoint, but calling it would make the Budget tab the one screen
 * that breaks without a connection. The arithmetic is small and deterministic, so it is done
 * locally from the same rows the server would have used — and the numbers agree because both sides
 * work from the same expense list.
 *
 * A guest trip has no members, so there is nobody to split with: only the total is meaningful, and
 * `balances` comes back empty rather than inventing a single-member split.
 */

export type LocalBalance = {
  memberId: string;
  name: string;
  paid: number;
  share: number;
  net: number;
};

export type LocalTransfer = {
  fromName: string;
  toName: string;
  amount: number;
};

export type LocalSettlement = {
  total: number;
  memberCount: number;
  sharePerPerson: number;
  balances: LocalBalance[];
  transfers: LocalTransfer[];
};

const round2 = (value: number) => Math.round(value * 100) / 100;

export function computeSettlement(
  expenses: LocalExpense[],
  members: LocalMember[],
): LocalSettlement {
  const total = round2(expenses.reduce((sum, e) => sum + (e.amount ?? 0), 0));

  if (members.length === 0) {
    return { total, memberCount: 0, sharePerPerson: 0, balances: [], transfers: [] };
  }

  const sharePerPerson = round2(total / members.length);

  const balances: LocalBalance[] = members.map((member) => {
    const paid = round2(
      expenses
        .filter((e) => e.paidByMemberId === member.id)
        .reduce((sum, e) => sum + (e.amount ?? 0), 0),
    );
    return {
      memberId: member.id,
      name: member.name ?? member.email ?? 'Member',
      paid,
      share: sharePerPerson,
      net: round2(paid - sharePerPerson),
    };
  });

  return {
    total,
    memberCount: members.length,
    sharePerPerson,
    balances,
    transfers: settle(balances),
  };
}

/**
 * Greedy settlement: repeatedly match the largest debtor against the largest creditor. This is not
 * guaranteed to be the theoretical minimum number of transfers, but it is close, stable, and easy
 * to explain to someone splitting a hotel bill.
 */
function settle(balances: LocalBalance[]): LocalTransfer[] {
  const debtors = balances
    .filter((b) => b.net < -0.005)
    .map((b) => ({ name: b.name, amount: -b.net }))
    .sort((a, b) => b.amount - a.amount);

  const creditors = balances
    .filter((b) => b.net > 0.005)
    .map((b) => ({ name: b.name, amount: b.net }))
    .sort((a, b) => b.amount - a.amount);

  const transfers: LocalTransfer[] = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const amount = round2(Math.min(debtors[i].amount, creditors[j].amount));
    if (amount > 0.005) {
      transfers.push({ fromName: debtors[i].name, toName: creditors[j].name, amount });
    }
    debtors[i].amount = round2(debtors[i].amount - amount);
    creditors[j].amount = round2(creditors[j].amount - amount);
    if (debtors[i].amount <= 0.005) i += 1;
    if (creditors[j].amount <= 0.005) j += 1;
  }

  return transfers;
}
