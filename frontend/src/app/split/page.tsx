"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Nav } from "@/components/Nav";
import { useAuth } from "@/lib/auth";
import { useIntlLocale, useT } from "@/lib/i18n";
import {
  deleteExpenseSplit,
  listExpenseSplits,
  loadSplitDraft,
  splitHasContent,
  type ExpenseSplitSummary,
} from "@/lib/expense-split";

export default function SplitHubPage() {
  const { user, token, hydrated } = useAuth();
  const router = useRouter();
  const t = useT();
  const intlLocale = useIntlLocale();
  const [items, setItems] = useState<ExpenseSplitSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [localDraft, setLocalDraft] = useState(false);

  useEffect(() => {
    if (!hydrated) return;
    if (!user) {
      router.replace("/split/new");
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        // Always await, so the state updates below land after the effect body has returned.
        const data = await (token ? listExpenseSplits(token) : Promise.resolve([]));
        if (!cancelled) setItems(data);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load splits");
      } finally {
        if (!cancelled) {
          setLocalDraft(splitHasContent(loadSplitDraft()));
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [hydrated, user, token, router]);

  async function onDelete(id: string) {
    if (!token) return;
    if (!window.confirm(t("Delete this expense split?"))) return;
    try {
      await deleteExpenseSplit(token, id);
      setItems((list) => list.filter((s) => s.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete");
    }
  }

  if (!hydrated || !user) {
    return (
      <div>
        <Nav />
        <main className="mx-auto max-w-3xl px-4 py-16">
          <div className="h-40 animate-pulse rounded-2xl bg-[var(--line)]/50" />
        </main>
      </div>
    );
  }

  return (
    <div>
      <Nav />
      <main className="mx-auto max-w-3xl px-4 py-6 sm:py-10">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="display text-3xl sm:text-4xl">{t("Expense splits")}</h1>
            <p className="muted mt-2 text-sm sm:text-base">
              {t("Separate from trips. Save bills, dinners, and shared costs — then see who pays whom.")}
            </p>
          </div>
          <Link href="/split/new" className="btn btn-primary">
            {t("New split")}
          </Link>
        </div>

        {localDraft && (
          <div className="mb-4 rounded-2xl border border-[var(--brand)]/30 bg-[color-mix(in_srgb,var(--brand)_10%,var(--bg-elevated))] px-4 py-3 text-sm">
            {t("You have an unsaved draft on this device.")}{" "}
            <Link href="/split/new" className="font-semibold underline">
              {t("Continue editing")}
            </Link>
          </div>
        )}

        {error && (
          <p className="mb-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">
            {/* Fallback messages are stored in English and translated here; API messages pass through unchanged. */}
            {t(error)}
          </p>
        )}

        {loading ? (
          <div className="space-y-3">
            <div className="h-24 animate-pulse rounded-2xl bg-[var(--line)]/40" />
            <div className="h-24 animate-pulse rounded-2xl bg-[var(--line)]/40" />
          </div>
        ) : items.length === 0 ? (
          <div className="panel p-6 sm:p-8">
            <h2 className="font-semibold text-lg">{t("No saved splits yet")}</h2>
            <p className="muted mt-2 text-sm">
              {t("Create one for any shared bill — it won’t create a trip.")}
            </p>
            <Link href="/split/new" className="btn btn-primary mt-4">
              {t("Create your first split")}
            </Link>
          </div>
        ) : (
          <ul className="space-y-3">
            {items.map((s) => (
              <li key={s.id} className="panel p-4 sm:p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <Link href={`/split/${s.id}`} className="display text-xl hover:underline">
                      {s.title}
                    </Link>
                    <p className="muted mt-1 text-sm">
                      {t("{currency} {total} · {people} people · {expenses} expenses", {
                        currency: s.currency,
                        total: s.total.toFixed(2),
                        people: s.memberCount,
                        expenses: s.expenseCount,
                      })}
                    </p>
                    <p className="muted text-xs">
                      {t("Updated {date}", { date: new Date(s.updatedAt).toLocaleString(intlLocale) })}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link href={`/split/${s.id}`} className="btn btn-soft btn-sm">
                      {t("Open")}
                    </Link>
                    <button type="button" className="btn btn-danger btn-sm" onClick={() => onDelete(s.id)}>
                      {t("Delete")}
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
