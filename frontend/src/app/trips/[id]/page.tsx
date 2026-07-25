"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Nav } from "@/components/Nav";
import { RequireAuth } from "@/components/RequireAuth";
import { ItineraryPanel } from "@/components/ItineraryPanel";
import { BudgetPanel } from "@/components/BudgetPanel";
import { PackingPanel } from "@/components/PackingPanel";
import { NotesPanel } from "@/components/NotesPanel";
import { MembersPanel } from "@/components/MembersPanel";
import { WeatherPanel } from "@/components/WeatherPanel";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useTripSocket } from "@/lib/useTripSocket";
import type { TripDetail } from "@/lib/types";

const TripMap = dynamic(() => import("@/components/TripMap").then((m) => m.TripMap), {
  ssr: false,
  loading: () => <div className="flex h-[420px] items-center justify-center muted">Loading map…</div>,
});

const TABS = ["Itinerary", "Map", "Budget", "Packing", "Notes", "Members"] as const;
type Tab = (typeof TABS)[number];

export default function TripPage() {
  return (
    <RequireAuth>
      <TripInner />
    </RequireAuth>
  );
}

function TripInner() {
  const params = useParams();
  const tripId = params.id as string;
  const token = useAuth((s) => s.token);
  const router = useRouter();
  const [trip, setTrip] = useState<TripDetail | null>(null);
  const [tab, setTab] = useState<Tab>("Itinerary");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!token || !tripId) return;
    try {
      const data = await api<TripDetail>(`/api/trips/${tripId}`, {}, token);
      setTrip(data);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load trip");
    }
  }, [token, tripId]);

  useEffect(() => {
    load();
  }, [load]);

  useTripSocket(tripId, load);

  const canEdit = trip?.role === "OWNER" || trip?.role === "EDITOR";

  const mapPoints = useMemo(() => {
    if (!trip) return [];
    return trip.days.flatMap((d) =>
      d.activities
        .filter((a) => a.lat != null && a.lng != null)
        .map((a) => ({
          id: a.id,
          title: a.title,
          lat: a.lat as number,
          lng: a.lng as number,
          category: a.category,
        }))
    );
  }, [trip]);

  async function deleteTrip() {
    if (!token || !trip || trip.role !== "OWNER") return;
    if (!confirm("Delete this trip permanently?")) return;
    await api(`/api/trips/${trip.id}`, { method: "DELETE" }, token);
    router.push("/dashboard");
  }

  if (!trip && !error) {
    return (
      <div>
        <Nav />
        <p className="p-8 muted">Loading trip…</p>
      </div>
    );
  }

  if (error && !trip) {
    return (
      <div>
        <Nav />
        <p className="p-8 text-red-600">{error}</p>
      </div>
    );
  }

  if (!trip) return null;

  return (
    <div>
      <Nav />
      <main className="mx-auto max-w-6xl px-4 py-6">
        <div className="mb-6 overflow-hidden rounded-[22px] border border-[var(--line)] shadow-[var(--shadow)]">
          <div
            className="relative min-h-[200px] bg-cover bg-center p-6 text-white sm:min-h-[240px] sm:p-8"
            style={{
              backgroundImage: `linear-gradient(120deg, rgba(7,21,26,0.72), rgba(13,148,136,0.4)), url(${trip.coverUrl || "https://images.unsplash.com/photo-1488646953014-85cb44e25828?w=1200&q=80"})`,
            }}
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-sm uppercase tracking-[0.18em] text-teal-100">{trip.destination}</p>
                <h1 className="display mt-2 text-4xl sm:text-5xl">{trip.title}</h1>
                <p className="mt-2 text-teal-50/90">
                  {trip.startDate || "TBD"} → {trip.endDate || "TBD"} · {trip.baseCurrency}
                  {trip.budgetLimit != null ? ` · budget ${trip.budgetLimit}` : ""}
                </p>
              </div>
              <div className="no-print flex flex-wrap gap-2">
                <Link href={`/trips/${trip.id}/print`} className="btn border border-white/40 bg-white/15 px-4 py-2 text-sm text-white">
                  Export
                </Link>
                {trip.role === "OWNER" && (
                  <button type="button" className="btn btn-danger bg-white/10 px-4 py-2 text-sm text-white" onClick={deleteTrip}>
                    Delete
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        <WeatherPanel destination={trip.destination} centerLat={trip.centerLat} centerLng={trip.centerLng} points={mapPoints} />

        <div className="no-print mt-4 flex gap-2 overflow-x-auto pb-2">
          {TABS.map((t) => (
            <button
              key={t}
              type="button"
              className={`btn px-4 py-2 text-sm ${tab === t ? "btn-primary" : "btn-ghost"}`}
              onClick={() => setTab(t)}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="mt-4">
          {tab === "Itinerary" && (
            <ItineraryPanel trip={trip} token={token!} canEdit={!!canEdit} onChanged={load} />
          )}
          {tab === "Map" && (
            <div className="panel p-3 sm:p-4">
              <TripMap points={mapPoints} />
            </div>
          )}
          {tab === "Budget" && (
            <BudgetPanel trip={trip} token={token!} canEdit={!!canEdit} onChanged={load} />
          )}
          {tab === "Packing" && (
            <PackingPanel trip={trip} token={token!} canEdit={!!canEdit} onChanged={load} />
          )}
          {tab === "Notes" && (
            <NotesPanel trip={trip} token={token!} canEdit={!!canEdit} onChanged={load} />
          )}
          {tab === "Members" && (
            <MembersPanel trip={trip} token={token!} onChanged={load} />
          )}
        </div>
      </main>
    </div>
  );
}
