"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { api } from "./api";
import type { User } from "./types";

type AuthState = {
  token: string | null;
  user: User | null;
  hydrated: boolean;
  setHydrated: (v: boolean) => void;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  loginWithGoogle: (idToken: string) => Promise<void>;
  logout: () => void;
  setSession: (token: string, user: User) => void;
};

export const useAuth = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      hydrated: false,
      setHydrated: (v) => set({ hydrated: v }),
      setSession: (token, user) => set({ token, user }),
      logout: () => set({ token: null, user: null }),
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
    }),
    {
      name: "wanderly-auth",
      partialize: (s) => ({ token: s.token, user: s.user }),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated(true);
      },
    }
  )
);
