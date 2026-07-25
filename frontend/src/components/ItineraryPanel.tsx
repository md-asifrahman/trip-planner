"use client";

import { useEffect, useMemo, useState } from "react";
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

type Props = {
  trip: TripDetail;
  token: string;
  canEdit: boolean;
  onChanged: () => void;
};

export function ItineraryPanel({ trip, token, canEdit, onChanged }: Props) {
  const [selectedDay, setSelectedDay] = useState(trip.days[0]?.id || "");
  useEffect(() => {
    if (!trip.days.find((d) => d.id === selectedDay)) {
      setSelectedDay(trip.days[0]?.id || "");
    }
  }, [trip.days, selectedDay]);
  const day = trip.days.find((d) => d.id === selectedDay) || trip.days[0];
  const [adding, setAdding] = useState(false);
  const [query, setQuery] = useState("");
  const [places, setPlaces] = useState<Array<{ name: string; lat: number; lng: number }>>([]);
  const [form, setForm] = useState({
    title: "",
    category: "sightseeing",
    time: "",
    notes: "",
    address: "",
    lat: "",
    lng: "",
    cost: "",
  });

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const activities = useMemo(() => day?.activities || [], [day]);

  async function addDay() {
    await api(`/api/trips/${trip.id}/days`, { method: "POST", body: JSON.stringify({ title: `Day ${trip.days.length + 1}` }) }, token);
    onChanged();
  }

  async function removeDay(dayId: string) {
    if (!confirm("Delete this day and its activities?")) return;
    await api(`/api/trips/${trip.id}/days/${dayId}`, { method: "DELETE" }, token);
    onChanged();
  }

  async function search() {
    setPlaces(await searchPlaces(query));
  }

  async function addActivity(e: React.FormEvent) {
    e.preventDefault();
    if (!day) return;
    await api(
      `/api/trips/${trip.id}/days/${day.id}/activities`,
      {
        method: "POST",
        body: JSON.stringify({
          title: form.title,
          category: form.category,
          time: form.time || null,
          notes: form.notes || null,
          address: form.address || null,
          lat: form.lat ? Number(form.lat) : null,
          lng: form.lng ? Number(form.lng) : null,
          cost: form.cost ? Number(form.cost) : null,
        }),
      },
      token
    );
    setAdding(false);
    setForm({ title: "", category: "sightseeing", time: "", notes: "", address: "", lat: "", lng: "", cost: "" });
    setPlaces([]);
    setQuery("");
    onChanged();
  }

  async function deleteActivity(id: string) {
    await api(`/api/trips/${trip.id}/activities/${id}`, { method: "DELETE" }, token);
    onChanged();
  }

  async function onDragEnd(event: DragEndEvent) {
    if (!day || !canEdit) return;
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = activities.findIndex((a) => a.id === active.id);
    const newIndex = activities.findIndex((a) => a.id === over.id);
    const next = arrayMove(activities, oldIndex, newIndex);
    await api(
      `/api/trips/${trip.id}/days/${day.id}/activities/reorder`,
      { method: "PUT", body: JSON.stringify({ orderedIds: next.map((a) => a.id) }) },
      token
    );
    onChanged();
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[240px_1fr]">
      <aside className="panel p-3">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">Days</h2>
          {canEdit && (
            <button type="button" className="btn btn-ghost px-2 py-1 text-xs" onClick={addDay}>
              + Day
            </button>
          )}
        </div>
        <div className="space-y-2">
          {trip.days.map((d: Day) => (
            <button
              key={d.id}
              type="button"
              onClick={() => setSelectedDay(d.id)}
              className={`w-full rounded-xl px-3 py-2 text-left text-sm ${
                day?.id === d.id ? "bg-[color-mix(in_srgb,var(--brand)_18%,transparent)] font-semibold" : "hover:bg-[color-mix(in_srgb,var(--line)_50%,transparent)]"
              }`}
            >
              <div>{d.title || `Day ${d.position + 1}`}</div>
              <div className="muted text-xs">{d.date || "No date"} · {d.activities.length} stops</div>
            </button>
          ))}
        </div>
      </aside>

      <section className="panel p-4 sm:p-5">
        {!day ? (
          <p className="muted">Add a day to start building your itinerary.</p>
        ) : (
          <>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="display text-2xl">{day.title || "Day"}</h2>
                <p className="muted text-sm">{day.date || "Date not set"}</p>
              </div>
              <div className="flex gap-2">
                {canEdit && (
                  <>
                    <button type="button" className="btn btn-primary text-sm" onClick={() => setAdding(true)}>
                      Add stop
                    </button>
                    <button type="button" className="btn btn-danger text-sm" onClick={() => removeDay(day.id)}>
                      Delete day
                    </button>
                  </>
                )}
              </div>
            </div>

            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
              <SortableContext items={activities.map((a) => a.id)} strategy={verticalListSortingStrategy}>
                <div className="space-y-3">
                  {activities.length === 0 && <p className="muted text-sm">No activities yet. Add a stop or search a place.</p>}
                  {activities.map((a) => (
                    <SortableActivity key={a.id} activity={a} canEdit={canEdit} onDelete={() => deleteActivity(a.id)} />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          </>
        )}
      </section>

      {adding && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4" onClick={() => setAdding(false)}>
          <form className="panel max-h-[90vh] w-full max-w-lg overflow-y-auto p-6" onClick={(e) => e.stopPropagation()} onSubmit={addActivity}>
            <h3 className="display text-2xl">Add stop</h3>
            <label className="label mt-4">Search place</label>
            <div className="flex gap-2">
              <input className="field" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Eiffel Tower, Paris" />
              <button type="button" className="btn btn-ghost" onClick={search}>Search</button>
            </div>
            {places.length > 0 && (
              <ul className="mt-2 max-h-36 space-y-1 overflow-y-auto text-sm">
                {places.map((p) => (
                  <li key={`${p.lat}-${p.lng}`}>
                    <button
                      type="button"
                      className="w-full rounded-lg px-2 py-1.5 text-left hover:bg-[color-mix(in_srgb,var(--brand)_12%,transparent)]"
                      onClick={() =>
                        setForm({
                          ...form,
                          title: p.name.split(",")[0],
                          address: p.name,
                          lat: String(p.lat),
                          lng: String(p.lng),
                        })
                      }
                    >
                      {p.name}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <label className="label mt-3">Title</label>
            <input className="field" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div>
                <label className="label">Category</label>
                <select className="field" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                  <option value="sightseeing">Sightseeing</option>
                  <option value="food">Food</option>
                  <option value="lodging">Lodging</option>
                  <option value="transport">Transport</option>
                  <option value="activity">Activity</option>
                </select>
              </div>
              <div>
                <label className="label">Time</label>
                <input className="field" type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} />
              </div>
            </div>
            <label className="label mt-3">Address</label>
            <input className="field" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            <div className="mt-3 grid grid-cols-3 gap-3">
              <div>
                <label className="label">Lat</label>
                <input className="field" value={form.lat} onChange={(e) => setForm({ ...form, lat: e.target.value })} />
              </div>
              <div>
                <label className="label">Lng</label>
                <input className="field" value={form.lng} onChange={(e) => setForm({ ...form, lng: e.target.value })} />
              </div>
              <div>
                <label className="label">Cost</label>
                <input className="field" type="number" value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value })} />
              </div>
            </div>
            <label className="label mt-3">Notes</label>
            <textarea className="field min-h-20" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" className="btn btn-ghost" onClick={() => setAdding(false)}>Cancel</button>
              <button type="submit" className="btn btn-primary">Save stop</button>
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
  onDelete,
}: {
  activity: Activity;
  canEdit: boolean;
  onDelete: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: activity.id, disabled: !canEdit });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div ref={setNodeRef} style={style} className="flex items-start gap-3 rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3">
      {canEdit && (
        <button type="button" className="mt-1 cursor-grab px-1 muted" {...attributes} {...listeners}>
          ⋮⋮
        </button>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-semibold">{activity.title}</h3>
          <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-xs font-semibold uppercase text-[var(--accent)]">
            {activity.category}
          </span>
          {activity.time && <span className="muted text-xs">{activity.time}</span>}
        </div>
        {activity.address && <p className="muted mt-1 text-sm">{activity.address}</p>}
        {activity.notes && <p className="mt-1 text-sm">{activity.notes}</p>}
        {activity.cost != null && <p className="mt-1 text-sm font-medium">Cost: {activity.cost}</p>}
      </div>
      {canEdit && (
        <button type="button" className="btn btn-danger px-2 py-1 text-xs" onClick={onDelete}>
          Remove
        </button>
      )}
    </div>
  );
}
