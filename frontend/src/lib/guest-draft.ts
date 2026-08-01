export type GuestDraftPlace = {
  id: string;
  name: string;
  note?: string;
};

export type GuestDraft = {
  title: string;
  destination: string;
  startDate: string;
  endDate: string;
  baseCurrency: string;
  budgetLimit: string;
  places: GuestDraftPlace[];
  notes: string;
  updatedAt: string;
};

const KEY = "wanderly-guest-draft";

export function emptyDraft(currency = "USD"): GuestDraft {
  return {
    title: "",
    destination: "",
    startDate: "",
    endDate: "",
    baseCurrency: currency,
    budgetLimit: "",
    places: [],
    notes: "",
    updatedAt: new Date().toISOString(),
  };
}

export function loadGuestDraft(): GuestDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GuestDraft;
    if (!parsed || typeof parsed !== "object") return null;
    return {
      ...emptyDraft(),
      ...parsed,
      places: Array.isArray(parsed.places) ? parsed.places : [],
    };
  } catch {
    return null;
  }
}

export function saveGuestDraft(draft: GuestDraft) {
  const next = { ...draft, updatedAt: new Date().toISOString() };
  localStorage.setItem(KEY, JSON.stringify(next));
  return next;
}

export function clearGuestDraft() {
  localStorage.removeItem(KEY);
}

export function draftHasContent(draft: GuestDraft | null | undefined) {
  if (!draft) return false;
  return Boolean(
    draft.title.trim() ||
      draft.destination.trim() ||
      draft.places.length ||
      draft.notes.trim() ||
      draft.budgetLimit.trim()
  );
}
