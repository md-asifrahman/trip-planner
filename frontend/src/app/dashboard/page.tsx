"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { differenceInCalendarDays, parseISO } from "date-fns";
import { Nav } from "@/components/Nav";
import { RequireAuth } from "@/components/RequireAuth";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { fetchDefaultCurrency } from "@/lib/app-defaults";
import { toBnDigits, useLanguage, useT } from "@/lib/i18n";
import { COVER_PRESETS, locateDestination } from "@/lib/travel";
import { coverBackground } from "@/lib/cover";
import { AMOUNT_TOO_LARGE, MAX_AMOUNT } from "@/lib/amount";
import type { TripSummary } from "@/lib/types";

function countdown(start: string | null | undefined, t: ReturnType<typeof useT>) {
  if (!start) return t("Dates TBD");
  const days = differenceInCalendarDays(parseISO(start), new Date());
  if (days > 1) return t("{days} days to go", { days });
  if (days === 1) return t("Tomorrow");
  if (days === 0) return t("Starts today");
  return t("In progress / past");
}

type TripFilter =
  | "all"
  | "ongoing"
  | "upcoming"
  | "expired"
  | "finished"
  | "cancelled"
  | "postponed";

const TRIP_FILTERS: { id: TripFilter; label: string; empty: string }[] = [
  { id: "all", label: "All", empty: "No trips" },
  { id: "ongoing", label: "Ongoing", empty: "No ongoing trips" },
  { id: "upcoming", label: "Upcoming", empty: "No upcoming trips" },
  { id: "expired", label: "Expired", empty: "No expired trips" },
  { id: "finished", label: "Finished", empty: "No finished trips" },
  { id: "cancelled", label: "Cancelled", empty: "No cancelled trips" },
  { id: "postponed", label: "Postponed", empty: "No postponed trips" },
];

/** Display labels for server enums; unknown values are shown as-is. */
const STATUS_LABELS: Record<string, string> = {
  ACTIVE: "Active",
  FINISHED: "Finished",
  CANCELLED: "Cancelled",
  POSTPONED: "Postponed",
};

const ROLE_LABELS: Record<string, string> = {
  OWNER: "Owner",
  EDITOR: "Editor",
  VIEWER: "Viewer",
};

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function lifecycleStatus(trip: TripSummary) {
  return (trip.status || "ACTIVE").toUpperCase();
}

function tripFilterBucket(trip: TripSummary): TripFilter | "undated" {
  const life = lifecycleStatus(trip);
  if (life === "FINISHED") return "finished";
  if (life === "CANCELLED") return "cancelled";
  if (life === "POSTPONED") return "postponed";

  const today = startOfToday();
  const start = trip.startDate ? parseISO(trip.startDate) : null;
  const end = trip.endDate ? parseISO(trip.endDate) : null;
  if (start) start.setHours(0, 0, 0, 0);
  if (end) end.setHours(0, 0, 0, 0);

  if (!start && !end) return "undated";
  if (end && end < today) return "expired";
  if (start && start > today) return "upcoming";
  return "ongoing";
}

type MemberDraft = {
  name: string;
  email: string;
  role: string;
  advanceAmount: string;
};

const emptyMember = (): MemberDraft => ({
  name: "",
  email: "",
  role: "EDITOR",
  advanceAmount: "",
});

export default function DashboardPage() {
  return (
    <RequireAuth>
      <DashboardInner />
    </RequireAuth>
  );
}

function DashboardInner() {
  const token = useAuth((s) => s.token);
  const user = useAuth((s) => s.user);
  const t = useT();
  const { lang } = useLanguage();
  const [trips, setTrips] = useState<TripSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<TripFilter>("all");
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    title: "",
    startDate: "",
    endDate: "",
    baseCurrency: "USD",
    budgetLimit: "",
    myAdvance: "",
  });
  const [destinations, setDestinations] = useState<string[]>([""]);
  const [members, setMembers] = useState<MemberDraft[]>([]);
  const [memberDraft, setMemberDraft] = useState<MemberDraft>(emptyMember());
  const [editingMemberIndex, setEditingMemberIndex] = useState<number | null>(null);
  const [memberFormError, setMemberFormError] = useState("");
  const [memberModalOpen, setMemberModalOpen] = useState(false);
  const [defaultCurrency, setDefaultCurrency] = useState("USD");

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const data = await api<TripSummary[]>("/api/trips", {}, token);
      setTrips(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load trips");
    } finally {
      setLoading(false);
    }
  }, [token]);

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

  useEffect(() => {
    if (!token) return;
    fetchDefaultCurrency(token).then((c) => {
      setDefaultCurrency(c);
      setForm((f) => ({ ...f, baseCurrency: f.baseCurrency === "USD" || !f.baseCurrency ? c : f.baseCurrency }));
    });
  }, [token]);

  // Picked when the create-trip modal opens, not during render: Math.random() in render is impure
  // and would hand a different cover to each render pass.
  const [cover, setCover] = useState(COVER_PRESETS[0]);

  const filterCounts = useMemo(() => {
    const counts: Record<TripFilter, number> = {
      all: trips.length,
      ongoing: 0,
      upcoming: 0,
      expired: 0,
      finished: 0,
      cancelled: 0,
      postponed: 0,
    };
    for (const trip of trips) {
      const status = tripFilterBucket(trip);
      if (status in counts && status !== "all") {
        counts[status as TripFilter] += 1;
      }
    }
    return counts;
  }, [trips]);

  const filteredTrips = useMemo(() => {
    if (filter === "all") return trips;
    return trips.filter((trip) => tripFilterBucket(trip) === filter);
  }, [trips, filter]);

  function resetMemberDraft() {
    setMemberDraft(emptyMember());
    setEditingMemberIndex(null);
    setMemberFormError("");
  }

  function openAddMemberModal() {
    resetMemberDraft();
    setMemberModalOpen(true);
  }

  function closeMemberModal() {
    setMemberModalOpen(false);
    resetMemberDraft();
  }

  function resetForm() {
    setForm({
      title: "",
      startDate: "",
      endDate: "",
      baseCurrency: defaultCurrency || "USD",
      budgetLimit: "",
      myAdvance: "",
    });
    setDestinations([""]);
    setMembers([]);
    setMemberModalOpen(false);
    resetMemberDraft();
  }

  function confirmMember() {
    const name = memberDraft.name.trim();
    const email = memberDraft.email.trim();
    if (!name && !email) {
      setMemberFormError("Add a name (guest) or an email (registered user).");
      return;
    }
    if (Number(memberDraft.advanceAmount.trim()) > MAX_AMOUNT) {
      setMemberFormError(AMOUNT_TOO_LARGE);
      return;
    }
    const nextMember: MemberDraft = {
      name,
      email,
      role: memberDraft.role,
      advanceAmount: memberDraft.advanceAmount.trim(),
    };
    setMembers((list) => {
      if (editingMemberIndex != null) {
        const copy = [...list];
        copy[editingMemberIndex] = nextMember;
        return copy;
      }
      return [...list, nextMember];
    });
    // Keep modal open so more members can be added continuously
    resetMemberDraft();
  }

  function editMember(index: number) {
    setMemberDraft({ ...members[index] });
    setEditingMemberIndex(index);
    setMemberFormError("");
    setMemberModalOpen(true);
  }

  function deleteMember(index: number) {
    setMembers((list) => list.filter((_, i) => i !== index));
    if (editingMemberIndex === index) {
      resetMemberDraft();
    } else if (editingMemberIndex != null && editingMemberIndex > index) {
      setEditingMemberIndex(editingMemberIndex - 1);
    }
  }

  function roleLabel(role: string) {
    return role === "VIEWER" ? t("Viewer") : t("Editor");
  }

  function openModal() {
    if (user?.frozen) return;
    setError("");
    resetForm();
    setCover(COVER_PRESETS[Math.floor(Math.random() * COVER_PRESETS.length)]);
    setOpen(true);
  }

  function closeModal() {
    setOpen(false);
    resetForm();
  }

  async function createTrip(e: FormEvent) {
    e.preventDefault();
    if (!token || !user || creating) return;
    setError("");

    const cleanDestinations = destinations.map((d) => d.trim()).filter(Boolean);
    if (cleanDestinations.length === 0) {
      setError("Add at least one destination");
      return;
    }

    const parseAmount = (value: string | undefined) => {
      if (!value || !String(value).trim()) return undefined;
      const n = Number(String(value).trim());
      return Number.isFinite(n) && n > 0 ? n : undefined;
    };

    // Include confirmed members; also pick up an unfinished draft so nothing is lost on Create
    const pendingDraft =
      memberDraft.name.trim() || memberDraft.email.trim()
        ? [
            {
              name: memberDraft.name.trim(),
              email: memberDraft.email.trim(),
              role: memberDraft.role,
              advanceAmount: memberDraft.advanceAmount.trim(),
            },
          ]
        : [];
    const allMembers =
      editingMemberIndex != null
        ? members.map((m, i) => (i === editingMemberIndex ? pendingDraft[0] ?? m : m))
        : [...members, ...pendingDraft];

    const isSelf = (m: MemberDraft) =>
      !!m.email.trim() && m.email.trim().toLowerCase() === user.email.toLowerCase();

    const payloadMembers = allMembers
      .filter((m) => m.name.trim() || m.email.trim())
      // Don't send the creator as a member row — owner is created server-side
      .filter((m) => !isSelf(m))
      .map((m) => ({
        name: m.name.trim() || undefined,
        email: m.email.trim() || undefined,
        role: m.role,
        advanceAmount: parseAmount(m.advanceAmount),
      }));

    // A row with the creator's own email is dropped above, but its advance still belongs to the
    // owner: use it when "Your advance" was left empty.
    const selfRowAdvance = allMembers
      .filter(isSelf)
      .map((m) => parseAmount(m.advanceAmount))
      .find((n) => n != null);
    const ownerAdvanceAmount = parseAmount(form.myAdvance) ?? selfRowAdvance;

    if (
      (ownerAdvanceAmount ?? 0) > MAX_AMOUNT ||
      payloadMembers.some((m) => (m.advanceAmount ?? 0) > MAX_AMOUNT)
    ) {
      setError(AMOUNT_TOO_LARGE);
      return;
    }

    setCreating(true);
    try {
      // Saving where the trip is lets it show up on the district map.
      const center = await locateDestination(cleanDestinations[0]);
      const trip = await api<{ id: string }>(
        "/api/trips",
        {
          method: "POST",
          body: JSON.stringify({
            title: form.title,
            destinations: cleanDestinations,
            destination: cleanDestinations.join(" · "),
            startDate: form.startDate || null,
            endDate: form.endDate || null,
            baseCurrency: form.baseCurrency,
            budgetLimit: form.budgetLimit ? Number(form.budgetLimit) : null,
            coverUrl: cover,
            centerLat: center?.lat ?? null,
            centerLng: center?.lng ?? null,
            ownerAdvanceAmount,
            members: payloadMembers,
          }),
        },
        token
      );
      closeModal();
      window.location.href = `/trips/${trip.id}`;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create trip");
    } finally {
      setCreating(false);
    }
  }

  return (
    <div>
      <Nav />
      <main className="mx-auto max-w-6xl px-4 py-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="display text-4xl sm:text-5xl">{t("Your trips")}</h1>
            <p className="muted mt-2">{t("Map routes, budgets, packing — all in one place.")}</p>
          </div>
          {!user?.frozen && (
            <button type="button" className="btn btn-primary" onClick={openModal}>
              {t("New trip")}
            </button>
          )}
        </div>

        {user?.frozen && (
          <div className="mb-5 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm">
            {t("Your account is frozen. You can view trips but cannot create or edit anything.")}
          </div>
        )}

        {error && !open && <p className="mb-4 text-sm text-red-600">{t(error)}</p>}

        {trips.length > 0 && (
          <div className="mb-5 flex gap-2 overflow-x-auto pb-1">
            {TRIP_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                className={`btn btn-tab ${filter === f.id ? "btn-tab-active" : ""}`}
                onClick={() => setFilter(f.id)}
              >
                {t(f.label)}
                <span className={`ml-1 tabular-nums ${filter === f.id ? "opacity-90" : "muted"}`}>
                  {lang === "bn" ? toBnDigits(filterCounts[f.id]) : filterCounts[f.id]}
                </span>
              </button>
            ))}
          </div>
        )}

        {loading ? (
          <p className="muted">{t("Loading trips…")}</p>
        ) : trips.length === 0 ? (
          <div className="panel animate-fade-up p-10 text-center">
            <h2 className="display text-2xl">{t("No trips yet")}</h2>
            <p className="muted mt-2">{t("Create your first adventure and invite friends.")}</p>
            {!user?.frozen && (
              <button type="button" className="btn btn-accent mt-6" onClick={openModal}>
                {t("Plan a trip")}
              </button>
            )}
          </div>
        ) : filteredTrips.length === 0 ? (
          <div className="panel animate-fade-up p-8 text-center">
            <h2 className="display text-xl">
              {t(TRIP_FILTERS.find((f) => f.id === filter)?.empty ?? "No trips")}
            </h2>
            <p className="muted mt-2 text-sm">{t("Try another filter or plan a new trip.")}</p>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredTrips.map((trip, i) => (
              <Link
                key={trip.id}
                href={`/trips/${trip.id}`}
                className="panel group overflow-hidden transition hover:-translate-y-1"
                style={{ animationDelay: `${i * 0.05}s` }}
              >
                <div
                  className="h-36 bg-cover bg-center transition duration-500 group-hover:scale-[1.03]"
                  style={{
                    backgroundImage: `linear-gradient(to top, rgba(7,21,26,0.55), transparent), ${coverBackground(trip.coverUrl)}`,
                  }}
                />
                <div className="p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h2 className="display text-xl">{trip.title}</h2>
                    {lifecycleStatus(trip) !== "ACTIVE" && (
                      <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--accent)]">
                        {STATUS_LABELS[lifecycleStatus(trip)]
                          ? t(STATUS_LABELS[lifecycleStatus(trip)])
                          : lifecycleStatus(trip)}
                      </span>
                    )}
                  </div>
                  <p className="muted mt-1 line-clamp-2 text-sm">{trip.destination}</p>
                  <div className="mt-3 flex items-center justify-between text-xs font-semibold uppercase tracking-wide">
                    <span className="text-[var(--brand-deep)]">{countdown(trip.startDate, t)}</span>
                    <span className="rounded-full bg-[var(--accent-soft)] px-2 py-1 text-[var(--accent)]">
                      {ROLE_LABELS[trip.role] ? t(ROLE_LABELS[trip.role]) : trip.role}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
          onClick={closeModal}
        >
          <form
            className="panel max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-3xl p-5 sm:rounded-[var(--radius)] sm:p-6"
            onClick={(e) => e.stopPropagation()}
            onSubmit={createTrip}
          >
            <h2 className="display text-2xl">{t("New trip")}</h2>
            {error && <p className="mt-3 text-sm text-red-600">{t(error)}</p>}

            <label className="label mt-4">{t("Title")}</label>
            <input
              className="field"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder={t("Cox's Bazar beach weekend")}
            />

            <div className="mt-3 flex items-center justify-between gap-2">
              <label className="label mb-0">{t("Destination")}</label>
              <button
                type="button"
                className="btn btn-soft btn-icon btn-sm"
                title={t("Add more destination")}
                aria-label={t("Add more destination")}
                onClick={() => setDestinations((d) => [...d, ""])}
              >
                +
              </button>
            </div>
            <div className="mt-2 space-y-2">
              {destinations.map((dest, i) => (
                <div key={i} className="flex gap-2">
                  <input
                    className="field"
                    required={i === 0}
                    value={dest}
                    onChange={(e) => {
                      const next = [...destinations];
                      next[i] = e.target.value;
                      setDestinations(next);
                    }}
                    placeholder={i === 0 ? t("Cox's Bazar, Bangladesh") : t("Another city or place")}
                  />
                  {destinations.length > 1 && (
                    <button
                      type="button"
                      className="btn btn-danger btn-icon"
                      title={t("Remove destination")}
                      onClick={() => setDestinations((d) => d.filter((_, idx) => idx !== i))}
                    >
                      ×
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="label">{t("Start")}</label>
                <input
                  className="field"
                  type="date"
                  value={form.startDate}
                  onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                />
              </div>
              <div>
                <label className="label">{t("End")}</label>
                <input
                  className="field"
                  type="date"
                  value={form.endDate}
                  onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                />
              </div>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="label">{t("Currency")}</label>
                <input
                  className="field"
                  value={form.baseCurrency}
                  onChange={(e) => setForm({ ...form, baseCurrency: e.target.value })}
                />
              </div>
              <div>
                <label className="label">{t("Budget limit")}</label>
                <input
                  className="field"
                  type="number"
                  min="0"
                  value={form.budgetLimit}
                  onChange={(e) => setForm({ ...form, budgetLimit: e.target.value })}
                />
              </div>
            </div>

            <label className="label mt-3">{t("Your advance (optional)")}</label>
            <input
              className="field"
              type="number"
              min="0"
              max={MAX_AMOUNT}
              step="0.01"
              placeholder={t("Money you already paid")}
              value={form.myAdvance}
              onChange={(e) => setForm({ ...form, myAdvance: e.target.value })}
            />
            <p className="muted mt-1 text-xs">
              {t("Saved as a Budget expense (category: Advance) and used in settlement.")}
            </p>

            <div className="mt-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-semibold">{t("Members")}</h3>
                <button
                  type="button"
                  className="btn btn-soft btn-icon btn-sm"
                  title={t("Add member")}
                  aria-label={t("Add member")}
                  onClick={openAddMemberModal}
                >
                  +
                </button>
              </div>
              <p className="muted mt-1 text-xs">
                {t("Optional. Use + to add people. Each member's advance also becomes a Budget expense.")}
              </p>
            </div>

            {members.length > 0 ? (
              <ul className="mt-3 space-y-2">
                {members.map((m, i) => (
                  <li
                    key={`${m.email || m.name}-${i}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--line)] px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium">{m.name || t("Unnamed")}</p>
                      <p className="muted truncate text-xs">
                        {m.email || t("Guest (no login)")} · {roleLabel(m.role)}
                        {m.advanceAmount ? ` · ${t("advance {amount}", { amount: m.advanceAmount })}` : ""}
                      </p>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <button
                        type="button"
                        className="btn btn-soft btn-sm"
                        onClick={() => editMember(i)}
                      >
                        {t("Edit")}
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => deleteMember(i)}
                      >
                        {t("Delete")}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted mt-3 text-sm">{t("No members added yet.")}</p>
            )}

            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" className="btn btn-ghost w-full sm:w-auto" onClick={closeModal}>
                {t("Cancel")}
              </button>
              <button type="submit" className="btn btn-primary w-full sm:w-auto" disabled={creating}>
                {creating ? t("Creating…") : t("Create")}
              </button>
            </div>
          </form>
        </div>
      )}

      {open && memberModalOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
          onClick={closeMemberModal}
        >
          <div
            className="panel max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-3xl p-5 sm:rounded-[var(--radius)] sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="display text-xl">
                  {editingMemberIndex != null ? t("Edit member") : t("Add member")}
                </h3>
                <p className="muted mt-1 text-xs">
                  {t("Add as many as you need — the form clears after each save.")}
                </p>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-icon btn-sm"
                title={t("Close")}
                aria-label={t("Close member form")}
                onClick={closeMemberModal}
              >
                ×
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="label">{t("Name")}</label>
                <input
                  className="field"
                  placeholder={t("Required for guests")}
                  value={memberDraft.name}
                  onChange={(e) => {
                    setMemberFormError("");
                    setMemberDraft((d) => ({ ...d, name: e.target.value }));
                  }}
                />
              </div>
              <div>
                <label className="label">{t("Email")}</label>
                <input
                  className="field"
                  type="email"
                  placeholder={t("If registered, they can join")}
                  value={memberDraft.email}
                  onChange={(e) => {
                    setMemberFormError("");
                    setMemberDraft((d) => ({ ...d, email: e.target.value }));
                  }}
                />
              </div>
              <div>
                <label className="label">{t("Role")}</label>
                <select
                  className="field"
                  value={memberDraft.role}
                  onChange={(e) => setMemberDraft((d) => ({ ...d, role: e.target.value }))}
                >
                  <option value="EDITOR">{t("Editor (if registered)")}</option>
                  <option value="VIEWER">{t("Viewer (if registered)")}</option>
                </select>
              </div>
              <div>
                <label className="label">{t("Advance amount")}</label>
                <input
                  className="field"
                  type="number"
                  min="0"
                  max={MAX_AMOUNT}
                  step="0.01"
                  placeholder="0"
                  value={memberDraft.advanceAmount}
                  onChange={(e) => setMemberDraft((d) => ({ ...d, advanceAmount: e.target.value }))}
                />
              </div>
            </div>

            {memberFormError && <p className="mt-3 text-sm text-red-600">{t(memberFormError)}</p>}

            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" className="btn btn-ghost w-full sm:w-auto" onClick={closeMemberModal}>
                {t("Done")}
              </button>
              <button type="button" className="btn btn-primary w-full sm:w-auto" onClick={confirmMember}>
                {editingMemberIndex != null ? t("Save member") : t("Add member")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
