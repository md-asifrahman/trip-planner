"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BangladeshMap, type DistrictMark } from "@/components/BangladeshMap";
import { Nav } from "@/components/Nav";
import { RequireAuth } from "@/components/RequireAuth";
import { api } from "@/lib/api";
import { fetchDefaultCurrency } from "@/lib/app-defaults";
import { useAuth } from "@/lib/auth";
import { BD_DISTRICTS, BD_DIVISIONS, getBdDistrict, tripDistricts, type BdDistrict, type BdDivisionId } from "@/lib/bd-map";
import { useLanguage, useT } from "@/lib/i18n";
import { PLACES, pick } from "@/lib/places";
import type { TripSummary } from "@/lib/types";

type TripStop = { tripId: string; lat: number; lng: number };

const STATUS_LABELS: Record<string, string> = {
  ACTIVE: "Active",
  FINISHED: "Finished",
  POSTPONED: "Postponed",
};

const DIVISION_ORDER = Object.keys(BD_DIVISIONS) as BdDivisionId[];

/** A finished trip means the district was visited; active or postponed trips mean it is planned. */
function markFor(trips: TripSummary[]): DistrictMark | undefined {
  if (trips.some((t) => t.status === "FINISHED")) return "visited";
  if (trips.length > 0) return "planned";
  return undefined;
}

export default function MyMapPage() {
  return (
    <RequireAuth>
      <MyMap />
    </RequireAuth>
  );
}

function MyMap() {
  const t = useT();
  const { lang } = useLanguage();
  const token = useAuth((s) => s.token);
  const [trips, setTrips] = useState<TripSummary[] | null>(null);
  const [stops, setStops] = useState<TripStop[]>([]);
  const [error, setError] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    Promise.all([
      api<TripSummary[]>("/api/trips", {}, token),
      // Stops only add precision; the map still works from destinations and trip centres without them.
      api<TripStop[]>("/api/trips/stops", {}, token).catch(() => []),
    ])
      .then(([tripList, stopList]) => {
        if (cancelled) return;
        setTrips(tripList);
        setStops(stopList);
      })
      .catch((err) => {
        if (!cancelled) {
          setTrips([]);
          setError(err instanceof Error ? err.message : "Could not load your trips");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  // District id → the user's trips there. Cancelled trips never mark a district.
  const tripsByDistrict = useMemo(() => {
    const byTrip = new Map<string, TripStop[]>();
    for (const s of stops) byTrip.set(s.tripId, [...(byTrip.get(s.tripId) ?? []), s]);
    const result = new Map<string, TripSummary[]>();
    for (const trip of trips ?? []) {
      if (trip.status === "CANCELLED") continue;
      for (const id of tripDistricts({ ...trip, stops: byTrip.get(trip.id) ?? [] })) {
        result.set(id, [...(result.get(id) ?? []), trip]);
      }
    }
    return result;
  }, [trips, stops]);

  const marks = useMemo(() => {
    const m = new Map<string, DistrictMark>();
    for (const [id, list] of tripsByDistrict) {
      const mark = markFor(list);
      if (mark) m.set(id, mark);
    }
    return m;
  }, [tripsByDistrict]);

  const visitedCount = [...marks.values()].filter((m) => m === "visited").length;
  const plannedCount = marks.size - visitedCount;
  const selected = selectedId ? getBdDistrict(selectedId) : undefined;

  function select(id: string) {
    setSelectedId(id);
    // On narrow screens the panel sits below the map; bring it into view.
    if (window.matchMedia("(max-width: 1023px)").matches) {
      requestAnimationFrame(() => panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    }
  }

  return (
    <div>
      <Nav />
      <main className="mx-auto max-w-6xl px-4 py-6 sm:py-10">
        <header className="mb-6">
          <h1 className="display text-4xl sm:text-5xl">{t("My Bangladesh map")}</h1>
          <p className="muted mt-2 max-w-2xl">
            {t("Every district you have a trip in lights up. Pick a district to see your trips there or plan a new one.")}
          </p>
          {trips && (
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
              <span className="font-semibold">
                {t("{count} of {total} districts", { count: marks.size, total: BD_DISTRICTS.length })}
              </span>
              <Legend color="var(--brand)" label={t("Visited ({count})", { count: visitedCount })} />
              <Legend color="var(--accent)" label={t("Planned ({count})", { count: plannedCount })} />
            </div>
          )}
        </header>

        {error && <p className="mb-4 text-sm text-red-600">{t(error)}</p>}

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
          <section className="panel p-4 sm:p-6">
            <label className="label" htmlFor="district-select">
              {t("Find a district")}
            </label>
            <select
              id="district-select"
              className="field mb-4"
              value={selectedId ?? ""}
              onChange={(e) => e.target.value && select(e.target.value)}
            >
              <option value="">{t("Choose a district…")}</option>
              {DIVISION_ORDER.map((div) => (
                <optgroup key={div} label={t("{division} division", { division: BD_DIVISIONS[div][lang] })}>
                  {BD_DISTRICTS.filter((d) => d.division === div)
                    .sort((a, b) => a.name[lang].localeCompare(b.name[lang], lang))
                    .map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name[lang]}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>

            {trips === null ? (
              <div className="mx-auto aspect-[600/847] w-full max-w-[500px] animate-pulse rounded-2xl bg-[var(--bg-inset)]" />
            ) : (
              <BangladeshMap marks={marks} selectedId={selectedId} onSelect={select} />
            )}

            <p className="muted mt-4 text-xs">
              {t("District boundaries: Bangladesh Bureau of Statistics / OCHA, via geoBoundaries (CC BY 3.0 IGO).")}
            </p>
          </section>

          <aside ref={panelRef} className="scroll-mt-24">
            {selected ? (
              <DistrictPanel
                key={selected.id}
                district={selected}
                trips={tripsByDistrict.get(selected.id) ?? []}
                onClose={() => setSelectedId(null)}
              />
            ) : (
              <div className="panel p-5">
                <h2 className="display text-2xl">{t("Pick a district")}</h2>
                <p className="muted mt-2 text-sm">
                  {t("Tap any district on the map, or choose one from the list.")}
                </p>
                {marks.size > 0 && (
                  <>
                    <h3 className="mt-5 font-sans text-xs font-semibold uppercase tracking-[0.16em] text-[var(--brand-deep)]">
                      {t("Your districts")}
                    </h3>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {BD_DISTRICTS.filter((d) => marks.has(d.id)).map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => select(d.id)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] px-3 py-1 text-sm hover:border-[var(--brand)]"
                        >
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ background: marks.get(d.id) === "visited" ? "var(--brand)" : "var(--accent)" }}
                            aria-hidden="true"
                          />
                          {d.name[lang]}
                        </button>
                      ))}
                    </div>
                  </>
                )}
                {trips && marks.size === 0 && (
                  <p className="mt-4 text-sm">{t("No trips on the map yet. Pick a district to plan your first one.")}</p>
                )}
              </div>
            )}
          </aside>
        </div>
      </main>
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="h-3 w-3 rounded-sm" style={{ background: color }} aria-hidden="true" />
      {label}
    </span>
  );
}

function DistrictPanel({
  district,
  trips,
  onClose,
}: {
  district: BdDistrict;
  trips: TripSummary[];
  onClose: () => void;
}) {
  const t = useT();
  const { lang } = useLanguage();
  const router = useRouter();
  const token = useAuth((s) => s.token);
  const name = district.name[lang];
  const [title, setTitle] = useState(() => t("{district} trip", { district: name }));
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const places = PLACES.filter((p) => p.district === district.id);

  async function planTrip(e: FormEvent) {
    e.preventDefault();
    if (!token || saving) return;
    if (startDate && endDate && endDate < startDate) {
      setError("The end date can't be before the start date.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const currency = await fetchDefaultCurrency(token);
      const trip = await api<{ id: string }>(
        "/api/trips",
        {
          method: "POST",
          body: JSON.stringify({
            title: title.trim() || t("{district} trip", { district: name }),
            destination: `${name}, ${t("Bangladesh")}`,
            startDate: startDate || null,
            endDate: endDate || null,
            baseCurrency: currency,
            centerLat: district.center.lat,
            centerLng: district.center.lng,
          }),
        },
        token
      );
      router.push(`/trips/${trip.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the trip");
      setSaving(false);
    }
  }

  return (
    <div className="panel p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--brand-deep)]">
            {t("{division} division", { division: BD_DIVISIONS[district.division][lang] })}
          </p>
          <h2 className="display mt-1 text-3xl">{name}</h2>
        </div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label={t("Close")}>
          ×
        </button>
      </div>

      <h3 className="mt-5 font-sans text-xs font-semibold uppercase tracking-[0.16em] text-[var(--brand-deep)]">
        {t("Your trips here")}
      </h3>
      {trips.length === 0 ? (
        <p className="muted mt-2 text-sm">{t("No trips here yet.")}</p>
      ) : (
        <ul className="mt-2 divide-y divide-[var(--line)]">
          {trips.map((trip) => (
            <li key={trip.id}>
              <Link
                href={`/trips/${trip.id}`}
                className="flex items-center justify-between gap-3 py-2.5 hover:text-[var(--brand-deep)]"
              >
                <span className="min-w-0">
                  <span className="block truncate font-medium">{trip.title}</span>
                  {trip.startDate && (
                    <span className="muted block text-xs">
                      {trip.startDate}
                      {trip.endDate && trip.endDate !== trip.startDate ? ` → ${trip.endDate}` : ""}
                    </span>
                  )}
                </span>
                <span
                  className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold text-white"
                  style={{ background: trip.status === "FINISHED" ? "var(--brand)" : "var(--accent)" }}
                >
                  {t(STATUS_LABELS[trip.status ?? "ACTIVE"] ?? "Active")}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {places.length > 0 && (
        <>
          <h3 className="mt-5 font-sans text-xs font-semibold uppercase tracking-[0.16em] text-[var(--brand-deep)]">
            {t("Places to see")}
          </h3>
          <div className="mt-2 flex flex-wrap gap-2">
            {places.map((p) => (
              <Link
                key={p.id}
                href={`/explore/${p.id}`}
                className="rounded-full border border-[var(--line)] px-3 py-1 text-sm hover:border-[var(--brand)]"
              >
                {pick(p.name, lang)}
              </Link>
            ))}
          </div>
        </>
      )}

      <form onSubmit={planTrip} className="mt-6 border-t border-[var(--line)] pt-5">
        <h3 className="display text-xl">{t("Plan a trip here")}</h3>
        {error && <p className="mt-2 text-sm text-red-600">{t(error)}</p>}
        <label className="label mt-3" htmlFor="plan-title">
          {t("Title")}
        </label>
        <input id="plan-title" className="field" required value={title} onChange={(e) => setTitle(e.target.value)} />
        <div className="mt-3 grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="plan-start">
              {t("Start date")}
            </label>
            <input
              id="plan-start"
              className="field"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="plan-end">
              {t("End date")}
            </label>
            <input
              id="plan-end"
              className="field"
              type="date"
              min={startDate || undefined}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>
        </div>
        <p className="muted mt-2 text-xs">{t("Dates are optional; with both, a day is added for each date.")}</p>
        <button className="btn btn-primary mt-4 w-full" disabled={saving}>
          {saving ? t("Creating…") : t("Create trip")}
        </button>
      </form>
    </div>
  );
}
