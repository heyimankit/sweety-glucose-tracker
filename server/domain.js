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
export function validDate(d) {
  return (
    typeof d === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(d) &&
    !isNaN(Date.parse(d)) &&
    new Date(d).toISOString().slice(0, 10) === d
  );
}
export function validate({ date, slot, value }, now = today()) {
  if (value === undefined || value === null || value === "")
    return "Please enter a glucose value.";
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 40 ||
    value > 600
  )
    return "Value must be between 40 and 600 mg/dl.";
  if (!validDate(date)) return "Please enter a valid date.";
  if (date > now) return "Date cannot be in the future.";
  if (!slots.includes(slot)) return "Please select a valid time slot.";
  return null;
}
export function ranges(d) {
  const first = d.slice(0, 7) + "-01";
  const end = new Date(first + "T00:00:00Z");
  end.setUTCDate(0);
  const last = end.toISOString().slice(0, 10);
  return {
    daily: [d, d],
    monthToDate: [first, d],
    monthly: [last.slice(0, 7) + "-01", last],
  };
}
