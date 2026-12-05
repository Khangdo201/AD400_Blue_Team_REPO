# CareerCompare

React + Vite front end, tested with Vitest and React Testing Library.

## Scripts

- `npm run dev` – start the dev server
- `npm test` – run Vitest in watch mode (TDD loop)
- `npm run test:run` – run the test suite once
- `npm run lint` – oxlint
- `npm run build` – production build

## Structure

- `src/theme/theme.js` – color tokens (mirrored as CSS variables in `src/index.css`)
- `src/components/` – `NavBar`, `Hero`, `StepCard` (each with a `*.test.jsx`)
- `src/pages/Dashboard.jsx` – dashboard page composing the components

## Database

Neon schema changes are tracked in `db/migrations/`. The API in `api/`
verifies Neon Auth JWTs and scopes every database operation to the verified
user. It does not expose the database through the Neon Data API or rely on
row-level security; only trusted server code should connect to the database.
Never expose or commit a database connection string or Neon API key.

The `user_priorities` table stores one set of percentage weights per user for
salary, bonus, equity, benefits, work-life balance, culture, and career growth.
Weights must each be between 0 and 100 and total exactly 100. Up to three
distinct factors can be marked using `top_priority_1`, `top_priority_2`, and
`top_priority_3`; these slots do not imply a ranking. Comparison results are
not stored.

### API overview

The development Function base URL is
`https://br-still-flower-beta24fh-offers.compute.c-9.us-east-2.aws.neon.tech`
on the `reid-db-init-full` Neon branch. Its browser allowlist currently permits
`http://localhost:5173`. All application endpoints require a JWT issued by
that branch's Neon Auth in `Authorization: Bearer <token>`; with the default
Neon Auth client, obtain it from `authClient.token()` and use `data.token`.
Send JSON bodies with `Content-Type: application/json`. The server derives
ownership from the verified token; clients cannot provide a user ID.

| Method and path | Behavior | Success |
| --- | --- | --- |
| `GET /offers?limit=50&offset=0` | List the caller's offers | `200`, array of offer objects |
| `POST /offers` | Create an offer | `201`, created offer |
| `GET /offers/:id` | Retrieve an owned offer | `200`, offer object |
| `PATCH /offers/:id` | Partially update an owned offer | `200`, updated offer |
| `DELETE /offers/:id` | Delete an owned offer | `204`, no body |
| `GET /priorities` | Retrieve the caller's priorities | `200`, priorities object |
| `PUT /priorities` | Create or replace the caller's priorities | `200`, priorities object |
| `GET /comparisons?offerId=<id>&offerId=<id>` | Compare two owned offers | `200`, object containing an `offers` array |

Offer IDs are UUIDs. The list is ordered by creation time descending, then ID
descending; `limit` defaults to 50 and must be an integer from 1 to 100, while
`offset` defaults to 0 and must be an integer from 0 to 2,147,483,647. The
list response is an array, without pagination metadata.

### Offers

`POST /offers` requires `companyName`, `jobTitle`, and `salary`. `PATCH` takes
a nonempty object containing only fields to change. Optional fields may be
omitted or set to `null`; PATCH leaves omitted fields unchanged. Unknown fields,
including `id`, timestamps, or owner identifiers, are rejected.

| Field | Type and meaning |
| --- | --- |
| `companyName`, `jobTitle` | Required nonblank strings, trimmed on save |
| `salary` | Required positive annual base salary in dollars |
| `signingBonus` | Nonnegative one-time signing bonus in dollars |
| `firstYearEquity` | Nonnegative first-year equity value in dollars |
| `annualBonus` | Nonnegative annual bonus in dollars |
| `annualBonusPercent` | Nonnegative annual bonus as a percentage of salary, up to 99,999.99 |
| `annualBonusDetails` | Text describing annual bonus conditions or targets |
| `equityType`, `equityDetails` | Text describing equity type and terms |
| `equityQuantity` | Nonnegative integer number of shares or options |
| `equityGrantValue` | Nonnegative grant value in dollars |
| `equityVestingMonths`, `equityCliffMonths` | Nonnegative integer durations in months |
| `ptoDays`, `sickLeaveDays` | Nonnegative integer day counts |
| `ptoUnlimited` | Boolean: true for unlimited, false for not unlimited, null for unspecified |
| `ptoDetails` | Text describing PTO conditions |
| `employerMatch` | Nonnegative 401(k) employer match percentage, up to 100 |
| `employerMatchDetails` | Text describing the 401(k) match formula |
| `workArrangement` | `Remote`, `Hybrid`, or `On-site` |
| `workArrangementDetails`, `healthcareDetails`, `workLifeBalanceDetails`, `learningOpportunities` | Descriptive text |

All strings are limited to 10,000 characters, integer values to 2,147,483,647,
and dollar values to 9,999,999,999.99. Dollar and percentage values allow at
most two decimal places. Annual bonus amount and percentage are independent;
the API does not calculate one from the other. If `ptoUnlimited` is true,
`ptoDays` must be null; when updating, send both fields together as needed.

Example create request:

```json
{
  "companyName": "Example Co",
  "jobTitle": "Engineer",
  "salary": 120000,
  "annualBonusPercent": 10,
  "equityType": "RSU",
  "equityGrantValue": 40000,
  "equityVestingMonths": 48,
  "ptoUnlimited": true,
  "healthcareDetails": "Medical and dental",
  "workArrangement": "Hybrid",
  "workArrangementDetails": "Two days in office"
}
```

An offer response contains every field in the table above, plus read-only
`id`, `createdAt`, and `updatedAt`. Unspecified optional fields are `null`.
For example:

```json
{
  "id": "a4d074b3-2b64-4b79-9f4f-0df96f98634a",
  "companyName": "Example Co",
  "jobTitle": "Engineer",
  "salary": 120000,
  "signingBonus": null,
  "firstYearEquity": null,
  "ptoDays": null,
  "sickLeaveDays": null,
  "employerMatch": null,
  "workArrangement": "Hybrid",
  "learningOpportunities": null,
  "annualBonus": null,
  "annualBonusPercent": 10,
  "annualBonusDetails": null,
  "equityType": "RSU",
  "equityQuantity": null,
  "equityGrantValue": 40000,
  "equityVestingMonths": 48,
  "equityCliffMonths": null,
  "equityDetails": null,
  "ptoUnlimited": true,
  "ptoDetails": null,
  "employerMatchDetails": null,
  "healthcareDetails": "Medical and dental",
  "workArrangementDetails": "Two days in office",
  "workLifeBalanceDetails": null,
  "createdAt": "2026-01-01T00:00:00.000Z",
  "updatedAt": "2026-01-01T00:00:00.000Z"
}
```

### Priorities

`GET /priorities` returns `404` with `{"error":"Not found"}` if no priorities
have been saved. `PUT /priorities` accepts a complete replacement:

```json
{
  "weights": {
    "salary": 25.5,
    "bonus": 10,
    "equity": 10,
    "benefits": 15,
    "workLifeBalance": 15,
    "culture": 10,
    "careerGrowth": 14.5
  },
  "topPriorities": ["salary", "workLifeBalance"]
}
```

All seven weights are required JSON numbers from 0 to 100, with at most two
decimal places, and must total exactly 100. `topPriorities` is required and
contains zero to three distinct keys from `weights`; the order is not a
ranking. Both endpoints return the same fields plus `createdAt` and
`updatedAt` timestamps.

### Comparisons

`GET /comparisons` requires exactly two distinct UUIDs in repeated `offerId`
parameters. It returns `{"offers":[offer1,offer2]}` in the requested order,
using the same offer shape as `GET /offers/:id`. It returns `404` if either
offer is missing or belongs to another user. The API does not calculate
highlights or scores, store comparison results, or generate PDFs. Priorities
remain available separately through `GET /priorities`.

### Errors and browser access

Errors are JSON objects such as `{"error":"Invalid offer"}`. Responses include:

- `400` for invalid IDs, pagination, JSON, offer fields, or priorities.
- `401` for missing or invalid authentication; `403` for a disallowed origin.
- `404` for an unknown route, missing priorities, or an offer not owned by
  the caller.
- `405` for an unsupported method and `413` when a JSON request body exceeds
  32,768 UTF-16 code units.
- `500` for an internal request failure and `503` when token verification is
  unavailable.

Allowed-origin browser preflight `OPTIONS` requests return `204` without a
token. CORS is not an authentication boundary. Responses use
`Cache-Control: no-store`. The current React frontend is not yet connected to
this API or Neon Auth.

### Testing and deployment

Install and test the API independently with `npm ci --prefix api` and
`npm test --prefix api`. The migration integration test is skipped unless
`MIGRATION_TEST_DATABASE_URL` points to a direct connection to an isolated
test database without either application table. It applies all migrations and
tests them inside a transaction that rolls back.
The priority API database integration test requires `PRIORITIES_TEST_DATABASE_URL`
to point to an isolated database with both migrations applied; its test writes
are also rolled back.
The comparison integration test requires `COMPARISON_TEST_DATABASE_URL` to
point to an isolated database with migrations 0001 and 0002 applied but not
0003. It applies 0003 and tests the API inside a rolled-back transaction.
Use a direct connection and do not run the migration test against a shared
database: schema changes can lock the offers table while the test runs.

Apply migrations in filename order, once per database, using a direct
connection and a transaction before deploying API code that depends on them;
for example, on a fresh database with `psql`:

```sh
psql "$DATABASE_URL_UNPOOLED" -v ON_ERROR_STOP=1 --single-transaction \
  -f db/migrations/0001_create_offers.sql
psql "$DATABASE_URL_UNPOOLED" -v ON_ERROR_STOP=1 --single-transaction \
  -f db/migrations/0002_create_user_priorities.sql
psql "$DATABASE_URL_UNPOOLED" -v ON_ERROR_STOP=1 --single-transaction \
  -f db/migrations/0003_add_offer_comparison_details.sql
```

Deploy to a specific Neon branch with Auth enabled:

```sh
neon functions deploy offers --project-id <project-id> --branch <branch-name> \
  --src api/index.js --env ALLOWED_ORIGINS=http://localhost:5173
```

Set `ALLOWED_ORIGINS` to a comma-separated list of exact frontend origins for
other deployments. The Function URL is public; CORS is not an authentication
boundary. Add rate limiting and review production settings before exposing the
API to real users. The current React frontend is not yet connected to this API
or Neon Auth.
