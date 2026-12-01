"use client";

import Link from "next/link";
import { FormEvent, Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { checkPassword, isPasswordStrong, passwordScore } from "@/lib/password";
import { checkResetToken, completePasswordReset } from "@/lib/password-reset";
import { useT } from "@/lib/i18n";

function ResetPasswordForm() {
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  const router = useRouter();
  const t = useT();

  // A missing token is already decided at render time; only a present one needs a server check.
  const [tokenState, setTokenState] = useState<"checking" | "valid" | "invalid">(
    token ? "checking" : "invalid"
  );
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const checks = useMemo(() => checkPassword(password), [password]);
  const score = passwordScore(password);

  // Tell the user the link is dead before they bother typing a password.
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    (async () => {
      try {
        const valid = await checkResetToken(token);
        if (!cancelled) setTokenState(valid ? "valid" : "invalid");
      } catch {
        if (!cancelled) setTokenState("invalid");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (password !== confirm) {
      setError(t("Passwords do not match"));
      return;
    }
    setLoading(true);
    try {
      await completePasswordReset(token, password);
      setDone(true);
      // The reset revoked every session, so there is nothing to sign in to automatically.
      setTimeout(() => router.push("/login"), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Could not reset the password"));
    } finally {
      setLoading(false);
    }
  }

  if (tokenState === "checking") {
    return (
      <div className="panel animate-fade-up p-6 text-center sm:p-8">
        <p className="muted">{t("Checking your link…")}</p>
      </div>
    );
  }

  if (tokenState === "invalid") {
    return (
      <div className="panel animate-fade-up p-6 sm:p-8">
        <h1 className="display text-3xl">{t("Link expired")}</h1>
        <p className="muted mt-3 text-sm">
          {t(
            "This reset link is invalid, already used, or has expired. Reset links last 30 minutes and work once."
          )}
        </p>
        <Link href="/forgot-password" className="btn btn-primary mt-6 w-full">
          {t("Request a new link")}
        </Link>
        <Link href="/login" className="btn btn-soft mt-2 w-full">
          {t("Back to sign in")}
        </Link>
      </div>
    );
  }

  if (done) {
    return (
      <div className="panel animate-fade-up p-6 sm:p-8">
        <h1 className="display text-3xl">{t("Password updated")}</h1>
        <p className="muted mt-3 text-sm">
          {t("You've been signed out everywhere for safety. Sign in with your new password.")}
        </p>
        <Link href="/login" className="btn btn-primary mt-6 w-full">
          {t("Go to sign in")}
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="panel animate-fade-up p-6 sm:p-8">
      <h1 className="display text-3xl">{t("Choose a new password")}</h1>
      <p className="muted mt-2 text-sm">
        {t("Signing in on other devices will be required again afterwards.")}
      </p>
      {error && (
        <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </p>
      )}

      <label className="label mt-5">{t("New password")}</label>
      <input
        className="field"
        type="password"
        autoComplete="new-password"
        minLength={10}
        maxLength={72}
        required
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--line)]">
        <div
          className="h-full transition-all"
          style={{
            width: `${(score / 5) * 100}%`,
            background: score < 3 ? "#dc2626" : score < 5 ? "#f97316" : "#16a34a",
          }}
        />
      </div>
      <ul className="mt-2 grid grid-cols-2 gap-1 text-xs muted">
        <li className={checks.length ? "text-green-600" : ""}>{t("10+ characters")}</li>
        <li className={checks.upper ? "text-green-600" : ""}>{t("Uppercase letter")}</li>
        <li className={checks.lower ? "text-green-600" : ""}>{t("Lowercase letter")}</li>
        <li className={checks.digit ? "text-green-600" : ""}>{t("Number")}</li>
        <li className={checks.special ? "text-green-600" : ""}>{t("Special character")}</li>
      </ul>

      <label className="label mt-4">{t("Confirm new password")}</label>
      <input
        className="field"
        type="password"
        autoComplete="new-password"
        minLength={10}
        maxLength={72}
        required
        value={confirm}
        onChange={(e) => setConfirm(e.target.value)}
      />

      <button className="btn btn-primary mt-6 w-full" disabled={loading || !isPasswordStrong(password)}>
        {loading ? t("Updating…") : t("Update password")}
      </button>
      <p className="muted mt-4 text-center text-sm">
        <Link href="/login" className="font-semibold text-[var(--brand-deep)]">
          {t("Back to sign in")}
        </Link>
      </p>
    </form>
  );
}

export default function ResetPasswordPage() {
  const t = useT();
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4">
      <Link
        href="/"
        className="display mb-8 text-center text-3xl font-semibold text-[var(--brand-deep)]"
      >
        Wanderly
      </Link>
      {/* useSearchParams needs a Suspense boundary during prerender. */}
      <Suspense
        fallback={
          <div className="panel p-6 text-center sm:p-8">
            <p className="muted">{t("Loading…")}</p>
          </div>
        }
      >
        <ResetPasswordForm />
      </Suspense>
    </div>
  );
}
