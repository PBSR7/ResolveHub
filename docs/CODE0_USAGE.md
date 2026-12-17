# Code0 development activity record

**Status: pending actual use in VS Code.** Code0 (`frigga.code0` v2.3.4) is installed in VS Code on the development machine, but no Code0 session has been recorded yet. The application was built with ChatGPT and later improved with Claude Code (an AI coding agent), which **cannot operate the Code0 chat panel**. The activities below therefore have to be carried out by the developer. Code0 is a distinct extension and its usage must be genuine. No Code0 suggestions, screenshots or outcomes are fabricated in this record.

## Setup

1. Open ResolveHub in VS Code.
2. Confirm the Code0 extension is installed (Extensions view → search “Code0”), or install it from the VS Code Marketplace: https://marketplace.visualstudio.com/items?itemName=frigga.code0 (extension ID: frigga.code0).
3. Complete its onboarding if prompted. Do not paste JWT secrets, database credentials, passwords or .env contents into an AI tool.
4. Select/open each target file listed below and use Code0 to ask the suggested question. Consider suggestions critically. Make a specific change only if it improves the project; recording a reviewed suggestion and reason for rejecting it is also useful.
5. Run the checks, capture the relevant Code0 interaction (hide sensitive data), and fill in the actual outcome. Commit each verified change separately.

| # | Activity type and suggested prompt | How to independently verify |
| --- | --- | --- |
| 1 | **Code review: collaboration authorization.** Open `server/src/controllers/ticketController.js` (`addComment`, `removeComment`, `update` → `assignedTo`) and `server/src/middleware/auth.js`. Ask Code0: “Review the comment and assignment endpoints for authorization gaps (IDOR, privilege escalation, deleting other users' comments, assigning to non-agents). Propose a fix or a regression test for anything you find.” | Run `node --test tests/collaboration.test.js` from `server/`. Try the suggested attack manually with a second account (expect 403/404). Record whether Code0 found a real gap or confirmed the existing checks. |
| 2 | **Debugging: database outage.** Open `server/src/app.js` and `server/tests/robustness.test.js`. Stop MongoDB while the API runs, then ask: “Requests fail while MongoDB is down. Explain how Mongoose buffering and the readyState guard behave and whether the 503 handling is correct.” | Stop mongod, `curl http://localhost:5000/api/health` (expect 503) and an authenticated `/api/tickets` (expect fast 503), restart mongod, and repeat (expect 200). Run the `database outage` test. |
| 3 | **Refactoring: ticket detail page.** Open `client/src/pages/TicketDetail.jsx`. Ask: “This component handles loading, editing, workflow actions, assignment and deletion. Suggest one behaviour-preserving refactor that reduces its size or duplicated busy/error handling.” | Apply only a change you understand. Run `npm run test -w client`, `npm run build` and the browser smoke test (`docs/browser_smoke.py`); all must still pass. |
| 4 | **Testing: concurrency and limits.** Open `server/tests/robustness.test.js` and `server/src/models/Ticket.js`. Ask: “What concurrent-update or input-limit cases are still untested? Write one additional test.” | Make the test fail first (for example, temporarily remove a validation rule), confirm it fails, restore the code, and confirm `npm test` passes. |
| 5 | **Code review: comments UI accessibility.** Open `client/src/components/Comments.jsx` and `Comments.test.jsx`. Ask: “Review keyboard support, labels, focus handling and error announcements in this comment thread. Suggest one concrete improvement and a test.” | Use the UI with the keyboard only (Tab, Ctrl+Enter, Escape in the delete dialog). Run `npm run test -w client`. |

## Actual records (fill in after doing the activities)

Repeat the following block for 3–5 completed activities:

### Activity [number] — [specific title]
- Date:
- Files/context provided to Code0:
- Exact prompt or task:
- Code0 suggestion (summarize accurately):
- My decision / what I changed and why:
- Independent verification (commands, expected and actual result):
- Outcome:
- Commit SHA (if applicable):
- Evidence screenshot (optional, no secrets):

Update README's AI development experience section to summarize the completed activities and link this record. Do not include evidence you did not collect or state that unfinished activities were completed.
