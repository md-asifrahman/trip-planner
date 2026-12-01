"use client";

import { useEffect, useState } from "react";
import { fetchWeather, searchPlaces, weatherLabel } from "@/lib/travel";
import { toBnDigits, useLanguage, useT } from "@/lib/i18n";

type Point = { lat: number; lng: number };

export function WeatherPanel({
  destination,
  centerLat,
  centerLng,
  points,
}: {
  destination: string;
  centerLat?: number | null;
  centerLng?: number | null;
  points: Point[];
}) {
  const [days, setDays] = useState<Array<{ date: string; label: string; max: number; min: number }>>([]);
  const t = useT();
  const { lang } = useLanguage();

  useEffect(() => {
    let cancelled = false;
    async function run() {
      let lat = centerLat ?? points[0]?.lat;
      let lng = centerLng ?? points[0]?.lng;
      if (lat == null || lng == null) {
        const found = await searchPlaces(destination);
        if (found[0]) {
          lat = found[0].lat;
          lng = found[0].lng;
        }
      }
      if (lat == null || lng == null) return;
      const data = await fetchWeather(lat, lng);
      if (!data || cancelled) return;
      const next = data.daily.time.map((date: string, i: number) => ({
        date,
        label: weatherLabel(data.daily.weathercode[i]),
        max: data.daily.temperature_2m_max[i],
        min: data.daily.temperature_2m_min[i],
      }));
      setDays(next);
    }
    run();
    return () => {
      cancelled = true;
    };
  }, [destination, centerLat, centerLng, points]);

  if (days.length === 0) return null;

  return (
    <div className="no-print panel animate-fade-up overflow-x-auto p-4">
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide muted">{t("7-day weather near {destination}", { destination })}</h2>
      <div className="flex min-w-max gap-3">
        {days.map((d) => (
          <div key={d.date} className="min-w-[110px] rounded-2xl border border-[var(--line)] bg-[var(--bg-inset)] px-3 py-2 text-center">
            <div className="text-xs muted">{lang === "bn" ? toBnDigits(d.date.slice(5)) : d.date.slice(5)}</div>
            <div className="mt-1 text-sm font-semibold">{t(d.label)}</div>
            <div className="mt-1 text-xs">{t("{min}° / {max}°", { min: Math.round(d.min), max: Math.round(d.max) })}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
