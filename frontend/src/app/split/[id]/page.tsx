"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Nav } from "@/components/Nav";
import { RequireAuth } from "@/components/RequireAuth";
import { SplitEditor } from "@/components/SplitEditor";
import { useAuth } from "@/lib/auth";
import { getExpenseSplit, type SplitDraft } from "@/lib/expense-split";

function SplitDetailInner() {
  const params = useParams<{ id: string }>();
  const { token } = useAuth();
  const [initial, setInitial] = useState<SplitDraft | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token || !params.id) return;
    let cancelled = false;
    getExpenseSplit(token, params.id)
      .then((data) => {
        if (cancelled) return;
        setInitial({
          title: data.title,
          currency: data.currency,
          members: data.members,
          expenses: data.expenses,
          updatedAt: data.updatedAt,
        });
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Split not found");
      });
    return () => {
      cancelled = true;
    };
  }, [token, params.id]);

  if (error) {
    return (
      <div className="panel p-6">
        <h1 className="display text-3xl">Split unavailable</h1>
        <p className="muted mt-2">{error}</p>
        <Link href="/split" className="btn btn-primary mt-4">
          Back to splits
        </Link>
      </div>
    );
  }

  if (!initial) {
    return <div className="h-40 animate-pulse rounded-2xl bg-[var(--line)]/50" />;
  }

  return (
    <SplitEditor
      initial={initial}
      splitId={params.id}
      token={token}
      isLoggedIn
      backHref="/split"
    />
  );
}

export default function SplitDetailPage() {
  return (
    <RequireAuth>
      <div>
        <Nav />
        <main className="mx-auto max-w-3xl px-4 py-6 sm:py-10">
          <SplitDetailInner />
        </main>
      </div>
    </RequireAuth>
  );
}
