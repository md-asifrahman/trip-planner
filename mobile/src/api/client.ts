import Constants from 'expo-constants';

import type {
  ActivityResponse,
  AddMemberRequest,
  AuthConfigResponse,
  AuthResponse,
  CreateActivityRequest,
  CreateExpenseRequest,
  CreateNoteRequest,
  CreatePackingRequest,
  CreateTripRequest,
  DayResponse,
  ExpenseResponse,
  ImportTripRequest,
  ImportTripResponse,
  NoteResponse,
  PackingResponse,
  SettlementResponse,
  TripDetail,
  TripSummary,
  UpdateActivityRequest,
  UpdateDayRequest,
  UpdateExpenseRequest,
  UpdateNoteRequest,
  UpdatePackingRequest,
  UpdateTripRequest,
  UpdateTripStatusRequest,
  UserResponse,
} from './types';

/**
 * Resolves the backend base URL.
 *
 * Order matters: an explicit `EXPO_PUBLIC_API_URL` always wins, then the LAN address of whatever
 * machine is serving this bundle, then the deployed API.
 *
 * The middle case is what makes Expo Go work with no configuration. When you run `npx expo start`,
 * the dev server advertises itself as e.g. `192.168.1.20:8081`; the backend is almost always the
 * same machine on port 8080, so the phone can reach it over the LAN. `localhost` would resolve to
 * the phone itself and always fail.
 */
function resolveBaseUrl(): string {
  const explicit = process.env.EXPO_PUBLIC_API_URL;
  if (explicit) return withTrailingSlash(explicit);

  const hostUri =
    Constants.expoConfig?.hostUri ??
    (Constants as { expoGoConfig?: { debuggerHost?: string } }).expoGoConfig?.debuggerHost;

  if (hostUri) {
    const host = hostUri.split(':')[0];
    if (host) return `http://${host}:8080/`;
  }

  return 'https://wanderly-api.onrender.com/';
}

function withTrailingSlash(url: string): string {
  return url.endsWith('/') ? url : `${url}/`;
}

export const API_BASE_URL = resolveBaseUrl();

export class ApiError extends Error {
  status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

/** Supplies the JWT and reacts to server-side revocation; wired up by the auth context. */
let getToken: () => string | null = () => null;
let onUnauthorized: () => void = () => {};

export function configureApi(options: {
  getToken: () => string | null;
  onUnauthorized: () => void;
}) {
  getToken = options.getToken;
  onUnauthorized = options.onUnauthorized;
}

/**
 * Requests abort after this long.
 *
 * Without it a call to an unreachable host sits open for the platform default — around a minute on
 * Android — which on an offline-first app means a background sync that never settles and a UI that
 * cannot tell "still trying" from "hung".
 */
const REQUEST_TIMEOUT_MS = 15_000;

async function request<T>(
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  const { method = 'GET', body } = options;
  const token = getToken();

  // AbortSignal.timeout is not available in Hermes, so the controller is driven manually.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch {
    throw new ApiError(
      `Can't reach the server at ${API_BASE_URL}. Check that the backend is running and that your phone is on the same network.`,
    );
  } finally {
    clearTimeout(timer);
  }

  if (response.status === 401) {
    onUnauthorized();
  }

  if (!response.ok) {
    throw new ApiError(await errorMessage(response), response.status);
  }

  // 204 (and other empty bodies) must not go through response.json().
  if (response.status === 204) return undefined as T;
  const text = await response.text();
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}

/** Unwraps the backend's `{"message": ...}` error body so users see its wording, not a status code. */
async function errorMessage(response: Response): Promise<string> {
  try {
    const text = await response.text();
    if (text) {
      const parsed = JSON.parse(text) as { message?: string };
      if (parsed?.message) return parsed.message;
    }
  } catch {
    // Fall through to the generic messages below.
  }

  switch (response.status) {
    case 401:
      return 'Your session has expired. Please sign in again.';
    case 403:
      return 'You do not have access to this resource.';
    case 404:
      return 'Not found.';
    default:
      return `Something went wrong (HTTP ${response.status}).`;
  }
}

export const api = {
  // ---------------------------------------------------------------- auth
  authConfig: () => request<AuthConfigResponse>('api/auth/config'),

  login: (email: string, password: string) =>
    request<AuthResponse>('api/auth/login', {
      method: 'POST',
      body: { email: email.trim(), password },
    }),

  register: (email: string, name: string, password: string) =>
    request<AuthResponse>('api/auth/register', {
      method: 'POST',
      body: { email: email.trim(), name: name.trim(), password },
    }),

  googleLogin: (idToken: string) =>
    request<AuthResponse>('api/auth/google', { method: 'POST', body: { idToken } }),

  me: () => request<UserResponse>('api/auth/me'),

  // ---------------------------------------------------------------- trips
  listTrips: () => request<TripSummary[]>('api/trips'),

  getTrip: (tripId: string) => request<TripDetail>(`api/trips/${tripId}`),

  createTrip: (body: CreateTripRequest) =>
    request<TripDetail>('api/trips', { method: 'POST', body }),

  /** Uploads a trip built while signed out. One transaction server-side; safe to retry. */
  importTrip: (body: ImportTripRequest) =>
    request<ImportTripResponse>('api/trips/import', { method: 'POST', body }),

  updateTrip: (tripId: string, body: UpdateTripRequest) =>
    request<TripDetail>(`api/trips/${tripId}`, { method: 'PUT', body }),

  updateTripStatus: (tripId: string, body: UpdateTripStatusRequest) =>
    request<TripDetail>(`api/trips/${tripId}/status`, { method: 'PUT', body }),

  deleteTrip: (tripId: string) =>
    request<void>(`api/trips/${tripId}`, { method: 'DELETE' }),

  // ---------------------------------------------------------------- itinerary
  createDay: (tripId: string, date: string | null, title: string | null, clientId?: string) =>
    request<DayResponse>(`api/trips/${tripId}/days`, {
      method: 'POST',
      body: { date, title, clientId },
    }),

  updateDay: (tripId: string, dayId: string, body: UpdateDayRequest) =>
    request<DayResponse>(`api/trips/${tripId}/days/${dayId}`, { method: 'PUT', body }),

  deleteDay: (tripId: string, dayId: string) =>
    request<void>(`api/trips/${tripId}/days/${dayId}`, { method: 'DELETE' }),

  /** Days listed come first in this order; any the list leaves out follow in their current order. */
  reorderDays: (tripId: string, orderedIds: string[]) =>
    request<unknown>(`api/trips/${tripId}/days/reorder`, { method: 'PUT', body: { orderedIds } }),

  createActivity: (tripId: string, dayId: string, body: CreateActivityRequest) =>
    request<ActivityResponse>(`api/trips/${tripId}/days/${dayId}/activities`, {
      method: 'POST',
      body,
    }),

  updateActivity: (tripId: string, activityId: string, body: UpdateActivityRequest) =>
    request<ActivityResponse>(`api/trips/${tripId}/activities/${activityId}`, {
      method: 'PUT',
      body,
    }),

  deleteActivity: (tripId: string, activityId: string) =>
    request<void>(`api/trips/${tripId}/activities/${activityId}`, { method: 'DELETE' }),

  /** Same rules as `reorderDays`, for the activities of one day. */
  reorderActivities: (tripId: string, dayId: string, orderedIds: string[]) =>
    request<unknown>(`api/trips/${tripId}/days/${dayId}/activities/reorder`, {
      method: 'PUT',
      body: { orderedIds },
    }),

  // ---------------------------------------------------------------- expenses
  createExpense: (tripId: string, body: CreateExpenseRequest) =>
    request<ExpenseResponse>(`api/trips/${tripId}/expenses`, { method: 'POST', body }),

  updateExpense: (tripId: string, expenseId: string, body: UpdateExpenseRequest) =>
    request<ExpenseResponse>(`api/trips/${tripId}/expenses/${expenseId}`, { method: 'PUT', body }),

  deleteExpense: (tripId: string, expenseId: string) =>
    request<void>(`api/trips/${tripId}/expenses/${expenseId}`, { method: 'DELETE' }),

  settlement: (tripId: string) =>
    request<SettlementResponse>(`api/trips/${tripId}/settlement`),

  // ---------------------------------------------------------------- members
  addMember: (tripId: string, body: AddMemberRequest) =>
    request<TripDetail>(`api/trips/${tripId}/members`, { method: 'POST', body }),

  removeMember: (tripId: string, memberId: string) =>
    request<TripDetail>(`api/trips/${tripId}/members/${memberId}`, { method: 'DELETE' }),

  // ---------------------------------------------------------------- packing
  createPacking: (tripId: string, body: CreatePackingRequest) =>
    request<PackingResponse>(`api/trips/${tripId}/packing`, { method: 'POST', body }),

  updatePacking: (tripId: string, itemId: string, body: UpdatePackingRequest) =>
    request<PackingResponse>(`api/trips/${tripId}/packing/${itemId}`, { method: 'PUT', body }),

  deletePacking: (tripId: string, itemId: string) =>
    request<void>(`api/trips/${tripId}/packing/${itemId}`, { method: 'DELETE' }),

  // ---------------------------------------------------------------- notes
  createNote: (tripId: string, body: CreateNoteRequest) =>
    request<NoteResponse>(`api/trips/${tripId}/notes`, { method: 'POST', body }),

  updateNote: (tripId: string, noteId: string, body: UpdateNoteRequest) =>
    request<NoteResponse>(`api/trips/${tripId}/notes/${noteId}`, { method: 'PUT', body }),

  deleteNote: (tripId: string, noteId: string) =>
    request<void>(`api/trips/${tripId}/notes/${noteId}`, { method: 'DELETE' }),
};
