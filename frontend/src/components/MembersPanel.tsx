"use client";

import { FormEvent, useState } from "react";
import { api } from "@/lib/api";
import type { TripDetail } from "@/lib/types";
import { ShareLinkPanel } from "@/components/ShareLinkPanel";
import { useT } from "@/lib/i18n";
import { AMOUNT_TOO_LARGE, MAX_AMOUNT } from "@/lib/amount";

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
  const t = useT();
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
    if (advanceAmount && Number(advanceAmount) > MAX_AMOUNT) {
      setError(t(AMOUNT_TOO_LARGE));
      return;
    }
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
      setError(err instanceof Error ? err.message : t("Invite failed"));
    }
  }

  async function remove(memberId: string) {
    setError("");
    try {
      await api(`/api/trips/${trip.id}/members/${memberId}`, { method: "DELETE" }, token);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Could not remove member"));
    }
  }

  return (
    <div className="panel p-5">
      <h2 className="display text-2xl">{t("Members")}</h2>
      <p className="muted mt-1 text-sm">
        {t("Guests (name only) are counted in the split but cannot log in. Use Export PDF to share their sheet.")}
      </p>
      {isOwner && (
        <form onSubmit={invite} className="mt-4 space-y-2">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input
              className="field"
              placeholder={t("Name (required for guests)")}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <input
              className="field"
              type="email"
              placeholder={t("Email (if registered)")}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <select className="field sm:w-40" value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="EDITOR">{t("Editor")}</option>
              <option value="VIEWER">{t("Viewer")}</option>
            </select>
            <input
              className="field sm:w-36"
              type="number"
              min="0"
              max={MAX_AMOUNT}
              step="0.01"
              placeholder={t("Advance")}
              value={advanceAmount}
              onChange={(e) => setAdvanceAmount(e.target.value)}
            />
            <button className="btn btn-primary btn-sm" type="submit">
              {t("Add member")}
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
                {m.email || t("No email")} · {m.registered ? t("Registered") : t("Guest (no login)")}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-[var(--accent-soft)] px-2 py-1 text-xs font-semibold text-[var(--accent)]">
                {t(m.role)}
              </span>
              {isOwner && m.role !== "OWNER" && (
                <button type="button" className="btn btn-danger btn-sm" onClick={() => remove(m.id)}>
                  {t("Remove")}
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
