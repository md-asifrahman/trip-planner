"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useT } from "@/lib/i18n";

type ShareLink = {
  enabled: boolean;
  shareToken?: string | null;
  path?: string | null;
};

export function ShareLinkPanel({
  tripId,
  token,
  canManage,
}: {
  tripId: string;
  token: string;
  canManage: boolean;
}) {
  const t = useT();
  const [share, setShare] = useState<ShareLink | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!canManage) return;
    // `cancelled` guards against a response landing after the panel unmounts or the trip
    // changes, which would otherwise show the previous trip's link.
    let cancelled = false;
    (async () => {
      try {
        const data = await api<ShareLink>(`/api/trips/${tripId}/share`, {}, token);
        if (!cancelled) setShare(data);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load share link");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [canManage, tripId, token]);

  if (!canManage) return null;

  const absoluteUrl =
    typeof window !== "undefined" && share?.path
      ? `${window.location.origin}${share.path}`
      : share?.path || "";

  async function enable() {
    setBusy(true);
    setError("");
    try {
      const data = await api<ShareLink>(`/api/trips/${tripId}/share`, { method: "POST" }, token);
      setShare(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Could not create link"));
    } finally {
      setBusy(false);
    }
  }

  async function revoke() {
    setBusy(true);
    setError("");
    try {
      const data = await api<ShareLink>(`/api/trips/${tripId}/share`, { method: "DELETE" }, token);
      setShare(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Could not revoke link"));
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    if (!absoluteUrl) return;
    try {
      await navigator.clipboard.writeText(absoluteUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setError(t("Could not copy — select the link manually"));
    }
  }

  return (
    <div className="panel mt-4 p-5">
      <h2 className="font-semibold">{t("Public preview link")}</h2>
      <p className="muted mt-1 text-sm">
        {t("Anyone with the link can view this trip (read-only). Member emails stay hidden.")}
      </p>

      {share?.enabled && share.path ? (
        <div className="mt-3 space-y-2">
          <input className="field font-mono text-xs sm:text-sm" readOnly value={absoluteUrl} />
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary btn-sm" onClick={copy} disabled={busy}>
              {copied ? t("Copied") : t("Copy link")}
            </button>
            <button type="button" className="btn btn-danger btn-sm" onClick={revoke} disabled={busy}>
              {t("Revoke link")}
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="btn btn-soft btn-sm mt-3" onClick={enable} disabled={busy}>
          {busy ? t("Creating…") : t("Create share link")}
        </button>
      )}

      {error && <p className="mt-2 text-sm text-red-600">{t(error)}</p>}
    </div>
  );
}
