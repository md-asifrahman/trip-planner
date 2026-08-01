"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from "recharts";
import { api } from "@/lib/api";
import type { Settlement, TripDetail, User } from "@/lib/types";

const COLORS = ["#0d9488", "#0284c7", "#f97316", "#8b5cf6", "#16a34a", "#eab308", "#64748b"];

function nowParts() {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
  };
}

function toSpentAt(date: string, time: string) {
  return `${date}T${time}:00`;
}

function formatSpentAt(iso: string) {
  try {
    const d = new Date(iso);
    return d.toLocaleString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export function BudgetPanel({
  trip,
  token,
  currentUser,
  onChanged,
}: {
  trip: TripDetail;
  token: string;
  currentUser: User;
  onChanged: () => void;
}) {
  const myMember = trip.members.find((m) => m.userId === currentUser.id);
  const initial = nowParts();
  const [form, setForm] = useState({
    title: "",
    amount: "",
    category: "food",
    currency: trip.baseCurrency,
    date: initial.date,
    time: initial.time,
    paidByMemberId: myMember?.id || "",
  });
  const [settlement, setSettlement] = useState<Settlement | null>(null);
  const [error, setError] = useState("");

  const locked = !!trip.locked || !!currentUser.frozen;
  const canManageAll = !locked && (trip.role === "OWNER" || trip.role === "EDITOR");

  const byCategory = useMemo(() => {
    const map = new Map<string, number>();
    trip.expenses.forEach((e) => map.set(e.category, (map.get(e.category) || 0) + e.amount));
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [trip.expenses]);

  const advanceByMemberId = useMemo(() => {
    const map = new Map<string, number>();
    trip.expenses.forEach((e) => {
      if (!e.paidByMemberId) return;
      if (e.advance || e.category?.toLowerCase() === "advance") {
        map.set(e.paidByMemberId, (map.get(e.paidByMemberId) || 0) + e.amount);
      }
    });
    return map;
  }, [trip.expenses]);

  function memberAdvance(b: { memberId: string; advanceAmount?: number }) {
    const fromApi = b.advanceAmount;
    if (typeof fromApi === "number" && !Number.isNaN(fromApi)) return fromApi;
    return advanceByMemberId.get(b.memberId) || 0;
  }

  // The payer defaults to the current user until they pick someone else. Derived here instead of
  // being written back into `form` by an effect.
  const selectedPayerId = form.paidByMemberId || myMember?.id || "";

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await api<Settlement>(`/api/trips/${trip.id}/settlement`, {}, token);
        if (!cancelled) setSettlement(data);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load settlement");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [trip.id, trip.expenses, token]);

  async function add(e: FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await api(
        `/api/trips/${trip.id}/expenses`,
        {
          method: "POST",
          body: JSON.stringify({
            title: form.title,
            amount: Number(form.amount),
            category: form.category,
            currency: form.currency,
            spentAt: toSpentAt(form.date, form.time),
            paidByMemberId: selectedPayerId || undefined,
          }),
        },
        token
      );
      const n = nowParts();
      setForm({
        title: "",
        amount: "",
        category: "food",
        currency: trip.baseCurrency,
        date: n.date,
        time: n.time,
        paidByMemberId: myMember?.id || "",
      });
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add expense");
    }
  }

  async function remove(id: string) {
    setError("");
    try {
      await api(`/api/trips/${trip.id}/expenses/${id}`, { method: "DELETE" }, token);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete expense");
    }
  }

  return (
    <div className="space-y-4">
      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="panel p-5">
          <h2 className="display text-2xl">Trip expenses</h2>
          <p className="mt-2 text-3xl font-semibold">
            {(settlement?.total ?? trip.expenses.reduce((s, e) => s + e.amount, 0)).toFixed(2)}{" "}
            <span className="text-base muted">{trip.baseCurrency}</span>
          </p>
          {settlement && (
            <p className="muted mt-1 text-sm">
              Advances {settlement.advancesTotal.toFixed(2)} · Other {settlement.otherTotal.toFixed(2)} ·{" "}
              {settlement.memberCount} people
            </p>
          )}
          <div className="mt-4 h-56">
            {byCategory.length === 0 ? (
              <div className="flex h-full items-center justify-center muted text-sm">No expenses yet</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={byCategory} dataKey="value" nameKey="name" outerRadius={80} label>
                    {byCategory.map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="panel p-5">
          <h3 className="font-semibold">Add expense / advance</h3>
          {locked ? (
            <p className="muted mt-2 text-sm">This trip is locked — expenses can no longer be changed.</p>
          ) : (
            <>
          <p className="muted mt-1 text-xs">
            Editors can log bills for guests. Guests never log in — share the PDF export with them.
          </p>
          <form onSubmit={add} className="mt-3 space-y-2">
            <input
              className="field"
              required
              placeholder="What was paid?"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
            {canManageAll && (
              <div>
                <label className="label">Paid by</label>
                <select
                  className="field"
                  value={selectedPayerId}
                  onChange={(e) => setForm({ ...form, paidByMemberId: e.target.value })}
                >
                  {trip.members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                      {!m.registered ? " (guest)" : ""}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              <input
                className="field"
                required
                type="number"
                min="0.01"
                step="0.01"
                placeholder="Amount"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
              />
              <select
                className="field"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                <option value="advance">Advance</option>
                <option value="food">Food</option>
                <option value="lodging">Lodging</option>
                <option value="transport">Transport</option>
                <option value="activities">Activities</option>
                <option value="shopping">Shopping</option>
                <option value="other">Other</option>
              </select>
              <input
                className="field"
                value={form.currency}
                onChange={(e) => setForm({ ...form, currency: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="label">Date</label>
                <input
                  className="field"
                  type="date"
                  required
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                />
              </div>
              <div>
                <label className="label">Time</label>
                <input
                  className="field"
                  type="time"
                  required
                  value={form.time}
                  onChange={(e) => setForm({ ...form, time: e.target.value })}
                />
              </div>
            </div>
            <button className="btn btn-primary w-full" type="submit">
              Add expense
            </button>
          </form>
            </>
          )}
        </div>
      </div>

      <div className="panel p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="display text-2xl">Settlement</h3>
            <p className="muted mt-1 text-sm">
              Equal split of trip expenses (including guests). Advances are deposits — balances stay at zero until
              non-advance expenses are added. Export PDF for non-users.
            </p>
          </div>
          <Link href={`/trips/${trip.id}/print`} className="btn btn-ghost btn-sm">
            Export PDF
          </Link>
        </div>
        {settlement && (
          <>
            <p className="mt-3 text-lg font-semibold">
              Fair share each: {settlement.sharePerPerson.toFixed(2)} {settlement.currency}
            </p>
            {settlement.otherTotal <= 0 && settlement.advancesTotal > 0 && (
              <p className="mt-2 rounded-xl bg-[color-mix(in_srgb,var(--brand)_10%,transparent)] px-3 py-2 text-sm">
                Only advances so far ({settlement.advancesTotal.toFixed(2)} {settlement.currency}). No one owes
                anyone until you log trip expenses.
              </p>
            )}
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--line)] muted">
                    <th className="py-2 pr-2 font-medium">Member</th>
                    <th className="py-2 pr-2 font-medium">Advance</th>
                    <th className="py-2 pr-2 font-medium">Paid</th>
                    <th className="py-2 pr-2 font-medium">Share</th>
                    <th className="py-2 font-medium">Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {settlement.balances.map((b) => (
                    <tr key={b.memberId} className="border-b border-[var(--line)]">
                      <td className="py-2 pr-2">
                        <div className="font-medium">{b.name}</div>
                        <div className="muted text-xs">
                          {b.role}
                          {!b.registered ? " · guest" : ""}
                        </div>
                      </td>
                      <td className="py-2 pr-2">{memberAdvance(b).toFixed(2)}</td>
                      <td className="py-2 pr-2">{b.paid.toFixed(2)}</td>
                      <td className="py-2 pr-2">{b.share.toFixed(2)}</td>
                      <td className={`py-2 font-semibold ${b.net >= 0 ? "text-green-600" : "text-red-600"}`}>
                        {b.net >= 0 ? "+" : ""}
                        {b.net.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <h4 className="mt-5 font-semibold">Suggested payments</h4>
            {settlement.transfers.length === 0 ? (
              <p className="muted mt-2 text-sm">Everyone is settled up.</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {settlement.transfers.map((t, i) => (
                  <li
                    key={`${t.fromMemberId}-${t.toMemberId}-${i}`}
                    className="rounded-xl border border-[var(--line)] bg-[var(--bg-inset)] px-3 py-2 text-sm"
                  >
                    <strong>{t.fromName}</strong> pays{" "}
                    <strong>
                      {t.amount.toFixed(2)} {settlement.currency}
                    </strong>{" "}
                    to <strong>{t.toName}</strong>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>

      <div className="panel p-5">
        <h3 className="font-semibold">All expenses</h3>
        <ul className="mt-3 space-y-2">
          {trip.expenses.length === 0 && <li className="muted text-sm">No expenses logged yet.</li>}
          {trip.expenses.map((e) => {
            const mine = e.paidByMemberId === myMember?.id;
            const canDelete = !locked && (mine || canManageAll);
            return (
              <li
                key={e.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--line)] px-3 py-2 text-sm"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{e.title}</span>
                    {e.advance && (
                      <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold uppercase text-[var(--accent)]">
                        Advance
                      </span>
                    )}
                  </div>
                  <div className="muted text-xs">
                    {e.category} · {formatSpentAt(e.spentAt)}
                    {e.paidByName ? ` · ${e.paidByName}` : ""}
                    {e.paidByRegistered === false ? " (guest)" : ""}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold">
                    {e.amount} {e.currency}
                  </span>
                  {canDelete && (
                    <button type="button" className="btn btn-danger btn-icon btn-sm" title="Remove expense" aria-label="Remove expense" onClick={() => remove(e.id)}>
                      ×
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
