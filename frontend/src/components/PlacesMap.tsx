"use client";

import Link from "next/link";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import { useEffect } from "react";

const icon = L.icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [0, -34],
});

// Dimmed copy for the places around the one being viewed.
const nearbyIcon = L.icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [20, 33],
  iconAnchor: [10, 33],
  popupAnchor: [0, -28],
  className: "opacity-60",
});

export type MapPlace = { id: string; name: string; subtitle: string; lat: number; lng: number };

/**
 * Bangladesh places on an OpenStreetMap base. With `focusId`, the map centres on that place and
 * shows the rest as smaller pins; otherwise it fits every pin in view.
 */
export function PlacesMap({
  places,
  focusId,
  className = "h-[420px]",
}: {
  places: MapPlace[];
  focusId?: string;
  className?: string;
}) {
  const focus = focusId ? places.find((p) => p.id === focusId) : undefined;

  return (
    <div className={`w-full overflow-hidden rounded-2xl ${className}`}>
      <MapContainer
        center={focus ? [focus.lat, focus.lng] : [22.4, 91.9]}
        zoom={focus ? 10 : 7}
        scrollWheelZoom={false}
        className="h-full w-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {!focus && <FitAll places={places} />}
        {places.map((p) => (
          <Marker
            key={p.id}
            position={[p.lat, p.lng]}
            icon={focus && p.id !== focus.id ? nearbyIcon : icon}
            zIndexOffset={p.id === focus?.id ? 1000 : 0}
          >
            <Popup>
              {p.id === focus?.id ? (
                <strong>{p.name}</strong>
              ) : (
                <Link href={`/explore/${p.id}`}>
                  <strong>{p.name}</strong>
                </Link>
              )}
              <br />
              {p.subtitle}
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}

function FitAll({ places }: { places: MapPlace[] }) {
  const map = useMap();
  useEffect(() => {
    if (places.length === 0) return;
    if (places.length === 1) {
      map.setView([places[0].lat, places[0].lng], 11);
      return;
    }
    map.fitBounds(L.latLngBounds(places.map((p) => [p.lat, p.lng] as [number, number])), { padding: [30, 30] });
  }, [places, map]);
  return null;
}
