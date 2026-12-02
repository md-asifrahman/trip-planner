# Collaboration

Trip members and their roles (MEM), read-only public share links (SHR), and live updates between
open sessions (RT). Expense rules that depend on role are also covered in [budget.md](budget.md).

| ID | Requirement | API | Web | Expo | Android | Tests | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| MEM-01 | The trip creator becomes its OWNER, and a trip has exactly one owner. | ✅ | ✅ | ✅ | ✅ | | |
| MEM-02 | The owner can add a registered user by email as EDITOR or VIEWER, defaulting to EDITOR. A request for OWNER or GUEST is downgraded to EDITOR. The user gets access immediately; there is no invitation to accept. | ✅ | ✅ | ✅ | ❌ | | Android has no member management. Expo queues the add and sends it on the next sync. |
| MEM-03 | The owner can add someone who has no account as a guest, giving a name, an email, or both. A guest is counted in the split but cannot sign in. If only an email is given, the name defaults to the part before the @. If neither is given, the request is refused. | ✅ | ✅ | ✅ | ❌ | | |
| MEM-04 | Adding a registered user who is already a member returns 409 "User is already a member". | ✅ | ✅ | ✅ | ❌ | | |
| MEM-05 | When adding a member, the owner can enter an advance amount. It is recorded as an "Advance from <name>" expense in the trip currency, paid by that member. | ✅ | ✅ | ✅ | ❌ | | |
| MEM-06 | Members can also be added in the create-trip form, under the same rules. An entry with the creator's own email is not added twice; its advance is credited to the owner. | ✅ | ✅ | ❌ | ❌ | | Web uses the advance on the creator's own row when "Your advance" is empty; if both are filled in, "Your advance" is used. |
| MEM-07 | The owner can remove any member except the owner. A removed user loses access to the trip immediately. | ⚠️ | ⚠️ | ⚠️ | ❌ | | Removing a member who has paid any expense, including an advance from MEM-05, fails with 409 "That change conflicts with existing data", because their expenses still reference them. Web shows that message. Expo discards the refused removal (the member comes back at the next sync) and tells the user. |
| MEM-08 | Only the owner can add or remove members. Editors and viewers get 403, and their clients hide the controls. | ✅ | ✅ | ✅ | — | | |
| MEM-09 | A member's name, email and role cannot be changed after they are added. To change a role, remove the member and add them again. | ✅ | ✅ | ⚠️ | — | | Expo lets the owner edit a member who is already on the server. The edit is saved on the device, then quietly discarded at sync and replaced by the server's version on the next pull. |
| MEM-10 | No member changes are possible on a finished or cancelled trip, including by the owner. | ✅ | ✅ | ✅ | — | | As a result, members cannot be removed after a trip is finished. See also SHR-04. |
| MEM-11 | Every member can see the member list: name, email, role, and whether each person has an account. | ✅ | ✅ | ✅ | ⚠️ | | Android shows member names only, as expense payers and in the settlement. |
| MEM-12 | OWNER can do everything on a trip, including deleting it, changing its status, managing members and managing the share link. | ✅ | ✅ | ⚠️ | ⚠️ | | Expo has no share link. Android has no member, status or share-link management. |
| MEM-13 | EDITOR can edit trip details, itinerary, packing and notes, and can add, edit or delete any expense with any member as payer. An editor cannot manage members, the share link, the trip status, or delete the trip. | ✅ | ✅ | ✅ | ✅ | | |
| MEM-14 | VIEWER is read-only, except that a viewer can log expenses paid by themselves and edit or delete their own expenses. | ✅ | ✅ | ⚠️ | ⚠️ | | Expo and Android treat viewers as fully read-only and hide expense logging. |
| MEM-15 | A user who is not a member of a trip cannot read or change it or anything in it. Every trip, day, activity, expense, packing, note, member and share endpoint refuses them with 403 or 404. | ⚠️ | — | — | — | AuthorizationSecurityTest.horizontalEscalationBlocked, AuthorizationSecurityTest.unknownResourceIsNotEnumerable | The mobile create-day, create-activity and create-expense calls look up an existing row by client id across all trips. Anyone who knows another trip's client id can read that row through their own trip (see SYNC). |
| MEM-16 | The district-map stop list contains only stops from trips the user is a member of. | ✅ | ✅ | — | — | AuthorizationSecurityTest.stopListIsScopedToMembership | |
| SHR-01 | The owner can turn on a read-only public link for a trip at /share/<token>. The token is 48 random hex characters. Turning it on again while a link exists returns the same link. | ✅ | ✅ | ❌ | ❌ | | |
| SHR-02 | The owner can see whether the share link is on, and copy it. | ✅ | ✅ | ❌ | ❌ | | |
| SHR-03 | The owner can turn the share link off. The old link then returns 404 "Shared trip not found", and turning sharing back on creates a new token. | ✅ | ✅ | ❌ | ❌ | | |
| SHR-04 | The owner can turn off the share link at any time, including after the trip is finished or cancelled. | ⚠️ | ⚠️ | ❌ | ❌ | | Once a trip is finished or cancelled, viewing or revoking the share link returns 403 and the web panel hides the controls. The public link stays live and cannot be turned off. |
| SHR-05 | Only the owner can view, turn on or turn off the share link. Editors and viewers get 403. | ✅ | ✅ | — | — | | |
| SHR-06 | Anyone with a share link can see the trip without signing in: details, itinerary, expenses, packing list, notes, and member names and roles. Member emails and user ids are hidden, and the page is read-only. | ✅ | ✅ | — | — | | Notes and expenses are included in the public view. Web lists the members (name, role, and whether they have an account) in a Members tab. |
| SHR-07 | Public share requests are rate limited like the credential endpoints (AUTH-06). | ⚠️ | — | — | — | | The limit is counted per token URL, and is subject to the X-Forwarded-For issue in AUTH-06. |
| RT-01 | When any member changes a trip, other members who have it open see the change within seconds without reloading. | ✅ | ✅ | ❌ | ❌ | | Expo updates on its next sync. Android refetches when the screen opens. |
| RT-02 | Live updates require a valid, unrevoked access token when connecting. Connections without one are refused. | ✅ | ✅ | — | — | | |
| RT-03 | Only members of a trip receive its live updates. Subscribing to a trip you are not a member of, or to any other channel, is refused. | ⚠️ | ✅ | — | — | | Membership is checked only when subscribing. A member who is removed, or whose sessions are revoked, keeps receiving refresh signals until they disconnect. |
| RT-04 | Clients cannot publish to a trip's live-update channel; only the server can. | ⚠️ | — | — | — | | Not enforced. Any signed-in user can send a frame to /topic/trips/<id> for a trip they know. Every open web page for that trip then reloads the whole trip. |
| RT-05 | Live-update messages contain no trip data, only a refresh signal with the trip id, or "deleted" when the trip is deleted. Clients reload through the normal authorised API. | ✅ | ✅ | — | — | | |
| RT-06 | The live-update connection is accepted only from the configured CLIENT_ORIGIN list. Wildcards are not allowed. | ✅ | ✅ | — | — | | |
| RT-07 | If a trip is deleted, or the user loses access to it, while it is open, the page replaces it with a "not available" notice and a link back to the trip list, and no edit controls are left on screen. | — | ✅ | ❌ | ❌ | | Not checked on Expo (which learns of it at its next sync, SYNC-14) or Android. |

## Removed

| ID | Requirement | Removed | Reason |
| --- | --- | --- | --- |
