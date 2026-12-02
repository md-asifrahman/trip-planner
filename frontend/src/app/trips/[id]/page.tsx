"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Swal from "sweetalert2";
import { Nav } from "@/components/Nav";
import { RequireAuth } from "@/components/RequireAuth";
import { ItineraryPanel } from "@/components/ItineraryPanel";
import { BudgetPanel } from "@/components/BudgetPanel";
import { PackingPanel } from "@/components/PackingPanel";
import { NotesPanel } from "@/components/NotesPanel";
import { MembersPanel } from "@/components/MembersPanel";
import { WeatherPanel } from "@/components/WeatherPanel";
import { ApiError, api } from "@/lib/api";
import { coverBackground } from "@/lib/cover";
import { useAuth } from "@/lib/auth";
import { useTripSocket } from "@/lib/useTripSocket";
import type { TripDetail, TripLifecycleStatus } from "@/lib/types";
import { useT } from "@/lib/i18n";

function EditIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 20h9"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function DeleteIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M10 11v6M14 11v6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function MapLoading() {
  const t = useT();
  return <div className="flex h-[420px] items-center justify-center muted">{t("Loading map…")}</div>;
}

const TripMap = dynamic(() => import("@/components/TripMap").then((m) => m.TripMap), {
  ssr: false,
  loading: () => <MapLoading />,
});

const TABS = ["Itinerary", "Map", "Budget", "Packing", "Notes", "Members"] as const;
type Tab = (typeof TABS)[number];

function statusLabel(status?: string | null) {
  switch ((status || "ACTIVE").toUpperCase()) {
    case "FINISHED":
      return "Finished";
    case "CANCELLED":
      return "Cancelled";
    case "POSTPONED":
      return "Postponed";
    default:
      return "Active";
  }
}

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
  const user = useAuth((s) => s.user);
  const router = useRouter();
  const t = useT();
  const [trip, setTrip] = useState<TripDetail | null>(null);
  const [tab, setTab] = useState<Tab>("Itinerary");
  const [error, setError] = useState("");
  // Set when the trip was deleted or the user lost access while it was open.
  const [gone, setGone] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [postponeOpen, setPostponeOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editForm, setEditForm] = useState({
    title: "",
    destination: "",
    startDate: "",
    endDate: "",
  });
  const [postponeForm, setPostponeForm] = useState({ startDate: "", endDate: "" });

  const load = useCallback(async () => {
    if (!token || !tripId) return;
    try {
      const data = await api<TripDetail>(`/api/trips/${tripId}`, {}, token);
      setTrip(data);
      setGone(false);
      setError("");
    } catch (err) {
      if (err instanceof ApiError && (err.status === 403 || err.status === 404)) {
        // Drop the stale copy so no edit controls stay on screen for a trip we can no longer use.
        setTrip(null);
        setGone(true);
        setEditOpen(false);
        setPostponeOpen(false);
        return;
      }
      setError(err instanceof Error ? err.message : "Failed to load trip");
    }
  }, [token, tripId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await load();
      if (cancelled) return;
    })();
    return () => {
      cancelled = true;
    };
  }, [load]);

  useTripSocket(tripId, load);

  const frozen = !!user?.frozen;
  const locked = !!trip?.locked || trip?.status === "FINISHED" || trip?.status === "CANCELLED";
  const viewOnly = locked || frozen;
  const canEdit = !viewOnly && (trip?.role === "OWNER" || trip?.role === "EDITOR");
  const isOwner = trip?.role === "OWNER";
  const canManageTrip = isOwner && !viewOnly;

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

  function openEdit() {
    if (!trip) return;
    setEditForm({
      title: trip.title || "",
      destination: trip.destination || "",
      startDate: trip.startDate || "",
      endDate: trip.endDate || "",
    });
    setEditOpen(true);
  }

  async function saveBasics(e: FormEvent) {
    e.preventDefault();
    if (!token || !trip) return;
    setSaving(true);
    setError("");
    try {
      const destinations = editForm.destination
        .split("·")
        .map((d) => d.trim())
        .filter(Boolean);
      await api(
        `/api/trips/${trip.id}`,
        {
          method: "PUT",
          body: JSON.stringify({
            title: editForm.title.trim(),
            destination: editForm.destination.trim(),
            destinations: destinations.length ? destinations : [editForm.destination.trim()],
            startDate: editForm.startDate || null,
            endDate: editForm.endDate || null,
          }),
        },
        token
      );
      setEditOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Could not update trip"));
    } finally {
      setSaving(false);
    }
  }

  async function setStatus(status: TripLifecycleStatus, dates?: { startDate?: string; endDate?: string }) {
    if (!token || !trip || !isOwner) return;
    if (status === "FINISHED" || status === "CANCELLED") {
      const question =
        status === "FINISHED"
          ? t("Mark this trip as finished? You will not be able to edit or delete it afterward.")
          : t("Mark this trip as cancelled? You will not be able to edit or delete it afterward.");
      if (!confirm(question)) {
        return;
      }
    }
    setSaving(true);
    setError("");
    try {
      await api(
        `/api/trips/${trip.id}/status`,
        {
          method: "PUT",
          body: JSON.stringify({
            status,
            startDate: dates?.startDate || null,
            endDate: dates?.endDate || null,
          }),
        },
        token
      );
      setPostponeOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Could not update status"));
    } finally {
      setSaving(false);
    }
  }

  async function deleteTrip() {
    if (!token || !trip || !canManageTrip) return;
    const result = await Swal.fire({
      title: t("Delete this trip?"),
      text: t("This permanently removes the trip and all of its data."),
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: t("Delete"),
      cancelButtonText: t("Cancel"),
      confirmButtonColor: "#dc2626",
      cancelButtonColor: "#64748b",
      reverseButtons: true,
      focusCancel: true,
    });
    if (!result.isConfirmed) return;
    try {
      await api(`/api/trips/${trip.id}`, { method: "DELETE" }, token);
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Could not delete trip"));
    }
  }

  if (gone) {
    return (
      <div>
        <Nav />
        <main className="mx-auto max-w-6xl px-4 py-8">
          <div className="panel p-6 sm:p-8">
            <h1 className="display text-3xl">{t("This trip is not available")}</h1>
            <p className="muted mt-2">
              {t("It may have been deleted, or you no longer have access to it.")}
            </p>
            <Link href="/dashboard" className="btn btn-primary mt-5">
              {t("← Back to trips")}
            </Link>
          </div>
        </main>
      </div>
    );
  }

  if (!trip && !error) {
    return (
      <div>
        <Nav />
        <p className="p-8 muted">{t("Loading trip…")}</p>
      </div>
    );
  }

  if (error && !trip) {
    return (
      <div>
        <Nav />
        <p className="p-8 text-red-600">{t(error)}</p>
      </div>
    );
  }

  if (!trip) return null;

  return (
    <div>
      <Nav />
      <main className="mx-auto max-w-6xl px-4 py-6">
        {error && <p className="mb-4 text-sm text-red-600">{t(error)}</p>}

        <div className="mb-6 overflow-hidden rounded-[22px] border border-[var(--line)] shadow-[var(--shadow)]">
          <div
            className="relative min-h-[200px] bg-cover bg-center p-6 text-white sm:min-h-[240px] sm:p-8"
            style={{
              backgroundImage: `linear-gradient(120deg, rgba(7,21,26,0.72), rgba(13,148,136,0.4)), ${coverBackground(trip.coverUrl)}`,
            }}
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm uppercase tracking-[0.18em] text-teal-100">{trip.destination}</p>
                  <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide">
                    {t(statusLabel(trip.status))}
                  </span>
                </div>
                <h1 className="display mt-2 text-4xl sm:text-5xl">{trip.title}</h1>
                <p className="mt-2 text-teal-50/90">
                  {trip.startDate || t("TBD")} → {trip.endDate || t("TBD")} · {trip.baseCurrency}
                  {trip.budgetLimit != null ? ` · ${t("budget {amount}", { amount: trip.budgetLimit })}` : ""}
                </p>
                {locked && (
                  <p className="mt-2 text-sm text-teal-100/90">
                    {t("This trip is {status} — editing and deleting are disabled.", {
                      status: t(statusLabel(trip.status)).toLowerCase(),
                    })}
                  </p>
                )}
                {frozen && !locked && (
                  <p className="mt-2 text-sm text-teal-100/90">
                    {t("Your account is frozen — you can view this trip but cannot make changes.")}
                  </p>
                )}
              </div>
              <div className="no-print flex flex-wrap gap-2">
                <Link href={`/trips/${trip.id}/print`} className="btn btn-on-dark btn-sm">
                  {t("Export PDF")}
                </Link>
                {canManageTrip && (
                  <>
                    <button
                      type="button"
                      className="btn btn-on-dark btn-sm"
                      disabled={saving}
                      onClick={() => setStatus("FINISHED")}
                    >
                      {t("Finish")}
                    </button>
                    <button
                      type="button"
                      className="btn btn-on-dark btn-sm"
                      disabled={saving}
                      onClick={() => setStatus("CANCELLED")}
                    >
                      {t("Cancel")}
                    </button>
                    <button
                      type="button"
                      className="btn btn-on-dark btn-sm"
                      disabled={saving}
                      onClick={() => {
                        setPostponeForm({
                          startDate: trip.startDate || "",
                          endDate: trip.endDate || "",
                        });
                        setPostponeOpen(true);
                      }}
                    >
                      {t("Postpone")}
                    </button>
                  </>
                )}
                {canManageTrip && (
                  <button
                    type="button"
                    className="btn btn-danger-solid btn-icon btn-sm"
                    onClick={deleteTrip}
                    title={t("Delete trip")}
                    aria-label={t("Delete trip")}
                  >
                    <DeleteIcon />
                  </button>
                )}
                {canEdit && (
                  <button
                    type="button"
                    className="btn btn-primary btn-icon btn-sm"
                    onClick={openEdit}
                    title={t("Edit details")}
                    aria-label={t("Edit details")}
                  >
                    <EditIcon />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        <WeatherPanel destination={trip.destination} centerLat={trip.centerLat} centerLng={trip.centerLng} points={mapPoints} />

        <div className="no-print mt-4 flex gap-2 overflow-x-auto pb-2">
          {TABS.map((name) => (
            <button
              key={name}
              type="button"
              className={`btn btn-tab ${tab === name ? "btn-tab-active" : ""}`}
              onClick={() => setTab(name)}
            >
              {t(name)}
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
          {tab === "Budget" && user && (
            <BudgetPanel trip={trip} token={token!} currentUser={user} onChanged={load} />
          )}
          {tab === "Packing" && (
            <PackingPanel trip={trip} token={token!} canEdit={!!canEdit} onChanged={load} />
          )}
          {tab === "Notes" && (
            <NotesPanel trip={trip} token={token!} canEdit={!!canEdit} onChanged={load} />
          )}
          {tab === "Members" && (
            <MembersPanel trip={trip} token={token!} onChanged={load} readOnly={viewOnly} />
          )}
        </div>
      </main>

      {editOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4" onClick={() => setEditOpen(false)}>
          <form
            className="panel w-full max-w-lg p-6"
            onClick={(e) => e.stopPropagation()}
            onSubmit={saveBasics}
          >
            <h2 className="display text-2xl">{t("Edit trip details")}</h2>
            <label className="label mt-4">{t("Title")}</label>
            <input
              className="field"
              required
              value={editForm.title}
              onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
            />
            <label className="label mt-3">{t("Destination")}</label>
            <input
              className="field"
              required
              placeholder={t("City or place (use · to separate multiple)")}
              value={editForm.destination}
              onChange={(e) => setEditForm({ ...editForm, destination: e.target.value })}
            />
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="label">{t("Start date")}</label>
                <input
                  className="field"
                  type="date"
                  value={editForm.startDate}
                  onChange={(e) => setEditForm({ ...editForm, startDate: e.target.value })}
                />
              </div>
              <div>
                <label className="label">{t("End date")}</label>
                <input
                  className="field"
                  type="date"
                  value={editForm.endDate}
                  onChange={(e) => setEditForm({ ...editForm, endDate: e.target.value })}
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" className="btn btn-ghost" onClick={() => setEditOpen(false)}>
                {t("Close")}
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? t("Saving…") : t("Save")}
              </button>
            </div>
          </form>
        </div>
      )}

      {postponeOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          onClick={() => setPostponeOpen(false)}
        >
          <form
            className="panel w-full max-w-lg p-6"
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              setStatus("POSTPONED", {
                startDate: postponeForm.startDate || undefined,
                endDate: postponeForm.endDate || undefined,
              });
            }}
          >
            <h2 className="display text-2xl">{t("Postpone trip")}</h2>
            <p className="muted mt-1 text-sm">{t("Optionally set new dates, then mark the trip as postponed.")}</p>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="label">{t("New start date")}</label>
                <input
                  className="field"
                  type="date"
                  value={postponeForm.startDate}
                  onChange={(e) => setPostponeForm({ ...postponeForm, startDate: e.target.value })}
                />
              </div>
              <div>
                <label className="label">{t("New end date")}</label>
                <input
                  className="field"
                  type="date"
                  value={postponeForm.endDate}
                  onChange={(e) => setPostponeForm({ ...postponeForm, endDate: e.target.value })}
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" className="btn btn-ghost" onClick={() => setPostponeOpen(false)}>
                {t("Close")}
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? t("Saving…") : t("Postpone")}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
