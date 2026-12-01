"use client";

import { useEffect, useMemo, useState } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  useMap,
  useMapEvents,
} from "react-leaflet";
import L from "leaflet";
import { reverseGeocode, searchPlaces } from "@/lib/travel";
import { useT } from "@/lib/i18n";

const icon = L.icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

export type PickedLocation = {
  lat: number;
  lng: number;
  address: string;
  title?: string;
};

type Props = {
  value: { lat: number; lng: number } | null;
  fallbackCenter?: { lat: number; lng: number } | null;
  onPick: (location: PickedLocation) => void;
};

export function LocationPickerMap({ value, fallbackCenter, onPick }: Props) {
  const t = useT();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Array<{ name: string; lat: number; lng: number }>>([]);
  const [searching, setSearching] = useState(false);
  const [resolving, setResolving] = useState(false);

  const center = useMemo<[number, number]>(() => {
    if (value) return [value.lat, value.lng];
    if (fallbackCenter) return [fallbackCenter.lat, fallbackCenter.lng];
    return [20, 0];
  }, [value, fallbackCenter]);

  async function runSearch() {
    setSearching(true);
    try {
      setResults(await searchPlaces(query));
    } finally {
      setSearching(false);
    }
  }

  async function pickAt(lat: number, lng: number, presetName?: string) {
    setResolving(true);
    try {
      const address = presetName || (await reverseGeocode(lat, lng)) || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
      onPick({
        lat,
        lng,
        address,
        title: (presetName || address).split(",")[0],
      });
      setResults([]);
      setQuery("");
    } finally {
      setResolving(false);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <input
          className="field"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              runSearch();
            }
          }}
          placeholder={t("Search on map…")}
        />
        <button type="button" className="btn btn-soft btn-sm" onClick={runSearch} disabled={searching}>
          {searching ? "…" : t("Search")}
        </button>
      </div>

      {results.length > 0 && (
        <ul className="max-h-28 space-y-1 overflow-y-auto rounded-xl border border-[var(--line)] bg-[var(--bg-inset)] p-1 text-sm">
          {results.map((p) => (
            <li key={`${p.lat}-${p.lng}-${p.name}`}>
              <button
                type="button"
                className="w-full rounded-lg px-2 py-1.5 text-left hover:bg-[color-mix(in_srgb,var(--brand)_12%,transparent)]"
                onClick={() => pickAt(p.lat, p.lng, p.name)}
              >
                {p.name}
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="muted text-xs">
        {resolving ? t("Looking up address…") : t("Click the map to drop a pin, or search above.")}
      </p>

      <div className="h-56 w-full overflow-hidden rounded-2xl border border-[var(--line)] sm:h-64">
        <MapContainer center={center} zoom={value || fallbackCenter ? 13 : 2} scrollWheelZoom className="h-full w-full">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapResizeFix />
          <MapClickHandler onClick={(lat, lng) => pickAt(lat, lng)} />
          <FlyTo position={value ? [value.lat, value.lng] : null} />
          {value && <Marker position={[value.lat, value.lng]} icon={icon} />}
        </MapContainer>
      </div>
    </div>
  );
}

function MapClickHandler({ onClick }: { onClick: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      onClick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

function FlyTo({ position }: { position: [number, number] | null }) {
  const map = useMap();
  useEffect(() => {
    if (!position) return;
    map.flyTo(position, Math.max(map.getZoom(), 14), { duration: 0.6 });
  }, [map, position]);
  return null;
}

function MapResizeFix() {
  const map = useMap();
  useEffect(() => {
    const t = window.setTimeout(() => map.invalidateSize(), 80);
    return () => window.clearTimeout(t);
  }, [map]);
  return null;
}
