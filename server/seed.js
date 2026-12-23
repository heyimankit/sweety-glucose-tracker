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
  for (let i = 0; i < 12; i++) {
    const d = new Date(today() + "T00:00:00Z");
    d.setUTCDate(d.getUTCDate() - i);
    for (let j = 0; j < 4; j++)
      await db.query(
        "INSERT INTO readings(user_id,date,slot,value) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING",
        [u.id, d.toISOString().slice(0, 10), slots[j], 95 + i * 2 + j * 12],
      );
  }
  console.log("Demo: demo@example.com / DemoPass123!");
} finally {
  await db.end();
}
