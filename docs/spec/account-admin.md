# Account and admin

A user's own profile and account state (ACC), and the super-admin control panel for app-wide
settings and user management (ADM). The control panel is web-only by design, so the mobile clients
show — for ADM rows.

| ID | Requirement | API | Web | Expo | Android | Tests | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ACC-01 | A signed-in user can view their profile: name, email, photo, sign-in provider, join date, whether a password and Google are set up, and whether the account is frozen. | ✅ | ✅ | ❌ | ❌ | | The mobile apps have no profile screen. |
| ACC-02 | A user can change their display name. It must be 2–80 characters after Unicode normalisation; control and formatting characters are removed. | ✅ | ✅ | ❌ | ❌ | | |
| ACC-03 | A user can set a profile photo by uploading an image (stored on Cloudinary; request field up to 700,000 characters), by giving an https URL on a Google or Cloudinary host, or can clear the photo. Any other URL is rejected with "Invalid profile photo". | ✅ | ✅ | ❌ | ❌ | | Uploads fail with 400 when Cloudinary is not configured on the server. |
| ACC-04 | Profile edits can never change the user's email, super-admin flag or frozen flag, whatever fields are sent. | ✅ | — | — | — | AuthorizationSecurityTest.massAssignmentOnProfileBlocked | |
| ACC-05 | A frozen account can sign in and read everything it has access to, but every change is refused with 403: profile, trips, itinerary, expenses, members, share links and splits. | ✅ | ✅ | ⚠️ | ⚠️ | SignupAndLoginSecurityTest.frozenAccountIsReadOnly | Web shows a frozen banner and disables editing. Expo and Android do not know about frozen accounts. Expo accepts edits locally that then fail at sync. Android shows the edit controls and surfaces the 403 as an error. |
| ACC-06 | Anyone can read the app-wide defaults (default currency and whether Google sign-in is on) without signing in. | ✅ | ✅ | — | — | | |
| ADM-01 | At startup, the account named by SUPER_ADMIN_EMAIL becomes a super admin. It is created with SUPER_ADMIN_PASSWORD if it does not exist; an existing account is promoted and unfrozen. Without SUPER_ADMIN_EMAIL, nothing happens. | ✅ | — | — | — | | |
| ADM-02 | There is no API that grants super-admin rights. Sign-up, profile edits and admin-created accounts are always non-privileged. | ✅ | — | — | — | SignupAndLoginSecurityTest.signupCannotEscalate, AuthorizationSecurityTest.massAssignmentOnProfileBlocked | |
| ADM-03 | Only super admins can open the control panel and use the admin API; anyone else gets 403. The "Control Panel" navigation link is shown only to super admins. | ✅ | ✅ | — | — | AuthorizationSecurityTest.verticalEscalationBlocked, AuthorizationSecurityTest.superAdminAccess | |
| ADM-04 | A super admin can set the default currency (3–16 letters, stored upper-case). New trips created without a currency use it. Until it is set, the default is USD. | ✅ | ✅ | — | — | | |
| ADM-05 | A super admin can turn Google sign-in on or off at runtime; it is on by default. When off, the Google button is hidden and Google sign-in and linking are refused with 403. | ✅ | ✅ | — | — | | Google also needs GOOGLE_CLIENT_ID to be set (AUTH-19). The control panel shows whether it is. |
| ADM-06 | A super admin can list every user, newest first, with name, email, provider, join date and flags. Password hashes and other credentials are never included. | ✅ | ✅ | — | — | AuthorizationSecurityTest.superAdminAccess | |
| ADM-07 | A super admin can create a user with name (2–80), email and a password meeting AUTH-03. The account is a normal user. A duplicate email returns 409. | ✅ | ✅ | — | — | | |
| ADM-08 | A super admin can freeze or unfreeze a user, which takes effect on the user's next request. A super admin cannot freeze themselves or another super admin. | ✅ | ✅ | — | — | | Web asks for confirmation first. |
| ADM-09 | A super admin can delete a user, except themselves or another super admin. Deletion removes every trip the user owns (for all its members), the user's memberships in other trips, the expenses they paid on those trips, and the expense splits and password reset links they own. Their tokens stop working at once. | ✅ | ✅ | — | — | AuthorizationSecurityTest.verticalEscalationBlocked, SignupAndLoginSecurityTest.deletedUserLosesAccess, AccountIntegrityTest.deletingAUserWithSavedSplits | Deleting a user changes the settlement of other people's trips, because the expenses they paid are removed. |
| ADM-10 | Super admins cannot see or reset other users' passwords. | ✅ | ✅ | — | — | | Users recover through password reset (AUTH-12). |
| ADM-11 | Admin actions (settings change, user create, freeze, unfreeze, delete) are written to the security audit log with the admin's id. | ✅ | — | — | — | | |

## Removed

| ID | Requirement | Removed | Reason |
| --- | --- | --- | --- |
