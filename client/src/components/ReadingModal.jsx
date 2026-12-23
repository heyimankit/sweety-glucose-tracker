import React, { useEffect } from "react";
import { SLOTS, getToday } from "../api.js";

export default function ReadingModal({
  form,
  error,
  busy,
  onChange,
  onSubmit,
  onClose,
}) {
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !busy) {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [busy, onClose]);

  function handleBackdropClick(event) {
    if (event.target === event.currentTarget && !busy) {
      onClose();
    }
  }

  return (
    <div className="overlay" onClick={handleBackdropClick}>
      <section
        className="panel modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="form-title"
      >
        <h2 id="form-title">{form.id ? "Edit reading" : "Add reading"}</h2>

        <form onSubmit={onSubmit} noValidate>
          <label>
            Date
            <input
              type="date"
              max={getToday()}
              value={form.date}
              onChange={(e) => onChange({ ...form, date: e.target.value })}
            />
          </label>

          <label>
            Time slot
            <select
              value={form.slot}
              onChange={(e) => onChange({ ...form, slot: e.target.value })}
            >
              {SLOTS.map((slot) => (
                <option key={slot}>{slot}</option>
              ))}
            </select>
          </label>

          <label>
            Glucose (mg/dL)
            <input
              type="number"
              min="40"
              max="600"
              placeholder="40 – 600"
              step="1"
              value={form.value}
              onChange={(e) => onChange({ ...form, value: e.target.value })}
            />
          </label>

          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}

          <div className="pagination">
            <button
              type="button"
              className="small"
              disabled={busy}
              onClick={onClose}
            >
              Cancel
            </button>
            <button disabled={busy}>{busy ? "Saving…" : "Save reading"}</button>
          </div>
        </form>
      </section>
    </div>
  );
}
