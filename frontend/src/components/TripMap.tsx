"use client";

import { MapContainer, TileLayer, Marker, Popup, Polyline } from "react-leaflet";
import L from "leaflet";
import { useMemo } from "react";

const icon = L.icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

type Point = { id: string; title: string; lat: number; lng: number; category: string };

export function TripMap({ points }: { points: Point[] }) {
  const center = useMemo<[number, number]>(() => {
    if (points.length === 0) return [48.8566, 2.3522];
    const lat = points.reduce((s, p) => s + p.lat, 0) / points.length;
    const lng = points.reduce((s, p) => s + p.lng, 0) / points.length;
    return [lat, lng];
  }, [points]);

  const line = points.map((p) => [p.lat, p.lng] as [number, number]);

  return (
    <div className="h-[420px] w-full overflow-hidden rounded-2xl">
      {points.length === 0 ? (
        <div className="flex h-full items-center justify-center muted">
          Add activities with locations to see them on the map.
        </div>
      ) : (
        <MapContainer center={center} zoom={12} scrollWheelZoom className="h-full w-full">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {line.length > 1 && <Polyline positions={line} pathOptions={{ color: "#0d9488", weight: 4 }} />}
          {points.map((p) => (
            <Marker key={p.id} position={[p.lat, p.lng]} icon={icon}>
              <Popup>
                <strong>{p.title}</strong>
                <br />
                {p.category}
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      )}
    </div>
  );
}
