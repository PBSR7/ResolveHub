# Testing and debugging

## Automated verification

Environment: Node.js 22.14 on Windows 11 (also previously verified on Linux with Node.js 24), real temporary MongoDB 7.0.24. The app requires Node.js 22 or newer.

| Check | Final result |
| --- | --- |
| npm install | Passed, package-lock generated |
| npm run build | Passed (Vite production compilation) |
| npm run test -w server | 29/29 passed — `api.test.js` 13, `collaboration.test.js` 9, `robustness.test.js` 7 |
| npm run test -w client | 10/10 passed — ticket form 3, comments 4, helpers 3 |
| npm test | 39/39 passed |
| npm run format:check | Passed |
| Browser smoke test (desktop + 390px mobile) | Passed; no page errors observed |
| UX feature browser check (10 checks) | Passed; no page errors observed |
| Collaboration browser check (8 checks, desktop + mobile) | Passed; no page errors observed |
| Production-mode rehearsal (`NODE_ENV=production`, `TRUST_PROXY=1`) | Smoke test passed; HSTS/CSP headers present; per-IP login rate limit (429 after 30, other IPs unaffected); seed refuses production |

Backend tests use Supertest against the Express app and a temporary real MongoDB instance, not an in-memory mock of MongoDB. They check connection health, password hashing, duplicate and invalid registration, role escalation, login, token errors, create/read/update/delete, server-enforced ownership, status permissions, literal search and list filtering, analytics, activity and malformed JSON errors. The test database is dropped on completion.

### Coverage added in this round

- **Concurrent updates:** 8 simultaneous PATCHes; every response is 200 or 409 ("ticket changed"), never a lost or duplicated update. A manual probe saw for example `200,409,409,200,200,409`. 15 simultaneous comments are all counted by the atomic counter. A concurrent delete and update never leave a half-deleted ticket.
- **Malformed requests:** truncated JSON, array bodies, `text/plain`, a 40 KB body (413), `__proto__` keys, wrong enum case, arrays in fields and query strings, unknown query keys, bad page numbers, malformed `Authorization` headers.
- **Input limits at exact boundaries:** title 4/5/120/121, description 9/10/2000/2001, trimming, name 1/81, password 7 chars and 72 vs 74 UTF-8 bytes, 250-char email, `limit` 50/51, `q` 101, `page` 10001.
- **Status transitions:** Open → In progress → Resolved → Closed → Resolved → Open. `resolvedAt` is kept when moving Resolved → Closed and cleared on reopen, a same-status update is a no-op, and invalid or lower-case statuses are rejected.
- **Database failure:** disconnecting MongoDB yields fast 503 JSON responses (health, tickets, login) and the API recovers after reconnecting. Before the fix, the same test failed with a generic 500 ("Something went wrong").
- **New features:** comment thread, validation, authorization (other users 404, others' comments 403, admin moderation), closed-ticket lock, cascade delete, assignment rules (admin-only, agent-only, no-op re-assign, activity entries), `assignee` filters, admin-only agent directory, dashboard queue counts. On the client: the comments UI (send, Ctrl+Enter, error keeps the draft, closed notice, admin moderation dialog).

Frontend tests render the actual ticket form in JSDOM and verify required field errors, trimmed submission and priority/category selections, role-dependent status visibility, and API error display.

## Debugging record

- The initial production build was attempted before the stylesheet was written. After completing the stylesheet, Vite built successfully.
- The first API run failed before any test assertion because MongoDB attempted to create a Unix-domain socket, which is restricted in this environment. Starting mongod with --nounixsocket resolved the startup error. On Windows, mongod rejects that flag (exit code 2), so the test factory now passes it only on non-Windows platforms.
- Sign-in tokens failed verification ("invalid signature") because server/.env still contained the placeholder JWT_SECRET, so the server refused to start and stale tokens signed with an earlier key were rejected. A real random secret fixed it; sign and verify now share one set of options, the secret is trimmed, and regression tests cover wrong-key, wrong-issuer, unsigned and deleted-user tokens.
- A new unit test found that `initials('')` crashed when a requester name was empty; empty segments are now filtered out.
- With MongoDB disconnected, protected endpoints answered with a generic 500 "Something went wrong". An API guard now returns a clear 503 "temporarily unavailable" while the connection is down, and the health check stays accurate.
- Behind Render's proxy, every visitor would have shared the proxy's IP for login rate limiting, so one person's failed logins could block everyone. The app now trusts exactly one proxy hop in production (`TRUST_PROXY`), which was verified with forwarded-IP requests.
- Tickets created before assignment existed have no `assignedTo` field. In a MongoDB aggregation a missing field is not equal to `null`, so the dashboard counted them as **0 unassigned**. The count now uses `$ifNull`, and a test inserts a legacy-shaped ticket. It failed (`actual: 0`) before the fix.
- The dashboard's recent-tickets query did not load the assignee, so admins would have seen every recent ticket as "Unassigned". It now loads the assignee and comment count, and a test covers this.
- The first browser test reached the search result but its locator matched both the title and details link; switching to an exact accessible-name selector fixed the test.
- Full-page mobile screenshot revealed overflow caused by the desktop-width ticket table. A responsive two-column table with priority inside the title cell now fits a 390px viewport. The browser smoke test rechecked viewport width and passed.
- A creation message was persisting after page refresh; the ticket detail page now consumes navigation state so the old notification no longer reappears.

## Actual browser smoke test

The Playwright Chromium test exercised the production-build application served by Express with real MongoDB: login, dashboard, ticket list, create, update and status change, activity after reload, delete, search, filter, sign out, registration, mobile navigation, and requester-only status permissions. The final run passed with zero desktop page exceptions; the mobile viewport width check passed at 390px. Screenshots are in docs/screenshots.

An optional reproducible test is included as docs/browser_smoke.py. Use a **disposable, freshly seeded** database (exactly eight example tickets). This creates and deletes a test ticket and registers a temporary test account that remains in the disposable database. Never run against production. Install Python 3 and Playwright only if you want to reproduce the browser check:

```bash
python -m pip install playwright
python -m playwright install chromium
```

In the shell where you run the script, set ADMIN_EMAIL, ADMIN_PASSWORD, DEMO_EMAIL and DEMO_PASSWORD to the seeded test credentials. Start the production build on port 5000 (or configure RESOLVEHUB_URL), then from the root:

```bash
python docs/browser_smoke.py
```

The script overwrites the demo screenshots with its current run. Use fictional names and emails for captures destined for GitHub. The standard automated npm test suite does not require Python.

## Manual test checklist (run on the final machine)

1. Open the sign-in page, register a new user, and attempt duplicate registration.
2. Sign out and sign in with valid/invalid credentials. Refresh the page and verify the session persists within the tab.
3. Create a ticket with insufficient title/description, then submit a valid ticket.
4. Search by title including punctuation. Filter by priority/category/status. Check empty states and pagination.
5. Open ticket details and edit content. Verify activity history.
6. Sign in as a different requester; verify the first user’s ticket is not included in list or dashboard.
7. Sign in as admin; update Open → In progress → Resolved; compare dashboard counts and history. Reopen a resolved ticket and verify completion time resets.
8. Delete a test ticket after confirmation; verify it disappears. Exercise cancel too.
9. Turn off the API temporarily and verify the UI shows an error; restart and retry.
10. Check desktop and mobile layouts, tab navigation and form labels.

The API suite includes many of these scenarios automatically; the checklist is intended for final local UI review.
