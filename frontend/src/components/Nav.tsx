"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { useTheme } from "@/components/Providers";
import { LanguageToggle } from "@/components/LanguageToggle";
import { useT } from "@/lib/i18n";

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

function MenuIcon({ open }: { open: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d={open ? "M6 6l12 12M18 6 6 18" : "M4 7h16M4 12h16M4 17h16"}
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
  const t = useT();
  const pathname = usePathname();
  const router = useRouter();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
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

  // Page links. On wide screens they sit in the bar; on phones they move into the menu.
  const pageLinks: Array<{ href: string; label: string }> = user
    ? [
        { href: "/explore", label: "Where to go" },
        { href: "/my-map", label: "My map" },
        { href: "/dashboard", label: "Trips" },
        { href: "/split", label: "Split" },
        ...(user.superAdmin ? [{ href: "/admin", label: "Control Panel" }] : []),
      ]
    : marketing
      ? [
          { href: "/explore", label: "Where to go" },
          { href: "/demo", label: "Demo" },
        ]
      : [
          { href: "/explore", label: "Where to go" },
          { href: "/demo", label: "Demo" },
          { href: "/split", label: "Split" },
          { href: "/draft", label: "Draft" },
        ];

  async function onLogout() {
    setMenuOpen(false);
    await logout();
    router.push("/");
  }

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
            {pageLinks.map((l) => (
              <Link key={l.href} href={l.href} className="transition hover:text-white">
                {t(l.label)}
              </Link>
            ))}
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
              <div className="hidden flex-wrap items-center gap-2 md:flex">
                {pageLinks.map((l) => (
                  <Link key={l.href} href={l.href} className="btn btn-ghost btn-sm">
                    {t(l.label)}
                  </Link>
                ))}
              </div>

              <Link
                href="/profile"
                className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border border-[var(--line)] bg-[var(--bg-elevated)] text-[var(--ink)] transition hover:border-[var(--brand)]"
                title={t("Profile")}
                aria-label={t("Open profile")}
              >
                {user.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={user.avatarUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  <UserGlyph />
                )}
              </Link>

              <button type="button" className="btn btn-ghost btn-sm nav-wide-only" onClick={onLogout}>
                {t("Log out")}
              </button>
            </>
          ) : (
            <>
              {!marketing && (
                <div className="hidden flex-wrap items-center gap-2 md:flex">
                  {pageLinks.map((l) => (
                    <Link key={l.href} href={l.href} className="btn btn-ghost btn-sm">
                      {t(l.label)}
                    </Link>
                  ))}
                </div>
              )}
              <Link
                href="/login"
                className={marketing ? "btn btn-on-dark btn-sm" : "btn btn-ghost btn-sm"}
              >
                {t("Log in")}
              </Link>
              {/* On phones the landing hero carries the same call to action, so the nav stays one row. */}
              <Link
                href="/register"
                className={marketing ? "btn btn-primary btn-sm nav-cta-wide" : "btn btn-primary btn-sm"}
              >
                {t("Get started")}
              </Link>
            </>
          )}

          <LanguageToggle className={marketing ? "text-white hover:bg-white/10" : ""} />

          <button
            type="button"
            className={`btn btn-ghost btn-icon btn-sm ${marketing ? "text-white hover:bg-white/10" : ""}`}
            onClick={toggleTheme}
            title={dark ? t("Switch to light mode") : t("Switch to dark mode")}
            aria-label={dark ? t("Switch to light mode") : t("Switch to dark mode")}
            // The server cannot know the saved theme, so the labels may differ on first render.
            suppressHydrationWarning
          >
            {/* Both icons render on the server too; CSS on the pre-paint `dark` class picks one. */}
            <span className="theme-icon-sun">
              <SunIcon />
            </span>
            <span className="theme-icon-moon">
              <MoonIcon />
            </span>
          </button>

          {/* A wrapper carries md:hidden, because .btn's own display rule outranks utilities. */}
          <span className="md:hidden">
            <button
              type="button"
              className={`btn btn-ghost btn-icon btn-sm ${marketing ? "text-white hover:bg-white/10" : ""}`}
              onClick={() => setMenuOpen((v) => !v)}
              aria-expanded={menuOpen}
              aria-controls="nav-menu"
              aria-label={menuOpen ? t("Close menu") : t("Open menu")}
            >
              <MenuIcon open={menuOpen} />
            </button>
          </span>
        </div>
      </div>

      {menuOpen && (
        <nav
          id="nav-menu"
          className="border-t border-[var(--line)] bg-[var(--bg-elevated)] px-4 py-2 text-[var(--ink)] shadow-lg md:hidden"
        >
          <ul className="mx-auto max-w-6xl">
            {pageLinks.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  onClick={() => setMenuOpen(false)}
                  aria-current={pathname === l.href ? "page" : undefined}
                  className={`block rounded-lg px-3 py-2.5 font-medium hover:bg-[var(--bg-inset)] ${
                    pathname === l.href ? "text-[var(--brand-deep)]" : ""
                  }`}
                >
                  {t(l.label)}
                </Link>
              </li>
            ))}
            {user && (
              <li className="mt-1 border-t border-[var(--line)] pt-1">
                <button
                  type="button"
                  onClick={onLogout}
                  className="block w-full rounded-lg px-3 py-2.5 text-left font-medium hover:bg-[var(--bg-inset)]"
                >
                  {t("Log out")}
                </button>
              </li>
            )}
          </ul>
        </nav>
      )}
    </header>
  );
}
