import test from "node:test";
import assert from "node:assert/strict";
import { validate, ranges, validDate } from "./domain.js";

const sampleReading = {
  date: "2026-12-23",
  slot: "After lunch",
  value: 120,
};

test("accepts valid readings including 40 and 600 boundaries", () => {
  for (const value of [40, 120, 600]) {
    assert.equal(validate({ ...sampleReading, value }, sampleReading.date), null);
  }
});

test("rejects missing, fractional, string, and out-of-range values", () => {
  for (const value of [undefined, null, ""]) {
    assert.equal(
      validate({ ...sampleReading, value }, sampleReading.date),
      "Please enter a glucose value.",
    );
  }

  for (const value of [39, 601, 120.5, "120"]) {
    assert.equal(
      validate({ ...sampleReading, value }, sampleReading.date),
      "Value must be between 40 and 600 mg/dl.",
    );
  }
});

test("rejects future dates and unknown slots", () => {
  assert.equal(
    validate({ ...sampleReading, date: "2026-12-24" }, sampleReading.date),
    "Date cannot be in the future.",
  );
  assert.ok(validate({ ...sampleReading, slot: "Other" }, sampleReading.date));
});

test("rejects invalid calendar dates and allows leap day", () => {
  assert.equal(validDate("2026-02-29"), false);
  assert.equal(validDate("2024-02-29"), true);
});

test("calculates report ranges for a mid-month date", () => {
  assert.deepEqual(ranges("2026-10-15"), {
    daily: ["2026-10-15", "2026-10-15"],
    monthToDate: ["2026-10-01", "2026-10-15"],
    monthly: ["2026-09-01", "2026-09-30"],
  });
});

test("handles previous month crossing into the prior year", () => {
  assert.deepEqual(ranges("2026-01-15").monthly, ["2025-12-01", "2025-12-31"]);
});

test("handles previous month in a leap year February", () => {
  assert.deepEqual(ranges("2024-03-15").monthly, ["2024-02-01", "2024-02-29"]);
});
