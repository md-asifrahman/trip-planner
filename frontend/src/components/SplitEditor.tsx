"use client";

import Link from "next/link";
import { FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  calculateSplit,
  clearSplitDraft,
  createExpenseSplit,
  saveSplitDraft,
  splitHasContent,
  splitReadyToSave,
  updateExpenseSplit,
  type SplitDraft,
  type SplitExpense,
  type SplitMember,
} from "@/lib/expense-split";

function uid() {
  return crypto.randomUUID();
}

type Props = {
  initial: SplitDraft;
  /** Saved cloud id when editing an account split. */
  splitId?: string | null;
  token?: string | null;
  isLoggedIn: boolean;
  /** Guest working copy uses localStorage. */
  persistLocal?: boolean;
  backHref?: string;
};

export function SplitEditor({
  initial,
  splitId = null,
  token = null,
  isLoggedIn,
  persistLocal = false,
  backHref = "/split",
}: Props) {
  const router = useRouter();
  const [draft, setDraft] = useState<SplitDraft>(initial);
  const [memberName, setMemberName] = useState("");
  const [expenseTitle, setExpenseTitle] = useState("");
  const [expenseAmount, setExpenseAmount] = useState("");
  const [paidById, setPaidById] = useState(initial.members[0]?.id || "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);

  const result = useMemo(
    () => calculateSplit(draft.members, draft.expenses),
    [draft.members, draft.expenses]
  );

  function commit(next: SplitDraft) {
    if (persistLocal) {
      setDraft(saveSplitDraft(next));
    } else {
      setDraft(next);
    }
  }

  function update(patch: Partial<SplitDraft>) {
    commit({ ...draft, ...patch });
  }

  function addMember(e: FormEvent) {
    e.preventDefault();
    setError("");
    const name = memberName.trim();
    if (!name) {
      setError("Enter a member name");
      return;
    }
    if (draft.members.some((m) => m.name.trim().toLowerCase() === name.toLowerCase())) {
      setError("That name is already in the list");
      return;
    }
    const member: SplitMember = { id: uid(), name };
    const members = [...draft.members, member];
    commit({ ...draft, members });
    if (!paidById) setPaidById(member.id);
    setMemberName("");
  }

  function removeMember(id: string) {
    const members = draft.members.filter((m) => m.id !== id);
    const expenses = draft.expenses.filter((e) => e.paidById !== id);
    commit({ ...draft, members, expenses });
    if (paidById === id) setPaidById(members[0]?.id || "");
  }

  function addExpense(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (draft.members.length === 0) {
      setError("Add at least one member first");
      return;
    }
    const title = expenseTitle.trim() || "Expense";
    const amount = Number(expenseAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Enter an amount greater than 0");
      return;
    }
    const payer = paidById || draft.members[0]?.id;
    if (!payer) {
      setError("Choose who paid");
      return;
    }
    const expense: SplitExpense = { id: uid(), title, amount, paidById: payer };
    commit({ ...draft, expenses: [expense, ...draft.expenses] });
    setExpenseTitle("");
    setExpenseAmount("");
  }

  function removeExpense(id: string) {
    update({ expenses: draft.expenses.filter((e) => e.id !== id) });
  }

  async function onSave() {
    setError("");
    if (!splitReadyToSave(draft)) {
      setError("Add at least one member and one expense before saving");
      return;
    }
    if (!isLoggedIn || !token) {
      if (persistLocal) saveSplitDraft(draft);
      router.push("/register");
      return;
    }
    setSaving(true);
    try {
      if (splitId) {
        await updateExpenseSplit(token, splitId, draft);
        setSavedFlash(true);
        window.setTimeout(() => setSavedFlash(false), 1400);
      } else {
        const saved = await createExpenseSplit(token, draft);
        if (persistLocal) clearSplitDraft();
        router.replace(`/split/${saved.id}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save split");
    } finally {
      setSaving(false);
    }
  }

  function onClearLocal() {
    clearSplitDraft();
    const cleared = { ...initial, title: "", members: [], expenses: [], currency: draft.currency };
    setDraft(cleared);
    setPaidById("");
    setError("");
  }

  function memberNameOf(id: string) {
    return draft.members.find((m) => m.id === id)?.name || "Someone";
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href={backHref} className="btn btn-ghost btn-sm">
          ← Back
        </Link>
        {savedFlash && <span className="text-sm font-medium text-[var(--brand-deep)]">Saved</span>}
      </div>

      <header>
        <h1 className="display text-3xl sm:text-4xl">
          {splitId ? "Edit expense split" : "New expense split"}
        </h1>
        <p className="muted mt-2 max-w-xl text-sm sm:text-base">
          Separate from trips — just members, expenses, and who owes whom.
          {persistLocal && !isLoggedIn ? " Saved on this device until you create an account." : ""}
        </p>
      </header>

      <div className="panel space-y-3 p-4 sm:p-5">
        <div>
          <label className="label">Title</label>
          <input
            className="field"
            value={draft.title}
            onChange={(e) => update({ title: e.target.value })}
            placeholder="Weekend dinner, flatmates, beach trip…"
          />
        </div>
        <div className="w-full sm:w-28">
          <label className="label">Currency</label>
          <input
            className="field"
            value={draft.currency}
            maxLength={16}
            onChange={(e) => update({ currency: e.target.value.toUpperCase() })}
          />
        </div>
      </div>

      <section className="panel p-4 sm:p-5">
        <h2 className="font-semibold">Members</h2>
        <form onSubmit={addMember} className="mt-3 flex flex-col gap-2 sm:flex-row">
          <input
            className="field flex-1"
            placeholder="Name (e.g. Ava)"
            value={memberName}
            onChange={(e) => setMemberName(e.target.value)}
          />
          <button type="submit" className="btn btn-soft">
            Add member
          </button>
        </form>
        {draft.members.length === 0 ? (
          <p className="muted mt-3 rounded-xl border border-dashed border-[var(--line)] px-3 py-4 text-sm">
            Add everyone who should split the bill.
          </p>
        ) : (
          <ul className="mt-3 flex flex-wrap gap-2">
            {draft.members.map((m) => (
              <li
                key={m.id}
                className="flex items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--bg-inset)] py-1.5 pl-3 pr-1.5 text-sm"
              >
                <span className="font-medium">{m.name}</span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm !min-h-8 !rounded-full !px-2"
                  onClick={() => removeMember(m.id)}
                  aria-label={`Remove ${m.name}`}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel p-4 sm:p-5">
        <h2 className="font-semibold">Expenses</h2>
        <form onSubmit={addExpense} className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <input
            className="field sm:col-span-2"
            placeholder="What was paid?"
            value={expenseTitle}
            onChange={(e) => setExpenseTitle(e.target.value)}
          />
          <input
            className="field"
            type="number"
            min="0"
            step="0.01"
            placeholder="Amount"
            value={expenseAmount}
            onChange={(e) => setExpenseAmount(e.target.value)}
          />
          <select
            className="field"
            value={paidById}
            onChange={(e) => setPaidById(e.target.value)}
            disabled={draft.members.length === 0}
          >
            {draft.members.length === 0 ? (
              <option value="">Add members first</option>
            ) : (
              draft.members.map((m) => (
                <option key={m.id} value={m.id}>
                  Paid by {m.name}
                </option>
              ))
            )}
          </select>
          <button type="submit" className="btn btn-primary sm:col-span-2">
            Add expense
          </button>
        </form>

        {draft.expenses.length === 0 ? (
          <p className="muted mt-3 text-sm">No expenses yet.</p>
        ) : (
          <ul className="mt-4 space-y-2">
            {draft.expenses.map((e) => (
              <li
                key={e.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--line)] px-3 py-2 text-sm"
              >
                <div>
                  <p className="font-medium">{e.title}</p>
                  <p className="muted text-xs">Paid by {memberNameOf(e.paidById)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold">
                    {draft.currency} {e.amount.toFixed(2)}
                  </span>
                  <button type="button" className="btn btn-danger btn-sm" onClick={() => removeExpense(e.id)}>
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {error && (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </p>
      )}

      <section className="panel p-4 sm:p-5">
        <h2 className="display text-2xl">Who pays / who gets paid</h2>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg-inset)] px-4 py-3">
            <p className="muted text-xs uppercase tracking-wide">Total spent</p>
            <p className="mt-1 text-xl font-semibold">
              {draft.currency} {result.total.toFixed(2)}
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg-inset)] px-4 py-3">
            <p className="muted text-xs uppercase tracking-wide">Fair share each</p>
            <p className="mt-1 text-xl font-semibold">
              {draft.currency} {result.sharePerPerson.toFixed(2)}
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg-inset)] px-4 py-3">
            <p className="muted text-xs uppercase tracking-wide">People</p>
            <p className="mt-1 text-xl font-semibold">{result.memberCount}</p>
          </div>
        </div>

        {result.memberCount === 0 ? (
          <p className="muted mt-4 text-sm">Add members and expenses to see the split.</p>
        ) : (
          <>
            <div className="mt-5 space-y-2 sm:hidden">
              {result.balances.map((b) => (
                <div key={b.memberId} className="rounded-xl border border-[var(--line)] px-3 py-3 text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold">{b.name}</p>
                    <p
                      className={`font-semibold ${
                        b.net >= 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"
                      }`}
                    >
                      {b.net >= 0 ? "Gets " : "Owes "}
                      {draft.currency} {Math.abs(b.net).toFixed(2)}
                    </p>
                  </div>
                  <p className="muted mt-1 text-xs">
                    Paid {b.paid.toFixed(2)} · Share {b.share.toFixed(2)}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-5 hidden overflow-x-auto sm:block">
              <table className="w-full min-w-[520px] text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--line)] muted">
                    <th className="py-2 pr-2 font-medium">Member</th>
                    <th className="py-2 pr-2 font-medium">Paid</th>
                    <th className="py-2 pr-2 font-medium">Fair share</th>
                    <th className="py-2 font-medium">Result</th>
                  </tr>
                </thead>
                <tbody>
                  {result.balances.map((b) => (
                    <tr key={b.memberId} className="border-b border-[var(--line)]">
                      <td className="py-2 pr-2 font-medium">{b.name}</td>
                      <td className="py-2 pr-2">{b.paid.toFixed(2)}</td>
                      <td className="py-2 pr-2">{b.share.toFixed(2)}</td>
                      <td
                        className={`py-2 font-semibold ${
                          b.net >= 0
                            ? "text-green-600 dark:text-green-400"
                            : "text-red-600 dark:text-red-400"
                        }`}
                      >
                        {b.net > 0.009
                          ? `Gets paid ${b.net.toFixed(2)}`
                          : b.net < -0.009
                            ? `Should pay ${Math.abs(b.net).toFixed(2)}`
                            : "Settled"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <h3 className="mt-6 font-semibold">Suggested payments</h3>
            {result.transfers.length === 0 ? (
              <p className="muted mt-2 text-sm">
                {result.total > 0 ? "Everyone is settled up." : "Add some expenses to settle."}
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {result.transfers.map((t, i) => (
                  <li
                    key={`${t.fromId}-${t.toId}-${i}`}
                    className="rounded-xl border border-[var(--line)] bg-[var(--bg-inset)] px-3 py-3 text-sm"
                  >
                    <strong>{t.fromName}</strong> pays{" "}
                    <strong>
                      {draft.currency} {t.amount.toFixed(2)}
                    </strong>{" "}
                    to <strong>{t.toName}</strong>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <button
            type="button"
            className="btn btn-primary"
            disabled={saving || !splitReadyToSave(draft)}
            onClick={onSave}
          >
            {saving
              ? "Saving…"
              : !isLoggedIn
                ? "Sign up to save"
                : splitId
                  ? "Save changes"
                  : "Save expense split"}
          </button>
          {persistLocal && splitHasContent(draft) && (
            <button type="button" className="btn btn-ghost" onClick={onClearLocal}>
              Clear
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
