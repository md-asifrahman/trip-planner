# Wanderly — Trip Planner

Full-stack collaborative trip planner: **Next.js** frontend + **Spring Boot** backend.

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
- Strong password policy (10+ chars, upper/lower/number/special)
- Account lockout after 5 failed logins (15 minutes)
- IP rate limiting on login/register/Google endpoints
- Timing-safe failed login handling
- Google ID tokens verified server-side with Google’s libraries
- Security response headers (XSS, content-type, referrer policy)
- JWT access tokens (8 hour expiry by default)

## Requirements

- Java 21+ (JDK 25 works with `--release 21`)
- Maven 3.9+
- Node.js 20+
- PostgreSQL 14+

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

### 1. Backend

```bash
cd backend
mvn spring-boot:run
```

Optional env vars:

```bash
export JWT_SECRET='replace-with-a-long-random-secret-at-least-32-chars'
export GOOGLE_CLIENT_ID='your-google-oauth-web-client-id.apps.googleusercontent.com'
```

API: http://localhost:8080

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

App: http://localhost:3000

Frontend `.env.local`:

```
NEXT_PUBLIC_API_URL=http://localhost:8080
NEXT_PUBLIC_WS_URL=http://localhost:8080/ws
```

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
```
