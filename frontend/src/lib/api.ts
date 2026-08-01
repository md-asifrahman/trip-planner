const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

/** Requests that hang longer than this are aborted rather than leaving the UI on a spinner. */
const DEFAULT_TIMEOUT_MS = 20_000;

export class ApiError extends Error {
  /** HTTP status, or 0 when the request never reached the server (network error / timeout). */
  readonly status: number;

  constructor(message: string, status = 0) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }

  /** The access token is missing, expired or revoked. */
  get isUnauthorized() {
    return this.status === 401;
  }
}

/**
 * Called whenever the server rejects our token, so a revoked session clears local auth state
 * instead of leaving the UI in a half-signed-in state. Registered by the auth store.
 */
let onUnauthorized: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

export async function api<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers: HeadersInit = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };
  if (token) {
    (headers as Record<string, string>)["Authorization"] = `Bearer ${token}`;
  }

  // Only install a timeout when the caller has not supplied its own signal.
  const timeoutSignal =
    options.signal === undefined && typeof AbortSignal.timeout === "function"
      ? AbortSignal.timeout(DEFAULT_TIMEOUT_MS)
      : undefined;

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...options,
      headers,
      signal: options.signal ?? timeoutSignal,
    });
  } catch (err) {
    if (err instanceof DOMException && (err.name === "TimeoutError" || err.name === "AbortError")) {
      throw new ApiError("The server took too long to respond. Please try again.");
    }
    throw new ApiError("Cannot reach the server. Is the API running on port 8080?");
  }

  if (!res.ok) {
    let message = "Request failed";
    try {
      const body = await res.json();
      message = body.message || message;
    } catch {
      /* ignore */
    }
    if (res.status === 401) {
      onUnauthorized?.();
    }
    throw new ApiError(message, res.status);
  }

  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export { API_URL };
