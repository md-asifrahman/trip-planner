"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { RequireAuth } from "@/components/RequireAuth";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { Settlement, TripDetail } from "@/lib/types";

export default function PrintPage() {
  return (
    <RequireAuth>
      <PrintInner />
    </RequireAuth>
  );
}

function PrintInner() {
  const params = useParams();
  const tripId = params.id as string;
  const token = useAuth((s) => s.token);
  const [trip, setTrip] = useState<TripDetail | null>(null);
  const [settlement, setSettlement] = useState<Settlement | null>(null);

  useEffect(() => {
    if (!token) return;
    api<TripDetail>(`/api/trips/${tripId}`, {}, token).then(setTrip);
    api<Settlement>(`/api/trips/${tripId}/settlement`, {}, token).then(setSettlement).catch(() => null);
  }, [token, tripId]);

  if (!trip) return <p className="p-8 muted">Preparing export…</p>;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <div className="no-print mb-6 flex flex-wrap gap-2">
        <Link href={`/trips/${trip.id}`} className="btn btn-ghost">
          Back
        </Link>
        <button type="button" className="btn btn-primary" onClick={() => window.print()}>
          Print / Save PDF
        </button>
      </div>

      <h1 className="display text-4xl">{trip.title}</h1>
      <p className="muted mt-2">
        {trip.destination} · {trip.startDate || "TBD"} → {trip.endDate || "TBD"}
      </p>

      <section className="mt-8 border-t border-[var(--line)] pt-4">
        <h2 className="display text-2xl">Members</h2>
        <ul className="mt-2 space-y-1 text-sm">
          {trip.members.map((m) => (
            <li key={m.id}>
              {m.name}
              {m.email ? ` · ${m.email}` : ""} · {m.role}
              {!m.registered ? " · guest (no app access)" : ""}
            </li>
          ))}
        </ul>
      </section>

      {trip.days.map((day) => (
        <section key={day.id} className="mt-8 border-t border-[var(--line)] pt-4">
          <h2 className="display text-2xl">
            {day.title} {day.date ? `· ${day.date}` : ""}
          </h2>
          <ol className="mt-3 space-y-3">
            {day.activities.map((a, i) => (
              <li key={a.id}>
                <strong>
                  {i + 1}. {a.time ? `${a.time} — ` : ""}
                  {a.title}
                </strong>
                {a.address && <div className="muted text-sm">{a.address}</div>}
                {a.notes && <div className="text-sm">{a.notes}</div>}
              </li>
            ))}
          </ol>
        </section>
      ))}

      <section className="mt-8 border-t border-[var(--line)] pt-4">
        <h2 className="display text-2xl">Expenses</h2>
        <ul className="mt-2 space-y-1 text-sm">
          {trip.expenses.map((e) => (
            <li key={e.id}>
              {e.title}: {e.amount} {e.currency} ({e.category}
              {e.paidByName ? ` · ${e.paidByName}` : ""}
              {e.advance ? " · advance" : ""})
            </li>
          ))}
        </ul>
      </section>

      {settlement && (
        <section className="mt-8 border-t border-[var(--line)] pt-4">
          <h2 className="display text-2xl">Settlement summary</h2>
          <p className="mt-2 text-sm">
            Total {settlement.total.toFixed(2)} {settlement.currency} · Fair share each{" "}
            {settlement.sharePerPerson.toFixed(2)} {settlement.currency}
          </p>
          <table className="mt-4 w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--line)]">
                <th className="py-1">Member</th>
                <th className="py-1">Advance</th>
                <th className="py-1">Paid</th>
                <th className="py-1">Share</th>
                <th className="py-1">Balance</th>
              </tr>
            </thead>
            <tbody>
              {settlement.balances.map((b) => (
                <tr key={b.memberId} className="border-b border-[var(--line)]">
                  <td className="py-1">
                    {b.name}
                    {!b.registered ? " (guest)" : ""}
                  </td>
                  <td className="py-1">{(b.advanceAmount ?? 0).toFixed(2)}</td>
                  <td className="py-1">{b.paid.toFixed(2)}</td>
                  <td className="py-1">{b.share.toFixed(2)}</td>
                  <td className="py-1">
                    {b.net >= 0 ? "+" : ""}
                    {b.net.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {settlement.transfers.length > 0 && (
            <>
              <h3 className="mt-4 font-semibold">Who pays whom</h3>
              <ul className="mt-2 space-y-1 text-sm">
                {settlement.transfers.map((t, i) => (
                  <li key={i}>
                    {t.fromName} → {t.toName}: {t.amount.toFixed(2)} {settlement.currency}
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}
    </div>
  );
}
