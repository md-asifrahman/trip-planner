"use client";

import { useEffect, useState } from "react";
import { Nav } from "@/components/Nav";
import { SplitEditor } from "@/components/SplitEditor";
import { useAuth } from "@/lib/auth";
import { fetchDefaultCurrency } from "@/lib/app-defaults";
import {
  emptySplitDraft,
  loadSplitDraft,
  saveSplitDraft,
  splitHasContent,
  type SplitDraft,
} from "@/lib/expense-split";

export default function NewSplitPage() {
  const { user, token, hydrated } = useAuth();
  const [initial, setInitial] = useState<SplitDraft | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [existing, currency] = await Promise.all([
        Promise.resolve(loadSplitDraft()),
        fetchDefaultCurrency(token),
      ]);
      if (cancelled) return;
      if (existing && splitHasContent(existing)) {
        setInitial(existing);
      } else {
        const next = emptySplitDraft(currency);
        setInitial(user ? next : saveSplitDraft(next));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token, user]);

  if (!hydrated || !initial) {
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
        <SplitEditor
          initial={initial}
          token={token}
          isLoggedIn={!!user}
          persistLocal={!user}
          backHref={user ? "/split" : "/"}
        />
      </main>
    </div>
  );
}
