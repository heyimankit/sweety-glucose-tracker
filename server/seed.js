import bcrypt from "bcryptjs";
import { db } from "./db.js";
import { today, slots } from "./domain.js";

const DEMO_EMAIL = "demo@example.com";
const DEMO_PASSWORD = "DemoPass123!";
const DAYS_TO_SEED = 60;
const SLOT_BASELINES = [96, 134, 142, 128];

async function seed() {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);

  const {
    rows: [demoUser],
  } = await db.query(
    `INSERT INTO users (name, email, password_hash)
     VALUES ($1, $2, $3)
     ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name
     RETURNING id`,
    ["Demo Patient", DEMO_EMAIL, passwordHash],
  );

  for (let dayOffset = 0; dayOffset < DAYS_TO_SEED; dayOffset++) {
    const readingDate = new Date(`${today()}T00:00:00Z`);
    readingDate.setUTCDate(readingDate.getUTCDate() - dayOffset);
    const isoDate = readingDate.toISOString().slice(0, 10);

    for (let slotIndex = 0; slotIndex < slots.length; slotIndex++) {
      // Deterministic variation so graphs look natural and re-seeding stays predictable.
      const wave = Math.round(Math.sin(dayOffset * 0.45 + slotIndex * 1.1) * 14);
      const drift = (dayOffset % 5) * 2 - 4;
      const value = Math.min(
        600,
        Math.max(40, SLOT_BASELINES[slotIndex] + wave + drift),
      );

      await db.query(
        `INSERT INTO readings (user_id, date, slot, value)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT DO NOTHING`,
        [demoUser.id, isoDate, slots[slotIndex], value],
      );
    }
  }

  console.log(`Seeded ${DAYS_TO_SEED} days of demo readings: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
}

try {
  await seed();
} finally {
  await db.end();
}
