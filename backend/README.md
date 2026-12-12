# SlotWise backend

The Spring Boot API behind the SlotWise frontend. Java 25, Spring Boot 4.2, PostgreSQL and Flyway.

> **Status:** foundation only. There is a health endpoint and the first migration (businesses and services). The other endpoints come next, in the shapes defined in [frontend/src/api/contract.ts](../frontend/src/api/contract.ts).

## Run it locally (no Docker)

You need JDK 25 and PostgreSQL 14 or newer (17 matches Neon). On a Mac with Homebrew:

```bash
brew install openjdk@25 postgresql@17
brew services start postgresql@17
createdb slotwise
export JAVA_HOME=$(brew --prefix openjdk@25)
./mvnw spring-boot:run
```

Then open <http://localhost:8080/api/v1/health>, which answers `{"status":"UP"}`. Flyway creates the tables on start.

By default the app connects to `localhost:5432/slotwise` as your macOS user with no password, which is how Homebrew sets Postgres up. To use another database, such as a free [Neon](https://neon.tech) one, set these before starting:

| Variable | Example |
| --- | --- |
| `DB_URL` | `jdbc:postgresql://ep-example.neon.tech/slotwise?sslmode=require` |
| `DB_USERNAME` | `slotwise_owner` |
| `DB_PASSWORD` | your database password |

## Tests

```bash
./mvnw verify
```

- `HealthControllerTest` is a fast web slice test with no database.
- `SchemaMigrationTest` runs the migrations on a real Postgres 17 with Testcontainers and checks that the database enforces its rules. It needs Docker, so on a laptop without Docker it is skipped, and it always runs in GitHub Actions (`.github/workflows/backend.yml`).

## Layout

| Path | What it holds |
| --- | --- |
| `src/main/java/dev/slotwise` | Application code, one package per module |
| `src/main/resources/db/migration` | Flyway migrations, `V<n>__<what>.sql`. Never edit one that has been merged: add a new one |
| `src/test/java/dev/slotwise` | Tests |

## API

All endpoints live under `/api/v1`, the base path the frontend client already uses.

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/v1/health` | Liveness check. Does not touch the database |
