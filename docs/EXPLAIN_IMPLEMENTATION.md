# Explain ResolveHub during evaluation

## 60-second introduction

ResolveHub addresses the problem of scattered support requests. Users create tickets and track them in a single workspace. Administrators see all tickets and update their status. I used React and Vite for the interface, Express on Node for REST APIs, and MongoDB with Mongoose for persistence. Registration hashes passwords using bcrypt, and login issues a JWT. Every protected request goes through authentication and ownership checks before a controller accesses the database. The dashboard aggregates ticket counts and resolution metrics in MongoDB. I verified the API with integration tests against a real temporary MongoDB instance and tested the React form and browser workflows. I can explain the design decisions and limitations.

## Request flow: create a ticket

1. React TicketForm manages title, description, priority and category as component state and checks lengths.
2. NewTicket calls AuthContext.api; the centralized Fetch wrapper sends JSON and the JWT.
3. Express authentication verifies the token's algorithm, issuer and expiry and loads the latest user record.
4. The ticket controller validates the body with Zod, sets owner and initial status on the server, and creates an embedded activity entry.
5. Mongoose inserts the ticket into MongoDB and returns the created document. Express responds 201.
6. React navigates to the new detail page and fetches the stored ticket.

## Why these architectural choices?

- **MERN** keeps the same language across frontend and backend and fits JSON-like ticket documents.
- **Mongoose** enforces schema constraints, references users, validates models and supports indexing and optimistic concurrency.
- **Zod** rejects malformed API requests and unknown fields before reaching the database; this prevents arbitrary client-controlled owner or role changes.
- **JWT + bcrypt**: JWT proves an authenticated session; bcrypt's slow salted hashing protects stored passwords. JWT is signed, not encrypted. Do not store secrets inside a token.
- **Role checks**: frontend controls improve UX, but the backend independently enforces role and owner scoping. A requester cannot change ticket status even by calling the API directly.
- **Embedded activity**: ticket changes and their activity can be saved in one document. At scale, activities could become a separate collection.
- **Pagination**: the list response limits results and returns count and page metadata; filtering occurs in MongoDB.
- **Dashboard aggregation**: group documents by status/priority. Completion rate uses completed / total, with zero handling. Average time uses resolvedAt minus createdAt in hours.
- **Central errors**: expected 400/401/403/404/409 responses are JSON; unexpected server errors do not expose internal details to the client.

## What I'd improve for production

Add secure token revocation or cookie-based sessions, stronger multi-instance rate limiting, email verification/password recovery, advanced search indexing, soft deletion and separate immutable activity storage, notification delivery, agent assignment, and monitoring. Dashboard data refreshes on request and is not a WebSocket feed. Test the final hosted configuration with MongoDB Atlas before claiming deployment.

## Code0 discussion

Describe only the actual activities you completed with Code0. Explain the suggestion, what you accepted or rejected, what test verified it and why. Do not claim that initial ChatGPT assistance was Code0 usage.
