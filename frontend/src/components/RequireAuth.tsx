"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const token = useAuth((s) => s.token);
  const hydrated = useAuth((s) => s.hydrated);
  const refreshUser = useAuth((s) => s.refreshUser);
  const router = useRouter();

  useEffect(() => {
    if (hydrated && !token) router.replace("/login");
  }, [hydrated, token, router]);

  useEffect(() => {
    if (hydrated && token) {
      void refreshUser();
    }
  }, [hydrated, token, refreshUser]);

  if (!hydrated) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center muted">Loading…</div>
    );
  }
  if (!token) return null;
  return <>{children}</>;
}
