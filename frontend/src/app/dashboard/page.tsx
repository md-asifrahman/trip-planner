"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { differenceInCalendarDays, parseISO } from "date-fns";
import { Nav } from "@/components/Nav";
import { RequireAuth } from "@/components/RequireAuth";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { COVER_PRESETS } from "@/lib/travel";
import type { TripSummary } from "@/lib/types";

function countdown(start?: string | null) {
  if (!start) return "Dates TBD";
  const days = differenceInCalendarDays(parseISO(start), new Date());
  if (days > 1) return `${days} days to go`;
  if (days === 1) return "Tomorrow";
  if (days === 0) return "Starts today";
  return "In progress / past";
}

export default function DashboardPage() {
  return (
    <RequireAuth>
      <DashboardInner />
    </RequireAuth>
  );
}

function DashboardInner() {
  const token = useAuth((s) => s.token);
  const [trips, setTrips] = useState<TripSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    title: "",
    destination: "",
    startDate: "",
    endDate: "",
    baseCurrency: "USD",
    budgetLimit: "",
  });

  async function load() {
    if (!token) return;
    setLoading(true);
    try {
      const data = await api<TripSummary[]>("/api/trips", {}, token);
      setTrips(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load trips");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const cover = useMemo(() => COVER_PRESETS[Math.floor(Math.random() * COVER_PRESETS.length)], [open]);

  async function createTrip(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    setError("");
    try {
      const trip = await api<{ id: string }>(
        "/api/trips",
        {
          method: "POST",
          body: JSON.stringify({
            title: form.title,
            destination: form.destination,
            startDate: form.startDate || null,
            endDate: form.endDate || null,
            baseCurrency: form.baseCurrency,
            budgetLimit: form.budgetLimit ? Number(form.budgetLimit) : null,
            coverUrl: cover,
          }),
        },
        token
      );
      setOpen(false);
      setForm({ title: "", destination: "", startDate: "", endDate: "", baseCurrency: "USD", budgetLimit: "" });
      window.location.href = `/trips/${trip.id}`;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create trip");
    }
  }

  return (
    <div>
      <Nav />
      <main className="mx-auto max-w-6xl px-4 py-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="display text-4xl sm:text-5xl">Your trips</h1>
            <p className="muted mt-2">Map routes, budgets, packing — all in one place.</p>
          </div>
          <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>
            New trip
          </button>
        </div>

        {error && <p className="mb-4 text-sm text-red-600">{error}</p>}

        {loading ? (
          <p className="muted">Loading trips…</p>
        ) : trips.length === 0 ? (
          <div className="panel animate-fade-up p-10 text-center">
            <h2 className="display text-2xl">No trips yet</h2>
            <p className="muted mt-2">Create your first adventure and invite friends.</p>
            <button type="button" className="btn btn-accent mt-6" onClick={() => setOpen(true)}>
              Plan a trip
            </button>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {trips.map((trip, i) => (
              <Link
                key={trip.id}
                href={`/trips/${trip.id}`}
                className="panel group overflow-hidden transition hover:-translate-y-1"
                style={{ animationDelay: `${i * 0.05}s` }}
              >
                <div
                  className="h-36 bg-cover bg-center transition duration-500 group-hover:scale-[1.03]"
                  style={{
                    backgroundImage: `linear-gradient(to top, rgba(7,21,26,0.55), transparent), url(${trip.coverUrl || COVER_PRESETS[0]})`,
                  }}
                />
                <div className="p-4">
                  <h2 className="display text-xl">{trip.title}</h2>
                  <p className="muted mt-1 text-sm">{trip.destination}</p>
                  <div className="mt-3 flex items-center justify-between text-xs font-semibold uppercase tracking-wide">
                    <span className="text-[var(--brand-deep)]">{countdown(trip.startDate)}</span>
                    <span className="rounded-full bg-[var(--accent-soft)] px-2 py-1 text-[var(--accent)]">{trip.role}</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4" onClick={() => setOpen(false)}>
          <form
            className="panel w-full max-w-lg p-6"
            onClick={(e) => e.stopPropagation()}
            onSubmit={createTrip}
          >
            <h2 className="display text-2xl">New trip</h2>
            <label className="label mt-4">Title</label>
            <input className="field" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Tokyo spring break" />
            <label className="label mt-3">Destination</label>
            <input className="field" required value={form.destination} onChange={(e) => setForm({ ...form, destination: e.target.value })} placeholder="Tokyo, Japan" />
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div>
                <label className="label">Start</label>
                <input className="field" type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
              </div>
              <div>
                <label className="label">End</label>
                <input className="field" type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div>
                <label className="label">Currency</label>
                <input className="field" value={form.baseCurrency} onChange={(e) => setForm({ ...form, baseCurrency: e.target.value })} />
              </div>
              <div>
                <label className="label">Budget limit</label>
                <input className="field" type="number" min="0" value={form.budgetLimit} onChange={(e) => setForm({ ...form, budgetLimit: e.target.value })} />
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
              <button type="submit" className="btn btn-primary">Create</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
