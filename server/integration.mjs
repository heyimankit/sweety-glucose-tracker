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
  const result = await r.json();
  assert.equal(r.status, status, JSON.stringify(result));
  return result;
}
async function user() {
  const account = {
    name: "Test",
    email: crypto.randomUUID() + "@example.com",
    password: crypto.randomUUID(),
  };
  await call("/auth/register", 201, "", account);
  return (await call("/auth/login", 200, "", account)).token;
}
const a = await user(),
  b = await user();
const entry = { date: "2024-03-15", slot: "After lunch", value: 100 };
await call("/readings", 401);
const row = await call("/readings", 201, a, entry);
await call("/readings", 409, a, entry);
for (const value of [null, 39, 601, 52.5])
  await call("/readings", 400, a, { ...entry, value });
await call("/readings", 400, a, { ...entry, date: "2099-01-01" });
await call("/readings/" + row.id, 404, b, entry, "PUT");
await call("/readings/" + row.id, 404, b, undefined, "DELETE");
assert.equal((await call("/readings", 200, b)).total, 0);
for (const [date, value] of [
  ["2024-03-01", 101],
  ["2024-03-02", 103],
  ["2024-02-29", 55],
  ["2024-03-16", 600],
])
  await call("/readings", 201, a, { ...entry, date, value });
const path = "/reports?date=" + entry.date;
assert.equal((await call(path, 200, b)).daily.count, 0);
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
  [1, 3, 101.3, 100, 103, 1, 55],
);
console.log("API checks passed");
