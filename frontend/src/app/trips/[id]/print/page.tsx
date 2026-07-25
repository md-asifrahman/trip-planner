"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { RequireAuth } from "@/components/RequireAuth";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { TripDetail } from "@/lib/types";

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

  useEffect(() => {
    if (!token) return;
    api<TripDetail>(`/api/trips/${tripId}`, {}, token).then(setTrip);
  }, [token, tripId]);

  if (!trip) return <p className="p-8 muted">Preparing export…</p>;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <div className="no-print mb-6 flex gap-2">
        <Link href={`/trips/${trip.id}`} className="btn btn-ghost">Back</Link>
        <button type="button" className="btn btn-primary" onClick={() => window.print()}>Print / Save PDF</button>
      </div>
      <h1 className="display text-4xl">{trip.title}</h1>
      <p className="muted mt-2">{trip.destination} · {trip.startDate} → {trip.endDate}</p>
      {trip.days.map((day) => (
        <section key={day.id} className="mt-8 border-t border-[var(--line)] pt-4">
          <h2 className="display text-2xl">{day.title} {day.date ? `· ${day.date}` : ""}</h2>
          <ol className="mt-3 space-y-3">
            {day.activities.map((a, i) => (
              <li key={a.id}>
                <strong>{i + 1}. {a.time ? `${a.time} — ` : ""}{a.title}</strong>
                {a.address && <div className="muted text-sm">{a.address}</div>}
                {a.notes && <div className="text-sm">{a.notes}</div>}
              </li>
            ))}
          </ol>
        </section>
      ))}
      <section className="mt-8 border-t border-[var(--line)] pt-4">
        <h2 className="display text-2xl">Budget</h2>
        <ul className="mt-2 space-y-1 text-sm">
          {trip.expenses.map((e) => (
            <li key={e.id}>{e.title}: {e.amount} {e.currency} ({e.category})</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
