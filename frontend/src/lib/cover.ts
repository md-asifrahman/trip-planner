import { COVER_PRESETS } from "./travel";

export const DEFAULT_COVER = COVER_PRESETS[0];

/**
 * The cover to show for a trip: an http(s) URL or a site-relative path ("/x", not "//host"). Anything
 * else, including values with control characters, falls back to the default cover.
 */
export function safeCoverUrl(url?: string | null) {
  const value = url?.trim();
  if (!value || /[\u0000-\u001f\u007f]/.test(value)) return DEFAULT_COVER;
  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/\\")) return value;
  return DEFAULT_COVER;
}

/** A quoted CSS `url("...")` for a trip cover, safe to interpolate into a background-image value. */
export function coverBackground(url?: string | null) {
  const escaped = safeCoverUrl(url).replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  return `url("${escaped}")`;
}
