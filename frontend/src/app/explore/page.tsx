"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Nav } from "@/components/Nav";
import { useIntlLocale, useLanguage, useT } from "@/lib/i18n";
import {
  CATEGORY_LABELS,
  DISTRICTS,
  DIVISIONS,
  PLACES,
  districtName,
  isGoodMonth,
  pick,
  placePhoto,
  type DistrictId,
  type PlaceCategory,
} from "@/lib/places";

const PlacesMap = dynamic(() => import("@/components/PlacesMap").then((m) => m.PlacesMap), {
  ssr: false,
  loading: () => <MapLoading />,
});

function MapLoading() {
  const t = useT();
  return (
    <div className="flex h-[360px] items-center justify-center rounded-2xl bg-[var(--bg-inset)]">
      <p className="muted text-sm">{t("Loading map…")}</p>
    </div>
  );
}

const DISTRICT_IDS = Object.keys(DISTRICTS) as DistrictId[];
const CATEGORY_IDS = Object.keys(CATEGORY_LABELS) as PlaceCategory[];

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-full border px-3 py-1.5 text-sm font-medium transition ${
        active
          ? "border-[var(--brand)] bg-[var(--brand)] text-white"
          : "border-[var(--line)] bg-[var(--bg-elevated)] hover:border-[var(--brand)]"
      }`}
    >
      {children}
    </button>
  );
}

export default function ExplorePage() {
  const t = useT();
  const { lang } = useLanguage();
  const intlLocale = useIntlLocale();
  const [query, setQuery] = useState("");
  const [district, setDistrict] = useState<DistrictId | "all">("all");
  const [category, setCategory] = useState<PlaceCategory | "all">("all");
  const [goodNow, setGoodNow] = useState(false);
  const [showMap, setShowMap] = useState(false);

  const month = new Date().getMonth() + 1;
  const monthName = new Intl.DateTimeFormat(intlLocale ?? "en", { month: "long" }).format(
    new Date(2000, month - 1, 1)
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PLACES.filter((p) => {
      if (district !== "all" && p.district !== district) return false;
      if (category !== "all" && p.category !== category) return false;
      if (goodNow && !isGoodMonth(p, month)) return false;
      if (!q) return true;
      // Match either language, so a Bangla reader can still type an English name and vice versa.
      return [p.name.en, p.name.bn, DISTRICTS[p.district].name.en, DISTRICTS[p.district].name.bn].some((s) =>
        s.toLowerCase().includes(q)
      );
    });
  }, [query, district, category, goodNow, month]);

  const mapPlaces = useMemo(
    () =>
      filtered.map((p) => ({
        id: p.id,
        name: pick(p.name, lang),
        subtitle: districtName(p.district, lang),
        lat: p.lat,
        lng: p.lng,
      })),
    [filtered, lang]
  );

  return (
    <div>
      <Nav />
      <main className="mx-auto max-w-6xl px-4 py-6 sm:py-10">
        <header className="mb-6">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[var(--brand-deep)]">
            {t("{division} division · {count} places", {
              division: pick(DIVISIONS.chattogram, lang),
              count: PLACES.length,
            })}
          </p>
          <h1 className="display mt-2 text-4xl sm:text-5xl">{t("Where to go in Bangladesh")}</h1>
          <p className="muted mt-3 max-w-2xl">
            {t(
              "Beaches, hills, waterfalls and heritage sites with how to get there, where to stay and the best time to go. Add any place straight into your trip."
            )}
          </p>
          <p className="muted mt-2 text-sm">{t("More divisions are coming soon.")}</p>
        </header>

        <div className="panel mb-6 space-y-4 p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <input
              className="field flex-1"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("Search places or districts…")}
              aria-label={t("Search places or districts…")}
            />
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" checked={goodNow} onChange={(e) => setGoodNow(e.target.checked)} />
              {t("Good to visit in {month}", { month: monthName })}
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            <Chip active={district === "all"} onClick={() => setDistrict("all")}>
              {t("All districts")}
            </Chip>
            {DISTRICT_IDS.map((id) => (
              <Chip key={id} active={district === id} onClick={() => setDistrict(id)}>
                {districtName(id, lang)}
              </Chip>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Chip active={category === "all"} onClick={() => setCategory("all")}>
              {t("All types")}
            </Chip>
            {CATEGORY_IDS.map((id) => (
              <Chip key={id} active={category === id} onClick={() => setCategory(id)}>
                {t(CATEGORY_LABELS[id])}
              </Chip>
            ))}
          </div>
        </div>

        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <p className="muted text-sm">
            {filtered.length === 1
              ? t("{count} place", { count: filtered.length })
              : t("{count} places", { count: filtered.length })}
          </p>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowMap((v) => !v)}>
            {showMap ? t("Hide map") : t("Show on map")}
          </button>
        </div>

        {showMap && filtered.length > 0 && (
          <div className="mb-6">
            <PlacesMap places={mapPlaces} className="h-[360px]" />
          </div>
        )}

        {filtered.length === 0 ? (
          <div className="panel p-8 text-center">
            <h2 className="display text-xl">{t("No places match")}</h2>
            <p className="muted mt-2 text-sm">{t("Try another district, type or month.")}</p>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((p) => {
              const photo = placePhoto(p);
              return (
                <Link
                  key={p.id}
                  href={`/explore/${p.id}`}
                  className="panel group overflow-hidden transition hover:-translate-y-1"
                >
                  <div className="relative h-44 overflow-hidden bg-[var(--bg-inset)]">
                    {photo && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={photo.src}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                      />
                    )}
                    <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                      <span className="rounded-full bg-black/55 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                        {t(CATEGORY_LABELS[p.category])}
                      </span>
                      {isGoodMonth(p, month) && (
                        <span className="rounded-full bg-[var(--brand)] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                          {t("Good now")}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="p-4">
                    <h2 className="display text-xl">{pick(p.name, lang)}</h2>
                    <p className="mt-0.5 text-xs font-semibold uppercase tracking-wide text-[var(--brand-deep)]">
                      {districtName(p.district, lang)}
                    </p>
                    <p className="muted mt-2 line-clamp-2 text-sm">{pick(p.summary, lang)}</p>
                    <p className="mt-3 text-xs font-medium">
                      {t("Time needed: {duration}", { duration: pick(p.duration, lang) })}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        )}

        <p className="muted mt-10 text-xs">
          {t("Photos from Wikimedia Commons; each place page credits its photographer. Costs and rules change, so check locally before you travel.")}
        </p>
      </main>
    </div>
  );
}
