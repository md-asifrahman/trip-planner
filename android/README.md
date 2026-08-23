# Wanderly — Android

Native Android client (Kotlin + Jetpack Compose) for the existing Wanderly backend. It talks to the
same Spring Boot REST API as the web app, so **no backend change is required** — CORS does not apply
to native clients, and auth is the same `Authorization: Bearer <jwt>` header.

## What's in this first version

| Area | Status |
| --- | --- |
| Sign in / register (email + password) | ✅ |
| Google Sign-In | ✅ (needs an Android OAuth client, see below) |
| Session persistence + server-side revocation handling | ✅ |
| Trip list, create, delete | ✅ |
| Day-by-day itinerary: add/remove days, add/reorder/remove activities | ✅ |
| Budget: expenses, balances, suggested settlement | ✅ |
| Role awareness (VIEWER and locked trips are read-only) | ✅ |
| Map, packing, notes, members, weather, live WebSocket sync | not yet |

Reordering uses up/down buttons rather than drag-and-drop; the API call behind it
(`PUT /api/trips/{tripId}/activities/{activityId}` with a new `position`) is the same one a drag
gesture would make, so switching to drag later is a UI change only.

## Requirements

- JDK 21 (the Android Gradle Plugin does not run on JDK 25, which is what `java` resolves to on this
  machine — pass `JAVA_HOME` explicitly, as shown below)
- Android SDK with platform 35 and build-tools 35.0.0

Both are already installed via Homebrew:

```
JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home
ANDROID_HOME=/opt/homebrew/share/android-commandlinetools
```

## Build

```bash
cd android
JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home ./gradlew assembleDebug
```

The APK lands in `app/build/outputs/apk/debug/app-debug.apk`.

Install on a connected device or a running emulator:

```bash
/opt/homebrew/share/android-commandlinetools/platform-tools/adb install -r \
  app/build/outputs/apk/debug/app-debug.apk
```

## Pointing the app at a backend

`local.properties` is gitignored and holds both the SDK path and the API base URL:

```properties
sdk.dir=/opt/homebrew/share/android-commandlinetools
apiBaseUrl=http://10.0.2.2:8080/
```

- **Emulator → backend on this Mac**: `http://10.0.2.2:8080/` (the default for debug builds).
  `10.0.2.2` is how the emulator reaches the host loopback.
- **Physical device → backend on this Mac**: use the Mac's LAN address, e.g.
  `http://192.168.1.20:8080/`, and add that origin to `CLIENT_ORIGIN` only if you also browse the
  web app from the phone — the Android app itself does not need it.
- **Deployed backend**: `https://wanderly-api.onrender.com/` — the default for release builds,
  derived from the `wanderly-api` service name in `render.yaml`. Correct it here if the real host
  differs.

Cleartext HTTP is permitted **only** for `10.0.2.2`, `localhost` and `127.0.0.1`
(`res/xml/network_security_config.xml`). Any other host must be HTTPS.

## Google Sign-In

The app fetches the Google client id from `GET /api/auth/config` at runtime, exactly as the web app
does, so the backend stays the only place the Google project is configured. For the sheet to appear
you still need to register the Android app in the same Google Cloud project:

1. Google Cloud Console → **APIs & Services → Credentials → Create OAuth client ID**
2. Application type **Android**
3. Package name: `com.tripplanner.android`
4. SHA-1 of your signing certificate. For the debug keystore:
   ```bash
   keytool -list -v -keystore ~/.android/debug.keystore \
     -alias androiddebugkey -storepass android -keypass android | grep SHA1
   ```
5. Keep `GOOGLE_CLIENT_ID` on the backend set to the **Web** client id — that is what the ID token is
   issued for and what the server verifies. The Android client entry only authorises the app to
   request it.

Without step 2–4 the Google button appears but Credential Manager returns no credential. Email and
password sign-in is unaffected.

## Architecture

```
app/src/main/java/com/tripplanner/android/
  WanderlyApp.kt          Manual DI container (four objects; no framework)
  MainActivity.kt         Compose host
  data/remote/            Retrofit service, wire DTOs mirroring the backend records,
                          OkHttp client with the Bearer interceptor and error normalisation
  data/local/TokenStore   JWT in DataStore
  data/repo/              AuthRepository, TripRepository
  ui/auth/                Session gate, combined sign-in/up screen, Credential Manager helper
  ui/trips/               Trip list + create
  ui/trip/                Trip detail: itinerary and budget tabs
  ui/nav/                 NavHost; auth is a gate, not a route
  ui/common/              Date/money formatting, shared small composables
```

Two deliberate choices worth knowing:

- **Dates stay as strings on the wire.** The backend sends `LocalDate`, `LocalDateTime` and `Instant`
  as ISO strings; they are parsed only where they are formatted for display, which keeps
  serialization free of custom adapters.
- **Writes refetch the trip.** `GET /api/trips/{id}` returns days, activities, expenses and members
  as one aggregate, so refetching after a write is both simpler than patching local state and picks
  up concurrent edits by other members.

## Known gaps

- No offline cache: every screen needs the network.
- No live sync yet. The web app uses STOMP over SockJS; the Android client would use raw STOMP over
  an OkHttp WebSocket (SockJS's fallback transports are not needed on a native client). Until then,
  changes by other members appear on the next refresh.
- `minSdk` is 26 so `java.time` is available without desugaring.
