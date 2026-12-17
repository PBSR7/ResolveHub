# Code0 development activity record

**Status: pending actual use in VS Code.** The initial implementation was created with ChatGPT. Code0 is a distinct extension and its usage must be genuine. No Code0 suggestions, screenshots or outcomes are fabricated in this record.

## Setup

1. Open ResolveHub in VS Code.
2. Install the Code0 extension from the VS Code Marketplace: https://marketplace.visualstudio.com/items?itemName=frigga.code0 (extension ID: frigga.code0).
3. Complete its onboarding if prompted. Do not paste JWT secrets, database credentials, passwords or .env contents into an AI tool.
4. Select/open each target file listed below and use Code0 to ask the suggested question. Consider suggestions critically. Make a specific change only if it improves the project; recording a reviewed suggestion and reason for rejecting it is also useful.
5. Run the checks, capture the relevant Code0 interaction (hide sensitive data), and fill in the actual outcome. Commit each verified change separately.

| # | Development task and suggested prompt | How to independently verify |
| --- | --- | --- |
| 1 | **Schema review.** Open server/src/models/User.js, Ticket.js and utils/validation.js. Ask Code0: “Explain the schema constraints, indexes and activity subdocuments. Identify one edge case and suggest a minimal improvement.” | Check schema behavior with invalid fields and duplicate email tests. Confirm MongoDB actually stores an activity entry using the detail API/test. |
| 2 | **Authorization review.** Open middleware/auth.js, controllers/ticketController.js and authController.js. Ask: “Trace JWT verification, ownership scope and status admin enforcement. Find possible privilege escalation and propose a regression test.” | Run npm test, try missing and expired tokens, other-user ticket access and registration containing role: admin. Verify failures have expected codes. |
| 3 | **Frontend form review.** Open client/src/components/TicketForm.jsx and TicketForm.test.jsx. Ask: “Review form validation and accessibility. Suggest a focused change or test for errors, labels and submit state.” | npm run test -w client; use the UI to submit an invalid and valid form; confirm API failure is reported and fields retain values. |
| 4 | **Analytics and list review.** Open dashboardController.js, ticketController.js and Dashboard.jsx. Ask: “Check resolution rate, reopening, literal search escaping and pagination for edge cases. Propose an improvement and test.” | Evaluate 0 tickets, resolved/closed count, reopening and bracket-containing search. Compare UI counts to API response; run npm test. |
| 5 | **Testing and refactoring.** Open server/tests/api.test.js and client tests. Ask: “Identify a meaningful uncovered workflow or unnecessary coupling; propose one independent test or small maintainability improvement.” | Run the new test alone, confirm it detects the intended error if relevant, then run npm test and npm run build. |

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
