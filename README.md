# Wanderly — Trip Planner

Full-stack collaborative trip planner: **Next.js** frontend + **Spring Boot** backend, plus two
mobile clients against the same API — an **Expo / React Native** app (runs in Expo Go) and a native
**Android** app (Kotlin + Jetpack Compose).

## Features

- Secure auth (email/password + optional Google Sign-In, JWT)
- Trip dashboard with covers & countdowns
- Day-by-day itinerary with drag-and-drop
- Place search (Nominatim) + interactive map (OpenStreetMap / Leaflet)
- Budget tracker with category chart
- Packing lists & notes
- 7-day weather (Open-Meteo)
- Members + roles (OWNER / EDITOR / VIEWER)
- Live updates over WebSocket (STOMP / SockJS)
- Print / PDF-friendly export
- Light / dark theme

## Auth security

- BCrypt password hashing (strength 12)
- Strong password policy (10+ chars, upper/lower/number/special, breached-password blocklist)
- Account lockout after 5 failed logins (15 minutes) plus per-client rate limiting
- Timing-safe failed login handling and generic credential errors
- JWT access tokens with issuer, audience, and type validation (8 hour expiry by default)
- Server-side revocation: changing a password or signing out everywhere invalidates existing tokens
- Google ID tokens verified server-side; Google accounts are never auto-linked to password accounts
- Default-deny authorization, `ROLE_SUPER_ADMIN` for the control panel, ownership checks per trip
- Nonce-based Content Security Policy, HSTS, clickjacking and referrer restrictions
- Structured security audit log with a request correlation ID

See **[SECURITY.md](SECURITY.md)** for the full design, the Google account-linking policy, required
environment variables, and production deployment requirements.

## Requirements

- Java 21+ (JDK 25 works with `--release 21`)
- Maven 3.9+
- Node.js 20+
- PostgreSQL 14+

## Environment (separate files per side)

Each side owns its own gitignored env file, so the web build never loads server secrets:

| File | Contents |
| --- | --- |
| `backend/.env` | Database credentials, `JWT_SECRET`, Cloudinary keys, security switches — server only |
| `frontend/.env.local` | Only `NEXT_PUBLIC_*` values, which are compiled into the browser bundle |

```bash
cp backend/.env.example backend/.env && chmod 600 backend/.env
cp frontend/.env.example frontend/.env.local
```

Then set at minimum, in `backend/.env`:

```
DATABASE_URL=jdbc:postgresql://localhost:5432/tripplanner
DATABASE_USERNAME=postgres
DATABASE_PASSWORD=
# openssl rand -base64 48   — startup fails without a strong, unpublished value
JWT_SECRET=
CLIENT_ORIGIN=http://localhost:3000
GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
```

`frontend/.env.local` normally needs no edits for local development. Never put a secret in it:
anything there is readable by every visitor. The Google client ID is served to the browser by the
backend at runtime, so the frontend does not configure it. Restart the affected side after a change.

## Database (PostgreSQL)

Database name: **`tripplanner`**

```bash
createdb tripplanner
```

Default connection:

```
jdbc:postgresql://localhost:5432/tripplanner
username: postgres   # or your macOS username on Homebrew
password: (empty unless you set one)
```

Optional overrides:

```bash
export DATABASE_URL=jdbc:postgresql://localhost:5432/tripplanner
export DATABASE_USERNAME=postgres
export DATABASE_PASSWORD=yourpassword
```

## Run locally

One command from the project root (starts API + app):

```bash
./start.sh
```

- App: http://localhost:3000  
- API: http://localhost:8080  
- Press **Ctrl+C** to stop both, or run `./stop.sh`

Background mode:

```bash
./start.sh --detach
./stop.sh
```

Logs land in `.run/logs/`.

### Manual (two terminals)

**Backend**

```bash
cd backend
mvn spring-boot:run
```

API: http://localhost:8080

**Frontend**

```bash
cd frontend
npm install
npm run dev
```

App: http://localhost:3000

## Enable Google Sign-In

1. Open [Google Cloud Console](https://console.cloud.google.com/)
2. Create a project → **APIs & Services → Credentials**
3. Create **OAuth client ID** → Application type **Web application**
4. Add authorized JavaScript origins:
   - `http://localhost:3000`
5. Copy the **Client ID**
6. Set it on the backend:

```bash
export GOOGLE_CLIENT_ID='123456789-xxxx.apps.googleusercontent.com'
cd backend && mvn spring-boot:run
```

The Google button appears automatically on Login/Register when the backend reports Google as enabled (`GET /api/auth/config`).

If `GOOGLE_CLIENT_ID` is empty, email/password still works and the Google button stays hidden.

## Collaboration

1. Register two accounts (or Google)
2. Owner invites the second user by email on the Members tab
3. Both open the same trip — edits sync live

## Project layout

```
backend/   Spring Boot 3 + JPA + Security + WebSocket
frontend/  Next.js App Router + Tailwind + Leaflet
mobile/    Expo SDK 54 + React Native   (see mobile/README.md)
android/   Kotlin + Jetpack Compose     (see android/README.md)
```

## Mobile

Both mobile clients consume the same REST API and auth with the same Bearer JWT. Each covers trips,
the day-by-day itinerary and the budget/settlement view.

The **Expo app is the maintained one** and is offline-first: it works fully with no account, storing
everything on the device, and a "Log in to sync" action uploads that data and merges it with
whatever the account already has. The Kotlin app in `android/` is online-only and has not been
updated since.

### Expo (recommended for testing)

Runs in **Expo Go** on a physical phone — no Android Studio or emulator needed.

```bash
cd backend && mvn spring-boot:run     # terminal 1
cd mobile && npm install && npx expo start   # terminal 2 — then scan the QR code
```

The app discovers the backend automatically from the Expo dev server's LAN address, so there is
nothing to configure as long as the phone is on the same Wi-Fi. Offline behaviour, the sync and
conflict rules, and the Google Sign-In limitation are in **[mobile/README.md](mobile/README.md)**.

### Backend changes for mobile

Two additions, both inert for the web app:

- **`POST /api/trips/import`** accepts a whole trip (days, activities, expenses) in a single
  transaction so guest data uploads atomically. It creates a new trip rather than merging into an
  existing one: a device that has been offline cannot know what is already on the account, and
  adding is recoverable by deleting whereas a bad merge is not.
- **`client_id` idempotency keys** (migration `V4`) on trips, days, activities and expenses. A
  mobile client that loses a response cannot tell whether the write landed, so it retries; the key
  lets the server return the row it already created instead of a duplicate. The web app sends no
  key, the column stays NULL, and Postgres unique indexes ignore NULLs — so nothing changes for it.

`V4` is additive (nullable columns plus unique indexes), needs no backfill and no downtime.
Note that once it has run, an older build of the backend will fail Flyway validation against that
database, since the schema is ahead of the migrations that build knows about.

### Native Android

```bash
cd android
JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home ./gradlew assembleDebug
```

Point it at a backend with `apiBaseUrl` in `android/local.properties` (gitignored); the debug default
is `http://10.0.2.2:8080/`, which is how an emulator reaches a server running on this machine. Setup,
Google Sign-In registration and the current feature gaps are documented in
**[android/README.md](android/README.md)**.
