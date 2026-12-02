"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { ApiError, api, setUnauthorizedHandler } from "./api";
import type { User } from "./types";

type AuthState = {
  token: string | null;
  user: User | null;
  hydrated: boolean;
  setHydrated: (v: boolean) => void;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  loginWithGoogle: (idToken: string) => Promise<void>;
  logout: () => Promise<void>;
  setSession: (token: string, user: User) => void;
  refreshUser: () => Promise<User | null>;
  updateProfile: (data: { name: string; avatarUrl?: string | null }) => Promise<User>;
  changePassword: (data: { currentPassword?: string; newPassword: string }) => Promise<User>;
  linkGoogle: (data: { idToken: string; currentPassword?: string }) => Promise<User>;
  unlinkGoogle: (currentPassword: string) => Promise<User>;
};

export const useAuth = create<AuthState>()(
  persist(
    (set, get) => ({
      token: null,
      user: null,
      hydrated: false,
      setHydrated: (v) => set({ hydrated: v }),
      setSession: (token, user) => set({ token, user }),
      logout: async () => {
        const token = get().token;
        // Clear locally first so the UI never appears signed in if the network call fails.
        set({ token: null, user: null });
        if (!token) return;
        try {
          // Stateless tokens can only be invalidated server-side, so signing out revokes every
          // token issued for the account rather than leaving this one usable until it expires.
          await api("/api/auth/logout-all", { method: "POST" }, token);
        } catch {
          /* best effort: local state is already cleared */
        }
      },
      refreshUser: async () => {
        const token = get().token;
        if (!token) return null;
        try {
          const user = await api<User>("/api/auth/me", {}, token);
          set({ user });
          return user;
        } catch (err) {
          // Only a 401 means the session is gone. A network error, timeout or 5xx keeps the
          // session and the cached user so a flaky connection does not sign anyone out.
          if (err instanceof ApiError && err.isUnauthorized) {
            set({ token: null, user: null });
            return null;
          }
          return get().user;
        }
      },
      login: async (email, password) => {
        const data = await api<{ token: string; user: User }>("/api/auth/login", {
          method: "POST",
          body: JSON.stringify({ email, password }),
        });
        set({ token: data.token, user: data.user });
      },
      register: async (name, email, password) => {
        const data = await api<{ token: string; user: User }>("/api/auth/register", {
          method: "POST",
          body: JSON.stringify({ name, email, password }),
        });
        set({ token: data.token, user: data.user });
      },
      loginWithGoogle: async (idToken) => {
        const data = await api<{ token: string; user: User }>("/api/auth/google", {
          method: "POST",
          body: JSON.stringify({ idToken }),
        });
        set({ token: data.token, user: data.user });
      },
      updateProfile: async ({ name, avatarUrl }) => {
        const token = get().token;
        const user = await api<User>(
          "/api/auth/me",
          {
            method: "PUT",
            body: JSON.stringify({ name, avatarUrl: avatarUrl ?? null }),
          },
          token
        );
        set({ user });
        return user;
      },
      changePassword: async ({ currentPassword, newPassword }) => {
        const token = get().token;
        // The server revokes all previously issued tokens and returns a replacement for this
        // session, so the rotated token must replace the stored one.
        const data = await api<{ token: string; user: User }>(
          "/api/auth/me/password",
          {
            method: "PUT",
            body: JSON.stringify({ currentPassword: currentPassword ?? null, newPassword }),
          },
          token
        );
        set({ token: data.token, user: data.user });
        return data.user;
      },
      linkGoogle: async ({ idToken, currentPassword }) => {
        const token = get().token;
        const user = await api<User>(
          "/api/auth/me/google",
          {
            method: "POST",
            body: JSON.stringify({ idToken, currentPassword: currentPassword ?? null }),
          },
          token
        );
        set({ user });
        return user;
      },
      unlinkGoogle: async (currentPassword) => {
        const token = get().token;
        const user = await api<User>(
          "/api/auth/me/google",
          {
            method: "DELETE",
            body: JSON.stringify({ currentPassword }),
          },
          token
        );
        set({ user });
        return user;
      },
    }),
    {
      name: "wanderly-auth",
      partialize: (s) => ({ token: s.token, user: s.user }),
      onRehydrateStorage: () => (state, error) => {
        if (error) {
          console.warn("auth rehydration failed", error);
        }
        // Must not reference `useAuth` here — this runs while the store is still being
        // created, which previously left hydrated=false and blanked the whole UI.
        state?.setHydrated(true);
      },
    }
  )
);

// A 401 from any endpoint means the token is expired or was revoked server-side (password change,
// sign-out-everywhere, account deletion). Clearing here means every caller gets the same handling
// without repeating it, and `RequireAuth` sends the user to the login page on the next render.
setUnauthorizedHandler(() => {
  const { token, user } = useAuth.getState();
  if (token || user) {
    useAuth.setState({ token: null, user: null });
  }
});
