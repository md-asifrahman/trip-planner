"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Nav } from "@/components/Nav";
import { useAuth } from "@/lib/auth";
import { claimGuestDraft } from "@/lib/claim-guest-draft";
import {
  clearGuestDraft,
  draftHasContent,
  emptyDraft,
  loadGuestDraft,
  saveGuestDraft,
  type GuestDraft,
  type GuestDraftPlace,
} from "@/lib/guest-draft";
import { fetchDefaultCurrency } from "@/lib/app-defaults";

function newPlace(): GuestDraftPlace {
  return { id: crypto.randomUUID(), name: "", note: "" };
}

export default function DraftPage() {
  const { user, token, hydrated } = useAuth();
  const router = useRouter();
  const [draft, setDraft] = useState<GuestDraft>(emptyDraft);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [error, setError] = useState("");
  const [savedFlash, setSavedFlash] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [existing, defaultCurrency] = await Promise.all([
        Promise.resolve(loadGuestDraft()),
        fetchDefaultCurrency(token),
      ]);
      if (cancelled) return;
      if (!existing || !draftHasContent(existing)) {
        const next = existing
          ? { ...existing, baseCurrency: defaultCurrency }
          : emptyDraft(defaultCurrency);
        setDraft(next);
      } else {
        setDraft(existing);
      }
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  function update(patch: Partial<GuestDraft>) {
    setDraft((prev) => ({ ...prev, ...patch }));
  }

  function persist(next: GuestDraft) {
    const saved = saveGuestDraft(next);
    setDraft(saved);
    setSavedFlash(true);
    window.setTimeout(() => setSavedFlash(false), 1200);
  }

  function onSave(e?: FormEvent) {
    e?.preventDefault();
    setError("");
    setSaving(true);
    try {
      persist(draft);
    } finally {
      setSaving(false);
    }
  }

  function addPlace() {
    update({ places: [...draft.places, newPlace()] });
  }

  function updatePlace(id: string, patch: Partial<GuestDraftPlace>) {
    update({
      places: draft.places.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    });
  }

  function removePlace(id: string) {
    update({ places: draft.places.filter((p) => p.id !== id) });
  }

  function goAuth(path: "/register" | "/login") {
    persist(draft);
    router.push(path);
  }

  async function onClaim() {
    if (!token) {
      goAuth("/register");
      return;
    }
    setError("");
    setClaiming(true);
    try {
      persist(draft);
      const tripId = await claimGuestDraft(token);
      router.push(`/trips/${tripId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save draft");
    } finally {
      setClaiming(false);
    }
  }

  function onClear() {
    clearGuestDraft();
    fetchDefaultCurrency(token).then((currency) => setDraft(emptyDraft(currency)));
  }

  if (!ready || !hydrated) {
    return (
      <div>
        <Nav />
        <main className="mx-auto max-w-2xl px-4 py-16">
          <div className="h-40 animate-pulse rounded-2xl bg-[var(--line)]/50" />
        </main>
      </div>
    );
  }

  return (
    <div>
      <Nav />
      <main className="mx-auto max-w-2xl px-4 py-6 sm:py-10">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <Link href="/" className="btn btn-ghost btn-sm">
            ← Back
          </Link>
          {savedFlash && <span className="text-sm font-medium text-[var(--brand-deep)]">Saved locally</span>}
        </div>

        <div className="mb-5 rounded-2xl border border-[var(--brand)]/30 bg-[color-mix(in_srgb,var(--brand)_10%,var(--bg-elevated))] px-4 py-3 text-sm">
          <p className="font-semibold text-[var(--brand-deep)]">Guest draft — stays on this device</p>
          <p className="muted mt-1">
            Sketch a trip without signing up. When you create an account, you can move it into your trips.
          </p>
        </div>

        <form className="panel space-y-4 p-5 sm:p-6" onSubmit={onSave}>
          <h1 className="display text-3xl">Quick trip draft</h1>

          <div>
            <label className="label">Trip title</label>
            <input
              className="field"
              value={draft.title}
              onChange={(e) => update({ title: e.target.value })}
              placeholder="Summer escape"
            />
          </div>

          <div>
            <label className="label">Destination</label>
            <input
              className="field"
              value={draft.destination}
              onChange={(e) => update({ destination: e.target.value })}
              placeholder="Lisbon, Portugal"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="label">Start date</label>
              <input
                className="field"
                type="date"
                value={draft.startDate}
                onChange={(e) => update({ startDate: e.target.value })}
              />
            </div>
            <div>
              <label className="label">End date</label>
              <input
                className="field"
                type="date"
                value={draft.endDate}
                onChange={(e) => update({ endDate: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="label">Currency</label>
              <input
                className="field"
                value={draft.baseCurrency}
                onChange={(e) => update({ baseCurrency: e.target.value.toUpperCase() })}
                maxLength={3}
              />
            </div>
            <div>
              <label className="label">Rough budget</label>
              <input
                className="field"
                type="number"
                min="0"
                step="1"
                value={draft.budgetLimit}
                onChange={(e) => update({ budgetLimit: e.target.value })}
                placeholder="1200"
              />
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <label className="label mb-0">Places to visit</label>
              <button type="button" className="btn btn-soft btn-sm" onClick={addPlace}>
                Add place
              </button>
            </div>
            <ul className="space-y-2">
              {draft.places.length === 0 && (
                <li className="muted rounded-xl border border-dashed border-[var(--line)] px-3 py-4 text-sm">
                  No places yet — add a café, museum, or viewpoint.
                </li>
              )}
              {draft.places.map((place) => (
                <li
                  key={place.id}
                  className="grid grid-cols-1 gap-2 rounded-xl border border-[var(--line)] p-3 sm:grid-cols-[1fr_1fr_auto]"
                >
                  <input
                    className="field"
                    placeholder="Place name"
                    value={place.name}
                    onChange={(e) => updatePlace(place.id, { name: e.target.value })}
                  />
                  <input
                    className="field"
                    placeholder="Note (optional)"
                    value={place.note || ""}
                    onChange={(e) => updatePlace(place.id, { note: e.target.value })}
                  />
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => removePlace(place.id)}
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <label className="label">Notes</label>
            <textarea
              className="field min-h-28"
              value={draft.notes}
              onChange={(e) => update({ notes: e.target.value })}
              placeholder="Flights, vibes, must-sees…"
            />
          </div>

          {error && (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">
              {error}
            </p>
          )}

          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <button type="submit" className="btn btn-soft" disabled={saving}>
              {saving ? "Saving…" : "Save on this device"}
            </button>
            {user ? (
              <button
                type="button"
                className="btn btn-primary"
                disabled={claiming || !draftHasContent(draft)}
                onClick={onClaim}
              >
                {claiming ? "Saving to account…" : "Save to my account"}
              </button>
            ) : (
              <>
                <button type="button" className="btn btn-primary" onClick={() => goAuth("/register")}>
                  Sign up to keep this trip
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => goAuth("/login")}>
                  Log in
                </button>
              </>
            )}
            {draftHasContent(draft) && (
              <button type="button" className="btn btn-ghost" onClick={onClear}>
                Clear draft
              </button>
            )}
          </div>

          <p className="muted text-xs">
            Prefer a guided example?{" "}
            <Link href="/demo" className="underline">
              Open the demo trip
            </Link>
            .
          </p>
        </form>
      </main>
    </div>
  );
}
