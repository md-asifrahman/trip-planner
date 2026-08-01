"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { useTheme } from "@/components/Providers";

function SunIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="2" />
      <path
        d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M21 14.5A8.5 8.5 0 1 1 9.5 3a7 7 0 0 0 11.5 11.5Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function UserGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="8" r="3.5" stroke="currentColor" strokeWidth="2" />
      <path
        d="M5 19.5c1.8-3.2 4.2-4.8 7-4.8s5.2 1.6 7 4.8"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function PinMark({ light }: { light?: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 21s7-5.2 7-11a7 7 0 1 0-14 0c0 5.8 7 11 7 11Z"
        fill="currentColor"
        opacity="0.95"
      />
      <circle cx="12" cy="10" r="2.6" fill={light ? "#0f3d3a" : "white"} />
    </svg>
  );
}

export function Nav({ variant = "app" }: { variant?: "app" | "marketing" }) {
  const { user, logout, hydrated } = useAuth();
  const { dark, toggleTheme } = useTheme();
  const pathname = usePathname();
  const router = useRouter();
  const [scrolled, setScrolled] = useState(false);
  const isAuthPage = pathname === "/login" || pathname === "/register";
  const marketing = variant === "marketing" && !user;

  useEffect(() => {
    if (!marketing) return;

    const updateScrolled = () => setScrolled(window.scrollY > 16);
    updateScrolled();
    window.addEventListener("scroll", updateScrolled, { passive: true });
    return () => window.removeEventListener("scroll", updateScrolled);
  }, [marketing]);

  if (isAuthPage) return null;

  return (
    <header
      className={`no-print z-40 border-b ${
        marketing
          ? `fixed inset-x-0 top-0 text-white transition-colors duration-300 ${
              scrolled
                ? "border-white/15 bg-[color-mix(in_srgb,#07151a_82%,transparent)] shadow-lg backdrop-blur-md"
                : "border-transparent bg-transparent"
            }`
          : "sticky top-0 border-[var(--line)] bg-[color-mix(in_srgb,var(--bg)_82%,transparent)] backdrop-blur-md dark:bg-[color-mix(in_srgb,var(--bg)_88%,transparent)] dark:border-[color-mix(in_srgb,var(--line)_80%,var(--brand))]"
      }`}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <Link
          href={user ? "/dashboard" : "/"}
          className="display flex items-center gap-2 text-2xl font-semibold tracking-tight"
        >
          <span
            className={`flex h-8 w-8 items-center justify-center rounded-lg ${
              marketing
                ? "bg-white/15 text-white"
                : "bg-[color-mix(in_srgb,var(--brand)_16%,transparent)] text-[var(--brand-deep)]"
            }`}
            aria-hidden="true"
          >
            <PinMark light={marketing} />
          </span>
          <span
            className={
              marketing
                ? "text-white"
                : "bg-gradient-to-r from-[var(--brand-deep)] to-[var(--sea)] bg-clip-text text-transparent"
            }
          >
            Wanderly
          </span>
        </Link>

        {marketing && (
          <nav className="hidden items-center gap-5 text-sm font-medium text-white/85 md:flex">
            <a href="#features" className="transition hover:text-white">
              Features
            </a>
            <a href="#how-it-works" className="transition hover:text-white">
              How it works
            </a>
            <a href="#explore" className="transition hover:text-white">
              Explore
            </a>
            <Link href="/demo" className="transition hover:text-white">
              Demo
            </Link>
          </nav>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2">
          {!hydrated ? (
            <div
              className={`h-9 w-28 animate-pulse rounded-xl ${marketing ? "bg-white/20" : "bg-[var(--line)]"}`}
              aria-hidden="true"
            />
          ) : user ? (
            <>
              <Link href="/dashboard" className="btn btn-ghost btn-sm">
                Trips
              </Link>
              <Link href="/split" className="btn btn-ghost btn-sm">
                Split
              </Link>
              {user.superAdmin && (
                <Link href="/admin" className="btn btn-ghost btn-sm">
                  Control Panel
                </Link>
              )}

              <Link
                href="/profile"
                className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border border-[var(--line)] bg-[var(--bg-elevated)] text-[var(--ink)] transition hover:border-[var(--brand)]"
                title="Profile"
                aria-label="Open profile"
              >
                {user.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={user.avatarUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  <UserGlyph />
                )}
              </Link>

              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={async () => {
                  await logout();
                  router.push("/");
                }}
              >
                Log out
              </button>
            </>
          ) : (
            <>
              {!marketing && (
                <>
                  <Link href="/demo" className="btn btn-ghost btn-sm">
                    Demo
                  </Link>
                  <Link href="/split" className="btn btn-ghost btn-sm">
                    Split
                  </Link>
                  <Link href="/draft" className="btn btn-ghost btn-sm">
                    Draft
                  </Link>
                </>
              )}
              <Link
                href="/login"
                className={marketing ? "btn btn-on-dark btn-sm" : "btn btn-ghost btn-sm"}
              >
                Log in
              </Link>
              <Link href="/register" className="btn btn-primary btn-sm">
                Get started
              </Link>
            </>
          )}

          <button
            type="button"
            className={`btn btn-ghost btn-icon btn-sm ${marketing ? "text-white hover:bg-white/10" : ""}`}
            onClick={toggleTheme}
            title={dark ? "Switch to light mode" : "Switch to dark mode"}
            aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
            // The server cannot know the saved theme; only this button's icon depends on it.
            suppressHydrationWarning
          >
            {dark ? <SunIcon /> : <MoonIcon />}
          </button>
        </div>
      </div>
    </header>
  );
}
