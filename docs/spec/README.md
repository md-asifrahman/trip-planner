# Wanderly product spec

This folder is the source of truth for **what the product does**: every user-visible behaviour and
business rule, and which client implements it. Code shows how something works. The spec records
that it is supposed to exist at all, so a feature cannot disappear or change without someone
deciding it should.

## Files

| File | Area | ID prefix |
| --- | --- | --- |
| [auth.md](auth.md) | Sign-up, login, Google, password reset, sessions, lockout | `AUTH` |
| [account-admin.md](account-admin.md) | Profile, settings, super-admin control panel | `ACC`, `ADM` |
| [trips.md](trips.md) | Trip CRUD, dashboard, lifecycle, covers, print/export | `TRP` |
| [itinerary.md](itinerary.md) | Days, activities, reordering, places, maps, weather | `ITN` |
| [budget.md](budget.md) | Expenses, advances, budget limit, settlement | `BUD` |
| [packing-notes.md](packing-notes.md) | Packing lists and notes | `PCK`, `NOT` |
| [collaboration.md](collaboration.md) | Members, roles, share links, live updates | `MEM`, `SHR`, `RT` |
| [explore.md](explore.md) | Explore places, Bangladesh map, my-map, add-to-trip | `EXP` |
| [guest-offline-sync.md](guest-offline-sync.md) | Guest/demo mode, mobile offline storage and sync | `GST`, `SYNC` |
| [platform.md](platform.md) | i18n, theme, responsiveness, security guarantees | `I18N`, `UI`, `SEC` |

## Row format

Each area file holds one table of active requirements:

```markdown
| ID | Requirement | API | Web | Expo | Tests | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| BUD-04 | An expense with category "advance", or spent before the trip starts, counts as a deposit and creates no debt until real expenses exist. | ✅ | ✅ | ⚠️ | SettlementTest | Expo settles advances as normal expenses. |
```

- **ID**: `PREFIX-NN`. IDs are permanent. Never renumber, never reuse a removed ID, and always
  take the next free number in the file.
- **Requirement**: one observable behaviour or rule, phrased so someone could test it. Write what
  the product does, not how ("A viewer cannot edit expenses", not "TripAccessService checks role").
  Put concrete numbers in the row (limits, expiry times, rounding).
- **Client columns**: one status per column.

  | Status | Meaning |
  | --- | --- |
  | ✅ | Implemented and behaves as written |
  | ⚠️ | Implemented, but deviates or has a known bug; **Notes must say how** |
  | ❌ | Not implemented on this client, though it applies to it |
  | — | Does not apply to this client |

  There was also an Android column for the Kotlin app in `android/`. The app and the column were
  removed on 2026-12-09; the Expo app is the only mobile client.

- **Tests**: test file(s) or test names that would fail if the behaviour broke. Leave it empty if
  none exist yet. An empty cell is the to-do list for test coverage.
- **Notes**: deviations, links to issues, anything a reader needs to know.

## Removing or changing a feature

- **Changing a behaviour**: edit the row in the same commit as the code, and say so in the PR.
- **Removing a feature**: do not delete the row. Move it to the `## Removed` table at the bottom of
  its file:

  ```markdown
  | ID | Requirement | Removed | Reason |
  | --- | --- | --- | --- |
  | TRP-09 | Trips can be duplicated from the dashboard. | 2026-12-01 | Rarely used; replaced by templates (TRP-14). |
  ```

`scripts/check_spec.py` enforces this in CI. A PR that makes a spec ID vanish fails. It also lists
every status change against the base branch so reviewers see regressions.

## When to update

Update the spec in the **same change** as the code whenever you:

- add, remove, or change a user-visible behaviour, limit, permission, or calculation;
- implement an existing requirement on another client (flip its ❌ to ✅);
- find or fix a bug that makes a client deviate (⚠️ with a note, back to ✅ when fixed).

Pure refactors, styling, and dependency bumps need no spec change.

Run the check locally:

```bash
python3 scripts/check_spec.py                 # validate format
python3 scripts/check_spec.py --base main     # also compare against main
```
