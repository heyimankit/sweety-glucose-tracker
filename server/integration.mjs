import assert from "node:assert/strict";
const base = "http://localhost:4000/api";
async function call(
  path,
  status,
  token = "",
  body,
  method = body ? "POST" : "GET",
) {
  const r = await fetch(base + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + token,
    },
    body: JSON.stringify(body),
  });
  const result = r.status === 204 ? null : await r.json();
  assert.equal(r.status, status, JSON.stringify(result));
  return result;
}
async function user() {
  const email = crypto.randomUUID() + "@example.com";
  const account = {
    name: "Test",
    email: "  " + email + "  ",
    password: crypto.randomUUID(),
  };
  await call("/auth/register", 201, "", account);
  return (await call("/auth/login", 200, "", { ...account, email })).token;
}
const a = await user(),
  b = await user();
const entry = { date: "2024-03-15", slot: "After lunch", value: 100 };
await call("/readings", 401);
const row = await call("/readings", 201, a, entry);
const dup = await call("/readings", 409, a, entry);
assert.equal(dup.error, "You already have an After lunch reading for this date.");
for (const slot of ["Morning (fasting)", "After breakfast", "After dinner"])
  await call("/readings", 201, a, { ...entry, slot, value: 110 });
const full = await call("/readings", 409, a, entry);
assert.equal(full.error, "You can add only 4 readings per day.");
const updated = await call(
  "/readings/" + row.id,
  200,
  a,
  { ...entry, value: 120 },
  "PUT",
);
assert.equal(updated.value, 120);
await call("/readings/" + row.id, 404, b, entry, "PUT");
await call("/readings/" + row.id, 404, b, undefined, "DELETE");
for (const value of [null, 39, 601, 52.5])
  await call("/readings", 400, a, { ...entry, value });
await call("/readings", 400, a, { ...entry, date: "2099-01-01" });
assert.equal((await call("/readings", 200, b)).total, 0);
const page1 = await call("/readings?page=1&limit=2", 200, a);
const page2 = await call("/readings?page=2&limit=2", 200, a);
assert.equal(page1.total, 4);
assert.equal(page1.rows.length, 2);
assert.equal(page2.rows.length, 2);
assert.ok(
  page1.rows.every((r1) => !page2.rows.some((r2) => r2.id === r1.id)),
);
await call("/readings/" + row.id, 204, a, undefined, "DELETE");
const reAdded = await call("/readings", 201, a, entry);
assert.equal(reAdded.value, 100);
for (const [date, value] of [
  ["2024-03-01", 101],
  ["2024-03-02", 103],
  ["2024-02-29", 55],
  ["2024-03-16", 600],
])
  await call("/readings", 201, a, { ...entry, date, value });
const path = "/reports?date=" + entry.date;
const empty = await call(path, 200, b);
assert.equal(empty.daily.count, 0);
assert.equal(empty.daily.average, null);
const r = await call(path, 200, a);
assert.deepEqual(
  [
    r.daily.count,
    r.monthToDate.count,
    r.monthToDate.average,
    r.monthToDate.lowest,
    r.monthToDate.highest,
    r.monthly.count,
    r.monthly.average,
  ],
  [4, 6, 105.7, 100, 110, 1, 55],
);
console.log("API checks passed");
