import { useAuth } from "@/lib/auth";
import { claimGuestDraft } from "@/lib/claim-guest-draft";
import { draftHasContent, loadGuestDraft } from "@/lib/guest-draft";
import {
  clearSplitDraft,
  createExpenseSplit,
  loadSplitDraft,
  splitReadyToSave,
} from "@/lib/expense-split";

/**
 * After login/register: claim trip draft if any, otherwise save a local expense split
 * into the separate Splits feature (never into a trip).
 */
export async function continueAfterAuth(): Promise<string> {
  const token = useAuth.getState().token;
  if (!token) return "/dashboard";

  try {
    if (draftHasContent(loadGuestDraft())) {
      try {
        const tripId = await claimGuestDraft(token);
        return `/trips/${tripId}`;
      } catch (err) {
        console.warn("Could not claim guest draft", err);
        return "/draft";
      }
    }

    const draft = loadSplitDraft();
    if (splitReadyToSave(draft)) {
      try {
        const saved = await createExpenseSplit(token, draft!);
        clearSplitDraft();
        return `/split/${saved.id}`;
      } catch (err) {
        console.warn("Could not save expense split", err);
        return "/split/new";
      }
    }
  } catch (err) {
    console.warn("continueAfterAuth failed", err);
  }

  return "/dashboard";
}

export function postAuthPath() {
  if (typeof window === "undefined") return "/dashboard";
  if (draftHasContent(loadGuestDraft())) return "/draft";
  if (splitReadyToSave(loadSplitDraft())) return "/split/new";
  return "/dashboard";
}
