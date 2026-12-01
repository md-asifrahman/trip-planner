"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Nav } from "@/components/Nav";
import { RequireAuth } from "@/components/RequireAuth";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { checkPassword, isPasswordStrong, passwordScore } from "@/lib/password";
import { useT } from "@/lib/i18n";

type AppSettings = {
  defaultCurrency: string;
  googleLoginEnabled: boolean;
  googleConfigured: boolean;
};

type AdminUser = {
  id: string;
  email: string;
  name: string;
  authProvider: string;
  createdAt: string;
  superAdmin: boolean;
  frozen: boolean;
};

export default function AdminPage() {
  return (
    <RequireAuth>
      <AdminInner />
    </RequireAuth>
  );
}

function AdminInner() {
  const token = useAuth((s) => s.token);
  const user = useAuth((s) => s.user);
  const router = useRouter();
  const t = useT();

  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [currency, setCurrency] = useState("USD");
  const [googleLoginEnabled, setGoogleLoginEnabled] = useState(true);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const passwordChecks = useMemo(() => checkPassword(form.password), [form.password]);
  const score = passwordScore(form.password);

  useEffect(() => {
    if (user && !user.superAdmin) {
      router.replace("/dashboard");
    }
  }, [user, router]);

  // No state is set before the first await, so mounting this page does not cascade renders.
  const load = useCallback(async () => {
    if (!token) return;
    try {
      const [s, u] = await Promise.all([
        api<AppSettings>("/api/admin/settings", {}, token),
        api<{ users: AdminUser[] }>("/api/admin/users", {}, token),
      ]);
      setSettings(s);
      setCurrency(s.defaultCurrency || "USD");
      setGoogleLoginEnabled(!!s.googleLoginEnabled);
      setUsers(u.users || []);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load control panel");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await load();
      if (cancelled) return;
    })();
    return () => {
      cancelled = true;
    };
  }, [load]);

  async function saveSettings(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    setSavingSettings(true);
    setError("");
    setMessage("");
    try {
      const s = await api<AppSettings>(
        "/api/admin/settings",
        {
          method: "PUT",
          body: JSON.stringify({
            defaultCurrency: currency.trim().toUpperCase(),
            googleLoginEnabled,
          }),
        },
        token
      );
      setSettings(s);
      setCurrency(s.defaultCurrency);
      setGoogleLoginEnabled(!!s.googleLoginEnabled);
      setMessage("Settings saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save settings");
    } finally {
      setSavingSettings(false);
    }
  }

  async function createUser(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    if (!isPasswordStrong(form.password)) {
      setError("Password must be at least 10 characters with upper, lower, number, and special character.");
      setMessage("");
      return;
    }
    setCreating(true);
    setError("");
    setMessage("");
    try {
      await api(
        "/api/admin/users",
        {
          method: "POST",
          body: JSON.stringify({
            name: form.name.trim(),
            email: form.email.trim(),
            password: form.password,
          }),
        },
        token
      );
      setForm({ name: "", email: "", password: "" });
      setMessage("User created.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create user");
    } finally {
      setCreating(false);
    }
  }

  async function toggleFreeze(u: AdminUser) {
    if (!token || u.superAdmin) return;
    const next = !u.frozen;
    if (!confirm(
        next
          ? t("Freeze {name}? They can log in but only view.", { name: u.name })
          : t("Unfreeze {name}?", { name: u.name })
      )) {
      return;
    }
    setError("");
    setMessage("");
    try {
      await api(
        `/api/admin/users/${u.id}/freeze`,
        { method: "PUT", body: JSON.stringify({ frozen: next }) },
        token
      );
      setMessage(next ? "User frozen." : "User unfrozen.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update user");
    }
  }

  async function removeUser(u: AdminUser) {
    if (!token || u.superAdmin) return;
    if (
      !confirm(
        t("Delete {name} ({email})? This permanently removes the account and all trips they own.", {
          name: u.name,
          email: u.email,
        })
      )
    ) {
      return;
    }
    setError("");
    setMessage("");
    try {
      await api(`/api/admin/users/${u.id}`, { method: "DELETE" }, token);
      setMessage("User deleted.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete user");
    }
  }

  if (user && !user.superAdmin) {
    return (
      <div>
        <Nav />
        <p className="p-8 muted">{t("Redirecting…")}</p>
      </div>
    );
  }

  return (
    <div>
      <Nav />
      <main className="mx-auto max-w-5xl px-4 py-8">
        <p className="muted text-sm">
          <Link href="/dashboard" className="hover:text-[var(--brand-deep)]">
            {t("← Back to trips")}
          </Link>
        </p>
        <h1 className="display mt-2 text-4xl">{t("Control Panel")}</h1>
        <p className="muted mt-1">{t("Super admin settings and user management.")}</p>

        {/* Our own fallback messages are dictionary keys; server messages fall back to their original text. */}
        {error && <p className="mt-4 text-sm text-red-600">{t(error)}</p>}
        {message && <p className="mt-4 text-sm text-[var(--brand-deep)]">{t(message)}</p>}

        {loading ? (
          <p className="muted mt-6">{t("Loading…")}</p>
        ) : (
          <div className="mt-6 space-y-6">
            <section className="panel p-5 sm:p-6">
              <h2 className="font-semibold text-lg">{t("App settings")}</h2>
              <p className="muted mt-1 text-sm">
                {t(
                  "Defaults and sign-in options for the whole app. Users can still change currency when creating a trip."
                )}
              </p>
              <form onSubmit={saveSettings} className="mt-4 space-y-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                  <div className="min-w-0 flex-1">
                    <label className="label">{t("Default currency")}</label>
                    <input
                      className="field"
                      required
                      maxLength={16}
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value.toUpperCase())}
                      placeholder={settings?.defaultCurrency || "USD"}
                    />
                  </div>
                </div>

                <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg-inset)] px-4 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{t("Google sign-in")}</p>
                      <p className="muted mt-1 text-sm">
                        {t(
                          "When off, the Google button is hidden on login and signup, and Google login or linking is refused by the API."
                        )}
                      </p>
                      {!settings?.googleConfigured && (
                        <p className="mt-2 text-sm text-[var(--accent)]">
                          {t(
                            "Google Client ID is not configured in the server environment, so the button stays hidden even if this switch is on."
                          )}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={googleLoginEnabled}
                      aria-label={t("Toggle Google sign-in")}
                      onClick={() => setGoogleLoginEnabled((v) => !v)}
                      className={`relative h-8 w-14 shrink-0 rounded-full border transition ${
                        googleLoginEnabled
                          ? "border-transparent bg-[var(--brand)]"
                          : "border-[var(--line)] bg-[color-mix(in_srgb,var(--muted)_22%,var(--bg-inset))]"
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 left-0.5 h-6 w-6 rounded-full shadow-sm transition ${
                          googleLoginEnabled
                            ? "translate-x-6 border border-white/40 bg-white"
                            : "translate-x-0 border border-[var(--line)] bg-[var(--bg-elevated)]"
                        }`}
                      />
                    </button>
                  </div>
                  <p className="muted mt-2 text-xs">
                    {googleLoginEnabled ? t("Currently enabled") : t("Currently disabled")}
                    {settings?.googleConfigured ? "" : ` · ${t("client ID missing")}`}
                  </p>
                </div>

                <div className="flex justify-end">
                  <button type="submit" className="btn btn-primary" disabled={savingSettings}>
                    {savingSettings ? t("Saving…") : t("Save settings")}
                  </button>
                </div>
              </form>
            </section>

            <section className="panel p-5 sm:p-6">
              <h2 className="font-semibold text-lg">{t("Add user")}</h2>
              <p className="muted mt-1 text-sm">
                {t(
                  "Creates an account directly with name, email, and password (same password rules as registration)."
                )}
              </p>
              <form
                onSubmit={createUser}
                className="mt-4 grid gap-3 sm:grid-cols-2"
                autoComplete="off"
              >
                {/* Honeypot fields discourage browser autofill of admin credentials */}
                <input
                  type="text"
                  name="username"
                  autoComplete="username"
                  tabIndex={-1}
                  aria-hidden="true"
                  className="hidden"
                  value=""
                  readOnly
                />
                <input
                  type="password"
                  name="password"
                  autoComplete="current-password"
                  tabIndex={-1}
                  aria-hidden="true"
                  className="hidden"
                  value=""
                  readOnly
                />
                <div>
                  <label className="label">{t("Name")}</label>
                  <input
                    className="field"
                    name="new-user-name"
                    autoComplete="off"
                    required
                    minLength={2}
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label">{t("Email")}</label>
                  <input
                    className="field"
                    name="new-user-email"
                    type="email"
                    autoComplete="off"
                    required
                    value={form.email}
                    readOnly
                    onFocus={(e) => e.currentTarget.removeAttribute("readOnly")}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="label">{t("Password")}</label>
                  <input
                    className="field"
                    name="new-user-password"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={10}
                    value={form.password}
                    readOnly
                    onFocus={(e) => e.currentTarget.removeAttribute("readOnly")}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder={t("At least 10 characters with mixed rules")}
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
                    <li className={passwordChecks.length ? "text-green-600" : ""}>{t("10+ characters")}</li>
                    <li className={passwordChecks.upper ? "text-green-600" : ""}>{t("Uppercase letter")}</li>
                    <li className={passwordChecks.lower ? "text-green-600" : ""}>{t("Lowercase letter")}</li>
                    <li className={passwordChecks.digit ? "text-green-600" : ""}>{t("Number")}</li>
                    <li className={passwordChecks.special ? "text-green-600" : ""}>{t("Special character")}</li>
                  </ul>
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={creating || !isPasswordStrong(form.password)}
                  >
                    {creating ? t("Creating…") : t("Create user")}
                  </button>
                </div>
              </form>
            </section>

            <section className="panel p-5 sm:p-6">
              <h2 className="font-semibold text-lg">{t("Users")}</h2>
              <p className="muted mt-1 text-sm">
                {t("Freeze = login allowed, view-only. Delete removes the user and trips they own.")}
              </p>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--line)] muted">
                      <th className="py-2 pr-2 font-medium">{t("Name")}</th>
                      <th className="py-2 pr-2 font-medium">{t("Email")}</th>
                      <th className="py-2 pr-2 font-medium">{t("Status")}</th>
                      <th className="py-2 font-medium">{t("Actions")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u.id} className="border-b border-[var(--line)]">
                        <td className="py-2.5 pr-2">
                          <div className="font-medium">{u.name}</div>
                          {u.superAdmin && (
                            <div className="text-[10px] font-semibold uppercase tracking-wide text-[var(--brand-deep)]">
                              {t("Super admin")}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 pr-2 break-all">{u.email}</td>
                        <td className="py-2.5 pr-2">
                          {u.frozen ? (
                            <span className="text-red-600 font-medium">{t("Frozen")}</span>
                          ) : (
                            <span className="text-[var(--brand-deep)]">{t("Active")}</span>
                          )}
                        </td>
                        <td className="py-2.5">
                          {u.superAdmin || u.id === user?.id ? (
                            <span className="muted text-xs">—</span>
                          ) : (
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                className="btn btn-soft btn-sm"
                                onClick={() => toggleFreeze(u)}
                              >
                                {u.frozen ? t("Unfreeze") : t("Freeze")}
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={() => removeUser(u)}
                              >
                                {t("Delete")}
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
