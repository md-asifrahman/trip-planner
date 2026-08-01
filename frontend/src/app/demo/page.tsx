"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Nav } from "@/components/Nav";
import { GuestTripViewer } from "@/components/GuestTripViewer";
import { DEMO_TRIP } from "@/lib/demo-trip";
import { useAuth } from "@/lib/auth";

export default function DemoPage() {
  const { user, hydrated } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (hydrated && user) router.replace("/dashboard");
  }, [hydrated, user, router]);

  return (
    <div>
      <Nav />
      <main className="mx-auto max-w-6xl px-4 py-6 sm:py-10">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <Link href="/" className="btn btn-ghost btn-sm">
            ← Back
          </Link>
          <p className="muted text-sm">Sample trip · no account needed</p>
        </div>
        <GuestTripViewer
          trip={DEMO_TRIP}
          eyebrow="Demo trip — explore freely"
          ctaHref="/register"
          ctaLabel="Create a free account to plan yours"
          secondaryHref="/draft"
          secondaryLabel="Or start a quick draft"
        />
      </main>
    </div>
  );
}
