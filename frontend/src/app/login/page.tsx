"use client";

import Link from "next/link";
import { LanguageToggle } from "@/components/LanguageToggle";
import { FormEvent, useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { continueAfterAuth } from "@/lib/post-auth-path";
import { useT } from "@/lib/i18n";

export default function LoginPage() {
  const login = useAuth((s) => s.login);
  const loginWithGoogle = useAuth((s) => s.loginWithGoogle);
  const router = useRouter();
  const t = useT();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const onGoogle = useCallback(
    async (idToken: string) => {
      setError("");
      setLoading(true);
      try {
        await loginWithGoogle(idToken);
        router.push(await continueAfterAuth());
      } catch (err) {
        // Common case after security hardening: a password account already exists for this
        // Google email, and auto-linking is refused. Surface the server message as written.
        setError(err instanceof Error ? err.message : t("Google sign-in failed"));
      } finally {
        setLoading(false);
      }
    },
    [loginWithGoogle, router, t]
  );

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(email, password);
      router.push(await continueAfterAuth());
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Login failed"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative mx-auto flex min-h-screen max-w-md flex-col justify-center px-4">
      {/* Nav is hidden on auth pages, so the language switch lives here. */}
      <LanguageToggle className="absolute right-4 top-4" />
      <Link href="/" className="display mb-8 text-center text-3xl font-semibold text-[var(--brand-deep)]">
        Wanderly
      </Link>
      <form onSubmit={onSubmit} className="panel animate-fade-up p-6 sm:p-8">
        <h1 className="display text-3xl">{t("Welcome back")}</h1>
        <p className="muted mt-2 text-sm">{t("Secure login with email or Google.")}</p>
        {error && (
          <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </p>
        )}
        <label className="label mt-5">{t("Email")}</label>
        <input
          className="field"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <div className="mt-4 flex items-baseline justify-between">
          <label className="label">{t("Password")}</label>
          <Link
            href="/forgot-password"
            className="text-sm font-semibold text-[var(--brand-deep)]"
          >
            {t("Forgot password?")}
          </Link>
        </div>
        <input
          className="field"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <button className="btn btn-primary mt-6 w-full" disabled={loading}>
          {loading ? t("Signing in…") : t("Log in")}
        </button>

        <GoogleSignInButton onCredential={onGoogle} onError={setError} />

        <p className="muted mt-4 text-center text-sm">
          {t("New here?")}{" "}
          <Link href="/register" className="font-semibold text-[var(--brand-deep)]">
            {t("Create an account")}
          </Link>
        </p>
      </form>
    </div>
  );
}
