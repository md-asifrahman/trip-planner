"use client";

import { FormEvent, useState } from "react";
import { api } from "@/lib/api";
import type { TripDetail } from "@/lib/types";

export function MembersPanel({
  trip,
  token,
  onChanged,
}: {
  trip: TripDetail;
  token: string;
  onChanged: () => void;
}) {
  const isOwner = trip.role === "OWNER";
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("EDITOR");
  const [error, setError] = useState("");

  async function invite(e: FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await api(`/api/trips/${trip.id}/members`, { method: "POST", body: JSON.stringify({ email, role }) }, token);
      setEmail("");
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invite failed");
    }
  }

  async function remove(memberId: string) {
    await api(`/api/trips/${trip.id}/members/${memberId}`, { method: "DELETE" }, token);
    onChanged();
  }

  return (
    <div className="panel p-5">
      <h2 className="display text-2xl">Members</h2>
      <p className="muted mt-1 text-sm">Live sync is on — edits appear for everyone on this trip.</p>
      {isOwner && (
        <form onSubmit={invite} className="mt-4 flex flex-wrap gap-2">
          <input className="field max-w-sm flex-1" type="email" required placeholder="friend@email.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          <select className="field w-36" value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="EDITOR">Editor</option>
            <option value="VIEWER">Viewer</option>
          </select>
          <button className="btn btn-primary" type="submit">Invite</button>
        </form>
      )}
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      <ul className="mt-5 space-y-2">
        {trip.members.map((m) => (
          <li key={m.id} className="flex items-center justify-between rounded-xl border border-[var(--line)] px-3 py-2">
            <div>
              <div className="font-medium">{m.name}</div>
              <div className="muted text-xs">{m.email}</div>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-[var(--accent-soft)] px-2 py-1 text-xs font-semibold text-[var(--accent)]">{m.role}</span>
              {isOwner && m.role !== "OWNER" && (
                <button type="button" className="btn btn-danger px-2 py-1 text-xs" onClick={() => remove(m.id)}>Remove</button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
