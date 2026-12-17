# Demonstration walkthrough (approximately 2 minutes)

Prerequisites: run npm ci, configure server/.env, run npm run seed, then npm run dev. Use the admin and demo credentials you set in server/.env. Never show real credentials on screen.

1. Sign in as the seeded admin. Show the dashboard and explain how counts come from the MongoDB aggregation. Open the tickets list.
2. Search for "VPN", clear search, filter by High priority.
3. Create a new ticket. First show a validation error, then enter a valid title and description.
4. Edit the ticket. Change its status to Resolved as admin; show the activity history.
5. Return to Overview. Show the updated resolution counts and percentage.
6. Open the test ticket, delete it after confirmation, then sign out.
7. Sign in as the regular demo user. Show that the user can only access their own tickets and cannot edit status.

Capture a screen recording or screenshots of the workflow. Any public demonstration should use fictional sample data and development-only credentials. Do not publish JWTs, passwords, private data, or database strings.
