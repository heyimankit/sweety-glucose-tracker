import test from "node:test";
import assert from "node:assert/strict";
import { validate, ranges, validDate } from "./domain.js";
const base = { date: "2026-12-23", slot: "After lunch", value: 120 };
test("valid reading and boundaries", () => {
  for (const value of [40, 120, 600])
    assert.equal(validate({ ...base, value }, base.date), null);
});
test("reject missing, fractional and out-of-range values", () => {
  for (const value of [undefined, null, ""])
    assert.equal(
      validate({ ...base, value }, base.date),
      "Please enter a glucose value.",
    );
  for (const value of [39, 601, 120.5, "120"])
    assert.equal(
      validate({ ...base, value }, base.date),
      "Value must be between 40 and 600 mg/dl.",
    );
});
test("reject future date and unknown slot", () => {
  assert.equal(
    validate({ ...base, date: "2026-12-24" }, base.date),
    "Date cannot be in the future.",
  );
  assert.ok(validate({ ...base, slot: "Other" }, base.date));
});
test("calendar validation", () => {
  assert.equal(validDate("2026-02-29"), false);
  assert.equal(validDate("2024-02-29"), true);
});
test("report ranges for mid-month date", () => {
  assert.deepEqual(ranges("2026-10-15"), {
    daily: ["2026-10-15", "2026-10-15"],
    monthToDate: ["2026-10-01", "2026-10-15"],
    monthly: ["2026-09-01", "2026-09-30"],
  });
});
test("previous month crosses year", () =>
  assert.deepEqual(ranges("2026-01-15").monthly, ["2025-12-01", "2025-12-31"]));
test("leap month", () =>
  assert.deepEqual(ranges("2024-03-15").monthly, ["2024-02-01", "2024-02-29"]));
