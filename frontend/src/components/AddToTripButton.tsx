"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { emptyDraft, loadGuestDraft, saveGuestDraft } from "@/lib/guest-draft";
import { useLanguage, useT } from "@/lib/i18n";
import { districtName, ITINERARY_CATEGORY, pick, type Place } from "@/lib/places";
import type { TripDetail, TripSummary } from "@/lib/types";

const NEW_DAY = "__new__";

/** Trips the user can still add stops to. */
function editable(trip: TripSummary) {
  return (trip.role === "OWNER" || trip.role === "EDITOR") && !trip.locked && (trip.status ?? "ACTIVE") === "ACTIVE";
}

export function AddToTripButton({ place }: { place: Place }) {
  const t = useT();
  const { lang } = useLanguage();
  const { user, token, hydrated } = useAuth();
  const [open, setOpen] = useState(false);
  const [guestAdded, setGuestAdded] = useState(false);

  const name = pick(place.name, lang);
  const district = districtName(place.district, lang);

  function addToDraft() {
    const draft = loadGuestDraft() ?? emptyDraft("BDT");
    if (!draft.places.some((p) => p.name === name)) {
      draft.places.push({ id: crypto.randomUUID(), name, note: district });
    }
    if (!draft.destination.trim()) draft.destination = district;
    saveGuestDraft(draft);
    setGuestAdded(true);
  }

  if (!hydrated) {
    return <div className="h-11 w-40 animate-pulse rounded-xl bg-[var(--line)]" aria-hidden="true" />;
  }

  if (!user || !token) {
    return guestAdded ? (
      <p className="text-sm">
        {t("Added to your draft.")}{" "}
        <Link href="/draft" className="font-semibold text-[var(--brand-deep)]">
          {t("Open draft")}
        </Link>
      </p>
    ) : (
      <button type="button" className="btn btn-primary" onClick={addToDraft}>
        {t("Add to my draft")}
      </button>
    );
  }

  return (
    <>
      <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>
        {t("Add to trip")}
      </button>
      {open && (
        <AddToTripModal
          token={token}
          place={place}
          title={name}
          address={`${district}, ${t("Bangladesh")}`}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

function AddToTripModal({
  token,
  place,
  title,
  address,
  onClose,
}: {
  token: string;
  place: Place;
  title: string;
  address: string;
  onClose: () => void;
}) {
  const t = useT();
  const [trips, setTrips] = useState<TripSummary[] | null>(null);
  const [tripId, setTripId] = useState("");
  const [trip, setTrip] = useState<TripDetail | null>(null);
  const [dayId, setDayId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [addedTo, setAddedTo] = useState<TripDetail | null>(null);

  useEffect(() => {
    let cancelled = false;
    api<TripSummary[]>("/api/trips", {}, token)
      .then((all) => {
        if (cancelled) return;
        const usable = all.filter(editable);
        setTrips(usable);
        if (usable[0]) setTripId(usable[0].id);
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

  useEffect(() => {
    if (!tripId) return;
    let cancelled = false;
    api<TripDetail>(`/api/trips/${tripId}`, {}, token)
      .then((detail) => {
        if (cancelled) return;
        setTrip(detail);
        setDayId(detail.days[0]?.id ?? NEW_DAY);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load the trip");
      });
    return () => {
      cancelled = true;
    };
  }, [tripId, token]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!trip) return;
    setSaving(true);
    setError("");
    try {
      let targetDay = dayId;
      if (targetDay === NEW_DAY) {
        // The server names the day ("Day n") when no title is sent.
        const day = await api<{ id: string }>(
          `/api/trips/${trip.id}/days`,
          { method: "POST", body: JSON.stringify({}) },
          token
        );
        targetDay = day.id;
      }
      await api(
        `/api/trips/${trip.id}/days/${targetDay}/activities`,
        {
          method: "POST",
          body: JSON.stringify({
            title,
            category: ITINERARY_CATEGORY,
            address,
            lat: place.lat,
            lng: place.lng,
          }),
        },
        token
      );
      setAddedTo(trip);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add the place");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[1000] flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <form
        className="panel max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl p-5 sm:rounded-[var(--radius)] sm:p-6"
        onClick={(e) => e.stopPropagation()}
        onSubmit={onSubmit}
      >
        <h2 className="display text-2xl">{t("Add to trip")}</h2>
        <p className="muted mt-1 text-sm">{title}</p>

        {error && <p className="mt-3 text-sm text-red-600">{t(error)}</p>}

        {addedTo ? (
          <div className="mt-5 space-y-4">
            <p className="text-sm">{t("Added to {trip}.", { trip: addedTo.title })}</p>
            <div className="flex flex-wrap gap-2">
              <Link href={`/trips/${addedTo.id}`} className="btn btn-primary">
                {t("Open trip")}
              </Link>
              <button type="button" className="btn btn-ghost" onClick={onClose}>
                {t("Close")}
              </button>
            </div>
          </div>
        ) : trips === null ? (
          <p className="muted mt-5 text-sm">{t("Loading trips…")}</p>
        ) : trips.length === 0 ? (
          <div className="mt-5 space-y-4">
            <p className="text-sm">{t("You have no active trips you can edit yet.")}</p>
            <div className="flex flex-wrap gap-2">
              <Link href="/dashboard" className="btn btn-primary">
                {t("Plan a trip")}
              </Link>
              <button type="button" className="btn btn-ghost" onClick={onClose}>
                {t("Close")}
              </button>
            </div>
          </div>
        ) : (
          <>
            <label className="label mt-4">{t("Trip")}</label>
            <select className="field" value={tripId} onChange={(e) => setTripId(e.target.value)}>
              {trips.map((tr) => (
                <option key={tr.id} value={tr.id}>
                  {tr.title}
                </option>
              ))}
            </select>

            <label className="label mt-4">{t("Day")}</label>
            <select
              className="field"
              value={dayId}
              onChange={(e) => setDayId(e.target.value)}
              disabled={!trip || trip.id !== tripId}
            >
              {trip?.id === tripId &&
                trip.days.map((d, i) => (
                  <option key={d.id} value={d.id}>
                    {d.title || t("Day {n}", { n: i + 1 })}
                  </option>
                ))}
              <option value={NEW_DAY}>{t("+ New day")}</option>
            </select>

            <div className="mt-6 flex flex-wrap justify-end gap-2">
              <button type="button" className="btn btn-ghost" onClick={onClose}>
                {t("Cancel")}
              </button>
              <button className="btn btn-primary" disabled={saving || !trip || trip.id !== tripId}>
                {saving ? t("Adding…") : t("Add")}
              </button>
            </div>
          </>
        )}
      </form>
    </div>
  );
}
