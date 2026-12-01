"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";
import { Nav } from "@/components/Nav";
import { GuestTripViewer } from "@/components/GuestTripViewer";
import { DEMO_TRIP, localizeDemoTrip } from "@/lib/demo-trip";
import { useAuth } from "@/lib/auth";
import { useT } from "@/lib/i18n";

export default function DemoPage() {
  const { user, hydrated } = useAuth();
  const router = useRouter();
  const t = useT();
  const trip = useMemo(() => localizeDemoTrip(DEMO_TRIP, t), [t]);

  useEffect(() => {
    if (hydrated && user) router.replace("/dashboard");
  }, [hydrated, user, router]);

  return (
    <div>
      <Nav />
      <main className="mx-auto max-w-6xl px-4 py-6 sm:py-10">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <Link href="/" className="btn btn-ghost btn-sm">
            ← {t("Back")}
          </Link>
          <p className="muted text-sm">{t("Sample trip · no account needed")}</p>
        </div>
        <GuestTripViewer
          trip={trip}
          eyebrow={t("Demo trip — explore freely")}
          ctaHref="/register"
          ctaLabel={t("Create a free account to plan yours")}
          secondaryHref="/draft"
          secondaryLabel={t("Or start a quick draft")}
        />
      </main>
    </div>
  );
}
