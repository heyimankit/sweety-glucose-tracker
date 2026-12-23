import "dotenv/config";
import express from "express";
import cors from "cors";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { db } from "./db.js";
import { validate, validDate, today, ranges } from "./domain.js";
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 24)
  throw Error("Configure JWT_SECRET (at least 24 characters)");
const app = express();
app.use(cors({ origin: process.env.CLIENT_ORIGIN || "http://localhost:5173" }));
app.use(express.json({ limit: "16kb" }));
const wrap = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res)).catch(next);
const fail = (res, status, error) => res.status(status).json({ error });
app.get("/api/health", (_, res) => res.json({ ok: true }));
app.post(
  "/api/auth/register",
  wrap(async (req, res) => {
    let { name, email, password } = req.body || {};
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
    )
      return fail(
        res,
        400,
        "Enter a name, valid email and password of at least 8 characters (max 72 bytes).",
      );
    try {
      await db.query(
        "INSERT INTO users(name,email,password_hash) VALUES($1,$2,$3)",
        [trimmedName, normalizedEmail, await bcrypt.hash(password, 12)],
      );
      res.status(201).json({ message: "Account created. Please log in." });
    } catch (e) {
      if (e.code === "23505")
        return fail(res, 409, "Email already registered.");
      throw e;
    }
  }),
);
app.post(
  "/api/auth/login",
  wrap(async (req, res) => {
    const { email, password } = req.body || {};
    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      Buffer.byteLength(password) > 72
    )
      return fail(res, 400, "Invalid credentials.");
    const {
      rows: [u],
    } = await db.query("SELECT * FROM users WHERE email=$1", [
      email.trim().toLowerCase(),
    ]);
    if (!u || !(await bcrypt.compare(password, u.password_hash)))
      return fail(res, 401, "Invalid email or password.");
    res.json({
      token: jwt.sign({ sub: u.id }, process.env.JWT_SECRET, {
        expiresIn: "2h",
        algorithm: "HS256",
      }),
      name: u.name,
    });
  }),
);
app.use("/api", (req, res, next) => {
  try {
    req.user = jwt.verify(
      (req.headers.authorization || "").replace(/^Bearer /, ""),
      process.env.JWT_SECRET,
      { algorithms: ["HS256"] },
    ).sub;
    next();
  } catch {
    return fail(res, 401, "Please log in.");
  }
});
const fields = "id, to_char(date,'YYYY-MM-DD') AS date, slot, value";
app.get(
  "/api/readings",
  wrap(async (req, res) => {
    const page = Number(req.query.page || 1),
      limit = Number(req.query.limit || 20);
    if (
      !Number.isSafeInteger(page) ||
      page < 1 ||
      page > 1000000 ||
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 100
    )
      return fail(res, 400, "Invalid pagination.");
    const { rows } = await db.query(
      `SELECT ${fields} FROM readings WHERE user_id=$1 ORDER BY date DESC,id DESC LIMIT $2 OFFSET $3`,
      [req.user, limit, (page - 1) * limit],
    );
    const {
      rows: [c],
    } = await db.query(
      "SELECT count(*)::int AS total FROM readings WHERE user_id=$1",
      [req.user],
    );
    res.json({ rows, total: c.total, page, limit });
  }),
);
const save = wrap(async (req, res) => {
  const { date, slot, value } = req.body || {};
  const error = validate({ date, slot, value });
  if (error) return fail(res, 400, error);
  try {
    const result = req.params.id
      ? await db.query(
          `UPDATE readings SET date=$1,slot=$2,value=$3 WHERE user_id=$4 AND id=$5 RETURNING ${fields}`,
          [date, slot, value, req.user, req.params.id],
        )
      : await db.query(
          `INSERT INTO readings(date,slot,value,user_id) VALUES($1,$2,$3,$4) RETURNING ${fields}`,
          [date, slot, value, req.user],
        );
    if (!result.rowCount) return fail(res, 404, "Reading not found.");
    res.status(req.params.id ? 200 : 201).json(result.rows[0]);
  } catch (e) {
    if (e.code === "23505") {
      const {
        rows: [day],
      } = await db.query(
        "SELECT count(*)::int AS used FROM readings WHERE user_id=$1 AND date=$2 AND id<>$3",
        [req.user, date, req.params.id || 0],
      );
      return fail(
        res,
        409,
        day.used >= 4
          ? "You can add only 4 readings per day."
          : `You already have ${slot.startsWith("After") ? "an" : "a"} ${slot} reading for this date.`,
      );
    }
    throw e;
  }
});
app.param("id", (req, res, next, id) =>
  /^\d{1,18}$/.test(id) ? next() : fail(res, 400, "Invalid reading ID."),
);
app.post("/api/readings", save);
app.put("/api/readings/:id", save);
app.delete(
  "/api/readings/:id",
  wrap(async (req, res) => {
    const r = await db.query(
      "DELETE FROM readings WHERE id=$1 AND user_id=$2",
      [req.params.id, req.user],
    );
    if (!r.rowCount) return fail(res, 404, "Reading not found.");
    res.sendStatus(204);
  }),
);
app.get(
  "/api/reports",
  wrap(async (req, res) => {
    const date = req.query.date || today();
    if (!validDate(date) || date > today())
      return fail(res, 400, "Invalid report date.");
    const result = {};
    for (const [key, [start, end]] of Object.entries(ranges(date))) {
      const {
        rows: [stats],
      } = await db.query(
        "SELECT min(value) AS lowest,max(value) AS highest,round(avg(value),1)::float AS average,count(*)::int AS count FROM readings WHERE user_id=$1 AND date BETWEEN $2 AND $3",
        [req.user, start, end],
      );
      result[key] = { start, end, ...stats };
    }
    const { rows } = await db.query(
      `SELECT ${fields} FROM readings WHERE user_id=$1 AND date BETWEEN $2 AND $3 ORDER BY date, CASE slot WHEN 'Morning (fasting)' THEN 1 WHEN 'After breakfast' THEN 2 WHEN 'After lunch' THEN 3 ELSE 4 END`,
      [req.user, result.monthToDate.start, date],
    );
    result.daily.rows = rows.filter((r) => r.date === date);
    result.trend = rows;
    res.json(result);
  }),
);
app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed")
    return fail(res, 400, "Invalid JSON.");
  console.error(err.code || err.message);
  fail(res, 500, "Something went wrong.");
});
app.listen(process.env.PORT || 4000);
