"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo } from "react";
import { AddToTripButton } from "@/components/AddToTripButton";
import { Nav } from "@/components/Nav";
import { useIntlLocale, useLanguage, useT } from "@/lib/i18n";
import {
  CATEGORY_LABELS,
  DIVISIONS,
  PLACES,
  distanceKm,
  districtName,
  getPlace,
  isGoodMonth,
  monthRanges,
  pick,
  placePhoto,
} from "@/lib/places";

const PlacesMap = dynamic(() => import("@/components/PlacesMap").then((m) => m.PlacesMap), {
  ssr: false,
  loading: () => <MapLoading />,
});

function MapLoading() {
  const t = useT();
  return (
    <div className="flex h-[280px] items-center justify-center rounded-2xl bg-[var(--bg-inset)]">
      <p className="muted text-sm">{t("Loading map…")}</p>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="panel p-5">
      <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--brand-deep)]">{title}</h2>
      <div className="mt-2 text-[15px] leading-relaxed">{children}</div>
    </section>
  );
}

export default function PlacePage() {
  const { id } = useParams<{ id: string }>();
  const t = useT();
  const { lang } = useLanguage();
  const intlLocale = useIntlLocale();
  const place = getPlace(id);

  const nearby = useMemo(() => {
    if (!place) return [];
    return PLACES.filter((p) => p.id !== place.id)
      .map((p) => ({ place: p, km: Math.round(distanceKm(place, p)) }))
      .sort((a, b) => a.km - b.km)
      .slice(0, 4);
  }, [place]);

  const mapPlaces = useMemo(
    () =>
      place
        ? [place, ...nearby.map((n) => n.place)].map((p) => ({
            id: p.id,
            name: pick(p.name, lang),
            subtitle: districtName(p.district, lang),
            lat: p.lat,
            lng: p.lng,
          }))
        : [],
    [place, nearby, lang]
  );

  if (!place) {
    return (
      <div>
        <Nav />
        <main className="mx-auto max-w-3xl px-4 py-16 text-center">
          <h1 className="display text-3xl">{t("Place not found")}</h1>
          <Link href="/explore" className="btn btn-primary mt-6">
            {t("See all places")}
          </Link>
        </main>
      </div>
    );
  }

  const photo = placePhoto(place);
  const month = new Date().getMonth() + 1;
  const monthFormat = new Intl.DateTimeFormat(intlLocale ?? "en", { month: lang === "bn" ? "long" : "short" });
  const bestTime = monthRanges(place.bestMonths, (m) => monthFormat.format(new Date(2000, m - 1, 1)));

  return (
    <div>
      <Nav />
      <main className="mx-auto max-w-6xl px-4 py-6">
        <Link href="/explore" className="text-sm font-semibold text-[var(--brand-deep)]">
          ← {t("All places")}
        </Link>

        <div className="mt-3 overflow-hidden rounded-[22px] border border-[var(--line)] shadow-[var(--shadow)]">
          <div
            className="relative flex min-h-[260px] flex-col justify-end bg-[var(--bg-inset)] bg-cover bg-center p-6 text-white sm:min-h-[340px] sm:p-8"
            style={
              photo
                ? {
                    backgroundImage: `linear-gradient(to top, rgba(7,21,26,0.8), rgba(7,21,26,0.1) 60%), url(${photo.src})`,
                  }
                : undefined
            }
          >
            <div className="flex flex-wrap gap-2">
              <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide">
                {t(CATEGORY_LABELS[place.category])}
              </span>
              {isGoodMonth(place, month) && (
                <span className="rounded-full bg-[var(--brand)] px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide">
                  {t("Good now")}
                </span>
              )}
            </div>
            <h1 className="display mt-3 text-4xl sm:text-5xl">{pick(place.name, lang)}</h1>
            <p className="mt-1 text-sm uppercase tracking-[0.18em] text-teal-100">
              {t("{district} · {division} division", {
                district: districtName(place.district, lang),
                division: pick(DIVISIONS[place.division], lang),
              })}
            </p>
          </div>
        </div>
        {photo && (
          <p className="muted mt-2 text-xs">
            {t("Photo: {author} · {license} ·", { author: photo.author, license: photo.license })}{" "}
            <a href={photo.sourceUrl} target="_blank" rel="noreferrer" className="underline">
              Wikimedia Commons
            </a>
          </p>
        )}

        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
          <div className="space-y-4">
            <p className="text-lg leading-relaxed">{pick(place.summary, lang)}</p>

            {place.warning && (
              <div
                role="note"
                className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm leading-relaxed text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200"
              >
                <strong className="block">{t("Before you go")}</strong>
                {pick(place.warning, lang)}
              </div>
            )}

            <Section title={t("How to get there")}>{pick(place.howToGo, lang)}</Section>
            <Section title={t("Where to stay")}>{pick(place.stay, lang)}</Section>
            <div className="grid gap-4 sm:grid-cols-2">
              <Section title={t("Rough cost")}>{pick(place.cost, lang)}</Section>
              <Section title={t("Time needed")}>{pick(place.duration, lang)}</Section>
            </div>
            <Section title={t("Tips")}>
              <ul className="list-disc space-y-1.5 pl-5">
                {place.tips.map((tip) => (
                  <li key={tip.en}>{pick(tip, lang)}</li>
                ))}
              </ul>
            </Section>
          </div>

          <aside className="space-y-4">
            <div className="panel p-5">
              <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--brand-deep)]">
                {t("Best time to visit")}
              </h2>
              <p className="display mt-1 text-2xl">{bestTime}</p>
              <div className="mt-4">
                <AddToTripButton place={place} />
              </div>
            </div>

            <PlacesMap places={mapPlaces} focusId={place.id} className="h-[280px]" />

            <div className="panel p-5">
              <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--brand-deep)]">
                {t("Nearby")}
              </h2>
              <ul className="mt-2 divide-y divide-[var(--line)]">
                {nearby.map(({ place: p, km }) => (
                  <li key={p.id}>
                    <Link
                      href={`/explore/${p.id}`}
                      className="flex items-baseline justify-between gap-3 py-2 hover:text-[var(--brand-deep)]"
                    >
                      <span className="font-medium">{pick(p.name, lang)}</span>
                      <span className="muted shrink-0 text-xs">{t("{km} km", { km })}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </div>

        <p className="muted mt-10 text-xs">
          {t("Costs and rules change, so check locally before you travel.")}
        </p>
      </main>
    </div>
  );
}
