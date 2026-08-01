import { api } from "@/lib/api";
import { clearGuestDraft, draftHasContent, loadGuestDraft } from "@/lib/guest-draft";
import type { Day, TripDetail } from "@/lib/types";

/** Persist a local guest draft as a real trip for the signed-in user. */
export async function claimGuestDraft(token: string): Promise<string> {
  const draft = loadGuestDraft();
  if (!draft || !draftHasContent(draft)) {
    throw new Error("No draft to save");
  }

  const title = draft.title.trim() || "My trip draft";
  const destination = draft.destination.trim() || "TBD";
  const budgetLimit = draft.budgetLimit.trim() ? Number(draft.budgetLimit) : null;

  const trip = await api<TripDetail>(
    "/api/trips",
    {
      method: "POST",
      body: JSON.stringify({
        title,
        destination,
        destinations: [destination],
        startDate: draft.startDate || null,
        endDate: draft.endDate || null,
        baseCurrency: draft.baseCurrency || "USD",
        budgetLimit: Number.isFinite(budgetLimit) && budgetLimit! > 0 ? budgetLimit : null,
        description: draft.notes.trim() || null,
      }),
    },
    token
  );

  let dayId = trip.days[0]?.id;
  if (!dayId && draft.places.length > 0) {
    const day = await api<Day>(
      `/api/trips/${trip.id}/days`,
      { method: "POST", body: JSON.stringify({ title: "Ideas" }) },
      token
    );
    dayId = day.id;
  }

  if (dayId) {
    for (const place of draft.places) {
      const name = place.name.trim();
      if (!name) continue;
      await api(
        `/api/trips/${trip.id}/days/${dayId}/activities`,
        {
          method: "POST",
          body: JSON.stringify({
            title: name,
            category: "Idea",
            notes: place.note?.trim() || undefined,
          }),
        },
        token
      );
    }
  }

  if (draft.notes.trim() && !trip.description) {
    await api(
      `/api/trips/${trip.id}/notes`,
      {
        method: "POST",
        body: JSON.stringify({ title: "Draft notes", content: draft.notes.trim() }),
      },
      token
    );
  }

  clearGuestDraft();
  return trip.id;
}
