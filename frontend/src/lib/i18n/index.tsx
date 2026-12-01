"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { Locale } from "date-fns";
import { bn as bnDateLocale } from "date-fns/locale/bn";
import { BN } from "./bn";
import { LANG_COOKIE, type Lang } from "./lang";

export { LANG_COOKIE, type Lang };

type Vars = Record<string, string | number>;

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";

/** Rewrites ASCII digits as Bengali digits. */
export function toBnDigits(value: string | number) {
  return String(value).replace(/[0-9]/g, (d) => BN_DIGITS[Number(d)]);
}

/**
 * Translates `text` (the English source string, which doubles as the dictionary key) into `lang`.
 * Missing entries fall back to the English text, so an untranslated string still renders.
 * `{name}` placeholders are filled from `vars`; numbers are shown with Bengali digits in Bangla.
 */
export function translate(lang: Lang, text: string, vars?: Vars) {
  const template = lang === "bn" ? (BN[text] ?? text) : text;
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, key: string) => {
    if (!(key in vars)) return match;
    const value = vars[key];
    return lang === "bn" && typeof value === "number" ? toBnDigits(value) : String(value);
  });
}

type LanguageContextValue = {
  lang: Lang;
  setLang: (lang: Lang) => void;
  toggleLang: () => void;
};

const LanguageContext = createContext<LanguageContextValue>({
  lang: "en",
  setLang: () => {},
  toggleLang: () => {},
});

export function LanguageProvider({
  initialLang,
  children,
}: {
  initialLang: Lang;
  children: React.ReactNode;
}) {
  // The server reads the same cookie, so the first render already matches the saved language.
  const [lang, setLangState] = useState<Lang>(initialLang);
  const router = useRouter();

  const setLang = useCallback(
    (next: Lang) => {
      setLangState(next);
      document.documentElement.lang = next;
      document.cookie = `${LANG_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
      // Re-renders server output (page title, <html lang>) against the new cookie.
      router.refresh();
    },
    [router]
  );

  const toggleLang = useCallback(() => setLang(lang === "bn" ? "en" : "bn"), [lang, setLang]);

  const value = useMemo(() => ({ lang, setLang, toggleLang }), [lang, setLang, toggleLang]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  return useContext(LanguageContext);
}

/** Returns `t(englishText, vars?)` bound to the current language. */
export function useT() {
  const { lang } = useLanguage();
  return useCallback((text: string, vars?: Vars) => translate(lang, text, vars), [lang]);
}

/** BCP 47 tag for `toLocaleString` / `Intl` calls. */
export function useIntlLocale() {
  const { lang } = useLanguage();
  return lang === "bn" ? "bn-BD" : undefined;
}

/** date-fns locale for `format(..., { locale })`; undefined keeps the English default. */
export function useDateLocale(): Locale | undefined {
  const { lang } = useLanguage();
  return lang === "bn" ? bnDateLocale : undefined;
}
