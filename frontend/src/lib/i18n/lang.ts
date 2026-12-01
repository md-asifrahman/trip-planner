// Shared by the server layout and the client provider, so it must stay free of client-only code.
export type Lang = "en" | "bn";

export const LANG_COOKIE = "wanderly-lang";

export function parseLang(value: string | undefined): Lang {
  return value === "bn" ? "bn" : "en";
}
