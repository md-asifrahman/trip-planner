# Itinerary

A trip's days and the activities (stops) inside them, including ordering, place search, maps,
weather, and the stop list that feeds the district map.

| ID | Requirement | API | Web | Expo | Android | Tests | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ITN-01 | Creating a trip with both a start and an end date adds one day per date, titled "Day 1", "Day 2" and so on, and adds no days if the end is before the start. | ✅ | ✅ | ⚠️ | ✅ | | Expo trips are created offline and uploaded with their own days, so they start with none (see ITN-06). There is no upper limit on how many days are generated. |
| ITN-02 | The owner or an editor can add a day with an optional date and title, the new day goes last, and a day without a title is named "Day N". | ✅ | ⚠️ | ✅ | ✅ | | Web always adds an undated "Day N" and cannot set a date or title. |
| ITN-03 | A day's date and title can be changed after it is created. The date can also be removed, and clearing the title names the day "Day N" again. | ✅ | ❌ | ✅ | ❌ | TripRulesTest.dayFieldsClearExplicitly |  |
| ITN-04 | Deleting a day, after a confirmation, deletes all of its activities and renumbers the remaining days with no gaps. | ✅ | ✅ | ✅ | ✅ | | Android deletes without a confirmation. |
| ITN-05 | Days can be reordered, and day positions stay a gap-free sequence starting at 0. A reorder that lists only some days puts those first, in the order given, followed by the rest in their previous order; a reorder with no list is refused with 400. | ✅ | ❌ | ✅ | ❌ | TripRulesTest.partialDayReorderStaysGapFree, TripRulesTest.reorderWithoutIdsIsRejected, TripRulesTest.dayPositionMoves | Expo uses up and down buttons, and sends the full order through the reorder endpoint after creating or moving days, so an order set before the first sync survives. |
| ITN-06 | Days can be filled in from the trip's dates: one day per date in the range that has no day yet, capped at 60 days per run. | — | ❌ | ✅ | ❌ | | Expo-only, client-side. |
| ITN-07 | An activity has a title and an optional category, time, address, location (latitude/longitude), cost and notes, and with no category it is saved as "activity". | ✅ | ✅ | ⚠️ | ⚠️ | TripRulesTest.activityNeedsTitle | Web categories are sightseeing, food, lodging, transport and activity. Expo adds new activities without their category or address (they can only be set by editing afterwards), offers stay/other instead of lodging/activity, and cannot set a location. Android sets only the title, time, cost and notes. |
| ITN-08 | A new activity is added at the end of its day. | ✅ | ✅ | ✅ | ✅ | TripRulesTest.movingAnActivityRenumbersItsOldDay |  |
| ITN-09 | Activities can be reordered within a day, and positions stay a gap-free sequence starting at 0. | ✅ | ✅ | ✅ | ✅ | TripRulesTest.activityPositionMoves, TripRulesTest.movingAnActivityRenumbersItsOldDay | Web uses drag and drop; Expo and Android use up and down buttons. Android sends the day's full order to the reorder endpoint, and so does Expo after creating, editing or moving activities. |
| ITN-10 | An activity can be moved to another day, where it goes last, and the day it left is renumbered with no gaps. | ✅ | ❌ | ✅ | ❌ | TripRulesTest.movingAnActivityRenumbersItsOldDay |  |
| ITN-11 | Editing or reordering an activity on any client never erases fields that client does not show or did not change (for example the location). | ⚠️ | ✅ | ✅ | ✅ | | The API treats a missing time, notes, address, location or cost as "clear it", so every client must send the whole row on update (or use the reorder endpoint). Expo sends the stored location with every update; Android reorders through the reorder endpoint and has no activity edit. |
| ITN-12 | Deleting an activity renumbers the rest of its day with no gaps. | ✅ | ✅ | ✅ | ✅ | | |
| ITN-13 | Viewers, and everyone on a Finished or Cancelled trip, can read the itinerary but cannot change it. | ✅ | ✅ | ✅ | ✅ | | |
| ITN-14 | When adding a stop, a place search (OpenStreetMap, up to 6 results) fills in the address and location. | — | ✅ | ❌ | ❌ | | |
| ITN-15 | A stop's location can be picked by clicking a map, and the address is then looked up from the point, falling back to the coordinates (5 decimal places). | — | ✅ | ❌ | ❌ | | |
| ITN-16 | The trip map shows every stop that has a location, in itinerary order and joined by a route line, and can be searched to move the view. | — | ✅ | ❌ | ❌ | | |
| ITN-17 | The trip page shows a 7-day weather forecast (conditions and daily max/min) for the trip's map centre, else its first located stop, else its geocoded destination. It shows nothing if no location is found, and says the forecast is unavailable if it cannot be loaded. | — | ✅ | ❌ | ❌ | | Comes from Open-Meteo and shows the next 7 days, not the trip's dates. Web fetches it again only when the place it is for changes, not on every live update. |
| ITN-18 | A signed-in user can fetch the located stops of all the trips they belong to (trip id, latitude, longitude): stops without a location are left out, and other users' trips never appear. | ✅ | ✅ | — | — | AuthorizationSecurityTest.stopListIsScopedToMembership, AuthorizationSecurityTest.defaultDeny | Used only by my-map (EXP-13). |
| ITN-19 | An activity shows its time, category and cost, and a day without a title is labelled "Day N" by its position. | — | ✅ | ✅ | ✅ | | |

## Removed

| ID | Requirement | Removed | Reason |
| --- | --- | --- | --- |
