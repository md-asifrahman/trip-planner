"use client";

import { FormEvent, useMemo, useState } from "react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from "recharts";
import { api } from "@/lib/api";
import type { TripDetail } from "@/lib/types";

const COLORS = ["#0d9488", "#0284c7", "#f97316", "#8b5cf6", "#16a34a", "#eab308"];

export function BudgetPanel({
  trip,
  token,
  canEdit,
  onChanged,
}: {
  trip: TripDetail;
  token: string;
  canEdit: boolean;
  onChanged: () => void;
}) {
  const [form, setForm] = useState({ title: "", amount: "", category: "food", currency: trip.baseCurrency });

  const total = useMemo(() => trip.expenses.reduce((s, e) => s + e.amount, 0), [trip.expenses]);
  const byCategory = useMemo(() => {
    const map = new Map<string, number>();
    trip.expenses.forEach((e) => map.set(e.category, (map.get(e.category) || 0) + e.amount));
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [trip.expenses]);

  async function add(e: FormEvent) {
    e.preventDefault();
    await api(
      `/api/trips/${trip.id}/expenses`,
      {
        method: "POST",
        body: JSON.stringify({
          title: form.title,
          amount: Number(form.amount),
          category: form.category,
          currency: form.currency,
        }),
      },
      token
    );
    setForm({ title: "", amount: "", category: "food", currency: trip.baseCurrency });
    onChanged();
  }

  async function remove(id: string) {
    await api(`/api/trips/${trip.id}/expenses/${id}`, { method: "DELETE" }, token);
    onChanged();
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="panel p-5">
        <h2 className="display text-2xl">Budget</h2>
        <p className="mt-2 text-3xl font-semibold">
          {total.toFixed(2)} <span className="text-base muted">{trip.baseCurrency}</span>
        </p>
        {trip.budgetLimit != null && (
          <p className="muted mt-1 text-sm">
            Limit {trip.budgetLimit} · remaining {(trip.budgetLimit - total).toFixed(2)}
          </p>
        )}
        <div className="mt-4 h-64">
          {byCategory.length === 0 ? (
            <div className="flex h-full items-center justify-center muted text-sm">No expenses yet</div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={byCategory} dataKey="value" nameKey="name" outerRadius={90} label>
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
        <h3 className="font-semibold">Expenses</h3>
        {canEdit && (
          <form onSubmit={add} className="mt-3 space-y-2">
            <input className="field" required placeholder="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <div className="grid grid-cols-3 gap-2">
              <input className="field" required type="number" min="0" step="0.01" placeholder="Amount" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
              <select className="field" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                <option value="food">Food</option>
                <option value="lodging">Lodging</option>
                <option value="transport">Transport</option>
                <option value="activities">Activities</option>
                <option value="shopping">Shopping</option>
                <option value="other">Other</option>
              </select>
              <input className="field" value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })} />
            </div>
            <button className="btn btn-primary w-full" type="submit">Add expense</button>
          </form>
        )}
        <ul className="mt-4 space-y-2">
          {trip.expenses.map((e) => (
            <li key={e.id} className="flex items-center justify-between gap-2 rounded-xl border border-[var(--line)] px-3 py-2 text-sm">
              <div>
                <div className="font-medium">{e.title}</div>
                <div className="muted text-xs">{e.category} · {e.date}{e.paidByName ? ` · ${e.paidByName}` : ""}</div>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-semibold">{e.amount} {e.currency}</span>
                {canEdit && (
                  <button type="button" className="btn btn-danger px-2 py-1 text-xs" onClick={() => remove(e.id)}>×</button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
