# Wanderly — Trip Planner

Full-stack collaborative trip planner: **Next.js** frontend + **Spring Boot** backend.

## Features

- Auth (register / login, JWT)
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

## Requirements

- Java 21+ (JDK 25 works with `--release 21`)
- Maven 3.9+
- Node.js 20+

## Run locally

### 1. Backend

```bash
cd backend
mvn spring-boot:run
```

API: http://localhost:8080  
H2 console: http://localhost:8080/h2-console (JDBC URL `jdbc:h2:file:./data/tripplanner`)

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

App: http://localhost:3000

## Env

Frontend `.env.local`:

```
NEXT_PUBLIC_API_URL=http://localhost:8080
NEXT_PUBLIC_WS_URL=http://localhost:8080/ws
```

## Collaboration

1. Register two accounts  
2. Owner invites the second user by email on the Members tab  
3. Both open the same trip — edits sync live  

## Project layout

```
backend/   Spring Boot 3 + JPA + Security + WebSocket
frontend/  Next.js App Router + Tailwind + Leaflet
```
# trip-planner
