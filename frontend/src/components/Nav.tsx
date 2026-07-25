"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { toggleTheme } from "@/components/Providers";

export function Nav() {
  const { user, logout, hydrated } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const isAuthPage = pathname === "/login" || pathname === "/register";

  if (isAuthPage) return null;

  return (
    <header className="no-print sticky top-0 z-40 border-b border-[var(--line)] bg-[color-mix(in_srgb,var(--bg)_82%,transparent)] backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <Link href={user ? "/dashboard" : "/"} className="display text-2xl font-semibold tracking-tight">
          <span className="bg-gradient-to-r from-[var(--brand-deep)] to-[var(--sea)] bg-clip-text text-transparent">
            Wanderly
          </span>
        </Link>
        <div className="flex items-center gap-2">
          <button type="button" className="btn btn-ghost px-3 py-2 text-sm" onClick={toggleTheme}>
            Theme
          </button>
          {hydrated && user ? (
            <>
              <span className="hidden text-sm muted sm:inline">{user.name}</span>
              <Link href="/dashboard" className="btn btn-ghost px-3 py-2 text-sm">
                Trips
              </Link>
              <button
                type="button"
                className="btn btn-ghost px-3 py-2 text-sm"
                onClick={() => {
                  logout();
                  router.push("/");
                }}
              >
                Log out
              </button>
            </>
          ) : (
            <>
              <Link href="/login" className="btn btn-ghost px-3 py-2 text-sm">
                Log in
              </Link>
              <Link href="/register" className="btn btn-primary px-3 py-2 text-sm">
                Get started
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
