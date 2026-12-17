# ResolveHub — MERN Support Ticket Management

ResolveHub is a small full-stack support workspace for individuals and teams who need to manage issues without losing them in email or chat. Requesters submit and track their own tickets; administrators view all tickets, change their status and monitor resolution performance.

## Features

- Register, sign in and sign out using JWT authentication and bcrypt password hashing.
- Create, view, update and delete support tickets with a title, description, category and priority.
- Role-based access: users can only access their own tickets; administrators can access all tickets and change their status (Open, In progress, Resolved, Closed).
- Search title and description; filter by status, priority and category; paginate results.
- Dashboard with live MongoDB-derived counts, status and priority charts, completion rate, average resolution time and recent updates.
- Activity history records creation, edited fields, status transitions and assignment changes.
- **Ticket conversation:** requesters and support agents exchange timestamped comments on each ticket. "Support" replies are labelled; authors can delete their own comments and admins can moderate any. Closed tickets lock the thread until reopened.
- **Assignment to support agents:** admins assign tickets to any agent (admin account) or click *Assign to me*. The list filters by *Assigned to me* or *Unassigned*, and the dashboard shows the active unassigned queue.
- Admin one-click workflow actions on each ticket (Start work → Resolve → Close, or Reopen).
- Search-as-you-type (debounced), active-filter highlighting, "Showing 1–10 of N" pagination and clickable table rows.
- Results stay visible while refreshing (no spinner flash), skeleton loaders on first load, relative times ("2 hours ago") with exact time on hover.
- Delete confirmation dialog (Escape / backdrop to cancel), auto-dismissing success messages, route-aware breadcrumb and per-page browser titles.
- Responsive React interface with route-level code splitting, client/server validation and friendly error messages.

## Technology

| Layer | Tools |
| --- | --- |
| Frontend | React 19, Vite 6, React Router, Lucide React, CSS, Fetch API |
| Backend | Node.js 22+, Express 5, Zod, JWT, bcryptjs, Helmet, rate limiting |
| Database | MongoDB 7+ or MongoDB Atlas, Mongoose 8 |
| Testing | Node test runner, Supertest, mongodb-memory-server, Vitest, React Testing Library |
| Development | npm workspaces, Git, VS Code, Code0 (required local review pending; see below) |

## Architecture

```mermaid
flowchart TD
    B[Browser] --> R[React pages and components]
    R --> F[Fetch API / Auth context]
    F --> E[Express REST API]
    E --> M[JWT authentication and Zod validation]
    M --> C[Controllers / authorization]
    C --> D[Mongoose models]
    D --> DB[(MongoDB: users, tickets)]
```

The React client never talks directly to MongoDB. Express verifies the token, loads the current user and enforces access scoping on every protected API. Controllers validate request inputs, execute database operations, and return JSON. Activity is embedded in the ticket so an update and its history can be saved together. Indexes support owner/status and updated-time queries. Mongoose optimistic concurrency prevents overwriting a concurrently modified ticket.

```text
ResolveHub/
├── client/
│   ├── src/
│   │   ├── components/     Reusable form, layout, table, comments thread and states
│   │   ├── context/        Authentication and session management
│   │   ├── hooks/          Data loading, debouncing and page-title hooks
│   │   ├── pages/          Login, registration, dashboard and tickets
│   │   ├── services/       Fetch wrapper and API errors
│   │   ├── utils/          Formatting and client validation
│   │   ├── App.jsx         Routing and auth guard
│   │   └── styles.css      Responsive design
│   └── vite.config.js
├── server/
│   ├── src/
│   │   ├── config/         Environment and MongoDB connection
│   │   ├── controllers/    Auth, ticket and dashboard business logic
│   │   ├── middleware/     Authentication and centralized errors
│   │   ├── models/         Mongoose schemas and indexes (User, Ticket, Comment)
│   │   ├── routes/         REST routes
│   │   ├── utils/          Constants, validation and errors
│   │   ├── app.js          Express application factory
│   │   ├── server.js       Database connection and server startup
│   │   └── seed.js         Optional development demo data
│   └── tests/              Real MongoDB integration tests (api, collaboration, robustness)
├── docs/                   Testing, screenshots and Code0 review guide
├── .github/workflows/      CI workflow
├── render.yaml             Render Blueprint (deployment)
└── package.json            Workspace commands
```

## Setup (Windows / macOS / Linux)

Requirements: Node.js 22+ with npm, Git, and either MongoDB Community Server or a MongoDB Atlas database. VS Code is recommended.

1. Clone the repository (GitHub Desktop: **File → Clone repository**, or `git clone <your-repo-url>`) and open the ResolveHub directory in VS Code.
2. Install dependencies from the root. The lockfile pins transitive dependencies.

```bash
npm ci
```

3. Create the environment file.

PowerShell:

```powershell
Copy-Item server/.env.example server/.env
```

Bash:

```bash
cp server/.env.example server/.env
```

4. Generate a secret and set it in `server/.env`.

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Configure `MONGODB_URI`, `JWT_SECRET`, and `CLIENT_ORIGIN`. For local MongoDB, start the MongoDB service and use `mongodb://127.0.0.1:27017/resolvehub`. For Atlas, create a database user with access to the resolvehub database, allow your current IP in Network Access, and paste the connection string (URL-encode special characters in credentials). Never commit .env files.

Optional: populate a **development-only** database with two accounts and eight example tickets. Set unique passwords for `ADMIN_PASSWORD` and `DEMO_PASSWORD` (minimum 8 characters) and distinct email addresses in server/.env.

```bash
npm run seed
```

The seed command uses your configured credentials, does not overwrite existing passwords, and will not run with NODE_ENV=production. Sign up through the UI for a regular account without seeding. Only the trusted seed script can create an administrator; registration cannot set roles.

5. Run both services.

```bash
npm run dev
```

- React UI: http://localhost:5173
- API health: http://localhost:5000/api/health
- Stop both: Ctrl+C

Vite proxies `/api` to Express on port 5000. Use that default port in development. No frontend secret is required; the optional client/.env.example supports an alternative API URL.

### Production build (same-origin)

```bash
npm run build
npm start
```

Express serves the compiled React SPA from client/dist along with the API. Navigate to http://localhost:5000 or the configured port. On a hosted Node service, build with `npm ci && npm run build`, start with `npm start`, and set NODE_ENV=production, MONGODB_URI, JWT_SECRET, PORT (if required by the host) and CLIENT_ORIGIN to the public application URL. Use HTTPS and a properly restricted MongoDB instance. No live deployment is claimed in this version.

## Step-by-step implementation

How the project was built, in the order it was implemented. Each step can be checked against the code.

### Step 1 — Workspace scaffold
- Root `package.json` uses **npm workspaces** (`client`, `server`) so one `npm ci` installs everything and `npm run dev` starts both apps with `concurrently`.
- Shared Prettier config (`.prettierrc.json`) and a GitHub Actions CI workflow (`.github/workflows/ci.yml`) that runs format check, tests and build.

### Step 2 — Server configuration
- `server/src/config/env.js` loads `server/.env` with dotenv and validates it: `MONGODB_URI` is required and `JWT_SECRET` must be at least 32 characters and not the placeholder (it is trimmed to avoid copy/paste whitespace).
- `server/src/config/db.js` connects Mongoose; `server/src/server.js` starts Express and shuts down cleanly on Ctrl+C.

### Step 3 — Data models
- `models/User.js`: name, unique lowercase email, bcrypt `passwordHash` (never selected by default), role `user` | `admin`.
- `models/Ticket.js`: title, description, category, priority, status, owner, `resolvedAt`, and an embedded activity log. Indexes on owner/status/updatedAt; optimistic concurrency prevents lost updates.

### Step 4 — Authentication (JWT)
- `POST /api/auth/register` and `/login` validate input with **Zod**, hash passwords with **bcrypt** (cost 12) and return a signed token.
- `middleware/auth.js` signs and verifies with the **same** options (HS256, issuer `resolvehub`, 8 h expiry) from one place, so issued tokens always verify. It rejects wrong-key, wrong-issuer, unsigned and expired tokens with clear 401 messages and loads the current user on every request.
- Login is rate-limited and uses a constant-time comparison even for unknown emails.

### Step 5 — Ticket API and authorization
- `controllers/ticketController.js` implements list (search, filters, pagination), create, detail, update and delete.
- Every query is scoped: users only see their own tickets; admins see all. Only admins may change status; every change is appended to the activity log.

### Step 6 — Dashboard analytics
- `controllers/dashboardController.js` runs a MongoDB `$facet` aggregation (counts by status/priority, average resolution hours) **in parallel** with the recent-tickets query.

### Step 7 — Production serving
- `app.js` adds Helmet, CORS, JSON size limits and a central error handler, and serves the built React app. Hashed `/assets` are cached for a year; `index.html` is always revalidated.

### Step 8 — React client
- `context/AuthContext.jsx` keeps the token in sessionStorage, restores the session via `/api/auth/me` and signs out automatically on any 401.
- `services/api.js` is a single fetch wrapper; `hooks/useApiData.js` loads data, cancels stale requests and keeps old results visible while refreshing.
- Pages: sign in/register, dashboard (metric cards, donut and bar charts), tickets list, new ticket, ticket detail (edit, workflow actions, activity timeline, delete dialog). Pages are lazy-loaded.

### Step 9 — Testing
- `server/tests/api.test.js`: Supertest integration tests against a real temporary MongoDB (registration, login, JWT edge cases, ownership, admin rules, search, analytics, errors).
- `client/src/**/*.test.js(x)`: Vitest + Testing Library for the ticket form and formatting helpers.
- `docs/browser_smoke.py`: Playwright end-to-end check on desktop and mobile.

### Step 10 — Bug fixes and UX upgrade
- Fixed "token generated but not valid": `server/.env` still had the placeholder secret; a random secret was generated and JWT handling hardened (see Troubleshooting).
- Fixed the test suite on Windows (mongod rejects `--nounixsocket` there).
- Fixed a crash when a requester name is empty.
- Added the UX improvements listed under Features.

### Step 11 — Ticket collaboration
- New `Comment` model (separate collection, indexed by ticket and time) and endpoints to list, add and delete comments. Access reuses the ticket ownership scope; the comment counter is updated atomically so comments never conflict with concurrent ticket edits.
- `Ticket.assignedTo` (agent = admin account) with validation, activity entries, `assignee` list filters and an admin-only agent directory.
- UI: `Comments.jsx` thread with composer, Support labels, delete dialog and closed-ticket lock; assignee selector and *Assign to me* on the ticket page; comment counts and agents in the list; an unassigned-queue callout on the dashboard.

### Step 12 — Hardening and test expansion
- Added `collaboration.test.js` and `robustness.test.js`: concurrency, malformed input, exact limits, status transitions and a simulated database outage.
- Fixed: generic 500s during database outages (now a clear 503 from a readiness guard), rate limiting behind a proxy (`trust proxy`), and the dashboard not loading assignees.

### Step 13 — Deployment readiness
- `render.yaml` Blueprint, `TRUST_PROXY` setting, health-check-based deploys and a production-mode rehearsal. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

### Step 14 — Version control
- Committed with Git and published to GitHub using GitHub Desktop (see below).

## Troubleshooting

| Problem | Fix |
| --- | --- |
| `Startup failed: JWT_SECRET must be a unique secret…` | Generate one: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` and put it in `server/.env`. |
| Login works but every request says *Session is invalid* | The server's `JWT_SECRET` changed (or two servers use different secrets). Restart the server after editing `.env`, then sign in again. In development the server logs the exact reason, e.g. `JWT rejected (JsonWebTokenError): invalid signature`. Also make sure no system-wide `JWT_SECRET` environment variable overrides `.env`. |
| `MongooseServerSelectionError` / health shows `disconnected` | Start MongoDB (service, `mongod --dbpath <folder>`, or Atlas) and check `MONGODB_URI`. |
| Tests fail with *Instance closed unexpectedly with code "2"* | mongod rejected a startup flag; pull the latest tests (Windows-safe) or set `TEST_MONGODB_URI` to a running MongoDB. |
| Port 5000 or 5173 already in use | Stop the other process or set `PORT` in `server/.env`. |
| Changes not visible on http://localhost:5000 | That URL serves the built app: run `npm run build` and restart `npm start`, or use `npm run dev` (http://localhost:5173). |

## Live deployment (Render + MongoDB Atlas)

**Live demo URL: not yet deployed.** Deploying needs your Render and Atlas accounts; follow [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md), then replace this line with the URL.

Summary:

1. **Atlas:** create a free M0 cluster, a database user and network access, and copy the `mongodb+srv://…/resolvehub` connection string.
2. **Render:** **New → Blueprint** → select this repository. `render.yaml` configures the build (`npm ci --include=dev && npm run build`), start (`npm start`), health check (`/api/health`), `NODE_ENV=production`, `TRUST_PROXY=1` and a generated `JWT_SECRET`. Paste `MONGODB_URI` when prompted; secrets never go into Git.
3. **Demo data:** run `npm run seed` locally with `MONGODB_URI` pointing at Atlas. Production refuses to seed.
4. **Verify:** `/api/health` returns `connected`. Create a ticket, restart the service, and check that the ticket is still there.
5. **Demo credentials:** publish only the requester (demo) account. Keep the admin password private.

## Publishing to GitHub with GitHub Desktop

1. Install [GitHub Desktop](https://desktop.github.com/) and sign in (**File → Options → Accounts**).
2. **File → Add local repository…** → choose the `ResolveHub` folder (already a Git repository with commits).
3. Click **Publish repository**, enter the name `ResolveHub`, choose whether to keep it private, and confirm.
4. After later changes: review them in the **Changes** tab, write a summary, click **Commit to main**, then **Push origin**.
5. Never commit `server/.env` — it is excluded by `.gitignore`; only `server/.env.example` is shared.

To clone on another machine: **File → Clone repository**, then follow [Setup](#setup-windows--macos--linux).

## Main user journeys

**Requester:** Register → sign in → create ticket → view dashboard/list → search and filter → edit own ticket → view activity → delete own ticket if no longer needed.

**Administrator:** Sign in using provisioned admin → review the unassigned queue on the dashboard → open a ticket → *Assign to me* → reply in the conversation → use the workflow buttons (Start work → Resolve → Close) → verify dashboard statistics and activity.

**Requester ↔ support conversation:** the requester sees who is handling the ticket, reads the agent's reply (labelled *Support*) and answers in the same thread (Ctrl + Enter to send).

## REST API

All ticket and dashboard routes require `Authorization: Bearer <token>`. Protected routes return HTTP 401 for invalid/expired sessions, 503 while the database is unreachable, 403 when the role is insufficient, and 404 for inaccessible or missing tickets. Responds 400 for invalid input, 409 for duplicate email or conflicting updates, and 429 for auth rate limiting.

| Method | Path | Description |
| --- | --- | --- |
| GET | /api/health | Check DB connectivity (200/503) |
| POST | /api/auth/register | Create regular user (201) |
| POST | /api/auth/login | Authenticate (200) |
| GET | /api/auth/me | Current profile |
| GET | /api/tickets | List, search, filter, paginate |
| POST | /api/tickets | Create ticket (201) |
| GET | /api/tickets/:id | Ticket details including activity |
| PATCH | /api/tickets/:id | Update allowed fields |
| DELETE | /api/tickets/:id | Delete ticket (204) |
| GET | /api/tickets/:id/activity | Activity timeline |
| GET | /api/tickets/:id/comments | Conversation, oldest first |
| POST | /api/tickets/:id/comments | Add a comment `{ "body": "…" }` (1–2,000 chars; 409 when the ticket is Closed) (201) |
| DELETE | /api/tickets/:id/comments/:commentId | Delete own comment; admins may delete any (204) |
| GET | /api/users/agents | Support agents for assignment (admin only) |
| GET | /api/dashboard/stats | Counts, resolution metrics and assignment queue |

Example request body (POST /api/tickets):

```json
{
  "title": "Wi-Fi keeps disconnecting",
  "description": "The lab network drops every five minutes.",
  "category": "Technical",
  "priority": "High"
}
```

List options: `q`, `status`, `priority`, `category`, `assignee` (`me`, `unassigned` or an agent ID), `page` (default 1), `limit` (default 10, maximum 50). Assign or unassign with `PATCH /api/tickets/:id` and `{ "assignedTo": "<agentId>" | null }` (admin only; the target must be an admin/agent account). Search input is treated as a literal, not a regular expression. Status changes are admin-only and are allowed between any defined states.

Status counts are scoped to the authenticated user (all for admins). Resolution rate = (Resolved + Closed) ÷ Total × 100, rounded to nearest integer; zero if there are no tickets. Average resolution time is averaged over currently Resolved/Closed tickets with a resolution timestamp; reopening resets that timestamp. A completed ticket changing from Resolved to Closed retains its original completion timestamp.

## Testing

```bash
npm test
npm run build
```

The integration suite launches a real temporary MongoDB process. The first run may download its binary. If that fails, use an available test MongoDB server with TEST_MONGODB_URI; the suite generates and drops a unique test-only database. Do not point this at a server where test database creation is prohibited.

**Actual results** (Windows 11, Node.js 22.14, MongoDB 7.0.24, latest run):

| Suite | Result |
| --- | --- |
| Server: `api.test.js` (auth, JWT edge cases, CRUD, ownership, analytics) | 13/13 passed |
| Server: `collaboration.test.js` (comments, assignment, agents, dashboard queue, cascade delete) | 9/9 passed |
| Server: `robustness.test.js` (concurrency, malformed requests, input limits, status transitions, DB outage) | 7/7 passed |
| Client: Vitest (ticket form, comments thread, helpers) | 10/10 passed |
| `npm run build`, `npm run format:check` | passed |
| Browser (Playwright): smoke test, 10 UX checks, 8 collaboration checks, desktop + mobile | all passed, 0 page errors |
| Production rehearsal (`NODE_ENV=production`, `TRUST_PROXY=1`) | smoke passed; HSTS/CSP present; per-IP rate limit verified |

Bugs found and fixed while testing are listed in [testing details](docs/TESTING.md).

Optional browser test (needs Python 3):

```bash
python -m pip install playwright
python -m playwright install chromium
npm run build
npm start                     # in a second terminal, against a freshly seeded test database
python docs/browser_smoke.py  # set ADMIN_/DEMO_ EMAIL and PASSWORD env vars first
```

## Screenshots and demonstration

The screenshots below were captured from the actual running React/Express application connected to a temporary real MongoDB database containing fictional seed data. See the [demo walkthrough](docs/DEMO.md).

### Dashboard

![Dashboard with seeded ticket analytics](docs/screenshots/02-dashboard.png)

### Ticket management

![Ticket management list](docs/screenshots/03-tickets.png)

### Conversation and assignment

![Ticket conversation with assigned agent](docs/screenshots/08-conversation-assignment.png)

### Admin workflow actions

![Ticket detail with one-click workflow actions](docs/screenshots/06-admin-quick-actions.png)

Additional screenshots: [Login](docs/screenshots/01-login.png) · [Ticket detail and activity](docs/screenshots/04-ticket-detail.png) · [Delete dialog](docs/screenshots/07-delete-dialog.png) · [Mobile dashboard](docs/screenshots/05-mobile-dashboard.png) · [Mobile conversation](docs/screenshots/09-mobile-conversation.png).

## AI development experience — Code0

The application was initially implemented with ChatGPT assistance. Later bug fixes, the UX upgrade, the collaboration features and the test expansion were made with Claude Code (an AI coding agent) and verified with the tests above.

**Code0 status: not yet completed.** The Code0 extension (`frigga.code0` v2.3.4) is installed in VS Code, but no Code0 session has been carried out or recorded. Claude Code cannot operate the Code0 chat panel, so these activities must be done by the developer. Five activities targeting the current code are prepared in [docs/CODE0_USAGE.md](docs/CODE0_USAGE.md):

1. Code review: authorization of the comment and assignment endpoints.
2. Debugging: API behaviour during a MongoDB outage.
3. Refactoring: the ticket detail page.
4. Testing: additional concurrency and input-limit cases.
5. Code review: accessibility of the comments thread.

Install [Code0 (frigga.code0)](https://marketplace.visualstudio.com/items?itemName=frigga.code0) in VS Code, open this project and follow [docs/CODE0_USAGE.md](docs/CODE0_USAGE.md). Record the actual suggestions, independently verify them, and update this section with the verified outcomes before submitting. Do not claim this requirement is fulfilled until it is actually completed.

## Known limitations

- No email or real-time notifications (new comments appear when the ticket is opened or refreshed), attachments, comment editing, password reset or refresh-token flow.
- Support agents are admin accounts; there is no separate agent role with restricted permissions.
- The eight-hour JWT is stored in sessionStorage (per-tab session); logout removes it locally but does not revoke a copied token at the server. Use HTTPS in deployment. A production design could add revocation and secure HttpOnly cookies with appropriate CSRF protections.
- Admin provisioning is a local trusted operation, not a public UI. Seed data is intended only for development.
- Search uses a literal case-insensitive regex; suitable for a small collection but a search index is preferable at scale. Embedded history can grow; larger deployments should cap/archive it.
- Ticket deletion is permanent; the corresponding history is removed too. No immutable audit archive or soft deletion.
- No live deployment or external Atlas connection verified here; tests used temporary real MongoDB. The dashboard loads on navigation or manual refresh; it does not push live updates through WebSockets.

## Interview preparation

See [technical explanation notes](docs/EXPLAIN_IMPLEMENTATION.md) for the request flow, data model, security decisions, and analytics.

## Submission

Publish a public repository only after validating the local setup and documenting actual Code0 usage. See [submission checklist](docs/SUBMISSION.md).
