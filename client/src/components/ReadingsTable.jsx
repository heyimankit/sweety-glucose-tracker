import React from "react";

export default function ReadingsTable({ rows, onEdit, onDelete }) {
  if (!rows.length) {
    return (
      <p className="empty">No readings yet. Add a reading to get started.</p>
    );
  }

  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            <th>Date</th>
            <th>Time slot</th>
            <th>mg/dL</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((reading) => (
            <tr key={reading.id}>
              <td>{reading.date}</td>
              <td>{reading.slot}</td>
              <td>
                <strong>{reading.value}</strong>
              </td>
              <td>
                <button
                  className="small"
                  type="button"
                  onClick={() => onEdit(reading)}
                >
                  Edit
                </button>{" "}
                <button
                  className="small danger"
                  type="button"
                  onClick={() => onDelete(reading)}
                >
                  Delete
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
