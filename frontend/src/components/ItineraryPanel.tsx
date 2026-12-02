"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { api } from "@/lib/api";
import { searchPlaces } from "@/lib/travel";
import type { Activity, Day, TripDetail } from "@/lib/types";
import type { PickedLocation } from "@/components/LocationPickerMap";
import { useT } from "@/lib/i18n";

function MapLoading() {
  const t = useT();
  return (
    <div className="flex h-56 items-center justify-center rounded-2xl border border-[var(--line)] muted text-sm">
      {t("Loading map…")}
    </div>
  );
}

const LocationPickerMap = dynamic(
  () => import("@/components/LocationPickerMap").then((m) => m.LocationPickerMap),
  {
    ssr: false,
    loading: () => <MapLoading />,
  }
);

type Props = {
  trip: TripDetail;
  token: string;
  canEdit: boolean;
  onChanged: () => void;
};

const emptyForm = {
  title: "",
  category: "sightseeing",
  time: "",
  notes: "",
  address: "",
  lat: "",
  lng: "",
  cost: "",
};

export function ItineraryPanel({ trip, token, canEdit, onChanged }: Props) {
  const t = useT();
  const [pickedDayId, setPickedDayId] = useState(trip.days[0]?.id || "");
  // Derived during render rather than synced in an effect: when the picked day is deleted this
  // falls back to the first day immediately, with no extra render pass.
  const day = trip.days.find((d) => d.id === pickedDayId) || trip.days[0];
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showMapPicker, setShowMapPicker] = useState(false);
  const [query, setQuery] = useState("");
  const [places, setPlaces] = useState<Array<{ name: string; lat: number; lng: number }>>([]);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [modalError, setModalError] = useState("");
  const [saving, setSaving] = useState(false);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const activities = useMemo(() => day?.activities || [], [day]);
  const isEditing = editingId != null;

  const mapFallback = useMemo(() => {
    if (trip.centerLat != null && trip.centerLng != null) {
      return { lat: trip.centerLat, lng: trip.centerLng };
    }
    const withCoords = trip.days
      .flatMap((d) => d.activities)
      .find((a) => a.lat != null && a.lng != null);
    if (withCoords?.lat != null && withCoords?.lng != null) {
      return { lat: withCoords.lat, lng: withCoords.lng };
    }
    return null;
  }, [trip]);

  const pickedValue = useMemo(() => {
    if (!form.lat || !form.lng) return null;
    const lat = Number(form.lat);
    const lng = Number(form.lng);
    if (Number.isNaN(lat) || Number.isNaN(lng)) return null;
    return { lat, lng };
  }, [form.lat, form.lng]);

  function closeModal() {
    setModalOpen(false);
    setModalError("");
    setEditingId(null);
    setShowMapPicker(false);
    setForm(emptyForm);
    setPlaces([]);
    setQuery("");
  }

  function openAddModal() {
    setModalError("");
    setEditingId(null);
    setForm(emptyForm);
    setShowMapPicker(false);
    setPlaces([]);
    setQuery("");
    setModalOpen(true);
  }

  function openEditModal(activity: Activity) {
    setModalError("");
    setEditingId(activity.id);
    setForm({
      title: activity.title || "",
      category: activity.category || "sightseeing",
      time: activity.time || "",
      notes: activity.notes || "",
      address: activity.address || "",
      lat: activity.lat != null ? String(activity.lat) : "",
      lng: activity.lng != null ? String(activity.lng) : "",
      cost: activity.cost != null ? String(activity.cost) : "",
    });
    setShowMapPicker(activity.lat != null && activity.lng != null);
    setPlaces([]);
    setQuery("");
    setModalOpen(true);
  }

  function applyPlace(p: { name: string; lat: number; lng: number }) {
    setForm((prev) => ({
      ...prev,
      title: prev.title || p.name.split(",")[0],
      address: p.name,
      lat: String(p.lat),
      lng: String(p.lng),
    }));
  }

  function onMapPick(loc: PickedLocation) {
    setForm((prev) => ({
      ...prev,
      title: prev.title || loc.title || loc.address.split(",")[0],
      address: loc.address,
      lat: String(loc.lat),
      lng: String(loc.lng),
    }));
  }

  async function addDay() {
    setError("");
    try {
      await api(`/api/trips/${trip.id}/days`, { method: "POST", body: JSON.stringify({ title: `Day ${trip.days.length + 1}` }) }, token);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add day");
    }
  }

  async function removeDay(dayId: string) {
    if (!confirm(t("Delete this day and its activities?"))) return;
    setError("");
    try {
      await api(`/api/trips/${trip.id}/days/${dayId}`, { method: "DELETE" }, token);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete day");
    }
  }

  async function search() {
    setPlaces(await searchPlaces(query));
  }

  function activityPayload() {
    return {
      title: form.title,
      category: form.category,
      time: form.time || null,
      notes: form.notes || null,
      address: form.address || null,
      lat: form.lat ? Number(form.lat) : null,
      lng: form.lng ? Number(form.lng) : null,
      cost: form.cost ? Number(form.cost) : null,
    };
  }

  async function saveActivity(e: React.FormEvent) {
    e.preventDefault();
    if (!day || saving) return;
    const body = activityPayload();
    setModalError("");
    setSaving(true);
    try {
      if (editingId) {
        await api(`/api/trips/${trip.id}/activities/${editingId}`, { method: "PUT", body: JSON.stringify(body) }, token);
      } else {
        await api(`/api/trips/${trip.id}/days/${day.id}/activities`, { method: "POST", body: JSON.stringify(body) }, token);
      }
      closeModal();
      onChanged();
    } catch (err) {
      // Keep the modal open with what was typed so the user can retry.
      setModalError(err instanceof Error ? err.message : "Could not save stop");
    } finally {
      setSaving(false);
    }
  }

  async function deleteActivity(id: string) {
    setError("");
    try {
      await api(`/api/trips/${trip.id}/activities/${id}`, { method: "DELETE" }, token);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete stop");
    }
  }

  async function onDragEnd(event: DragEndEvent) {
    if (!day || !canEdit) return;
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = activities.findIndex((a) => a.id === active.id);
    const newIndex = activities.findIndex((a) => a.id === over.id);
    const next = arrayMove(activities, oldIndex, newIndex);
    setError("");
    // The list is rendered from the trip itself (no optimistic copy), so a failed reorder simply
    // leaves the previous order on screen.
    try {
      await api(
        `/api/trips/${trip.id}/days/${day.id}/activities/reorder`,
        { method: "PUT", body: JSON.stringify({ orderedIds: next.map((a) => a.id) }) },
        token
      );
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reorder stops");
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[240px_1fr]">
      <aside className="panel p-3">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">{t("Days")}</h2>
          {canEdit && (
            <button type="button" className="btn btn-soft btn-sm" onClick={addDay}>
              {t("+ Day")}
            </button>
          )}
        </div>
        <div className="space-y-2">
          {trip.days.map((d: Day) => (
            <button
              key={d.id}
              type="button"
              onClick={() => setPickedDayId(d.id)}
              className={`w-full rounded-xl px-3 py-2 text-left text-sm ${
                day?.id === d.id
                  ? "bg-[color-mix(in_srgb,var(--brand)_18%,transparent)] font-semibold"
                  : "hover:bg-[color-mix(in_srgb,var(--line)_50%,transparent)]"
              }`}
            >
              <div>{d.title || t("Day {n}", { n: d.position + 1 })}</div>
              <div className="muted text-xs">
                {d.date || t("No date")} ·{" "}
                {d.activities.length === 1
                  ? t("{count} stop", { count: d.activities.length })
                  : t("{count} stops", { count: d.activities.length })}
              </div>
            </button>
          ))}
        </div>
      </aside>

      <section className="panel p-4 sm:p-5">
        {/* Fallback messages are stored in English and translated here; API messages pass through unchanged. */}
        {error && <p className="mb-3 text-sm text-red-600">{t(error)}</p>}
        {!day ? (
          <p className="muted">{t("Add a day to start building your itinerary.")}</p>
        ) : (
          <>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="display text-2xl">{day.title || t("Day")}</h2>
                <p className="muted text-sm">{day.date || t("Date not set")}</p>
              </div>
              <div className="flex gap-2">
                {canEdit && (
                  <>
                    <button type="button" className="btn btn-primary btn-sm" onClick={openAddModal}>
                      {t("Add stop")}
                    </button>
                    <button type="button" className="btn btn-danger btn-sm" onClick={() => removeDay(day.id)}>
                      {t("Delete day")}
                    </button>
                  </>
                )}
              </div>
            </div>

            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
              <SortableContext items={activities.map((a) => a.id)} strategy={verticalListSortingStrategy}>
                <div className="space-y-3">
                  {activities.length === 0 && (
                    <p className="muted text-sm">{t("No activities yet. Add a stop or pick a place on the map.")}</p>
                  )}
                  {activities.map((a) => (
                    <SortableActivity
                      key={a.id}
                      activity={a}
                      canEdit={canEdit}
                      onEdit={() => openEditModal(a)}
                      onDelete={() => deleteActivity(a.id)}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          </>
        )}
      </section>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4" onClick={closeModal}>
          <form
            className="panel max-h-[92vh] w-full max-w-2xl overflow-y-auto p-6"
            onClick={(e) => e.stopPropagation()}
            onSubmit={saveActivity}
          >
            <h3 className="display text-2xl">{isEditing ? t("Edit stop") : t("Add stop")}</h3>

            <label className="label mt-4">{t("Search place")}</label>
            <div className="flex gap-2">
              <input
                className="field"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    search();
                  }
                }}
                placeholder={t("Ahsan Manzil, Dhaka")}
              />
              <button type="button" className="btn btn-soft btn-sm" onClick={search}>
                {t("Search")}
              </button>
            </div>
            {places.length > 0 && (
              <ul className="mt-2 max-h-28 space-y-1 overflow-y-auto text-sm">
                {places.map((p) => (
                  <li key={`${p.lat}-${p.lng}`}>
                    <button
                      type="button"
                      className="w-full rounded-lg px-2 py-1.5 text-left hover:bg-[color-mix(in_srgb,var(--brand)_12%,transparent)]"
                      onClick={() => applyPlace(p)}
                    >
                      {p.name}
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-4">
              <button
                type="button"
                className={`btn w-full btn-sm ${showMapPicker ? "btn-primary" : "btn-soft"}`}
                onClick={() => setShowMapPicker((v) => !v)}
              >
                {showMapPicker ? t("Hide map") : t("Choose on map")}
              </button>
            </div>

            {showMapPicker && (
              <div className="mt-3">
                <LocationPickerMap value={pickedValue} fallbackCenter={mapFallback} onPick={onMapPick} />
              </div>
            )}

            {pickedValue && (
              <p className="mt-2 rounded-xl bg-[color-mix(in_srgb,var(--brand)_10%,transparent)] px-3 py-2 text-xs">
                {t("Selected: {place}", {
                  place: form.address || `${pickedValue.lat.toFixed(5)}, ${pickedValue.lng.toFixed(5)}`,
                })}
              </p>
            )}

            <label className="label mt-3">{t("Title")}</label>
            <input
              className="field"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div>
                <label className="label">{t("Category")}</label>
                <select
                  className="field"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                >
                  <option value="sightseeing">{t("Sightseeing")}</option>
                  <option value="food">{t("Food")}</option>
                  <option value="lodging">{t("Lodging")}</option>
                  <option value="transport">{t("Transport")}</option>
                  <option value="activity">{t("Activity")}</option>
                </select>
              </div>
              <div>
                <label className="label">{t("Time")}</label>
                <input
                  className="field"
                  type="time"
                  value={form.time}
                  onChange={(e) => setForm({ ...form, time: e.target.value })}
                />
              </div>
            </div>
            <label className="label mt-3">{t("Address")}</label>
            <input
              className="field"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
            <div className="mt-3 grid grid-cols-3 gap-3">
              <div>
                <label className="label">{t("Lat")}</label>
                <input
                  className="field"
                  value={form.lat}
                  onChange={(e) => setForm({ ...form, lat: e.target.value })}
                />
              </div>
              <div>
                <label className="label">{t("Lng")}</label>
                <input
                  className="field"
                  value={form.lng}
                  onChange={(e) => setForm({ ...form, lng: e.target.value })}
                />
              </div>
              <div>
                <label className="label">{t("Cost")}</label>
                <input
                  className="field"
                  type="number"
                  value={form.cost}
                  onChange={(e) => setForm({ ...form, cost: e.target.value })}
                />
              </div>
            </div>
            <label className="label mt-3">{t("Notes")}</label>
            <textarea
              className="field min-h-20"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
            {modalError && <p className="mt-3 text-sm text-red-600">{t(modalError)}</p>}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" className="btn btn-ghost" onClick={closeModal}>
                {t("Cancel")}
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {isEditing ? t("Update stop") : t("Save stop")}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function SortableActivity({
  activity,
  canEdit,
  onEdit,
  onDelete,
}: {
  activity: Activity;
  canEdit: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const t = useT();
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({
    id: activity.id,
    disabled: !canEdit,
  });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex items-start gap-3 rounded-2xl border border-[var(--line)] bg-[var(--bg-inset)] p-3"
    >
      {canEdit && (
        <button type="button" className="mt-1 cursor-grab px-1 muted" {...attributes} {...listeners}>
          ⋮⋮
        </button>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-semibold">{activity.title}</h3>
          <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-xs font-semibold uppercase text-[var(--accent)]">
            {t(activity.category)}
          </span>
          {activity.time && <span className="muted text-xs">{activity.time}</span>}
        </div>
        {activity.address && <p className="muted mt-1 text-sm">{activity.address}</p>}
        {activity.notes && <p className="mt-1 text-sm">{activity.notes}</p>}
        {activity.cost != null && <p className="mt-1 text-sm font-medium">{t("Cost: {cost}", { cost: activity.cost })}</p>}
      </div>
      {canEdit && (
        <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
          <button type="button" className="btn btn-soft btn-sm" onClick={onEdit}>
            {t("Edit")}
          </button>
          <button type="button" className="btn btn-danger btn-sm" onClick={onDelete}>
            {t("Remove")}
          </button>
        </div>
      )}
    </div>
  );
}
