# Sweety — Blood Glucose Tracker

Sweety is a full-stack blood glucose tracker where patients can log up to 4 readings a day (`Morning (fasting)`, `After breakfast`, `After lunch`, `After dinner`) and review daily, month-to-date, and previous-month reports.

## Features

- User registration and login with bcrypt password hashing (`bcryptjs`, cost 12) and JWT auth (`HS256`, 2h expiry).
- Strict per-user isolation: every reading and report query filters by the authenticated user's ID.
- Full CRUD for glucose readings (add, view, edit, delete) with server-side and database-level validation:
  - Missing value → `"Please enter a glucose value."`
  - Non-integer or outside `40–600` → `"Value must be between 40 and 600 mg/dl."`
  - Duplicate slot on the same date → `"You already have an After lunch reading for this date."` (or `a` for `Morning (fasting)`)
  - More than 4 readings on a day → `"You can add only 4 readings per day."`
  - Future date → `"Date cannot be in the future."`
- Three summary reports showing average (1 decimal), highest, lowest, reading count, and friendly empty states:
  - **Daily**: selected date, plus the list of readings ordered by slot
  - **Month-to-date**: 1st of the selected month through the selected date
  - **Monthly**: the entire previous calendar month (for example, `15 Oct 2026` → `1 Sep 2026 – 30 Sep 2026`)
- **Bonus features included:**
  - Paginated reading history (`GET /api/readings?page=1&limit=20`; the UI uses 10 per page)
  - Month-to-date line chart using Recharts
  - Docker Compose setup for PostgreSQL 16 (`compose.yaml`)

## Tech Stack

- **Backend:** Node.js 22, Express 4, `pg`, `bcryptjs`, `jsonwebtoken`, `dotenv`
- **Database:** PostgreSQL 16
- **Frontend:** React 18, Vite 6, Recharts

## Project Structure

```text
compose.yaml          # PostgreSQL 16 container + schema init
server/
  schema.sql          # users and readings tables + constraints
  db.js               # pg Pool setup
  domain.js           # slot list, date helpers, validation, report ranges
  domain.test.js      # unit tests (node --test)
  index.js            # Express API routes and middleware
  seed.js             # idempotent 60-day demo data seed script
  integration.mjs     # live API integration checks against Postgres
client/
  index.html
  src/
    api.js            # fetch helper, slots, date formatting
    App.jsx           # auth wrapper and dashboard
    main.jsx          # React entry point
    style.css         # layout and responsive styles
    components/
      AuthForm.jsx
      ReportCard.jsx
      ReadingsTable.jsx
      ReadingModal.jsx
screenshots/          # app screenshots for submission
```

## Getting Started

**Requirements:** Node.js 22+, npm, and Docker with Compose (or a local PostgreSQL 16 instance).

### 1. Start PostgreSQL

From the repository root:

```bash
docker compose up -d
```

On first startup PostgreSQL runs `server/schema.sql` automatically. If you're using an existing Postgres database, run `server/schema.sql` against it manually and update `DATABASE_URL`.

### 2. Configure and run the API server

```bash
cd server
cp .env.example .env
```

Edit `server/.env` and replace `JWT_SECRET` with a random string of at least 24 characters. Then install dependencies, seed the demo user, and start the server:

```bash
npm install
npm run seed
npm run dev
```

The API runs on `http://localhost:4000`.

### 3. Configure and run the React client

In a second terminal:

```bash
cd client
cp .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173`.

**Demo account:** `demo@example.com` / `DemoPass123!` (synthetic sample data only).

### 4. Production build

```bash
cd client && npm run build
```

## API Overview

All routes are prefixed with `/api`. Protected routes expect `Authorization: Bearer <token>`.

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/health` | Health check |
| `POST` | `/auth/register` | Register a new user (`name`, `email`, `password`) |
| `POST` | `/auth/login` | Log in and receive a JWT + user name |
| `GET` | `/readings?page=1&limit=20` | List authenticated user's readings (paginated, newest first) |
| `POST` | `/readings` | Create a reading (`{ date, slot, value }`) |
| `PUT` | `/readings/:id` | Update one of the user's readings |
| `DELETE` | `/readings/:id` | Delete one of the user's readings (`204 No Content`) |
| `GET` | `/reports?date=YYYY-MM-DD` | Daily, month-to-date, previous-month stats and chart points |

## Running Tests

### Unit tests

```bash
cd server && npm test
```

Runs 7 tests using Node's built-in test runner covering glucose bounds, exact validation error messages, calendar date checks, year rollover, and leap-year February ranges.

### Integration checks

With PostgreSQL running on a disposable local database and the API server started on port 4000:

```bash
cd server && node integration.mjs
```

Creates two synthetic users and verifies auth enforcement, email trimming, duplicate-slot rejection, the 4-readings/day cap, `PUT` edit, `DELETE` (`204`), cross-user isolation (`404`), pagination, empty reports, and monthly rounding/boundaries.

## Notes & Assumptions

- **Time zone:** Dates default to `Asia/Kolkata` on both server (`APP_TIMEZONE`) and client (`VITE_APP_TIMEZONE`) so "today" matches across validation and the date picker.
- **Monthly report:** Interpreted as the complete previous calendar month rather than the currently selected month (matching the assignment example).
- **Daily limit enforcement:** Restricting `slot` to the 4 allowed values plus a `UNIQUE (user_id, date, slot)` constraint enforces the 4-reading daily cap safely even under concurrent requests. On a `23505` conflict, the server checks how many readings already exist for that date to return either the daily-limit message or the duplicate-slot message.
- **Seed script:** Inserts 60 days of deterministic synthetic readings so Daily, Month-to-date, and Previous month cards all have data immediately when logged in as the demo user. Re-running it is safe (`ON CONFLICT DO NOTHING`).
- **Auth storage:** JWTs expire after 2 hours and are stored in `sessionStorage` for simplicity during local review.

### What I'd improve with more time

- Move JWT auth into `HttpOnly; Secure; SameSite` cookies with CSRF protection and add login rate limiting.
- Add database migrations (e.g., `node-pg-migrate`) instead of a single `schema.sql` init file.
- Add React Testing Library tests for the reading form and modal flows, plus a full end-to-end Playwright suite in CI.
- Containerize the API and client alongside PostgreSQL in `compose.yaml`.
- Improve modal accessibility with focus trapping and focus restoration on close.
- Add Redis caching for reports and invalidate on reading mutations.

## Screenshots

[Sign in](screenshots/01-login.png) · [Reports](screenshots/02-reports.png) · [Daily limit](screenshots/03-validation.png) · [History](screenshots/04-history.png)

![Sweety dashboard showing daily, month-to-date, and previous-month reports](screenshots/02-reports.png)
