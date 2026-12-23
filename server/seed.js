import bcrypt from "bcryptjs";
import { db } from "./db.js";
import { today, slots } from "./domain.js";
try {
  const {
    rows: [u],
  } = await db.query(
    "INSERT INTO users(name,email,password_hash) VALUES($1,$2,$3) ON CONFLICT(email) DO UPDATE SET name=EXCLUDED.name RETURNING id",
    ["Demo Patient", "demo@example.com", await bcrypt.hash("DemoPass123!", 12)],
  );
  const baseValues = [96, 134, 142, 128];
  const daysToSeed = 60;
  for (let i = 0; i < daysToSeed; i++) {
    const d = new Date(today() + "T00:00:00Z");
    d.setUTCDate(d.getUTCDate() - i);
    for (let j = 0; j < slots.length; j++) {
      const wave = Math.round(Math.sin(i * 0.45 + j * 1.1) * 14);
      const drift = (i % 5) * 2 - 4;
      const value = Math.min(600, Math.max(40, baseValues[j] + wave + drift));
      await db.query(
        "INSERT INTO readings(user_id,date,slot,value) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING",
        [u.id, d.toISOString().slice(0, 10), slots[j], value],
      );
    }
  }
  console.log("Seeded 60 days of demo readings: demo@example.com / DemoPass123!");
} finally {
  await db.end();
}
