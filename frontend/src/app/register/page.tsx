"use client";

import Link from "next/link";
import { FormEvent, useCallback, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { checkPassword, isPasswordStrong, passwordScore } from "@/lib/password";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { continueAfterAuth } from "@/lib/post-auth-path";

export default function RegisterPage() {
  const register = useAuth((s) => s.register);
  const loginWithGoogle = useAuth((s) => s.loginWithGoogle);
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const checks = useMemo(() => checkPassword(password), [password]);
  const score = passwordScore(password);

  const onGoogle = useCallback(
    async (idToken: string) => {
      setError("");
      setLoading(true);
      try {
        await loginWithGoogle(idToken);
        router.push(await continueAfterAuth());
      } catch (err) {
        setError(err instanceof Error ? err.message : "Google sign-in failed");
      } finally {
        setLoading(false);
      }
    },
    [loginWithGoogle, router]
  );

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!isPasswordStrong(password)) {
      setError("Password must be at least 10 characters with upper, lower, number, and special character.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match");
      return;
    }
    setLoading(true);
    try {
      await register(name, email, password);
      router.push(await continueAfterAuth());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-10">
      <Link href="/" className="display mb-8 text-center text-3xl font-semibold text-[var(--brand-deep)]">
        Wanderly
      </Link>
      <form onSubmit={onSubmit} className="panel animate-fade-up p-6 sm:p-8">
        <h1 className="display text-3xl">Create account</h1>
        <p className="muted mt-2 text-sm">Strong password required — or continue with Google.</p>
        {error && (
          <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </p>
        )}
        <label className="label mt-5">Name</label>
        <input className="field" autoComplete="name" required value={name} onChange={(e) => setName(e.target.value)} />
        <label className="label mt-4">Email</label>
        <input
          className="field"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <label className="label mt-4">Password</label>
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
          <li className={checks.length ? "text-green-600" : ""}>10+ characters</li>
          <li className={checks.upper ? "text-green-600" : ""}>Uppercase letter</li>
          <li className={checks.lower ? "text-green-600" : ""}>Lowercase letter</li>
          <li className={checks.digit ? "text-green-600" : ""}>Number</li>
          <li className={checks.special ? "text-green-600" : ""}>Special character</li>
        </ul>
        <label className="label mt-4">Confirm password</label>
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
        <button className="btn btn-primary mt-6 w-full" disabled={loading}>
          {loading ? "Creating…" : "Sign up"}
        </button>

        <GoogleSignInButton onCredential={onGoogle} onError={setError} />

        <p className="muted mt-4 text-center text-sm">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-[var(--brand-deep)]">
            Log in
          </Link>
        </p>
      </form>
    </div>
  );
}
