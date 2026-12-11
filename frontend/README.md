# SlotWise frontend

The SlotWise web app: a public booking page, customer self-service, and a workspace for owners
and staff. It runs on its own today. API calls are answered inside the browser by a mock server,
so you need no backend, database or Docker.

| Booking page                                        | Owner dashboard                                 |
| --------------------------------------------------- | ----------------------------------------------- |
| ![Choosing a time](../docs/screenshots/booking.png) | ![Dashboard](../docs/screenshots/dashboard.png) |

## Run it

You need Node 22.12 or newer.

```bash
nvm use          # reads ../.nvmrc
corepack enable  # provides pnpm
pnpm install
pnpm dev
```

Open <http://localhost:5173>. The demo salon is at `/b/cinnamon-salon`. The login page has
one-click demo accounts for the owner, staff and customer roles.

Data is kept in this browser's `localStorage`. To start over, run `localStorage.clear()` in the
browser console and reload.

**See live updates:** open the booking page in two tabs on the same day, book a time in one, and
watch it leave the other.

## Commands

| Command         | What it does                                                                       |
| --------------- | ---------------------------------------------------------------------------------- |
| `pnpm dev`      | Development server                                                                 |
| `pnpm check`    | Types, lint, formatting, unit tests and build                                      |
| `pnpm test`     | Unit and component tests (Vitest, Testing Library)                                 |
| `pnpm test:e2e` | Browser tests and axe accessibility scans (Playwright, uses your installed Chrome) |
| `pnpm build`    | Production build in `dist/`                                                        |

## How it fits together

```
src/
  api/         contract.ts (Zod schemas), HTTP client, endpoints, queries, live updates
  domain/      pure logic: time zones and slot calculation
  mocks/       the stand-in backend: handlers, rules, seed data
  features/    screens by area: booking, manage, calendar, team, services, dashboard
  components/  shared UI (shadcn/ui pattern on Radix)
  routes/      file-based routes (TanStack Router)
e2e/           Playwright tests
```

Only `api/` knows how data travels. Screens use the hooks in `api/queries.ts`.

### Moving to the real backend

1. Match the API to `src/api/contract.ts` and `src/api/endpoints.ts`. Errors are
   `application/problem+json` (RFC 9457), with the codes listed in the contract as `type`.
2. Set `VITE_API_BASE_URL` (see `.env.example`). The mock server is then never loaded.
3. In `src/api/live.ts`, replace the `BroadcastChannel` with an `EventSource`.
4. Replace the stored bearer token in `src/api/session.ts` with an httpOnly cookie.

### Decisions worth knowing

- **Time:** instants travel as UTC. Dates and opening hours belong to the business's time zone.
  Only `domain/time.ts` converts between them, and the slot tests cover daylight-saving changes.
- **Double booking:** the mock server checks and saves a booking under a Web Lock that spans all
  tabs, so one of two simultaneous requests wins and the other gets `409 slot-taken`. PostgreSQL's
  exclusion constraint takes over this job later.
- **Choices in the URL:** service, person and time are search parameters, so Back, refresh and
  shared links work.
- **Guests:** booking needs no account. The confirmation link carries a secret token that lets its
  holder move or cancel that one booking.

### Design

Deep pine is the main colour. It is calm enough for a clinic, warm enough for a salon, and green
already says "available". Apricot is the one accent, kept for time-sensitive signals: the current
time and a slot that was just taken. Staff colours passed a colour-blindness check in both themes,
and always appear with a name. All tokens are in `src/styles.css`.

## Not built yet

Real accounts and staff invites, email, and the AI assistant. They need the backend.
