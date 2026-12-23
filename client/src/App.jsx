import React, { useEffect, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { SLOTS, apiRequest, getToday } from "./api.js";
import AuthForm from "./components/AuthForm.jsx";
import ReadingModal from "./components/ReadingModal.jsx";
import ReadingsTable from "./components/ReadingsTable.jsx";
import ReportCard from "./components/ReportCard.jsx";

const HISTORY_PAGE_SIZE = 10;

function readSavedSession() {
  try {
    return JSON.parse(sessionStorage.getItem("sweety"));
  } catch {
    return null;
  }
}

export default function App() {
  const [session, setSession] = useState(readSavedSession);

  function updateSession(nextSession) {
    setSession(nextSession);
    if (nextSession) {
      sessionStorage.setItem("sweety", JSON.stringify(nextSession));
    } else {
      sessionStorage.removeItem("sweety");
    }
  }

  if (!session) {
    return <AuthForm onLogin={updateSession} />;
  }

  return <Dashboard session={session} onLogout={() => updateSession(null)} />;
}

function Dashboard({ session, onLogout }) {
  const [selectedDate, setSelectedDate] = useState(getToday);
  const [report, setReport] = useState(null);
  const [history, setHistory] = useState(null);
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState(null);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const request = (path, method, body) =>
    apiRequest(path, session.token, method, body);

  function handleRequestError(err) {
    if (err.status === 401) {
      onLogout();
    } else {
      setError(err.message);
    }
  }

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");

    Promise.all([
      request(`/reports?date=${selectedDate}`),
      request(`/readings?page=${page}&limit=${HISTORY_PAGE_SIZE}`),
    ])
      .then(([reportData, historyData]) => {
        if (!active) return;

        setReport(reportData);
        setHistory(historyData);

        const maxPage = Math.max(
          1,
          Math.ceil(historyData.total / HISTORY_PAGE_SIZE),
        );
        if (page > maxPage) {
          setPage(maxPage);
        }
      })
      .catch((err) => {
        if (active) {
          handleRequestError(err);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [selectedDate, page, revision]);

  function openModal(reading = null) {
    if (reading) {
      setForm({ ...reading, value: String(reading.value) });
    } else {
      const nextAvailableSlot =
        SLOTS.find((slot) => !report?.daily.rows.some((r) => r.slot === slot)) ||
        SLOTS[0];
      setForm({ date: selectedDate, slot: nextAvailableSlot, value: "" });
    }

    setFormError("");
    setNotice("");
  }

  async function handleSave(event) {
    event.preventDefault();
    setSaving(true);
    setFormError("");

    const path = form.id ? `/readings/${form.id}` : "/readings";
    const method = form.id ? "PUT" : "POST";
    const payload = {
      date: form.date,
      slot: form.slot,
      value: form.value === "" ? null : Number(form.value),
    };

    try {
      await request(path, method, payload);
      setSelectedDate(form.date);
      setForm(null);
      setNotice("Reading saved.");
      setRevision((count) => count + 1);
    } catch (err) {
      if (err.status === 401) {
        onLogout();
      } else {
        setFormError(err.message);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(reading) {
    const confirmed = window.confirm(
      `Delete ${reading.slot} reading on ${reading.date}?`,
    );
    if (!confirmed) return;

    setError("");
    try {
      await request(`/readings/${reading.id}`, "DELETE");
      setNotice("Reading deleted.");
      setRevision((count) => count + 1);
    } catch (err) {
      handleRequestError(err);
    }
  }

  const totalPages = history
    ? Math.max(1, Math.ceil(history.total / HISTORY_PAGE_SIZE))
    : 1;

  const chartData = report
    ? report.trend.map((reading) => ({
        ...reading,
        label: `${reading.date.slice(5)} ${reading.slot}`,
      }))
    : [];

  return (
    <>
      <header>
        <span className="brand">◈ Sweety</span>
        <div>
          {session.name}
          <button className="small" type="button" onClick={onLogout}>
            Sign out
          </button>
        </div>
      </header>

      <main className="dashboard">
        <div className="heading">
          <div>
            <span className="eyebrow">PERSONAL GLUCOSE JOURNAL</span>
            <h1>Your glucose dashboard</h1>
            <p className="muted">Small steps towards a clearer picture.</p>
          </div>
          <button type="button" onClick={() => openModal()}>
            + Add reading
          </button>
        </div>

        <div className="toolbar">
          <label>
            Report date
            <input
              type="date"
              value={selectedDate}
              max={getToday()}
              onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
            />
          </label>
        </div>

        {error && (
          <p role="alert" className="error">
            {error}{" "}
            <button
              className="small"
              type="button"
              onClick={() => setRevision((count) => count + 1)}
            >
              Retry
            </button>
          </p>
        )}

        {notice && <p role="status">{notice}</p>}

        {loading ? (
          <p role="status">Loading readings…</p>
        ) : (
          report && (
            <>
              <div className="reports">
                <ReportCard title="Daily" report={report.daily} />
                <ReportCard title="Month-to-date" report={report.monthToDate} />
                <ReportCard title="Previous month" report={report.monthly} />
              </div>

              <section className="panel">
                <h2>Month-to-date trend</h2>
                {chartData.length ? (
                  <div style={{ height: 260 }}>
                    <ResponsiveContainer>
                      <LineChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis
                          dataKey="label"
                          interval="preserveStartEnd"
                          minTickGap={30}
                          tickFormatter={(value) => value.slice(0, 5)}
                        />
                        <YAxis />
                        <Tooltip />
                        <Line
                          type="linear"
                          dataKey="value"
                          name="Glucose (mg/dL)"
                          stroke="#087f75"
                          strokeWidth={2}
                          dot={{ r: 3 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <p className="empty">
                    Your trend will appear after you add readings.
                  </p>
                )}
              </section>

              <section className="panel">
                <h2>Daily readings · {report.daily.count}/4</h2>
                <ReadingsTable
                  rows={report.daily.rows}
                  onEdit={openModal}
                  onDelete={handleDelete}
                />
              </section>

              <section className="panel">
                <h2>Reading history</h2>
                <ReadingsTable
                  rows={history.rows}
                  onEdit={openModal}
                  onDelete={handleDelete}
                />

                <div className="pagination">
                  <button
                    className="small"
                    type="button"
                    disabled={page === 1}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    Previous
                  </button>
                  <span>
                    Page {page} of {totalPages}
                  </span>
                  <button
                    className="small"
                    type="button"
                    disabled={page * HISTORY_PAGE_SIZE >= history.total}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </button>
                </div>
              </section>
            </>
          )
        )}

        <footer>For personal tracking only. Not medical advice.</footer>
      </main>

      {form && (
        <ReadingModal
          form={form}
          error={formError}
          busy={saving}
          onChange={setForm}
          onSubmit={handleSave}
          onClose={() => setForm(null)}
        />
      )}
    </>
  );
}
