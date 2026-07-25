"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";

export default function RegisterPage() {
  const register = useAuth((s) => s.register);
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await register(name, email, password);
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4">
      <Link href="/" className="display mb-8 text-center text-3xl font-semibold text-[var(--brand-deep)]">
        Wanderly
      </Link>
      <form onSubmit={onSubmit} className="panel animate-fade-up p-6 sm:p-8">
        <h1 className="display text-3xl">Create account</h1>
        <p className="muted mt-2 text-sm">Plan trips with friends in minutes.</p>
        {error && <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">{error}</p>}
        <label className="label mt-5">Name</label>
        <input className="field" required value={name} onChange={(e) => setName(e.target.value)} />
        <label className="label mt-4">Email</label>
        <input className="field" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <label className="label mt-4">Password</label>
        <input className="field" type="password" minLength={6} required value={password} onChange={(e) => setPassword(e.target.value)} />
        <button className="btn btn-primary mt-6 w-full" disabled={loading}>
          {loading ? "Creating…" : "Sign up"}
        </button>
        <p className="muted mt-4 text-center text-sm">
          Already have an account? <Link href="/login" className="font-semibold text-[var(--brand-deep)]">Log in</Link>
        </p>
      </form>
    </div>
  );
}
