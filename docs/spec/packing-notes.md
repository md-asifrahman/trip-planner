# Packing lists and notes

Each trip's shared packing list and its free-form notes (booking codes, links, reminders). Sync of these rows from the Expo app is covered in [guest-offline-sync.md](guest-offline-sync.md).

| ID | Requirement | API | Web | Expo | Android | Tests | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| PCK-01 | Owners and editors can add a packing item with a name, a category and a quantity. The category defaults to "general" and the quantity to 1. | ✅ | ⚠️ | ✅ | ❌ |  | Web has no quantity field, so every item it adds has quantity 1. Android has no packing list. |
| PCK-02 | Packing categories are general, clothes, toiletries, electronics and documents. A stored category outside the list is displayed as stored. | — | ✅ | ✅ | ❌ |  |  |
| PCK-03 | A packing item cannot be saved without a name. | ⚠️ | ✅ | ✅ | ❌ |  | The API does not validate the name. A missing name fails at the database (NOT NULL) instead of returning a 400. |
| PCK-04 | Owners and editors can tick an item packed or unpacked. | ✅ | ✅ | ✅ | ❌ |  |  |
| PCK-05 | The list shows how many items are packed out of the total. | — | ✅ | ✅ | ❌ |  | Expo also shows a progress bar. |
| PCK-06 | Owners and editors can edit an existing item's name, category and quantity. | ✅ | ❌ | ✅ | ❌ |  |  |
| PCK-07 | Owners and editors can remove an item. | ✅ | ✅ | ✅ | ❌ |  |  |
| PCK-08 | Viewers, frozen accounts, and members of a FINISHED or CANCELLED trip see the packing list read-only. | ✅ | ✅ | ✅ | ❌ |  | Expo has no frozen-account check. The server rejects the change when it syncs. |
| PCK-09 | Items are grouped by category, in the fixed category order. | — | ❌ | ✅ | ❌ |  | Web shows one flat list. |
| PCK-10 | Packed items can be hidden from the list. | — | ❌ | ✅ | ❌ |  |  |
| PCK-11 | "Uncheck all" marks every packed item as unpacked in one action. | — | ❌ | ✅ | ❌ |  | No bulk endpoint exists. Expo syncs one update per item. |
| PCK-12 | A starter template adds a predefined set of items in one tap, skipping items whose name is already on the list. | — | ❌ | ✅ | ❌ |  | Templates live in mobile/src/util/packing.ts. |
| PCK-13 | An item ticked packed before its first sync arrives on the server as packed. | — | — | ✅ | — |  | Create takes no packed flag, so Expo sends a follow-up update. |
| NOT-01 | Owners and editors can add a note with a title and free-text content. Content defaults to empty. | ✅ | ✅ | ✅ | ❌ |  | Android has no notes. |
| NOT-02 | A note must have a title. | ⚠️ | ✅ | ✅ | ❌ |  | The API does not validate the title. A missing title fails at the database (NOT NULL) instead of returning a 400. |
| NOT-03 | Note content is limited to 10,000 characters. | ⚠️ | ❌ | ❌ | ❌ |  | Enforced only by the database column length, which gives a server error instead of a 400. No client limits the input, so an Expo note over the limit fails on every sync. |
| NOT-04 | Owners and editors can edit an existing note's title and content. | ✅ | ❌ | ✅ | ❌ |  |  |
| NOT-05 | Owners and editors can delete a note. | ✅ | ✅ | ✅ | ❌ |  | Expo asks for confirmation first. Web deletes immediately. |
| NOT-06 | Viewers, frozen accounts, and members of a FINISHED or CANCELLED trip see notes read-only. | ✅ | ✅ | ✅ | ❌ |  | Expo has no frozen-account check (see PCK-08). |
| NOT-07 | Line breaks in note content are kept when the note is displayed. | — | ✅ | ✅ | ❌ |  |  |

## Removed

| ID | Requirement | Removed | Reason |
| --- | --- | --- | --- |
