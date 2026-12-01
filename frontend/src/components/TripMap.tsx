"use client";

import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from "react-leaflet";
import L from "leaflet";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { searchPlaces } from "@/lib/travel";
import { useT } from "@/lib/i18n";

const icon = L.icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

const searchIcon = L.icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  className: "opacity-90",
});

type Point = { id: string; title: string; lat: number; lng: number; category: string };

export function TripMap({ points }: { points: Point[] }) {
  const t = useT();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Array<{ name: string; lat: number; lng: number }>>([]);
  const [focus, setFocus] = useState<{ lat: number; lng: number; name: string } | null>(null);
  const [searching, setSearching] = useState(false);

  const center = useMemo<[number, number]>(() => {
    if (focus) return [focus.lat, focus.lng];
    if (points.length === 0) return [20, 0];
    const lat = points.reduce((s, p) => s + p.lat, 0) / points.length;
    const lng = points.reduce((s, p) => s + p.lng, 0) / points.length;
    return [lat, lng];
  }, [points, focus]);

  const line = points.map((p) => [p.lat, p.lng] as [number, number]);

  async function onSearch(e?: FormEvent) {
    e?.preventDefault();
    setSearching(true);
    try {
      const found = await searchPlaces(query);
      setResults(found);
      if (found[0]) {
        setFocus({ lat: found[0].lat, lng: found[0].lng, name: found[0].name });
      }
    } finally {
      setSearching(false);
    }
  }

  return (
    <div className="space-y-3">
      <form onSubmit={onSearch} className="flex flex-wrap gap-2">
        <input
          className="field min-w-[200px] flex-1"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("Search places on the map…")}
        />
        <button type="submit" className="btn btn-primary btn-sm" disabled={searching}>
          {searching ? t("Searching…") : t("Search")}
        </button>
      </form>

      {results.length > 0 && (
        <ul className="max-h-32 space-y-1 overflow-y-auto rounded-xl border border-[var(--line)] bg-[var(--bg-inset)] p-2 text-sm">
          {results.map((p) => (
            <li key={`${p.lat}-${p.lng}`}>
              <button
                type="button"
                className="w-full rounded-lg px-2 py-1.5 text-left hover:bg-[color-mix(in_srgb,var(--brand)_12%,transparent)]"
                onClick={() => setFocus({ lat: p.lat, lng: p.lng, name: p.name })}
              >
                {p.name}
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="h-[420px] w-full overflow-hidden rounded-2xl">
        {points.length === 0 && !focus ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 muted">
            <p>{t("Search above or add stops with locations to see them here.")}</p>
          </div>
        ) : (
          <MapContainer
            center={center}
            zoom={points.length || focus ? 12 : 2}
            scrollWheelZoom
            className="h-full w-full"
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <FlyTo focus={focus} />
            {line.length > 1 && <Polyline positions={line} pathOptions={{ color: "#0d9488", weight: 4 }} />}
            {points.map((p) => (
              <Marker key={p.id} position={[p.lat, p.lng]} icon={icon}>
                <Popup>
                  <strong>{p.title}</strong>
                  <br />
                  {t(p.category)}
                </Popup>
              </Marker>
            ))}
            {focus && (
              <Marker position={[focus.lat, focus.lng]} icon={searchIcon}>
                <Popup>{focus.name}</Popup>
              </Marker>
            )}
          </MapContainer>
        )}
      </div>
    </div>
  );
}

function FlyTo({ focus }: { focus: { lat: number; lng: number } | null }) {
  const map = useMap();
  useEffect(() => {
    if (!focus) return;
    map.flyTo([focus.lat, focus.lng], 14, { duration: 0.7 });
  }, [focus, map]);
  return null;
}
