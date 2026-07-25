"use client";

import { FormEvent, useState } from "react";
import { api } from "@/lib/api";
import type { TripDetail } from "@/lib/types";

export function PackingPanel({
  trip,
  token,
  canEdit,
  onChanged,
}: {
  trip: TripDetail;
  token: string;
  canEdit: boolean;
  onChanged: () => void;
}) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState("general");
  const packed = trip.packingItems.filter((i) => i.packed).length;

  async function add(e: FormEvent) {
    e.preventDefault();
    await api(`/api/trips/${trip.id}/packing`, { method: "POST", body: JSON.stringify({ name, category }) }, token);
    setName("");
    onChanged();
  }

  async function toggle(id: string, packed: boolean) {
    await api(`/api/trips/${trip.id}/packing/${id}`, { method: "PUT", body: JSON.stringify({ packed: !packed }) }, token);
    onChanged();
  }

  async function remove(id: string) {
    await api(`/api/trips/${trip.id}/packing/${id}`, { method: "DELETE" }, token);
    onChanged();
  }

  return (
    <div className="panel p-5">
      <div className="mb-4 flex items-end justify-between gap-3">
        <div>
          <h2 className="display text-2xl">Packing list</h2>
          <p className="muted text-sm">{packed}/{trip.packingItems.length} packed</p>
        </div>
      </div>
      {canEdit && (
        <form onSubmit={add} className="mb-4 flex flex-wrap gap-2">
          <input className="field max-w-xs flex-1" required placeholder="Item" value={name} onChange={(e) => setName(e.target.value)} />
          <select className="field w-40" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="general">General</option>
            <option value="clothes">Clothes</option>
            <option value="toiletries">Toiletries</option>
            <option value="electronics">Electronics</option>
            <option value="documents">Documents</option>
          </select>
          <button className="btn btn-primary" type="submit">Add</button>
        </form>
      )}
      <ul className="space-y-2">
        {trip.packingItems.map((item) => (
          <li key={item.id} className="flex items-center gap-3 rounded-xl border border-[var(--line)] px-3 py-2">
            <input
              type="checkbox"
              checked={item.packed}
              disabled={!canEdit}
              onChange={() => toggle(item.id, item.packed)}
            />
            <div className="flex-1">
              <span className={item.packed ? "line-through muted" : "font-medium"}>{item.name}</span>
              <span className="muted ml-2 text-xs">{item.category} ×{item.quantity}</span>
            </div>
            {canEdit && (
              <button type="button" className="btn btn-danger px-2 py-1 text-xs" onClick={() => remove(item.id)}>Remove</button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
