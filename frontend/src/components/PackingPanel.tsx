"use client";

import { FormEvent, useState } from "react";
import { api } from "@/lib/api";
import type { TripDetail } from "@/lib/types";
import { useT } from "@/lib/i18n";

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
  const [error, setError] = useState("");
  const packed = trip.packingItems.filter((i) => i.packed).length;
  const t = useT();

  async function add(e: FormEvent) {
    e.preventDefault();
    setError("");
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Enter an item name");
      return;
    }
    try {
      await api(`/api/trips/${trip.id}/packing`, { method: "POST", body: JSON.stringify({ name: trimmed, category }) }, token);
      setName("");
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add item");
    }
  }

  async function toggle(id: string, packed: boolean) {
    setError("");
    try {
      await api(`/api/trips/${trip.id}/packing/${id}`, { method: "PUT", body: JSON.stringify({ packed: !packed }) }, token);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update item");
    }
  }

  async function remove(id: string) {
    setError("");
    try {
      await api(`/api/trips/${trip.id}/packing/${id}`, { method: "DELETE" }, token);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove item");
    }
  }

  return (
    <div className="panel p-5">
      <div className="mb-4 flex items-end justify-between gap-3">
        <div>
          <h2 className="display text-2xl">{t("Packing list")}</h2>
          <p className="muted text-sm">{t("{packed}/{total} packed", { packed, total: trip.packingItems.length })}</p>
        </div>
      </div>
      {canEdit && (
        <form onSubmit={add} className="mb-4 flex flex-wrap gap-2">
          <input className="field max-w-xs flex-1" required placeholder={t("Item")} value={name} onChange={(e) => setName(e.target.value)} />
          <select className="field w-40" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="general">{t("General")}</option>
            <option value="clothes">{t("Clothes")}</option>
            <option value="toiletries">{t("Toiletries")}</option>
            <option value="electronics">{t("Electronics")}</option>
            <option value="documents">{t("Documents")}</option>
          </select>
          <button className="btn btn-primary btn-sm" type="submit">{t("Add")}</button>
        </form>
      )}
      {/* Fallback messages are stored in English and translated here; API messages pass through unchanged. */}
      {error && <p className="mb-4 text-sm text-red-600">{t(error)}</p>}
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
              <span className="muted ml-2 text-xs">{t("{category} ×{quantity}", { category: t(item.category), quantity: item.quantity })}</span>
            </div>
            {canEdit && (
              <button type="button" className="btn btn-danger btn-sm" onClick={() => remove(item.id)}>{t("Remove")}</button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
