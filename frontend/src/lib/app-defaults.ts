import { api } from "@/lib/api";

const FALLBACK = "USD";

/** Reads the super-admin default currency (public; works without login). */
export async function fetchDefaultCurrency(token?: string | null): Promise<string> {
  try {
    const s = await api<{ defaultCurrency?: string }>("/api/settings/defaults", {}, token);
    const c = (s.defaultCurrency || FALLBACK).trim().toUpperCase();
    return c || FALLBACK;
  } catch {
    return FALLBACK;
  }
}
