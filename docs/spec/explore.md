# Explore

The curated Bangladesh place explorer ("Where to go"), place pages, adding a place to a trip, and the personal district map ("My map").

| ID | Requirement | API | Web | Expo | Tests | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| EXP-01 | Anyone, signed in or not, can browse the explorer: 22 curated places in Chattogram division across 7 districts, each with a photo, category, district, summary and time needed. | — | ✅ | ❌ |  | The content is bundled with the web app, not served by the API. |
| EXP-02 | Places can be filtered by district and by category (beaches, islands, hills, waterfalls, lakes, heritage, nature), and the filters combine. | — | ✅ | ❌ |  |  |
| EXP-03 | The place search matches place and district names in English or Bangla, whichever the UI language, ignoring case. | — | ✅ | ❌ |  |  |
| EXP-04 | A place is marked "Good now" when the current month is one of its best months, and a "Good to visit in <month>" filter shows only those places. | — | ⚠️ | ❌ |  | The server renders the page using its own (UTC) month. During the first 6 hours of each month in Bangladesh (UTC+6) the badges and the label disagree with the browser, causing a hydration error. This affects the list page and the place page. |
| EXP-05 | The filtered places can be shown on a map that fits all their pins, and each pin links to its place page. | — | ✅ | ❌ |  |  |
| EXP-06 | A place page shows the summary, a "Before you go" warning when there is one, how to get there, where to stay, rough cost, time needed, tips, and the best time to visit as month ranges (a season spanning December stays one range, e.g. "Nov–Mar"). | — | ✅ | ❌ |  |  |
| EXP-07 | A place page lists the 4 nearest other places with their straight-line distance in km, and shows a map centred on the place with those neighbours as smaller pins. | — | ✅ | ❌ |  |  |
| EXP-08 | A place page credits its photo's author and licence, with a link to the Wikimedia Commons source. | — | ✅ | ❌ |  |  |
| EXP-09 | Opening an unknown place id shows "Place not found" with a link back to all places. | — | ✅ | ❌ |  |  |
| EXP-11 | A signed-in user can add a place to one of their trips. Only trips where they are owner or editor, that are not locked and whose status is Active are offered. | ✅ | ✅ | ❌ |  |  |
| EXP-12 | When adding a place to a trip, the user picks an existing day or "+ New day". The stop is saved with the place's name, category "sightseeing", address "<district>, Bangladesh" and the place's location. | ✅ | ✅ | ❌ |  |  |
| EXP-13 | When the user has no trip they can add to, the add-to-trip dialog says so and links to planning a trip. | — | ✅ | ❌ |  |  |
| EXP-14 | A trip counts as being in a district when its destination text names the district (English or Bangla name, older spellings, or well-known places inside it), when its map centre falls inside the district, or when any of its located stops does. | ✅ | ✅ | ❌ | AuthorizationSecurityTest.stopListIsScopedToMembership | Matching free text can also match a same-named place outside Bangladesh. |
| EXP-15 | My map (sign-in required) shows all 64 districts. A district is "visited" if any of the user's trips there is Finished, and "planned" if it only has other trips. Cancelled trips never mark a district. | — | ⚠️ | ❌ |  | A trip whose end date has passed but was never marked Finished still counts as "planned", even though the dashboard calls it Expired. |
| EXP-16 | My map shows "<n> of 64 districts" with separate visited and planned counts. | — | ✅ | ❌ |  |  |
| EXP-17 | A district can be chosen by clicking it on the map, from the keyboard (Tab, then Enter or Space), or from a list grouped by division and sorted by name in the current language. Hovering shows the district's name. | — | ✅ | ❌ |  |  |
| EXP-18 | A selected district shows the user's trips there (dates and status, linking to each trip) and the explorer places in that district. | — | ✅ | ❌ |  |  |
| EXP-19 | A trip can be planned from a district. The title defaults to "<district> trip", the destination is "<district>, Bangladesh" and the map centre is the district's centre. Dates are optional, an end before the start is rejected, and the new trip opens straight away. | ✅ | ✅ | ❌ |  | With both dates set, one day per date is created (ITN-01). |
| EXP-20 | The landing page shows 4 popular places, each linking to its place page. | — | ✅ | — |  |  |
| EXP-21 | All place, district and division names and all place text are available in English and Bangla and follow the UI language. | — | ✅ | ❌ |  |  |
| EXP-22 | The district map credits its boundary source (Bangladesh Bureau of Statistics / OCHA via geoBoundaries, CC BY 3.0 IGO). | — | ✅ | ❌ |  |  |
| EXP-23 | A guest on a place page is offered "Log in to add to a trip", which opens the login page. | — | ✅ | ❌ |  | After logging in, the user lands on the dashboard, not back on the place. |

## Removed

| ID | Requirement | Removed | Reason |
| --- | --- | --- | --- |
| EXP-10 | A guest can add a place to their on-device draft trip: it is added with its district as the note, the draft's destination becomes the district if it was empty, and the same place is not added twice. | 2026-12-09 | Removed with the web draft (GST-02). Guests are asked to log in instead (EXP-23). |
