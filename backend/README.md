# SlotWise backend

The Spring Boot API behind the SlotWise frontend. Java 25, Spring Boot 4.2, PostgreSQL and Flyway.

It implements every route in the frontend contract ([frontend/src/api/contract.ts](../frontend/src/api/contract.ts)), so the frontend works against it unchanged.

## Run it locally (no Docker)

You need JDK 25 and PostgreSQL 14 or newer (17 matches Neon). On a Mac with Homebrew:

```bash
brew install openjdk@25 postgresql@17
brew services start postgresql@17
createdb slotwise
export JAVA_HOME=$(brew --prefix openjdk@25)
DEMO_DATA=true ./mvnw spring-boot:run
```

Flyway creates the tables on start, and `DEMO_DATA=true` adds the demo salon with the three logins the frontend's login page offers. Check it with <http://localhost:8080/api/v1/health>.

To use it from the frontend, start the frontend with `VITE_API_BASE_URL=http://localhost:8080` (see [frontend/.env.example](../frontend/.env.example)).

## Configuration

| Variable | Default | Notes |
| --- | --- | --- |
| `DATABASE_URL` | unset | A `postgresql://user:pass@host/db` string, as Neon shows it. Wins over the three `DB_` variables |
| `DB_URL` | `jdbc:postgresql://localhost:5432/slotwise` | For Neon: `jdbc:postgresql://<host>/<db>?sslmode=require` |
| `DB_USERNAME` | your macOS user | |
| `DB_PASSWORD` | empty | |
| `DB_POOL_SIZE` | `5` | Most connections at once. Idle ones close after a minute so Neon can sleep |
| `PORT` | `8080` | Set by Render |
| `JWT_SECRET` | a local development value | **Set it anywhere but your laptop**: 32+ random characters |
| `CORS_ORIGINS` | `http://localhost:5173` | Frontend origins, comma separated. Patterns like `https://slotwise-*.vercel.app` work |
| `DEMO_DATA` | `false` | `true` adds the demo salon once |

## Deploy

Render builds [Dockerfile](Dockerfile) remotely; see [docs/deploy.md](../docs/deploy.md) for the free Neon, Render and Vercel setup.

## Tests

```bash
./mvnw verify
```

Integration tests run the whole app on a real PostgreSQL. In GitHub Actions that is a Postgres 17 from Testcontainers. On a laptop without Docker they use a local database instead, so create it once:

```bash
createdb slotwise_test
```

Every table is emptied before each test, so never point `TEST_DB_URL` at a database you care about.

## How it is built

A modular monolith. Each package is one module, and modules only use each other's public types:

| Package | Owns |
| --- | --- |
| `auth` | Users, sign-up, login, JWT security |
| `business` | The business, services, staff, working hours, time off |
| `booking` | Slots, the public booking page, bookings, manage links, the staff calendar |
| `dashboard` | The owner dashboard, aggregated in SQL |
| `live` | Server-Sent Events that tell open booking pages to refresh |
| `shared` | Problem details and the `AvailabilityChanged` event |

Modules talk through Spring events: anything that changes free slots publishes `AvailabilityChanged`, and `live` pushes it to browsers after the transaction commits. Where `business` needs to know about bookings (to stop removing someone with appointments), it asks through the `UpcomingBookings` interface, which `booking` implements, so the dependency points one way.

### No double booking

The `bookings` table has a PostgreSQL exclusion constraint:

```sql
exclude using gist (staff_id with =, tstzrange(starts_at, ends_at, '[)') with &&)
    where (status <> 'cancelled')
```

The app checks a slot is free before saving, but two requests can pass that check at the same moment. The database then lets only the first one save, and the other gets `409 slot-taken`. `BookingApiTest.onlyOneOfManySimultaneousRequestsGetsTheSlot` sends eight requests at once and checks exactly one wins.

### Time

Instants are stored and sent as UTC. Working hours, dates and the dashboard use the business's own time zone. `SlotCalculator` is a port of the frontend's `calculateSlots` with the same test cases, including daylight-saving changes inside a working window.

### Security

- Stateless HS256 JWTs (7 days). `/api/v1/business/**` and `/api/v1/me/**` need one; owner and staff rules sit next to the code they protect.
- Every business query is scoped to the caller's business. Another tenant's ids answer 404, the same as missing ones.
- Passwords are BCrypt hashes. Manage link tokens are 256-bit random values stored only as SHA-256.
- Errors are RFC 9457 problem details whose `type` is the code the frontend switches on.

## API

All routes live under `/api/v1`.

| Method | Path | Who |
| --- | --- | --- |
| GET | `/health` | anyone |
| POST | `/auth/signup`, `/auth/login` | anyone |
| GET | `/public/businesses/{slug}` | anyone |
| GET | `/public/businesses/{slug}/availability?serviceId&staffId&from&days` | anyone |
| POST | `/public/businesses/{slug}/bookings` | anyone |
| GET | `/public/businesses/{slug}/events` | anyone (Server-Sent Events) |
| GET | `/me/bookings` | signed-in customer |
| GET | `/bookings/{id}`, `/bookings/{id}/availability` | manage link (`X-Manage-Token`), the customer, the owner, the assigned staff member |
| POST | `/bookings/{id}/cancel`, `/bookings/{id}/reschedule` | same; customers only until the notice period |
| GET, PUT | `/business` | read: owner, staff; update: owner |
| GET | `/business/dashboard` | owner |
| GET | `/business/bookings?from&days` | owner (all), staff (own) |
| PUT | `/business/bookings/{id}/attendance` | owner, assigned staff, once it has started |
| GET, POST | `/business/services` | list: owner, staff; change: owner |
| PUT, DELETE | `/business/services/{id}` | owner |
| GET, POST | `/business/staff` | list: owner, staff; change: owner |
| PUT, DELETE | `/business/staff/{id}` | owner |
| PUT | `/business/staff/{id}/hours` | owner, or that staff member |
| GET | `/business/time-off` | owner, staff |
| POST | `/business/staff/{id}/time-off` | owner, or that staff member |
| DELETE | `/business/time-off/{id}` | owner, or that staff member |

## Not built yet

These need accounts with outside services or were stretch goals in the plan:

- Confirmation and reminder emails (Resend or Brevo)
- Google sign-in
- Staff invites (staff logins can only be seeded for now)
- OpenAPI docs and the generated TypeScript client
- Deployment (Render and Neon)
