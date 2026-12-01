"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { Nav } from "@/components/Nav";
import { RequireAuth } from "@/components/RequireAuth";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useIntlLocale, useT } from "@/lib/i18n";
import { checkPassword, isPasswordStrong, passwordScore } from "@/lib/password";
import type { User } from "@/lib/types";

function UserGlyph({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="8" r="3.5" stroke="currentColor" strokeWidth="2" />
      <path
        d="M5 19.5c1.8-3.2 4.2-4.8 7-4.8s5.2 1.6 7 4.8"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function resizeImageFile(file: File, maxSize = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image"));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Could not process image"));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function formatJoined(iso?: string | null, locale?: string) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString(locale, {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  } catch {
    return iso;
  }
}

function providerLabel(provider?: string | null) {
  if (!provider) return "—";
  const p = provider.toUpperCase();
  if (p === "GOOGLE") return "Google";
  if (p === "BOTH") return "Email + Google";
  if (p === "LOCAL") return "Email & password";
  return provider;
}


export default function ProfilePage() {
  return (
    <RequireAuth>
      <ProfileInner />
    </RequireAuth>
  );
}

function ProfileInner() {
  const token = useAuth((s) => s.token);
  const sessionUser = useAuth((s) => s.user);
  const updateProfile = useAuth((s) => s.updateProfile);
  const setSession = useAuth((s) => s.setSession);
  const changePasswordRequest = useAuth((s) => s.changePassword);
  const linkGoogleRequest = useAuth((s) => s.linkGoogle);
  const unlinkGoogleRequest = useAuth((s) => s.unlinkGoogle);
  const t = useT();
  const intlLocale = useIntlLocale();

  const [profile, setProfile] = useState<User | null>(sessionUser);
  const [name, setName] = useState(sessionUser?.name || "");
  const [avatarPreview, setAvatarPreview] = useState<string | null>(sessionUser?.avatarUrl || null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  // Read through a ref so switching language does not refetch the profile and discard edits.
  const tRef = useRef(t);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [passwordSaved, setPasswordSaved] = useState(false);

  const [linkPassword, setLinkPassword] = useState("");
  const [linkBusy, setLinkBusy] = useState(false);
  const [linkError, setLinkError] = useState("");
  const [linkMessage, setLinkMessage] = useState("");

  const passwordChecks = useMemo(() => checkPassword(newPassword), [newPassword]);
  const score = passwordScore(newPassword);

  // An account always keeps at least one usable login method.
  const hasPassword = profile?.hasPassword ?? true;
  const googleLinked = profile?.googleLinked ?? false;

  useEffect(() => {
    tRef.current = t;
  });

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!token) return;
      setLoading(true);
      try {
        const me = await api<User>("/api/auth/me", {}, token);
        if (cancelled) return;
        setProfile(me);
        setName(me.name);
        setAvatarPreview(me.avatarUrl || null);
        setSession(token, me);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : tRef.current("Could not load profile"));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [token, setSession]);

  async function onPickPhoto(file: File | null) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError(t("Please choose an image file"));
      return;
    }
    try {
      setAvatarPreview(await resizeImageFile(file));
      setError("");
      setSaved(false);
    } catch {
      setError(t("Could not process that image"));
    }
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSaved(false);
    try {
      const updated = await updateProfile({
        name: name.trim(),
        avatarUrl: avatarPreview,
      });
      setProfile(updated);
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Could not save profile"));
    } finally {
      setSaving(false);
    }
  }

  async function changePassword(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    if (!isPasswordStrong(newPassword)) {
      setPasswordError(
        t("Password must be at least 10 characters with upper, lower, number, and special character.")
      );
      setPasswordSaved(false);
      return;
    }
    setPasswordSaving(true);
    setPasswordError("");
    setPasswordSaved(false);
    try {
      // Returns a rotated token: the server revokes every token issued before this change.
      const updated = await changePasswordRequest({
        currentPassword: hasPassword ? currentPassword : undefined,
        newPassword,
      });
      setProfile(updated);
      setCurrentPassword("");
      setNewPassword("");
      setPasswordSaved(true);
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : t("Could not change password"));
    } finally {
      setPasswordSaving(false);
    }
  }

  async function onGoogleCredential(idToken: string) {
    setLinkBusy(true);
    setLinkError("");
    setLinkMessage("");
    try {
      const updated = await linkGoogleRequest({
        idToken,
        currentPassword: hasPassword ? linkPassword : undefined,
      });
      setProfile(updated);
      setLinkPassword("");
      setLinkMessage(t("Google sign-in connected."));
    } catch (err) {
      setLinkError(err instanceof Error ? err.message : t("Could not connect Google"));
    } finally {
      setLinkBusy(false);
    }
  }

  async function disconnectGoogle() {
    setLinkBusy(true);
    setLinkError("");
    setLinkMessage("");
    try {
      const updated = await unlinkGoogleRequest(linkPassword);
      setProfile(updated);
      setLinkPassword("");
      setLinkMessage(t("Google sign-in disconnected."));
    } catch (err) {
      setLinkError(err instanceof Error ? err.message : t("Could not disconnect Google"));
    } finally {
      setLinkBusy(false);
    }
  }

  const dirty =
    !!profile &&
    (name.trim() !== profile.name || (avatarPreview || null) !== (profile.avatarUrl || null));

  return (
    <div>
      <Nav />
      <main className="mx-auto max-w-3xl px-4 py-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="muted text-sm">
              <Link href="/dashboard" className="hover:text-[var(--brand-deep)]">
                {t("← Back to trips")}
              </Link>
            </p>
            <h1 className="display mt-2 text-4xl">{t("Profile")}</h1>
            <p className="muted mt-1">{t("Update your name, photo, and password.")}</p>
          </div>
        </div>

        {profile?.frozen && (
          <div className="mb-5 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm">
            {t("Your account is frozen. Profile changes are disabled.")}
          </div>
        )}

        {loading ? (
          <p className="muted">{t("Loading profile…")}</p>
        ) : !profile ? (
          <p className="text-sm text-red-600">{error || t("Profile unavailable")}</p>
        ) : (
          <div className="space-y-6">
            <form className="panel space-y-8 p-5 sm:p-8" onSubmit={save}>
              <section>
                <h2 className="font-semibold">{t("Photo & name")}</h2>
                <p className="muted mt-1 text-sm">
                  {profile.frozen
                    ? t("Editing is disabled while your account is frozen.")
                    : t("These fields update your public profile details.")}
                </p>

                <div className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-start">
                  <div className="flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[var(--line)] bg-[var(--bg-inset)] text-[var(--muted)]">
                    {avatarPreview ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={avatarPreview} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <UserGlyph size={48} />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <label className="label">{t("Display name")}</label>
                    <input
                      className="field"
                      required
                      minLength={2}
                      maxLength={80}
                      value={name}
                      disabled={!!profile.frozen}
                      onChange={(e) => {
                        setName(e.target.value);
                        setSaved(false);
                      }}
                    />
                  </div>
                </div>

                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => onPickPhoto(e.target.files?.[0] || null)}
                />

                {!profile.frozen && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        className="btn btn-soft btn-sm"
                        onClick={() => fileRef.current?.click()}
                      >
                        {t("Change photo")}
                      </button>
                      {avatarPreview && (
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => {
                            setAvatarPreview(null);
                            setSaved(false);
                          }}
                        >
                          {t("Remove")}
                        </button>
                      )}
                    </div>
                    <button
                      type="submit"
                      className="btn btn-primary btn-sm ml-auto"
                      disabled={saving || !dirty}
                    >
                      {saving ? t("Saving…") : t("Save")}
                    </button>
                  </div>
                )}

                {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
                {saved && !dirty && (
                  <p className="mt-3 text-sm text-[var(--brand-deep)]">{t("Profile saved.")}</p>
                )}
              </section>

              <section className="border-t border-[var(--line)] pt-6">
                <h2 className="font-semibold">{t("Account details")}</h2>
                <p className="muted mt-1 text-sm">{t("Read-only information for your account.")}</p>
                <dl className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg-inset)] px-4 py-3">
                    <dt className="label mb-1">{t("Email")}</dt>
                    <dd className="break-all font-medium">{profile.email}</dd>
                  </div>
                  <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg-inset)] px-4 py-3">
                    <dt className="label mb-1">{t("Sign-in method")}</dt>
                    <dd className="font-medium">{t(providerLabel(profile.authProvider))}</dd>
                  </div>
                  <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg-inset)] px-4 py-3">
                    <dt className="label mb-1">{t("Member since")}</dt>
                    <dd className="font-medium">{formatJoined(profile.createdAt, intlLocale)}</dd>
                  </div>
                </dl>
              </section>
            </form>

            <section className="panel p-5 sm:p-8">
              <h2 className="font-semibold">{hasPassword ? t("Change password") : t("Set a password")}</h2>
              {!hasPassword && (
                <p className="muted mt-2 text-sm">
                  {t(
                    "This account signs in with Google. Adding a password gives you a second way in and lets you disconnect Google later."
                  )}
                </p>
              )}
              {profile.frozen ? (
                <p className="muted mt-2 text-sm">{t("Password changes are disabled while your account is frozen.")}</p>
              ) : (
                <form className="mt-4 space-y-4" onSubmit={changePassword} autoComplete="off">
                  {hasPassword && (
                    <div>
                      <label className="label">{t("Current password")}</label>
                      <input
                        className="field"
                        type="password"
                        autoComplete="current-password"
                        required
                        maxLength={72}
                        value={currentPassword}
                        onChange={(e) => {
                          setCurrentPassword(e.target.value);
                          setPasswordSaved(false);
                        }}
                      />
                    </div>
                  )}
                  <div>
                    <label className="label">{t("New password")}</label>
                    <input
                      className="field"
                      type="password"
                      autoComplete="new-password"
                      required
                      minLength={10}
                      maxLength={72}
                      value={newPassword}
                      onChange={(e) => {
                        setNewPassword(e.target.value);
                        setPasswordSaved(false);
                      }}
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

                  {passwordError && <p className="text-sm text-red-600">{passwordError}</p>}
                  {passwordSaved && (
                    <p className="text-sm text-[var(--brand-deep)]">
                      {t("Password updated. Other devices have been signed out.")}
                    </p>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="btn btn-primary"
                      disabled={
                        passwordSaving ||
                        (hasPassword && !currentPassword) ||
                        !isPasswordStrong(newPassword)
                      }
                    >
                      {passwordSaving
                        ? t("Saving…")
                        : hasPassword
                          ? t("Update password")
                          : t("Set password")}
                    </button>
                  </div>
                </form>
              )}
            </section>

            <section className="panel p-5 sm:p-8">
              <h2 className="font-semibold">{t("Google sign-in")}</h2>
              {profile.frozen ? (
                <p className="muted mt-2 text-sm">
                  {t("Sign-in methods cannot be changed while your account is frozen.")}
                </p>
              ) : googleLinked ? (
                <div className="mt-3 space-y-4">
                  <p className="muted text-sm">
                    {t("Google sign-in is connected to this account.")}
                  </p>
                  {hasPassword ? (
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                      <div className="flex-1">
                        <label className="label">{t("Confirm your password to disconnect")}</label>
                        <input
                          className="field"
                          type="password"
                          autoComplete="current-password"
                          maxLength={72}
                          value={linkPassword}
                          onChange={(e) => setLinkPassword(e.target.value)}
                        />
                      </div>
                      <button
                        type="button"
                        className="btn btn-ghost text-red-600"
                        disabled={linkBusy || !linkPassword}
                        onClick={disconnectGoogle}
                      >
                        {linkBusy ? t("Working…") : t("Disconnect")}
                      </button>
                    </div>
                  ) : (
                    <p className="muted text-sm">
                      {t("Set a password first — Google is currently your only way to sign in.")}
                    </p>
                  )}
                </div>
              ) : (
                <div className="mt-3 space-y-3">
                  <p className="muted text-sm">
                    {t(
                      "Connect Google to sign in with one tap. For your security we ask for your password before linking a new sign-in method."
                    )}
                  </p>
                  {hasPassword && (
                    <div>
                      <label className="label">{t("Your password")}</label>
                      <input
                        className="field"
                        type="password"
                        autoComplete="current-password"
                        maxLength={72}
                        value={linkPassword}
                        onChange={(e) => setLinkPassword(e.target.value)}
                      />
                    </div>
                  )}
                  {(!hasPassword || linkPassword) && (
                    <GoogleSignInButton onCredential={onGoogleCredential} onError={setLinkError} />
                  )}
                </div>
              )}
              {linkError && <p className="mt-3 text-sm text-red-600">{linkError}</p>}
              {linkMessage && (
                <p className="mt-3 text-sm text-[var(--brand-deep)]">{linkMessage}</p>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
