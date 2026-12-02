"use client";

import { FormEvent, useState } from "react";
import { api } from "@/lib/api";
import type { TripDetail } from "@/lib/types";
import { useT } from "@/lib/i18n";

export function NotesPanel({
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
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [error, setError] = useState("");
  const t = useT();

  async function add(e: FormEvent) {
    e.preventDefault();
    setError("");
    const trimmed = title.trim();
    if (!trimmed) {
      setError("Enter a note title");
      return;
    }
    try {
      await api(`/api/trips/${trip.id}/notes`, { method: "POST", body: JSON.stringify({ title: trimmed, content }) }, token);
      setTitle("");
      setContent("");
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add note");
    }
  }

  async function remove(id: string) {
    setError("");
    try {
      await api(`/api/trips/${trip.id}/notes/${id}`, { method: "DELETE" }, token);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete note");
    }
  }

  return (
    <div className="panel p-5">
      <h2 className="display text-2xl">{t("Notes & docs")}</h2>
      <p className="muted mt-1 text-sm">{t("Booking codes, links, reminders.")}</p>
      {canEdit && (
        <form onSubmit={add} className="mt-4 space-y-2">
          <input className="field" required placeholder={t("Title")} value={title} onChange={(e) => setTitle(e.target.value)} />
          <textarea className="field min-h-24" placeholder={t("Content")} value={content} onChange={(e) => setContent(e.target.value)} />
          <button className="btn btn-primary" type="submit">{t("Add note")}</button>
        </form>
      )}
      {/* Fallback messages are stored in English and translated here; API messages pass through unchanged. */}
      {error && <p className="mt-2 text-sm text-red-600">{t(error)}</p>}
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {trip.notes.map((n) => (
          <article key={n.id} className="rounded-2xl border border-[var(--line)] p-4">
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-semibold">{n.title}</h3>
              {canEdit && (
                <button type="button" className="btn btn-danger btn-icon btn-sm" title={t("Delete note")} aria-label={t("Delete note")} onClick={() => remove(n.id)}>×</button>
              )}
            </div>
            <p className="mt-2 whitespace-pre-wrap text-sm">{n.content}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
