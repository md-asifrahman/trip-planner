"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Nav } from "@/components/Nav";
import { GuestTripViewer } from "@/components/GuestTripViewer";
import { api } from "@/lib/api";
import type { TripDetail } from "@/lib/types";
import { useAuth } from "@/lib/auth";
import { useT } from "@/lib/i18n";

export default function SharePage() {
  const params = useParams<{ token: string }>();
  const token = params.token;
  const { user, hydrated } = useAuth();
  const t = useT();
  const [trip, setTrip] = useState<TripDetail | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    (async () => {
      try {
        const data = await api<TripDetail>(`/api/public/trips/${encodeURIComponent(token)}`);
        if (!cancelled) setTrip(data);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Shared trip not found");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <div>
      <Nav />
      <main className="mx-auto max-w-6xl px-4 py-6 sm:py-10">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <Link href="/" className="btn btn-ghost btn-sm">
            ← Wanderly
          </Link>
          <p className="muted text-sm">{t("Shared trip preview")}</p>
        </div>

        {loading && (
          <div className="panel h-48 animate-pulse rounded-2xl bg-[var(--line)]/40" />
        )}

        {!loading && error && (
          <div className="panel p-6 sm:p-8">
            <h1 className="display text-3xl">{t("Link unavailable")}</h1>
            <p className="muted mt-2">{t(error)}</p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link href="/demo" className="btn btn-primary">
                {t("Try the demo trip")}
              </Link>
              <Link href="/register" className="btn btn-soft">
                {t("Create an account")}
              </Link>
            </div>
          </div>
        )}

        {!loading && trip && (
          <GuestTripViewer
            trip={trip}
            eyebrow={t("Someone shared this trip with you")}
            ctaHref={hydrated && user ? "/dashboard" : "/register"}
            ctaLabel={hydrated && user ? t("Open my trips") : t("Join Wanderly to collaborate")}
            secondaryHref={hydrated && user ? null : "/login"}
            secondaryLabel={hydrated && user ? null : t("Already have an account? Log in")}
          />
        )}
      </main>
    </div>
  );
}
