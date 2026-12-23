import "dotenv/config";
import express from "express";
import cors from "cors";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { db } from "./db.js";
import { validate, validDate, today, ranges } from "./domain.js";

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET || JWT_SECRET.length < 24) {
  throw new Error("Configure JWT_SECRET (at least 24 characters)");
}

const PORT = Number(process.env.PORT) || 4000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || "http://localhost:5173";
const READING_FIELDS = "id, to_char(date, 'YYYY-MM-DD') AS date, slot, value";

const app = express();
app.use(cors({ origin: CLIENT_ORIGIN }));
app.use(express.json({ limit: "16kb" }));

const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res)).catch(next);

const sendError = (res, status, error) => res.status(status).json({ error });

function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.replace(/^Bearer /, "");

  try {
    const payload = jwt.verify(token, JWT_SECRET, { algorithms: ["HS256"] });
    req.userId = payload.sub;
    next();
  } catch {
    return sendError(res, 401, "Please log in.");
  }
}

app.get("/api/health", (req, res) => {
  res.json({ ok: true });
});

app.post(
  "/api/auth/register",
  asyncHandler(async (req, res) => {
    const { name, email, password } = req.body || {};
    const trimmedName = typeof name === "string" ? name.trim() : "";
    const normalizedEmail =
      typeof email === "string" ? email.trim().toLowerCase() : "";

    if (
      !trimmedName ||
      trimmedName.length > 100 ||
      !/^\S+@\S+\.\S+$/.test(normalizedEmail) ||
      normalizedEmail.length > 254 ||
      typeof password !== "string" ||
      password.length < 8 ||
      Buffer.byteLength(password) > 72
    ) {
      return sendError(
        res,
        400,
        "Enter a name, valid email and password of at least 8 characters (max 72 bytes).",
      );
    }

    try {
      const passwordHash = await bcrypt.hash(password, 12);
      await db.query(
        "INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3)",
        [trimmedName, normalizedEmail, passwordHash],
      );
      return res.status(201).json({ message: "Account created. Please log in." });
    } catch (err) {
      if (err.code === "23505") {
        return sendError(res, 409, "Email already registered.");
      }
      throw err;
    }
  }),
);

app.post(
  "/api/auth/login",
  asyncHandler(async (req, res) => {
    const { email, password } = req.body || {};
    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      Buffer.byteLength(password) > 72
    ) {
      return sendError(res, 400, "Invalid credentials.");
    }

    const {
      rows: [user],
    } = await db.query("SELECT * FROM users WHERE email = $1", [
      email.trim().toLowerCase(),
    ]);

    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return sendError(res, 401, "Invalid email or password.");
    }

    const token = jwt.sign({ sub: user.id }, JWT_SECRET, {
      expiresIn: "2h",
      algorithm: "HS256",
    });

    return res.json({ token, name: user.name });
  }),
);

app.use("/api", requireAuth);

app.param("id", (req, res, next, id) => {
  if (!/^\d{1,18}$/.test(id)) {
    return sendError(res, 400, "Invalid reading ID.");
  }
  next();
});

app.get(
  "/api/readings",
  asyncHandler(async (req, res) => {
    const page = Number(req.query.page || 1);
    const limit = Number(req.query.limit || 20);

    if (
      !Number.isSafeInteger(page) ||
      page < 1 ||
      page > 1000000 ||
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 100
    ) {
      return sendError(res, 400, "Invalid pagination.");
    }

    const offset = (page - 1) * limit;
    const { rows } = await db.query(
      `SELECT ${READING_FIELDS}
       FROM readings
       WHERE user_id = $1
       ORDER BY date DESC, id DESC
       LIMIT $2 OFFSET $3`,
      [req.userId, limit, offset],
    );

    const {
      rows: [countRow],
    } = await db.query(
      "SELECT count(*)::int AS total FROM readings WHERE user_id = $1",
      [req.userId],
    );

    return res.json({ rows, total: countRow.total, page, limit });
  }),
);

const saveReading = asyncHandler(async (req, res) => {
  const { date, slot, value } = req.body || {};
  const validationError = validate({ date, slot, value });
  if (validationError) {
    return sendError(res, 400, validationError);
  }

  const isUpdate = Boolean(req.params.id);

  try {
    const result = isUpdate
      ? await db.query(
          `UPDATE readings
           SET date = $1, slot = $2, value = $3
           WHERE user_id = $4 AND id = $5
           RETURNING ${READING_FIELDS}`,
          [date, slot, value, req.userId, req.params.id],
        )
      : await db.query(
          `INSERT INTO readings (date, slot, value, user_id)
           VALUES ($1, $2, $3, $4)
           RETURNING ${READING_FIELDS}`,
          [date, slot, value, req.userId],
        );

    if (!result.rowCount) {
      return sendError(res, 404, "Reading not found.");
    }

    return res.status(isUpdate ? 200 : 201).json(result.rows[0]);
  } catch (err) {
    if (err.code === "23505") {
      // Check whether the user already filled all 4 slots on that day.
      const {
        rows: [existingDay],
      } = await db.query(
        `SELECT count(*)::int AS used
         FROM readings
         WHERE user_id = $1 AND date = $2 AND id <> $3`,
        [req.userId, date, req.params.id || 0],
      );

      if (existingDay.used >= 4) {
        return sendError(res, 409, "You can add only 4 readings per day.");
      }

      const article = slot.startsWith("After") ? "an" : "a";
      return sendError(
        res,
        409,
        `You already have ${article} ${slot} reading for this date.`,
      );
    }

    throw err;
  }
});

app.post("/api/readings", saveReading);
app.put("/api/readings/:id", saveReading);

app.delete(
  "/api/readings/:id",
  asyncHandler(async (req, res) => {
    const result = await db.query(
      "DELETE FROM readings WHERE id = $1 AND user_id = $2",
      [req.params.id, req.userId],
    );

    if (!result.rowCount) {
      return sendError(res, 404, "Reading not found.");
    }

    return res.sendStatus(204);
  }),
);

app.get(
  "/api/reports",
  asyncHandler(async (req, res) => {
    const reportDate = req.query.date || today();
    if (!validDate(reportDate) || reportDate > today()) {
      return sendError(res, 400, "Invalid report date.");
    }

    const report = {};
    for (const [key, [start, end]] of Object.entries(ranges(reportDate))) {
      const {
        rows: [stats],
      } = await db.query(
        `SELECT
           min(value) AS lowest,
           max(value) AS highest,
           round(avg(value), 1)::float AS average,
           count(*)::int AS count
         FROM readings
         WHERE user_id = $1 AND date BETWEEN $2 AND $3`,
        [req.userId, start, end],
      );
      report[key] = { start, end, ...stats };
    }

    const { rows: mtdRows } = await db.query(
      `SELECT ${READING_FIELDS}
       FROM readings
       WHERE user_id = $1 AND date BETWEEN $2 AND $3
       ORDER BY date, CASE slot
         WHEN 'Morning (fasting)' THEN 1
         WHEN 'After breakfast' THEN 2
         WHEN 'After lunch' THEN 3
         ELSE 4
       END`,
      [req.userId, report.monthToDate.start, reportDate],
    );

    report.daily.rows = mtdRows.filter((row) => row.date === reportDate);
    report.trend = mtdRows;

    return res.json(report);
  }),
);

app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") {
    return sendError(res, 400, "Invalid JSON.");
  }

  console.error(err.code || err.message);
  return sendError(res, 500, "Something went wrong.");
});

app.listen(PORT, () => {
  console.log(`Sweety API listening on http://localhost:${PORT}`);
});
