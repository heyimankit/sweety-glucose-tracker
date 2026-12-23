export const slots = [
  "Morning (fasting)",
  "After breakfast",
  "After lunch",
  "After dinner",
];

export function today() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: process.env.APP_TIMEZONE || "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function validDate(dateStr) {
  if (typeof dateStr !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return false;
  }

  const parsed = new Date(dateStr);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === dateStr;
}

export function validate({ date, slot, value }, currentDate = today()) {
  if (value === undefined || value === null || value === "") {
    return "Please enter a glucose value.";
  }

  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 40 ||
    value > 600
  ) {
    return "Value must be between 40 and 600 mg/dl.";
  }

  if (!validDate(date)) {
    return "Please enter a valid date.";
  }

  if (date > currentDate) {
    return "Date cannot be in the future.";
  }

  if (!slots.includes(slot)) {
    return "Please select a valid time slot.";
  }

  return null;
}

export function ranges(dateStr) {
  const monthStart = `${dateStr.slice(0, 7)}-01`;

  // Day 0 of the selected month rolls back to the last day of the previous month.
  const prevMonthEnd = new Date(`${monthStart}T00:00:00Z`);
  prevMonthEnd.setUTCDate(0);
  const prevMonthLast = prevMonthEnd.toISOString().slice(0, 10);

  return {
    daily: [dateStr, dateStr],
    monthToDate: [monthStart, dateStr],
    monthly: [`${prevMonthLast.slice(0, 7)}-01`, prevMonthLast],
  };
}
