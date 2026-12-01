# Wanderly (Trip Planner)

Monorepo: `backend/` Spring Boot API, `frontend/` Next.js web app, `mobile/` Expo app (the
maintained mobile client, offline-first), `android/` Kotlin app (online-only, not maintained).
Setup and commands are in README.md; mobile-specific rules are in mobile/CLAUDE.md.

## Product spec: required for every behaviour change

`docs/spec/` records every user-visible behaviour and business rule, with a status per client
(API / Web / Expo / Android). Format and rules: docs/spec/README.md.

- **Before** changing a feature, read its spec file. Treat the spec as the intended behaviour; if the
  code disagrees, the code is the bug unless the user says otherwise.
- **In the same change** as the code, update the affected rows: new behaviour gets a new ID (next free
  number, never reused), changed rules are edited, client statuses are flipped (✅ ⚠️ ❌ —), and any
  ⚠️ gets a note.
- **Never delete a row.** If the user asks to remove a feature, move its row to the `## Removed`
  table with today's date and the reason. If a change would remove or alter specced behaviour and the
  user didn't ask for that, stop and confirm with them first.
- When fixing something on one client, check the same row's other clients; if they diverge, say so.
- Run `python3 scripts/check_spec.py --base main` before finishing. It fails if an ID vanished.
- Refactors, styling, dependency bumps and test-only changes need no spec edit.
