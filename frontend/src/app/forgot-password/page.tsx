"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { requestPasswordReset } from "@/lib/password-reset";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await requestPasswordReset(email);
      // Shown regardless of whether the address is registered: the server does not say, and
      // neither should the UI.
      setSent(true);
    } catch (err) {
      // Only transport/rate-limit failures reach here.
      setError(err instanceof Error ? err.message : "Could not send the reset link");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4">
      <Link
        href="/"
        className="display mb-8 text-center text-3xl font-semibold text-[var(--brand-deep)]"
      >
        Wanderly
      </Link>

      {sent ? (
        <div className="panel animate-fade-up p-6 sm:p-8">
          <h1 className="display text-3xl">Check your email</h1>
          <p className="muted mt-3 text-sm">
            If an account exists for <span className="font-semibold">{email}</span>, we&apos;ve sent
            a link to reset the password. It expires in 30 minutes and can only be used once.
          </p>
          <p className="muted mt-3 text-sm">
            Nothing arrived? Check your spam folder, or{" "}
            <button
              type="button"
              className="font-semibold text-[var(--brand-deep)] underline"
              onClick={() => setSent(false)}
            >
              try a different address
            </button>
            .
          </p>
          <Link href="/login" className="btn btn-soft mt-6 w-full">
            Back to sign in
          </Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="panel animate-fade-up p-6 sm:p-8">
          <h1 className="display text-3xl">Forgot password</h1>
          <p className="muted mt-2 text-sm">
            Enter the email you signed up with and we&apos;ll send a reset link.
          </p>
          {error && (
            <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">
              {error}
            </p>
          )}
          <label className="label mt-5">Email</label>
          <input
            className="field"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <button className="btn btn-primary mt-6 w-full" disabled={loading}>
            {loading ? "Sending…" : "Send reset link"}
          </button>
          <p className="muted mt-4 text-center text-sm">
            Remembered it?{" "}
            <Link href="/login" className="font-semibold text-[var(--brand-deep)]">
              Back to sign in
            </Link>
          </p>
        </form>
      )}
    </div>
  );
}
