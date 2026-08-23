# Wanderly — Expo (React Native)

Cross-platform mobile client built with **Expo SDK 54** (React Native 0.81, React 19.1), designed to
run in **Expo Go** so you can test on a real phone without Android Studio or an emulator.

It talks to the same Spring Boot REST API as the web app. **No backend change is required** — React
Native's `fetch` is a native HTTP client, so CORS does not apply, and auth is the same
`Authorization: Bearer <jwt>` header.

## Quick start

```bash
# 1. Start the backend (from the repo root, in another terminal)
cd backend && mvn spring-boot:run

# 2. Start Expo
cd mobile && npm install && npx expo start
```

Scan the QR code with **Expo Go** on your phone. Your phone and this Mac must be on the same Wi-Fi.

Verified working against Expo Go **54.0.x**: the dev server reports `sdkVersion: 54.0.0`.

## How it finds your backend

This is the part that usually wastes an afternoon, so it is automatic. `src/api/client.ts` resolves
the base URL in this order:

1. **`EXPO_PUBLIC_API_URL`** if set — always wins.
2. **The LAN address of whatever machine is serving the bundle.** Expo tells the app it was loaded
   from e.g. `192.168.0.109:8081`, and the backend is almost always the same machine on port 8080,
   so the app calls `http://192.168.0.109:8080/`.
3. The deployed API as a last resort.

Step 2 is why there is nothing to configure. Note that **`localhost` would never work** from a
phone — it resolves to the phone itself.

The resolved URL is printed at the bottom of the sign-in screen, so if a call fails you can see
immediately where it was pointed.

To override — a backend on another machine, or testing against production:

```bash
# mobile/.env  (gitignored)
EXPO_PUBLIC_API_URL=https://wanderly-api.onrender.com/
```

Restart `expo start` after changing it; `EXPO_PUBLIC_*` values are inlined at bundle time.

### If the app can't reach the backend

Spring Boot binds to all interfaces by default, so the usual causes are:

- Phone on a different network (guest Wi-Fi, or on cellular data).
- macOS firewall blocking incoming connections to Java — check System Settings → Network → Firewall.
- Backend not actually running. Confirm from this Mac with
  `curl http://192.168.0.109:8080/api/health` (substituting your own LAN IP).

## Offline-first, no account required

The app is fully usable on a fresh install with no sign-up: create trips, days, activities and
expenses, all stored on the device. A **Log in to sync** bar sits at the top of the trip list.

Everything the UI reads comes from a local SQLite database, and every write goes there first. The
network is never on the path between a tap and the screen updating, so the app behaves identically
on wifi, on a plane, and in a foreign country with no data plan. That holds **after** signing in
too — logging in adds backup and multi-device sync, it does not switch the app into an online mode.

### What happens when you log in

- **Existing account** — trips already on it (from the web app or another phone) download and
  appear, *and* everything created on this device uploads. The two sets are merged by adding, never
  by replacing. Nothing is lost from either side.
- **New account** — everything on the device becomes the new account's data automatically.

Each guest trip uploads through `POST /api/trips/import` in a single transaction, so a trip is
either fully imported or not at all. A dropped connection halfway through can't leave a half-built
trip on the server.

### Retries can't duplicate anything

When a response is lost — a timeout, a dead zone, the app being killed — the device cannot tell
whether the server stored the row or never received it. It has to retry, and a naive retry would
create a second copy.

Every create therefore sends the row's local UUID as an idempotency key: `clientId` on
`POST /api/trips/import` and on the day, activity and expense create endpoints. The server stores
it under a unique index and, on a repeat, returns the row it already created along with the same id
mapping as the first attempt. A retry is indistinguishable from the original success, so nothing
duplicates and nothing local is lost during recovery.

Rows created anywhere else — the web app — send no key, and the column stays NULL. Postgres unique
indexes ignore NULLs, so the web app is entirely unaffected.

### Conflict handling

Local-dirty-wins-until-pushed: a pull never overwrites a row that still has unsynced local changes,
so an edit made offline survives a refresh that happens before it uploads. Once pushed, the server's
copy is authoritative. Between two devices this is effectively last-writer-wins — the right trade
for a trip planner, where surfacing merge conflicts to someone with patchy signal costs more than
the rare overwritten edit.

### Whose data is on the device

The local database records which account it belongs to. That single fact drives three rules:

- **Signing out** wipes local data — the next person handed the phone must not see the last one's
  trips. If anything is still unsynced you get a warning first, with the option to sync or discard.
- **A token expiring** does *not* wipe anything. Tokens lapse on a timer, and deleting a traveller's
  unsynced offline edits because eight hours passed would be indefensible. You are asked to log in
  again and the data resumes.
- **Signing in as a different account** discards the previous account's local rows (they are safely
  on the server) so they can never be uploaded into the wrong account. Guest data has no owner, so
  it is kept and adopted by whichever account signs in first.

## What's in this version

| Area | Status |
| --- | --- |
| Full offline use with no account | ✅ |
| Guest data uploaded on login/signup, merged with existing account data | ✅ |
| Offline-first after login, with background sync and auto-retry on reconnect | ✅ |
| Sign in / register (email + password) | ✅ |
| Trip list, create, delete (long-press a trip to delete) | ✅ |
| Itinerary: add/remove days, add/reorder/remove activities | ✅ |
| Budget: expenses, balances, suggested settlement (computed on-device) | ✅ |
| Role awareness (VIEWER and locked trips are read-only) | ✅ |
| Google Sign-In | ❌ see below |
| Map, packing, notes, members, weather, live sync | not yet |

### Google Sign-In does not work in Expo Go

This is a platform limitation, not an oversight. Google Sign-In needs native code that Expo Go
doesn't bundle, and the old `auth.expo.io` proxy that used to work around this was removed. The app
detects when the server has Google enabled and explains this on the sign-in screen rather than
showing a button that would fail.

To test it you'd need a development build (`npx expo run:android`, or EAS Build) plus
`@react-native-google-signin/google-signin`. Email and password work fully in Expo Go.

## Project layout

```
App.tsx                     Providers + navigation; opens the local DB before any screen mounts
src/db/database.ts          SQLite schema and versioned migrations
src/db/repository.ts        The app's ONLY read/write path. No screen touches the network.
src/db/models.ts            Shapes the UI renders (local id + nullable serverId)
src/sync/syncEngine.ts      Push (import guest trips, then dirty rows) and pull
src/sync/SyncContext.tsx    Sync status, connectivity, auto-retry
src/api/client.ts           fetch wrapper: base URL resolution, bearer token, error normalisation
src/api/types.ts            TS types mirroring the backend's DTO records
src/auth/AuthContext.tsx    Session state, JWT in expo-secure-store, data-ownership rules
src/screens/                AuthScreen, TripListScreen, TripDetailScreen
src/ui/                     Theme tokens, shared components, SyncBar
src/util/format.ts          Date and money formatting
src/util/settlement.ts      Budget split computed on-device
```

Things worth knowing:

- **Sync metadata lives on every row**: `server_id` (null while device-only), `dirty`, `deleted`,
  `updated_at`. Deletes become tombstones rather than disappearing, because a plain `DELETE` is
  indistinguishable from "never existed" — a row deleted offline would silently return on the next
  pull.
- **The budget split is computed locally** rather than calling `/settlement`, which would otherwise
  make the Budget tab the one screen that breaks without a connection. Both sides work from the same
  expense rows, so the numbers agree.
- **Dates stay as strings on the wire** and are parsed only for display. `LocalDate` values are
  parsed into a *local* `Date`, because `new Date('2026-08-17')` is read as UTC midnight and would
  render as the previous day for anyone west of Greenwich.

## Checks

```bash
npx tsc --noEmit                    # types
npx expo-doctor                     # SDK / dependency compatibility
npx expo export --platform android  # full Metro bundle
```

All three pass as of the last change. The SQL was additionally validated by executing the shipped
schema and every statement in `db/` and `sync/` against a real SQLite engine.

Idempotency was verified against a running backend: replaying an identical import, and each of the
three create endpoints, returns the original ids and leaves exactly one row.

## Known gaps

- Sync is trip-granular on pull: every sync refetches each trip rather than asking for what changed
  since last time. Fine for tens of trips, wasteful at hundreds.
- No background sync while the app is closed — syncing happens on launch, on reconnect, after a
  local edit, and on pull-to-refresh.
- No live sync. The web app uses STOMP over SockJS; changes by other members appear on next sync.
- Dates are typed as `YYYY-MM-DD` text rather than picked from a calendar.
- Only exercised against Android. The code is platform-neutral and should run on iOS, unverified.
