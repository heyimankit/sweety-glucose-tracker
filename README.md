# Sweety — Blood Glucose Tracker

A private glucose journal built with React, Express and PostgreSQL. Includes authentication, four daily slots, reading CRUD, daily/month-to-date/previous-month reports, chart and paginated history.

## Local setup
Requirements: Node.js 22, npm, Docker with Compose (or PostgreSQL 16).

1. Run `docker compose up -d` from the root. The database initializes from `server/schema.sql` on first startup. For an existing PostgreSQL database, execute that SQL manually and configure the connection URL.
2. In `server`, copy `.env.example` to `.env`, replace JWT_SECRET with a random secret of at least 24 characters, run `npm install`, then `npm run seed` and `npm run dev`.
3. In another terminal, enter `client`, copy `.env.example` to `.env`, run `npm install` and `npm run dev`. Open http://localhost:5173.
4. Demo login: `demo@example.com` / `DemoPass123!` (synthetic data, local demo only).
5. Tests: `cd server && npm test`. Client production build: `cd client && npm run build`.

## API
All routes are under `/api`. Register and login: POST `/auth/register`, POST `/auth/login`. Other endpoints require a Bearer JWT: GET `/readings?page=1&limit=20`, POST `/readings`, PUT and DELETE `/readings/:id`, GET `/reports?date=YYYY-MM-DD`. Reading payload: `{ "date":"2026-12-23", "slot":"After lunch", "value":120 }`.

## Notes
- Dates use Asia/Kolkata by default, configurable on server and client. Monthly means the complete previous calendar month, not the selected month.
- `npm run seed` populates 60 days of deterministic synthetic readings so Daily, Month-to-date and Previous month reports all show data immediately.
- Four permitted slots plus a unique user/date/slot database constraint guarantee at most four readings, including concurrent writes. A full day returns the four-reading limit message. On other days the error identifies the duplicate slot.
- Passwords are hashed using bcrypt (bcryptjs implementation); queries are parameterized and scoped to authenticated user IDs. JWTs expire after two hours and are held in session storage. Production improvements: rate limiting, secure HttpOnly cookie sessions with CSRF protection, migrations, accessibility focus management, additional browser regression tests and monitoring. Use HTTPS and synthetic data for any public demo; do not expose a real patient database.
- Bonus features: pagination, monthly trend chart and Docker Compose for PostgreSQL.

## Verification and screenshots

Run `npm test` inside the server folder for 7 unit tests. For integration checks, start the API on port 4000 with a disposable local database, then run `node integration.mjs` inside the server folder. This creates two synthetic users and checks access control, email trimming, validation messages, duplicates, the 4-reading daily limit, edit/delete (`204`), pagination, empty reports, aggregation and date boundaries.

The production client was checked in Chromium against Express and PostgreSQL 16. The walkthrough covered login, populated Daily/Month-to-date/Previous month reports, the trend chart, daily limit validation, modal dismissal (`Escape` and backdrop click) and pagination.

[Sign in](screenshots/01-login.png) · [Reports](screenshots/02-reports.png) · [Daily limit](screenshots/03-validation.png) · [History](screenshots/04-history.png)

![Glucose dashboard with demo readings](screenshots/02-reports.png)
