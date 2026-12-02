"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import type { TripDetail } from "@/lib/types";
import { useT } from "@/lib/i18n";
import { coverBackground } from "@/lib/cover";

function MapLoading() {
  const t = useT();
  return <div className="muted flex h-72 items-center justify-center">{t("Loading map…")}</div>;
}

const TripMap = dynamic(() => import("@/components/TripMap").then((m) => m.TripMap), {
  ssr: false,
  loading: () => <MapLoading />,
});

const TABS = ["Itinerary", "Map", "Budget", "Packing", "Notes", "Members"] as const;
type Tab = (typeof TABS)[number];

type Props = {
  trip: TripDetail;
  eyebrow: string;
  ctaHref?: string;
  ctaLabel?: string;
  secondaryHref?: string | null;
  secondaryLabel?: string | null;
};

export function GuestTripViewer({
  trip,
  eyebrow,
  ctaHref = "/register",
  ctaLabel,
  secondaryHref = "/draft",
  secondaryLabel,
}: Props) {
  const t = useT();
  const [tab, setTab] = useState<Tab>("Itinerary");

  const expenseTotal = useMemo(
    () => trip.expenses.reduce((sum, e) => sum + e.amount, 0),
    [trip.expenses]
  );

  const mapPoints = useMemo(
    () =>
      trip.days.flatMap((d) =>
        d.activities
          .filter((a) => a.lat != null && a.lng != null)
          .map((a) => ({
            id: a.id,
            title: a.title,
            lat: a.lat as number,
            lng: a.lng as number,
            category: a.category,
          }))
      ),
    [trip.days]
  );

  return (
    <div>
      <div className="mb-4 rounded-2xl border border-[var(--brand)]/30 bg-[color-mix(in_srgb,var(--brand)_10%,var(--bg-elevated))] px-4 py-3 text-sm">
        <p className="font-semibold text-[var(--brand-deep)]">{eyebrow}</p>
        <p className="muted mt-1">
          {t("You can look around freely. Editing, invites, and live sync unlock after you sign in.")}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href={ctaHref} className="btn btn-primary btn-sm">
            {ctaLabel ?? t("Create a free account to plan yours")}
          </Link>
          {secondaryHref ? (
            <Link href={secondaryHref} className="btn btn-soft btn-sm">
              {secondaryLabel === undefined
                ? t("Or start a quick draft")
                : secondaryLabel || t("Learn more")}
            </Link>
          ) : null}
        </div>
      </div>

      <div className="mb-6 overflow-hidden rounded-[22px] border border-[var(--line)] shadow-[var(--shadow)]">
        <div
          className="relative min-h-44 bg-cover bg-center px-5 py-8 text-white sm:min-h-52 sm:px-8"
          style={{
            backgroundImage: `linear-gradient(120deg, rgba(7,21,26,0.72), rgba(13,148,136,0.4)), ${coverBackground(
              trip.coverUrl
            )}`,
          }}
        >
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal-100">
            {trip.destination}
          </p>
          <h1 className="display mt-2 text-3xl sm:text-5xl">{trip.title}</h1>
          <p className="mt-2 max-w-2xl text-sm text-teal-50/95 sm:text-base">
            {trip.description}
          </p>
          <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold uppercase tracking-wide">
            {trip.startDate && trip.endDate && (
              <span className="rounded-full bg-white/20 px-2.5 py-1">
                {trip.startDate} → {trip.endDate}
              </span>
            )}
            <span className="rounded-full bg-white/20 px-2.5 py-1">
              {trip.members.length === 1
                ? t("{count} traveler · {currency}", {
                    count: trip.members.length,
                    currency: trip.baseCurrency,
                  })
                : t("{count} travelers · {currency}", {
                    count: trip.members.length,
                    currency: trip.baseCurrency,
                  })}
            </span>
            {trip.budgetLimit != null && (
              <span className="rounded-full bg-white/20 px-2.5 py-1">
                {t("Budget {currency} {amount}", {
                  currency: trip.baseCurrency,
                  amount: trip.budgetLimit,
                })}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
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

      {tab === "Itinerary" && (
        <div className="space-y-4">
          {trip.days.map((day) => (
            <section key={day.id} className="panel p-4 sm:p-5">
              <h2 className="display text-xl">
                {day.title || t("Day")}{" "}
                {day.date && <span className="muted text-sm font-sans font-normal">· {day.date}</span>}
              </h2>
              <ul className="mt-3 space-y-2">
                {day.activities.map((a) => (
                  <li
                    key={a.id}
                    className="rounded-2xl border border-[var(--line)] bg-[var(--bg-inset)] px-3 py-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold">
                          {a.time ? `${a.time} · ` : ""}
                          {a.title}
                        </p>
                        <p className="muted text-sm">
                          {a.category}
                          {a.address ? ` · ${a.address}` : ""}
                        </p>
                        {a.notes && <p className="mt-1 text-sm">{a.notes}</p>}
                      </div>
                      {a.cost != null && (
                        <span className="text-sm font-semibold text-[var(--brand-deep)]">
                          {trip.baseCurrency} {a.cost}
                        </span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {tab === "Map" && (
        <div className="panel p-3 sm:p-4">
          <TripMap points={mapPoints} />
        </div>
      )}

      {tab === "Budget" && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="panel p-5">
            <h2 className="font-semibold">{t("Spending snapshot")}</h2>
            <p className="display mt-3 text-3xl text-[var(--brand-deep)]">
              {trip.baseCurrency} {expenseTotal.toFixed(0)}
            </p>
            <p className="muted mt-1 text-sm">
              {trip.members.length === 1
                ? t("of {budget} planned · split across {count} person", {
                    budget: trip.budgetLimit ?? "—",
                    count: trip.members.length,
                  })
                : t("of {budget} planned · split across {count} people", {
                    budget: trip.budgetLimit ?? "—",
                    count: trip.members.length,
                  })}
            </p>
          </div>
          <div className="panel p-5">
            <h2 className="font-semibold">{t("Expenses")}</h2>
            <ul className="mt-3 space-y-2">
              {trip.expenses.map((e) => (
                <li
                  key={e.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[var(--line)] px-3 py-2 text-sm"
                >
                  <span>
                    {e.title}
                    <span className="muted"> · {e.paidByName}</span>
                  </span>
                  <span className="font-semibold">
                    {e.currency} {e.amount}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {tab === "Packing" && (
        <div className="panel p-5">
          <ul className="space-y-2">
            {trip.packingItems.map((item) => (
              <li
                key={item.id}
                className="flex items-center gap-3 rounded-xl border border-[var(--line)] px-3 py-2"
              >
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded border ${
                    item.packed
                      ? "border-[var(--brand)] bg-[var(--brand)] text-white"
                      : "border-[var(--line)]"
                  }`}
                >
                  {item.packed ? "✓" : ""}
                </span>
                <div className="flex-1">
                  <span className={item.packed ? "muted line-through" : "font-medium"}>
                    {item.name}
                  </span>
                  <span className="muted ml-2 text-xs">
                    {item.category} ×{item.quantity}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {tab === "Notes" && (
        <div className="space-y-3">
          {trip.notes.map((n) => (
            <article key={n.id} className="panel p-5">
              <h2 className="font-semibold">{n.title}</h2>
              <p className="muted mt-2 whitespace-pre-wrap text-sm">{n.content}</p>
            </article>
          ))}
        </div>
      )}

      {tab === "Members" && (
        <div className="panel p-5">
          {/* Shared trips carry no member emails or user ids: only names, roles and whether they have an account. */}
          <ul className="space-y-2">
            {trip.members.map((m) => (
              <li
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--line)] px-3 py-2"
              >
                <div>
                  <div className="font-medium">{m.name}</div>
                  <div className="muted text-xs">
                    {m.registered ? t("Registered") : t("Guest (no login)")}
                  </div>
                </div>
                <span className="rounded-full bg-[var(--accent-soft)] px-2 py-1 text-xs font-semibold text-[var(--accent)]">
                  {t(m.role)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
