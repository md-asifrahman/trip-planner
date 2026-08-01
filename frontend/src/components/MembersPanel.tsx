"use client";

import { FormEvent, useState } from "react";
import { api } from "@/lib/api";
import type { TripDetail } from "@/lib/types";
import { ShareLinkPanel } from "@/components/ShareLinkPanel";

export function MembersPanel({
  trip,
  token,
  onChanged,
  readOnly = false,
}: {
  trip: TripDetail;
  token: string;
  onChanged: () => void;
  readOnly?: boolean;
}) {
  const locked = readOnly || !!trip.locked;
  const isOwner = trip.role === "OWNER" && !locked;
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("EDITOR");
  const [advanceAmount, setAdvanceAmount] = useState("");
  const [error, setError] = useState("");

  async function invite(e: FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await api(
        `/api/trips/${trip.id}/members`,
        {
          method: "POST",
          body: JSON.stringify({
            name: name.trim() || undefined,
            email: email.trim() || undefined,
            role,
            advanceAmount: advanceAmount ? Number(advanceAmount) : undefined,
          }),
        },
        token
      );
      setName("");
      setEmail("");
      setAdvanceAmount("");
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
      <p className="muted mt-1 text-sm">
        Guests (name only) are counted in the split but cannot log in. Use Export PDF to share their sheet.
      </p>
      {isOwner && (
        <form onSubmit={invite} className="mt-4 space-y-2">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input
              className="field"
              placeholder="Name (required for guests)"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <input
              className="field"
              type="email"
              placeholder="Email (if registered)"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <select className="field sm:w-40" value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="EDITOR">Editor</option>
              <option value="VIEWER">Viewer</option>
            </select>
            <input
              className="field sm:w-36"
              type="number"
              min="0"
              step="0.01"
              placeholder="Advance"
              value={advanceAmount}
              onChange={(e) => setAdvanceAmount(e.target.value)}
            />
            <button className="btn btn-primary btn-sm" type="submit">
              Add member
            </button>
          </div>
        </form>
      )}
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      <ul className="mt-5 space-y-2">
        {trip.members.map((m) => (
          <li
            key={m.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--line)] px-3 py-2"
          >
            <div>
              <div className="font-medium">{m.name}</div>
              <div className="muted text-xs">
                {m.email || "No email"} · {m.registered ? "Registered" : "Guest (no login)"}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-[var(--accent-soft)] px-2 py-1 text-xs font-semibold text-[var(--accent)]">
                {m.role}
              </span>
              {isOwner && m.role !== "OWNER" && (
                <button type="button" className="btn btn-danger btn-sm" onClick={() => remove(m.id)}>
                  Remove
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>

      <ShareLinkPanel tripId={trip.id} token={token} canManage={isOwner} />
    </div>
  );
}
