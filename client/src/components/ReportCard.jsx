import React from "react";
import { formatDisplayDate } from "../api.js";

export default function ReportCard({ title, report }) {
  const dateRange =
    report.start === report.end
      ? formatDisplayDate(report.start)
      : `${formatDisplayDate(report.start)} – ${formatDisplayDate(report.end)}`;

  const metrics = report.count
    ? [
        ["Average", report.average.toFixed(1)],
        ["Highest", report.highest],
        ["Lowest", report.lowest],
        ["Readings", report.count],
      ]
    : [];

  return (
    <section className="panel">
      <h2>{title}</h2>
      <p className="muted">{dateRange}</p>

      {report.count ? (
        <div className="stats">
          {metrics.map(([label, value]) => (
            <div key={label}>
              <span>{label}</span>
              <strong>{value}</strong>
            </div>
          ))}
        </div>
      ) : (
        <p className="empty">No readings in this period.</p>
      )}
    </section>
  );
}
