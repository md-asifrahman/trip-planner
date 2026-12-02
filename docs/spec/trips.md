# Trips

Creating, listing, editing and deleting trips; the dashboard and its countdowns and filters; covers;
the trip lifecycle (status and locking); and exporting a trip for use outside the app.

| ID | Requirement | API | Web | Expo | Android | Tests | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| TRP-01 | A signed-in user's trip list contains exactly the trips they are a member of, each showing the user's role on it. | ✅ | ✅ | ✅ | ✅ | AuthorizationSecurityTest.horizontalEscalationBlocked | Expo also lists guest trips stored only on the device. |
| TRP-02 | A user who is not a member of a trip cannot read, update or delete it, and an unknown trip id is refused (403/404) without revealing whether it exists. | ✅ | — | — | — | AuthorizationSecurityTest.horizontalEscalationBlocked, AuthorizationSecurityTest.unknownResourceIsNotEnumerable | |
| TRP-03 | A new trip with no title is saved as "Untitled Trip", and one with no destination as "Somewhere". | ✅ | ✅ | ✅ | ✅ | | Web requires at least one destination. Expo requires a title. |
| TRP-04 | A new trip with no currency gets the app-wide default currency set by the super admin, and the currency code is stored in upper case. | ✅ | ✅ | ⚠️ | ⚠️ | | Web prefills the form from the admin default. Expo prefills a hard-coded BDT, and Android prefills a hard-coded USD. |
| TRP-05 | A trip can have several destinations, which are stored and shown joined with " · ". | ✅ | ✅ | ❌ | ❌ | | Expo and Android offer a single free-text destination field. |
| TRP-06 | Each new trip gets a cover image, shown on its dashboard card and its trip header, and a trip with no cover falls back to a default image. | ✅ | ✅ | ❌ | ⚠️ | | Web picks a random preset when the create form opens. Expo shows no covers. Android shows covers in the list but assigns none to the trips it creates. |
| TRP-07 | New trips created from the dashboard are located from their first destination, so they appear on the district map (EXP-14). | ✅ | ⚠️ | ❌ | ❌ | | Web geocodes the destination through OpenStreetMap before the create request: creation waits up to 4 s, and the destination is sent to a third party. |
| TRP-08 | Each trip card shows a countdown: days until the start, "Tomorrow", "Starts today", in progress or past, or "Dates TBD" when there is no start date. | — | ✅ | ✅ | ✅ | | Wording differs: Expo and Android say "In N days" and "Completed" and use the end date to detect past trips. |
| TRP-09 | The trip list can be filtered into All, Ongoing, Upcoming, Expired, Finished, Cancelled and Postponed, and each filter shows its count. Expired means the end date has passed while the status is still active. | — | ✅ | ⚠️ | ❌ | | Expo has only All, Upcoming and Past, with no counts. |
| TRP-10 | The trip list can be searched by title or destination. | — | ❌ | ✅ | ❌ | | |
| TRP-11 | The owner or an editor can change a trip's title, destination(s) and dates, and changing the dates does not add or remove itinerary days. Fields a client leaves out are unchanged; to clear one it sends an explicit value: an empty description clears it, an empty destination resets it to "Somewhere", and a budget limit of 0 removes it. | ✅ | ✅ | ✅ | ❌ | TripRulesTest.tripFieldsClearExplicitly | Web edits only the title, destination(s) and dates. Expo can also edit the description, currency and budget limit, and clearing any of them reaches the server. |
| TRP-12 | Only the owner can delete a trip, after a confirmation, and doing so permanently removes the trip and everything in it. | ✅ | ✅ | ⚠️ | ✅ | | Expo offers Delete on every trip. A non-owner's delete is refused by the server, the user is told the change was undone, and the trip comes back on the next sync. Android offers Delete on every trip and shows the server's refusal. |
| TRP-13 | A trip's status is one of Active, Postponed, Finished or Cancelled, new trips start Active, and only the owner can change it. | ✅ | ✅ | ✅ | ❌ | | Android neither shows nor changes the status. |
| TRP-14 | Marking a trip Finished or Cancelled asks for confirmation and locks it: nobody can edit its content, delete it or change its status again. | ✅ | ✅ | ⚠️ | ✅ | | Expo still offers the owner to set a locked trip back to Active while offline. The server refuses that, and any content added meanwhile (such as a new day); the refused changes are discarded without blocking the sync, the user is told, and the trip shows its locked status again. |
| TRP-15 | When postponing a trip, the owner may set new start and end dates, and a postponed trip stays editable. | ✅ | ✅ | ⚠️ | ❌ | | Expo postpones without asking for new dates. |
| TRP-16 | The owner can return a postponed trip to Active. | ✅ | ❌ | ✅ | ❌ | | Web offers no way back from Postponed. |
| TRP-17 | A locked trip shows a notice that editing is disabled and hides every edit control. | — | ✅ | ✅ | ⚠️ | | Android hides the edit controls but shows no notice. |
| TRP-18 | A frozen account can view trips but cannot create, edit or delete anything, and the app explains why. | ✅ | ✅ | ⚠️ | ⚠️ | SignupAndLoginSecurityTest.frozenAccountIsReadOnly | Expo and Android show no frozen notice. Expo accepts offline edits that the server later refuses, then discards them and tells the user; Android shows the server's error. |
| TRP-19 | A trip can be exported for use outside the app with its members, itinerary, expenses and settlement summary. | — | ✅ | ⚠️ | ❌ | | Web has a print page that can be saved as PDF. Expo shares plain text through the share sheet, built from local data so it works offline. |
| TRP-20 | A trip can be duplicated: days, activities and the packing list (unpacked) are copied into a new trip titled "<title> (copy)", and expenses are not copied. | — | ❌ | ✅ | ❌ | | Expo makes the copy on the device and uploads it as a new trip. |
| TRP-21 | The API stores a trip cover only if it is an https:// URL or a path on the site (/...), and refuses anything else with 400. | ✅ | ✅ | — | — | TripRulesTest.coverUrlIsValidated | Web also shows the default cover for any stored value it cannot use, and always quotes the value in CSS. Expo shows no covers; Android only displays the server's value. |

## Removed

| ID | Requirement | Removed | Reason |
| --- | --- | --- | --- |
