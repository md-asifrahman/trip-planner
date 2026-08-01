import { api } from "./api";

/**
 * Starts a reset. Resolves the same way for a registered and an unregistered address — the server
 * deliberately reveals nothing — so the caller must always show the same confirmation.
 */
export async function requestPasswordReset(email: string): Promise<void> {
  await api<void>("/api/auth/password/forgot", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

/** Whether a reset link is still usable, so the page can say so before asking for a password. */
export async function checkResetToken(token: string): Promise<boolean> {
  const res = await api<{ valid: boolean }>(
    `/api/auth/password/reset?token=${encodeURIComponent(token)}`
  );
  return res.valid;
}

/**
 * Redeems the link. Returns no session on purpose: the reset revokes every existing token for the
 * account, so the user signs in again with the new password.
 */
export async function completePasswordReset(token: string, newPassword: string): Promise<void> {
  await api<void>("/api/auth/password/reset", {
    method: "POST",
    body: JSON.stringify({ token, newPassword }),
  });
}
