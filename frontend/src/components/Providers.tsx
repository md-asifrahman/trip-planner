"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";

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

export function Providers({ children }: { children: React.ReactNode }) {
  const setHydrated = useAuth((s) => s.setHydrated);
  const [dark, setDark] = useState(false);

  useEffect(() => {
    // sockjs expects `global` in some bundlers
    (window as unknown as { global: typeof window }).global = window;
    setHydrated(true);
    const saved = localStorage.getItem("wanderly-theme");
    const isDark = saved === "dark";
    setDark(isDark);
    document.documentElement.classList.toggle("dark", isDark);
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

  return <ThemeContext.Provider value={{ dark, toggleTheme }}>{children}</ThemeContext.Provider>;
}

export function toggleTheme() {
  (window as unknown as { __toggleTheme?: () => void }).__toggleTheme?.();
}
