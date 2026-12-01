"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { LanguageProvider, type Lang } from "@/lib/i18n";

type ThemeContextValue = {
  dark: boolean;
  toggleTheme: () => void;
};

const ThemeContext = createContext<ThemeContextValue>({
  dark: false,
  toggleTheme: () => {},
});

export function useTheme() {
  return useContext(ThemeContext);
}

export function Providers({
  initialLang,
  children,
}: {
  initialLang: Lang;
  children: React.ReactNode;
}) {
  const setHydrated = useAuth((s) => s.setHydrated);
  // The blocking script in the root layout has already applied the class, so the current theme is
  // read straight off the DOM instead of being set from an effect.
  const [dark, setDark] = useState(
    () => typeof document !== "undefined" && document.documentElement.classList.contains("dark")
  );

  // React reconciles <html> against the server-rendered className while hydrating, which strips the
  // class the pre-paint script added. Re-assert it so the theme survives a reload; this keeps the
  // DOM in step with `dark` rather than deriving state from it, so it is a plain external sync.
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  useEffect(() => {
    // sockjs expects `global` in some bundlers
    (window as unknown as { global: typeof window }).global = window;

    // Unlock the UI after persist finishes (and immediately if it already has).
    const finish = () => setHydrated(true);
    const unsub = useAuth.persist.onFinishHydration(finish);
    if (useAuth.persist.hasHydrated()) {
      finish();
    }
    // Safety net: never leave the app stuck on skeletons if hydration callbacks miss.
    const timeout = window.setTimeout(finish, 250);
    return () => {
      unsub();
      window.clearTimeout(timeout);
    };
  }, [setHydrated]);

  function toggleTheme() {
    setDark((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle("dark", next);
      localStorage.setItem("wanderly-theme", next ? "dark" : "light");
      return next;
    });
  }

  useEffect(() => {
    (window as unknown as { __toggleTheme?: () => void }).__toggleTheme = toggleTheme;
  });

  return (
    <ThemeContext.Provider value={{ dark, toggleTheme }}>
      <LanguageProvider initialLang={initialLang}>{children}</LanguageProvider>
    </ThemeContext.Provider>
  );
}

export function toggleTheme() {
  (window as unknown as { __toggleTheme?: () => void }).__toggleTheme?.();
}
