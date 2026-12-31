# Engineering notes

## GitHub Pages

The Pages build uses `npm run pages` to publish the same UI and artwork with an isolated browser demo. During bundling, esbuild replaces `transport.js` with `pages.js`. The demo uses fictional data from `sample.json`, with dates shifted to the current visit. Browser storage is shared across the four sample roles on the same device. This build only simulates the workshop. It never collects a login password or calls the Spring backend. To clear the sample data, use **Switch demo role → Reset demo → Restore sample data**.

## Spring Boot

The browser makes same-origin JSON requests to Spring Boot. Flyway migrates a new schema automatically. The React shell refreshes visible dashboards every 15 seconds, with an immediate read after changes. It keeps photos out of the JSON view and loads each through an account-scoped endpoint.

| Source | Responsibility |
| --- | --- |
| src/main/java/bd/autocare/AutoCare.java | Boot entry point, Spring Security, shop clock, pricing rules |
| Setup.java | Local fixture data and first-time production admin bootstrap |
| Api.java | HTTP routes, CSRF token, account sessions, access checks, error responses |
| Workshop.java | SQL queries, scheduling, transactions, estimates, stock and visit state changes |
| Images.java | Size checks and JPEG re-encoding |
| src/main/resources/db/migration | Database definitions and starter service menu |
| frontend/src/app.jsx and base.jsx | App session, navigation, common UI |
| frontend/src/booking.jsx and customer.jsx | Planner, customer views, service passes and garage |
| frontend/src/job.jsx and staff.jsx | Work orders, team tools, reports and payments |
| frontend/src/assistant.js | Local TF-IDF language matching, safety checks and conversation logic |
| frontend/src/advisor.jsx | Chat, editable notes, booking and workshop handoff |
| frontend/src/invoice.js and calendar.js | Browser-generated PDF and calendar exports |
| frontend/src/design.css | Layout, themes and responsive rules |

## Core workflow

Requested → Inspection → Estimate → Approved → Repair → Quality → Ready → Closed

The customer may move a requested arrival. A manager or admin accepts a booking by assigning a mechanic. Estimates can return to inspection. Customers and leads may cancel up to and including the estimate stage. Quality review can return a visit to Repair. Only the assigned mechanic performs repair actions. The owner approves the current estimate and records a simulated payment when ready. An invoice reflects approved labour, discounted before adding parts. Parts use snapshot prices. Profit here means payments less parts cost on paid jobs and recorded expenses, including salary entries.

The workshop admits two arrivals per slot and three open requests per vehicle. A slot represents intake, not a full-duration mechanic reservation. The database transaction holds a shared workshop row lock while updating slots or stock. The version on each job prevents accidentally approving an outdated estimate. An insufficient quantity rolls the transaction back. Routine service closes with a sample reminder set six months or 5,000 km ahead. Owners can change these values in My garage. The app flags reminders within 14 days or 500 km.

## Data relationships

- accounts own vehicles, issue support tickets and generate activity events. Staff also have shifts and optional salary records in ledger.
- Each job links a vehicle to one service and an optional assigned mechanic. parts maps jobs to stock with quantities, costs and selling prices. Each job has at most one photo per stage. A newer photo of the same stage replaces the previous one.
- The admin sees the most recent 500 events. Other roles see scoped job events. Staff attendance shows the latest 300 rows. Sign-in attempts use a process-local rate limiter. The app does not send emails or SMS.
- QR links store a visit or vehicle identifier. The server still scopes the data to the logged-in user. No password or access token is embedded. The demo shortcut is available only on the local demo profile.
- All prices in V1 are examples. V2 adds vehicle advice, assignments, reply attribution, an optional suggested service and a read flag to tickets. Keep both migrations intact. Add future changes in V3 or later.

## How AutoCare AI works

The browser normalizes a question and scores curated examples by cosine similarity over weighted word and character-trigram features. Phrase matches, the last turn and selected follow-ups refine this score. The reply comes from the selected topic in the user’s language. Prices and times come from the current service menu. Extend samples and replies in assistant.js and add a test case for each new intent. Service IDs correspond to V1. Add new services consistently in the database, server validation, price menu, icon mapping and tests.

The decision order prioritizes hazard phrases, then contextual questions and service matches. A recognized hazard suppresses the suggestion and handoff until reset. The keyword list can miss risks or overreact. Never rely on it to decide if a vehicle can be driven. General references include the [AA guide to warning lights](https://www.theaa.com/breakdown-cover/advice/dashboard-warning-lights) and [USFA guidance on vehicle fires](https://www.usfa.fema.gov/prevention/vehicle-fires/).

The modal keeps up to 18 exchanges in memory. A user can edit the proposed note before submitting a booking or workshop request. A question creates a ticket with a vehicle type. A lead may answer it or assign it to a mechanic. Only the assigned mechanic, leads and the owner can see that question. A reply may include a service ID. The customer sees a banner until the reply is marked read. No booking is created by a reply.

## Verification

From frontend, run `npm ci` and `npm test` with Node 24. The tests exercise the three language forms, context changes, price lookup, unknown issues, unsupported work and warning persistence. Rebuild the bundle with `npm run build` after edits.

Run `mvn test` for automatic checks. These cover role boundaries, duplicate and full arrival slots, changing a requested arrival, estimate revision and stale approvals, stock shortages, pricing, quality rework, payment gating, maintenance updates, malformed photos, anonymous access, CSRF, dashboard visibility, mechanic assignments, ticket ownership and reply permissions.

For a UI smoke test, start with fresh demo data and follow START-HERE-BN.txt. Try Battery check with DRIVE10 and two Air filters at 850 each. With 600 in labour, the approved total should be 2,240 BDT. Check the downloaded PDF, then compare the Admin report. A manual production smoke test needs its own empty MySQL database and an HTTPS origin. Check registration, temporary staff password change, demo shortcut denial and a complete approved visit before sharing a deployment.
