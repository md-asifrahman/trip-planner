/** Largest expense or advance amount the API accepts; larger values are refused with HTTP 400. */
export const MAX_AMOUNT = 1_000_000_000;

/** English message (a `t()` key) matching the API's refusal. */
export const AMOUNT_TOO_LARGE = "Amount is too large";
