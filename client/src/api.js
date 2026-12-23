export const SLOTS = [
  "Morning (fasting)",
  "After breakfast",
  "After lunch",
  "After dinner",
];

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:4000/api";
const APP_TIMEZONE = import.meta.env.VITE_APP_TIMEZONE || "Asia/Kolkata";

const displayDateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export function getToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function formatDisplayDate(isoDate) {
  return displayDateFormatter.format(new Date(`${isoDate}T00:00:00Z`));
}

export async function apiRequest(path, token, method = "GET", body) {
  const response = await fetch(API_BASE + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  let data = null;
  if (response.status !== 204) {
    const text = await response.text();
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const err = new Error(data?.error || `Request failed (${response.status}).`);
    err.status = response.status;
    throw err;
  }

  return data;
}
