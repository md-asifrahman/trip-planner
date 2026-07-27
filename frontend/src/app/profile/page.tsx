"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { Nav } from "@/components/Nav";
import { RequireAuth } from "@/components/RequireAuth";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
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

function formatJoined(iso?: string | null) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString(undefined, {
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

  const [profile, setProfile] = useState<User | null>(sessionUser);
  const [name, setName] = useState(sessionUser?.name || "");
  const [avatarPreview, setAvatarPreview] = useState<string | null>(sessionUser?.avatarUrl || null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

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
          setError(err instanceof Error ? err.message : "Could not load profile");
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
      setError("Please choose an image file");
      return;
    }
    try {
      setAvatarPreview(await resizeImageFile(file));
      setError("");
      setSaved(false);
    } catch {
      setError("Could not process that image");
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
      setError(err instanceof Error ? err.message : "Could not save profile");
    } finally {
      setSaving(false);
    }
  }

  async function changePassword(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    if (!isPasswordStrong(newPassword)) {
      setPasswordError(
        "Password must be at least 10 characters with upper, lower, number, and special character."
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
      setPasswordError(err instanceof Error ? err.message : "Could not change password");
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
      setLinkMessage("Google sign-in connected.");
    } catch (err) {
      setLinkError(err instanceof Error ? err.message : "Could not connect Google");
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
      setLinkMessage("Google sign-in disconnected.");
    } catch (err) {
      setLinkError(err instanceof Error ? err.message : "Could not disconnect Google");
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
                ← Back to trips
              </Link>
            </p>
            <h1 className="display mt-2 text-4xl">Profile</h1>
            <p className="muted mt-1">Update your name, photo, and password.</p>
          </div>
        </div>

        {profile?.frozen && (
          <div className="mb-5 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm">
            Your account is frozen. Profile changes are disabled.
          </div>
        )}

        {loading ? (
          <p className="muted">Loading profile…</p>
        ) : !profile ? (
          <p className="text-sm text-red-600">{error || "Profile unavailable"}</p>
        ) : (
          <div className="space-y-6">
            <form className="panel space-y-8 p-5 sm:p-8" onSubmit={save}>
              <section>
                <h2 className="font-semibold">Photo & name</h2>
                <p className="muted mt-1 text-sm">
                  {profile.frozen
                    ? "Editing is disabled while your account is frozen."
                    : "These fields update your public profile details."}
                </p>

                <div className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-start">
                  <div className="flex flex-col items-start gap-3">
                    <div className="flex h-28 w-28 items-center justify-center overflow-hidden rounded-full border border-[var(--line)] bg-[var(--bg)] text-[var(--muted)]">
                      {avatarPreview ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={avatarPreview} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <UserGlyph size={48} />
                      )}
                    </div>
                    {!profile.frozen && (
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          className="btn btn-soft btn-sm"
                          onClick={() => fileRef.current?.click()}
                        >
                          Change photo
                        </button>
                        {avatarPreview && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => {
                              setAvatarPreview(null);
                              setSaved(false);
                            }}
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    )}
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => onPickPhoto(e.target.files?.[0] || null)}
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <label className="label">Display name</label>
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
              </section>

              <section className="border-t border-[var(--line)] pt-6">
                <h2 className="font-semibold">Account details</h2>
                <p className="muted mt-1 text-sm">Read-only information for your account.</p>
                <dl className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] px-4 py-3">
                    <dt className="label mb-1">Email</dt>
                    <dd className="break-all font-medium">{profile.email}</dd>
                  </div>
                  <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] px-4 py-3">
                    <dt className="label mb-1">Sign-in method</dt>
                    <dd className="font-medium">{providerLabel(profile.authProvider)}</dd>
                  </div>
                  <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] px-4 py-3">
                    <dt className="label mb-1">Member since</dt>
                    <dd className="font-medium">{formatJoined(profile.createdAt)}</dd>
                  </div>
                  <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] px-4 py-3">
                    <dt className="label mb-1">Account ID</dt>
                    <dd className="break-all font-mono text-xs muted">{profile.id}</dd>
                  </div>
                </dl>
              </section>

              {error && <p className="text-sm text-red-600">{error}</p>}
              {saved && !dirty && <p className="text-sm text-[var(--brand-deep)]">Profile saved.</p>}

              <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--line)] pt-5">
                <Link href="/dashboard" className="btn btn-ghost">
                  Cancel
                </Link>
                <button type="submit" className="btn btn-primary" disabled={saving || !dirty || !!profile.frozen}>
                  {saving ? "Saving…" : "Save changes"}
                </button>
              </div>
            </form>

            <section className="panel p-5 sm:p-8">
              <h2 className="font-semibold">{hasPassword ? "Change password" : "Set a password"}</h2>
              {!hasPassword && (
                <p className="muted mt-2 text-sm">
                  This account signs in with Google. Adding a password gives you a second way in
                  and lets you disconnect Google later.
                </p>
              )}
              {profile.frozen ? (
                <p className="muted mt-2 text-sm">Password changes are disabled while your account is frozen.</p>
              ) : (
                <form className="mt-4 space-y-4" onSubmit={changePassword} autoComplete="off">
                  {hasPassword && (
                    <div>
                      <label className="label">Current password</label>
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
                    <label className="label">New password</label>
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
                      <li className={passwordChecks.length ? "text-green-600" : ""}>10+ characters</li>
                      <li className={passwordChecks.upper ? "text-green-600" : ""}>Uppercase letter</li>
                      <li className={passwordChecks.lower ? "text-green-600" : ""}>Lowercase letter</li>
                      <li className={passwordChecks.digit ? "text-green-600" : ""}>Number</li>
                      <li className={passwordChecks.special ? "text-green-600" : ""}>Special character</li>
                    </ul>
                  </div>

                  {passwordError && <p className="text-sm text-red-600">{passwordError}</p>}
                  {passwordSaved && (
                    <p className="text-sm text-[var(--brand-deep)]">
                      Password updated. Other devices have been signed out.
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
                        ? "Saving…"
                        : hasPassword
                          ? "Update password"
                          : "Set password"}
                    </button>
                  </div>
                </form>
              )}
            </section>

            <section className="panel p-5 sm:p-8">
              <h2 className="font-semibold">Google sign-in</h2>
              {profile.frozen ? (
                <p className="muted mt-2 text-sm">
                  Sign-in methods cannot be changed while your account is frozen.
                </p>
              ) : googleLinked ? (
                <div className="mt-3 space-y-4">
                  <p className="muted text-sm">
                    Google sign-in is connected to this account.
                  </p>
                  {hasPassword ? (
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                      <div className="flex-1">
                        <label className="label">Confirm your password to disconnect</label>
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
                        {linkBusy ? "Working…" : "Disconnect"}
                      </button>
                    </div>
                  ) : (
                    <p className="muted text-sm">
                      Set a password first — Google is currently your only way to sign in.
                    </p>
                  )}
                </div>
              ) : (
                <div className="mt-3 space-y-3">
                  <p className="muted text-sm">
                    Connect Google to sign in with one tap. For your security we ask for your
                    password before linking a new sign-in method.
                  </p>
                  {hasPassword && (
                    <div>
                      <label className="label">Your password</label>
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
