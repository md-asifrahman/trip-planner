# Platform

Cross-cutting behaviour: language and translations (I18N), theme and layout (UI), and the security
guarantees users and operators rely on (SEC), such as browser policies, request limits and token
storage.

| ID | Requirement | API | Web | Expo | Android | Tests | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| I18N-01 | The UI is available in English and Bangla, and a language switch appears in the navigation bar and on the login and sign-up pages. | — | ✅ | ❌ | ❌ | | The mobile apps are English only. |
| I18N-02 | The chosen language is remembered for one year and used from the very first render of every page, including the page title and the document language, with no flash of the other language. | — | ✅ | ❌ | ❌ | | |
| I18N-03 | Text with no Bangla translation is shown in English, and error messages from the server are shown as the server sent them. | — | ✅ | — | — | | Server messages are English only. |
| I18N-04 | In Bangla, numbers inside sentences use Bengali digits, and dates and month names use the Bangla locale. | — | ⚠️ | ❌ | ❌ | | Amounts formatted to 2 decimals (totals, shares) are passed in as text and stay in ASCII digits. |
| I18N-05 | Bangla text is shown in a font that has Bengali glyphs. | — | ✅ | ❌ | ❌ | | |
| I18N-06 | When the UI is in Bangla, the Google sign-in button is shown in Bangla. | — | ✅ | — | — | | |
| UI-01 | Users can switch between light and dark themes. The choice is remembered on the device and applied before the first paint, so the page never flashes the other theme. | — | ✅ | ❌ | ⚠️ | | Expo is light only. Android follows the system theme and has no in-app switch. |
| UI-02 | Below 768 px wide, the web navigation collapses into a menu button whose menu lists the page links (marking the current page) and Log out. | — | ✅ | — | — | | |
| UI-03 | Maps load only in the browser and show a "Loading map…" placeholder until they are ready. | — | ✅ | — | — | | |
| UI-04 | A change that fails (add, edit, delete, reorder) always tells the user it failed; nothing fails silently. | — | ✅ | ✅ | ❌ | | Expo applies changes locally and reports refusals at sync time (SYNC-15). Android was not checked. |
| SEC-01 | Every API endpoint requires a valid bearer token, except sign-up and login, password reset, public share links, the public app defaults and the health check. An anonymous request gets 401. | ✅ | — | — | — | AuthorizationSecurityTest.defaultDeny, TokenSecurityTest.missingToken | |
| SEC-02 | Web pages are served with a per-request nonce Content-Security-Policy using `strict-dynamic`: only scripts the server approved run, inline scripts without the nonce are blocked, and `eval` is allowed only in development. | — | ✅ | — | — | | No automated test. |
| SEC-03 | The web CSP allows network connections only to the API and its WebSocket origin, Open-Meteo, OpenStreetMap Nominatim and Google sign-in. Images may come only from the app itself, data/blob URLs, Cloudinary, Google avatars, Unsplash, Wikimedia, OpenStreetMap tiles and unpkg. | — | ✅ | — | — | | Wikimedia was added for explorer photos. Image-only, so no new script or connect sources. |
| SEC-04 | Neither web pages nor API responses can be framed by another site. | ✅ | ✅ | — | — | BrowserSecurityTest.securityHeadersArePresent | |
| SEC-05 | Responses send no Referer, disable MIME sniffing, and turn off geolocation, camera, microphone and payment through Permissions-Policy. | ✅ | ✅ | — | — | BrowserSecurityTest.securityHeadersArePresent | Web also turns off USB. |
| SEC-06 | API responses carry the CSP `default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`. | ✅ | — | — | — | BrowserSecurityTest.securityHeadersArePresent | |
| SEC-07 | HSTS (max-age 1 year, including subdomains) is sent only by production deployments. | ✅ | ✅ | — | — | BrowserSecurityTest.hstsOnlyInProduction | Production web also upgrades insecure requests. |
| SEC-08 | The API accepts cross-origin browser requests only from the configured web origin, which is echoed back exactly, and never allows credentials (cookies). | ✅ | — | — | — | BrowserSecurityTest.allowedOriginIsEchoedExactly, BrowserSecurityTest.unknownOriginIsRejected, BrowserSecurityTest.credentialsAreNotAllowed | |
| SEC-09 | A request body larger than 2 MB (2,097,152 bytes) is refused with 413 before it is parsed, including a body with no declared length (chunked), which is cut off as soon as it passes the limit. Request headers are limited to 16 KB. | ✅ | — | — | — | BrowserSecurityTest.oversizedBodyRejected, AccountIntegrityTest.chunkedBodyIsLimited | Both limits are configurable through MAX_REQUEST_BYTES and the server settings. |
| SEC-10 | Credential endpoints (login, register, Google, password change, Google linking, password reset) and public share links accept at most 20 requests per client per 60 seconds, and further requests get 429. | ✅ | — | — | — | SignupAndLoginSecurityTest.rateLimitingEngages | The limit is configurable. It is held per server instance, so it is not shared across replicas. |
| SEC-11 | Malformed or hostile input produces a generic error message, never a stack trace or parser detail, and injection payloads are stored as plain data. | ✅ | — | — | — | BrowserSecurityTest.malformedJsonIsGeneric, BrowserSecurityTest.injectionPayloadsAreInert, BrowserSecurityTest.loginInjectionIsGeneric | |
| SEC-12 | Every API response carries an `X-Request-Id`, and the health check returns only `{"status":"ok"}`. | ✅ | — | — | — | BrowserSecurityTest.requestIdIsReturned, BrowserSecurityTest.healthIsMinimal | |
| SEC-13 | User-supplied and third-party text (trip names, notes, place names, search results, translations) is always shown as text and never interpreted as HTML. | — | ✅ | ✅ | ✅ | | |
| SEC-14 | The access token is kept only on the device and is never put in a cookie or a URL, and the native apps keep it in encrypted storage. | — | ✅ | ✅ | ⚠️ | | Web keeps the token in localStorage, so the CSP (SEC-02) is the main protection against XSS stealing it. Expo uses the OS secure store. Android uses DataStore, which is private to the app but not encrypted (app backup is disabled). |
| SEC-15 | The Android app refuses plain HTTP to any host except the local development loopback addresses. | — | — | ❌ | ✅ | | Expo has no explicit cleartext policy and relies on platform defaults (not verified). |
| SEC-16 | A production deployment refuses to start if any allowed web origin (CLIENT_ORIGIN entry) uses plain http, except the loopback addresses localhost, 127.0.0.1 and [::1]. | ✅ | — | — | — | |  |
| SEC-17 | Concurrent changes to one account never undo each other: a profile save, password change, Google link or unlink, or sign-out-everywhere that started before a password reset, another sign-out-everywhere or an admin freeze committed cannot restore the values that change replaced. | ✅ | — | — | — | AccountIntegrityTest.staleProfileUpdateDoesNotRestoreOldCredentials |  |

## Removed

| ID | Requirement | Removed | Reason |
| --- | --- | --- | --- |
