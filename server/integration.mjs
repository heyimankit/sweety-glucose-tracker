import assert from "node:assert/strict";

const BASE_URL = "http://localhost:4000/api";

async function apiCall(path, expectedStatus, token = "", body, method) {
  const httpMethod = method || (body ? "POST" : "GET");
  const response = await fetch(BASE_URL + path, {
    method: httpMethod,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = response.status === 204 ? null : await response.json();
  assert.equal(response.status, expectedStatus, JSON.stringify(data));
  return data;
}

async function createTestUser() {
  const email = `${crypto.randomUUID()}@example.com`;
  const password = crypto.randomUUID();

  // Include surrounding spaces on registration to verify server-side trimming.
  await apiCall("/auth/register", 201, "", {
    name: "Test",
    email: `  ${email}  `,
    password,
  });

  const loginRes = await apiCall("/auth/login", 200, "", { email, password });
  return loginRes.token;
}

const userAToken = await createTestUser();
const userBToken = await createTestUser();
const sampleEntry = { date: "2024-03-15", slot: "After lunch", value: 100 };

await apiCall("/readings", 401);

const created = await apiCall("/readings", 201, userAToken, sampleEntry);
const duplicateError = await apiCall("/readings", 409, userAToken, sampleEntry);
assert.equal(
  duplicateError.error,
  "You already have an After lunch reading for this date.",
);

for (const slot of ["Morning (fasting)", "After breakfast", "After dinner"]) {
  await apiCall("/readings", 201, userAToken, { ...sampleEntry, slot, value: 110 });
}

const limitError = await apiCall("/readings", 409, userAToken, sampleEntry);
assert.equal(limitError.error, "You can add only 4 readings per day.");

const updated = await apiCall(
  `/readings/${created.id}`,
  200,
  userAToken,
  { ...sampleEntry, value: 120 },
  "PUT",
);
assert.equal(updated.value, 120);

// Cross-user updates and deletes must fail with 404.
await apiCall(`/readings/${created.id}`, 404, userBToken, sampleEntry, "PUT");
await apiCall(`/readings/${created.id}`, 404, userBToken, undefined, "DELETE");

for (const value of [null, 39, 601, 52.5]) {
  await apiCall("/readings", 400, userAToken, { ...sampleEntry, value });
}
await apiCall("/readings", 400, userAToken, { ...sampleEntry, date: "2099-01-01" });

assert.equal((await apiCall("/readings", 200, userBToken)).total, 0);

const page1 = await apiCall("/readings?page=1&limit=2", 200, userAToken);
const page2 = await apiCall("/readings?page=2&limit=2", 200, userAToken);
assert.equal(page1.total, 4);
assert.equal(page1.rows.length, 2);
assert.equal(page2.rows.length, 2);
assert.ok(
  page1.rows.every((r1) => !page2.rows.some((r2) => r2.id === r1.id)),
);

await apiCall(`/readings/${created.id}`, 204, userAToken, undefined, "DELETE");
const reAdded = await apiCall("/readings", 201, userAToken, sampleEntry);
assert.equal(reAdded.value, 100);

for (const [date, value] of [
  ["2024-03-01", 101],
  ["2024-03-02", 103],
  ["2024-02-29", 55],
  ["2024-03-16", 600],
]) {
  await apiCall("/readings", 201, userAToken, { ...sampleEntry, date, value });
}

const reportPath = `/reports?date=${sampleEntry.date}`;
const emptyReport = await apiCall(reportPath, 200, userBToken);
assert.equal(emptyReport.daily.count, 0);
assert.equal(emptyReport.daily.average, null);

const report = await apiCall(reportPath, 200, userAToken);
assert.deepEqual(
  [
    report.daily.count,
    report.monthToDate.count,
    report.monthToDate.average,
    report.monthToDate.lowest,
    report.monthToDate.highest,
    report.monthly.count,
    report.monthly.average,
  ],
  [4, 6, 105.7, 100, 110, 1, 55],
);

console.log("API checks passed");
