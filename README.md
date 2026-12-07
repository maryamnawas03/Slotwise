# SlotWise

A multi-tenant booking platform for small service businesses (tutors, salons, clinics, consultants). Built in 8 weeks with Java 25, Spring Boot 4, React 19 and PostgreSQL, hosted entirely on free tiers.

## Product idea
A business signs up, adds staff, services and working hours, and gets a public booking page. Customers pick a slot, or type a request like "Haircut with Nimal next Tuesday after 5", and an AI assistant turns it into a booking. Slots update live for everyone viewing the page.

## Features

### MVP (weeks 1-6)
| Area | Feature | What it proves |
| --- | --- | --- |
| Accounts | Email and Google (OAuth2) login; roles: owner, staff, customer | Spring Security, JWT, role-based access |
| Business setup | Services (name, length, price), staff, weekly hours, days off | Relational modelling, validation |
| Public booking page | Pick service, staff and free slot, then confirm | Slot calculation, clean UX |
| No double booking | Two people booking the same slot: one wins, the other sees a clear message | DB constraints, transactions, concurrency |
| Live availability | Slots disappear for everyone as soon as they are booked | Server-Sent Events (SSE) |
| Manage bookings | Customers cancel or reschedule; staff see day and week calendar | Business rules, React state |
| Email | Confirmation and reminder 24 hours before | Scheduled jobs, external API |
| Owner dashboard | Bookings this week, busiest hours, no-show rate | SQL aggregation, charts |

### Stretch (weeks 7-8 and later)
- **AI booking assistant:** Spring AI tool calling against the real availability API, so the model finds and holds a slot instead of guessing.
- **AI FAQ per business:** answers from the business's own policies, using pgvector.
- **Waitlist:** when a slot frees up, the first person waiting gets an email.
- **Calendar export:** .ics feed for Google Calendar.
- **Installable app (PWA)** with offline view of upcoming bookings.
- **Audit log** of who changed which booking and when.

## Tech stack (all free or free tier)

**Backend:** Java 25 (LTS), Spring Boot 4.1, Spring Modulith (modules: booking, business, notification), Spring Security with OAuth2 and JWT, Spring Data JPA and Flyway, Spring AI 2.0 with Gemini free tier, springdoc-openapi.

**Frontend:** React 19 + TypeScript + Vite, TanStack Query and Router, Tailwind CSS and shadcn/ui, React Hook Form + Zod, Orval (typed API client generated from OpenAPI).

**Data and services:** PostgreSQL 17 on Neon (free), pgvector, Resend or Brevo (free email), Sentry (free developer plan).

## Architecture
A modular monolith: one Spring Boot app, split into modules with strict boundaries (business, booking, notification), so any module could become its own service later. Modules talk through Spring application events, not direct calls. For example, Booking publishes "booking confirmed" and Notification sends the email, so a slow email provider never slows a booking.

### Data model
Every table except `users` carries a `business_id`, so each business only sees its own rows.

| Table | Key columns | Notes |
| --- | --- | --- |
| businesses | id, name, slug, time_zone | Slug gives the public page URL |
| users | id, email, name, auth_provider | One login can own a business or book with many |
| memberships | user_id, business_id, role | owner, staff or customer |
| services | id, business_id, name, duration_min, price | |
| working_hours | staff_id, day_of_week, start_time, end_time | Weekly pattern |
| time_off | staff_id, starts_at, ends_at | Holidays and breaks |
| bookings | id, business_id, staff_id, service_id, customer_id, starts_at, ends_at, status, version | Postgres exclusion constraint stops overlapping confirmed bookings for the same staff member |
| booking_events | booking_id, type, actor_id, created_at | Audit log |
| faq_chunks | business_id, content, embedding | pgvector, for the AI FAQ |

The exclusion constraint on `bookings` is the key interview story: the database itself refuses an overlapping booking, so the rule holds even when two requests arrive in the same millisecond.

## Testing, CI/CD and hosting

| Level | Tool | Covers |
| --- | --- | --- |
| Unit | JUnit 5, Mockito, AssertJ | Slot calculation, business rules |
| Integration | Testcontainers with real PostgreSQL | Repositories, migrations, double-booking test with two parallel requests |
| Architecture | Spring Modulith tests | Modules don't reach into each other's internals |
| Frontend | Vitest, React Testing Library | Components and forms |
| End to end | Playwright (TypeScript) | Full booking journey in a real browser |
| Load | k6 | 50 users booking at once, no double bookings |

Aim for about 80% backend line coverage (JaCoCo). Put the real figure on the CV, not the target.

**CI/CD (GitHub Actions, free for public repos):**
1. Every pull request: build, run all tests, report coverage, run Playwright against a preview.
2. Merge to main: build a Docker image and deploy backend and frontend automatically.
3. Weekly: Dependabot PRs for outdated dependencies.

**Free hosting:**
| Part | Where | Note |
| --- | --- | --- |
| Frontend | Cloudflare Pages or Vercel | Preview link per pull request |
| Backend | Render free web service (Docker) | Sleeps when idle, so the first request is slow. Say so in this README. Koyeb free is the backup |
| Database | Neon free plan | Use a separate branch for CI tests |
| Local dev | Docker Compose | One command starts Postgres, backend and frontend |

Keep backend memory small on free hosting: limit the JVM heap, and try a GraalVM native image if it doesn't fit.

## Week-by-week plan
About 10-15 hours a week. Deploy from week 1 so there is always a live link.

1. **Setup and walking skeleton:** repo, Docker Compose, Spring Boot and React apps, CI pipeline, first deploy of a "hello" page.
2. **Accounts and security:** sign-up, login, Google OAuth2, JWT, roles, tests for who can access what.
3. **Business setup:** services, staff, working hours, days off, Flyway migrations, OpenAPI docs and generated TypeScript client.
4. **Booking core:** slot calculation, public booking page, no-double-booking rule with its concurrency test.
5. **Live updates and emails:** SSE for live slots, confirmation and reminder emails, cancel and reschedule.
6. **Dashboard and polish:** owner dashboard, staff calendar, Playwright journey tests, k6 load test, Sentry. **MVP is done: start applying.**
7. **AI booking assistant:** Spring AI with Gemini and tool calling, plus a 20-request test set to measure how often it books correctly.
8. **Showcase:** README with architecture diagram, screenshots and a 2-minute demo video; seed a demo business with a guest login; write a short blog post on solving double booking.

## How this looks on the CV
List it first under Projects, with the live demo and GitHub links. Fill in real numbers once measured:
- Built SlotWise, a multi-tenant booking platform, with Java 25, Spring Boot 4, React 19 (TypeScript) and PostgreSQL, deployed with CI/CD on free cloud tiers.
- Prevented double bookings under concurrent load using database constraints, verified with Testcontainers and a k6 test of [N] simultaneous users.
- Added an AI booking assistant with Spring AI and Gemini tool calling that booked correctly in [X] of 20 test requests.
- Wrote [N] automated tests (unit, integration, Playwright end to end) with [X]% backend coverage, run on every pull request.
