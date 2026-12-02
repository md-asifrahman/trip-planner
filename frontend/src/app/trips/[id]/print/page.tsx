"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { RequireAuth } from "@/components/RequireAuth";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { Settlement, TripDetail } from "@/lib/types";
import { useT } from "@/lib/i18n";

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
  const t = useT();
  const [trip, setTrip] = useState<TripDetail | null>(null);
  const [settlement, setSettlement] = useState<Settlement | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) return;
    api<TripDetail>(`/api/trips/${tripId}`, {}, token)
      .then(setTrip)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load trip"));
    api<Settlement>(`/api/trips/${tripId}/settlement`, {}, token).then(setSettlement).catch(() => null);
  }, [token, tripId]);

  if (error && !trip) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-8">
        {/* Fallback messages are stored in English and translated here; API messages pass through unchanged. */}
        <p className="text-red-600">{t(error)}</p>
        <Link href="/dashboard" className="btn btn-ghost mt-4">
          {t("← Back to trips")}
        </Link>
      </div>
    );
  }

  if (!trip) return <p className="p-8 muted">{t("Preparing export…")}</p>;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <div className="no-print mb-6 flex flex-wrap gap-2">
        <Link href={`/trips/${trip.id}`} className="btn btn-ghost">
          {t("Back")}
        </Link>
        <button type="button" className="btn btn-primary" onClick={() => window.print()}>
          {t("Print / Save PDF")}
        </button>
      </div>

      <h1 className="display text-4xl">{trip.title}</h1>
      <p className="muted mt-2">
        {trip.destination} · {trip.startDate || t("TBD")} → {trip.endDate || t("TBD")}
      </p>

      <section className="mt-8 border-t border-[var(--line)] pt-4">
        <h2 className="display text-2xl">{t("Members")}</h2>
        <ul className="mt-2 space-y-1 text-sm">
          {trip.members.map((m) => (
            <li key={m.id}>
              {m.name}
              {m.email ? ` · ${m.email}` : ""} · {t(m.role)}
              {!m.registered ? ` · ${t("guest (no app access)")}` : ""}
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
        <h2 className="display text-2xl">{t("Expenses")}</h2>
        <ul className="mt-2 space-y-1 text-sm">
          {trip.expenses.map((e) => (
            <li key={e.id}>
              {e.title}: {e.amount} {e.currency} ({t(e.category)}
              {e.paidByName ? ` · ${e.paidByName}` : ""}
              {e.advance ? ` · ${t("advance")}` : ""})
            </li>
          ))}
        </ul>
      </section>

      {settlement && (
        <section className="mt-8 border-t border-[var(--line)] pt-4">
          <h2 className="display text-2xl">{t("Settlement summary")}</h2>
          <p className="mt-2 text-sm">
            {t("Total {total} {currency} · Fair share each {share} {currency}", {
              total: settlement.total.toFixed(2),
              share: settlement.sharePerPerson.toFixed(2),
              currency: settlement.currency,
            })}
          </p>
          <table className="mt-4 w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--line)]">
                <th className="py-1">{t("Member")}</th>
                <th className="py-1">{t("Advance")}</th>
                <th className="py-1">{t("Paid")}</th>
                <th className="py-1">{t("Share")}</th>
                <th className="py-1">{t("Balance")}</th>
              </tr>
            </thead>
            <tbody>
              {settlement.balances.map((b) => (
                <tr key={b.memberId} className="border-b border-[var(--line)]">
                  <td className="py-1">
                    {b.name}
                    {!b.registered ? ` ${t("(guest)")}` : ""}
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
              <h3 className="mt-4 font-semibold">{t("Who pays whom")}</h3>
              <ul className="mt-2 space-y-1 text-sm">
                {settlement.transfers.map((tr, i) => (
                  <li key={i}>
                    {tr.fromName} → {tr.toName}: {tr.amount.toFixed(2)} {settlement.currency}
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
