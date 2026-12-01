"use client";

import { useLanguage, useT } from "@/lib/i18n";

export function LanguageToggle({ className = "" }: { className?: string }) {
  const { lang, toggleLang } = useLanguage();
  const t = useT();
  const label = lang === "bn" ? t("Switch to English") : t("Switch to Bangla");

  return (
    <button
      type="button"
      className={`btn btn-ghost btn-sm min-w-[2.75rem] ${className}`}
      onClick={toggleLang}
      title={label}
      aria-label={label}
    >
      {/* Each label is written in the language it switches to, so a reader of either can find it. */}
      <span lang={lang === "bn" ? "en" : "bn"}>{lang === "bn" ? "EN" : "বাং"}</span>
    </button>
  );
}
