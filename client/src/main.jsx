import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import "./style.css";
const slots = [
  "Morning (fasting)",
  "After breakfast",
  "After lunch",
  "After dinner",
];
const today = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: import.meta.env.VITE_APP_TIMEZONE || "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const formatDate = (iso) => dateFormatter.format(new Date(iso + "T00:00:00Z"));
const API = import.meta.env.VITE_API_URL || "http://localhost:4000/api";
async function request(path, token, method = "GET", body) {
  const r = await fetch(API + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  let data = null;
  if (r.status !== 204) {
    const text = await r.text();
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }
  }
  if (!r.ok) {
    const e = new Error(data?.error || `Request failed (${r.status}).`);
    e.status = r.status;
    throw e;
  }
  return data;
}
function App() {
  const [session, setSession] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem("sweety"));
    } catch {
      return null;
    }
  });
  function login(s) {
    setSession(s);
    if (s) sessionStorage.setItem("sweety", JSON.stringify(s));
    else sessionStorage.removeItem("sweety");
  }
  return session ? (
    <Dashboard session={session} logout={() => login(null)} />
  ) : (
    <Auth login={login} />
  );
}
function Auth({ login }) {
  const [register, setRegister] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    const data = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const r = await request(
        "/auth/" + (register ? "register" : "login"),
        null,
        "POST",
        data,
      );
      if (register) {
        setRegister(false);
        setNotice(r.message);
      } else login(r);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="auth">
      <section className="intro">
        <span className="brand">◈ Sweety</span>
        <h1>
          A little care.
          <br />
          Every day.
        </h1>
        <p>
          Your personal blood glucose journal. Record readings and see your
          patterns in one calm space.
        </p>
      </section>
      <section className="panel authform">
        <h2>{register ? "Create your account" : "Welcome back"}</h2>
        <p className="muted">
          {register
            ? "Start your glucose journal."
            : "Sign in to your private journal."}
        </p>
        <form onSubmit={submit}>
          {register && (
            <label>
              Name
              <input name="name" required maxLength="100" autoComplete="name" />
            </label>
          )}
          <label>
            Email
            <input name="email" type="email" required autoComplete="email" />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              required
              minLength={register ? 8 : undefined}
              autoComplete={register ? "new-password" : "current-password"}
            />
          </label>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          {notice && <p role="status">{notice}</p>}
          <button disabled={busy}>
            {busy ? "Please wait…" : register ? "Create account" : "Sign in"}
          </button>
        </form>
        <button
          className="link"
          onClick={() => {
            setRegister(!register);
            setError("");
            setNotice("");
          }}
        >
          {register
            ? "Already registered? Sign in"
            : "New here? Create an account"}
        </button>
      </section>
    </main>
  );
}
function Dashboard({ session, logout }) {
  const [date, setDate] = useState(today),
    [report, setReport] = useState(null),
    [history, setHistory] = useState(null),
    [page, setPage] = useState(1),
    [revision, setRevision] = useState(0),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [form, setForm] = useState(null),
    [formError, setFormError] = useState(""),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState("");
  const api = (p, m, b) => request(p, session.token, m, b);
  function handle(e) {
    if (e.status === 401) logout();
    else setError(e.message);
  }
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    Promise.all([
      api("/reports?date=" + date),
      api("/readings?page=" + page + "&limit=10"),
    ])
      .then(([r, h]) => {
        if (active) {
          setReport(r);
          setHistory(h);
          if (page > Math.max(1, Math.ceil(h.total / 10)))
            setPage(Math.max(1, Math.ceil(h.total / 10)));
        }
      })
      .catch((e) => {
        if (active) handle(e);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [date, page, revision]);
  useEffect(() => {
    if (!form) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape" && !busy) setForm(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [form, busy]);
  function open(r) {
    setForm(
      r
        ? { ...r, value: String(r.value) }
        : {
            date,
            slot:
              slots.find(
                (s) => !report?.daily.rows.some((r) => r.slot === s),
              ) || slots[0],
            value: "",
          },
    );
    setFormError("");
    setNotice("");
  }
  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setFormError("");
    try {
      await api(
        "/readings" + (form.id ? "/" + form.id : ""),
        form.id ? "PUT" : "POST",
        {
          date: form.date,
          slot: form.slot,
          value: form.value === "" ? null : Number(form.value),
        },
      );
      setDate(form.date);
      setForm(null);
      setNotice("Reading saved.");
      setRevision((v) => v + 1);
    } catch (e) {
      if (e.status === 401) logout();
      else setFormError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function remove(r) {
    if (!confirm(`Delete ${r.slot} reading on ${r.date}?`)) return;
    setError("");
    try {
      await api("/readings/" + r.id, "DELETE");
      setNotice("Reading deleted.");
      setRevision((v) => v + 1);
    } catch (e) {
      handle(e);
    }
  }
  function table(rows) {
    return rows.length ? (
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
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.date}</td>
                <td>{r.slot}</td>
                <td>
                  <strong>{r.value}</strong>
                </td>
                <td>
                  <button className="small" onClick={() => open(r)}>
                    Edit
                  </button>{" "}
                  <button className="small danger" onClick={() => remove(r)}>
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    ) : (
      <p className="empty">No readings yet. Add a reading to get started.</p>
    );
  }
  return (
    <>
      <header>
        <span className="brand">◈ Sweety</span>
        <div>
          {session.name}{" "}
          <button className="small" onClick={logout}>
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
          <button onClick={() => open()}>+ Add reading</button>
        </div>
        <div className="toolbar">
          <label>
            Report date{" "}
            <input
              type="date"
              value={date}
              max={today()}
              onChange={(e) => e.target.value && setDate(e.target.value)}
            />
          </label>
        </div>
        {error && (
          <p role="alert" className="error">
            {error}{" "}
            <button className="small" onClick={() => setRevision((v) => v + 1)}>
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
                {[
                  ["Daily", "daily"],
                  ["Month-to-date", "monthToDate"],
                  ["Previous month", "monthly"],
                ].map(([label, key]) => {
                  const r = report[key];
                  return (
                    <section className="panel" key={key}>
                      <h2>{label}</h2>
                      <p className="muted">
                        {r.start === r.end
                          ? formatDate(r.start)
                          : `${formatDate(r.start)} – ${formatDate(r.end)}`}
                      </p>
                      {r.count ? (
                        <div className="stats">
                          {[
                            ["Average", r.average.toFixed(1)],
                            ["Highest", r.highest],
                            ["Lowest", r.lowest],
                            ["Readings", r.count],
                          ].map(([l, v]) => (
                            <div key={l}>
                              <span>{l}</span>
                              <strong>{v}</strong>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="empty">No readings in this period.</p>
                      )}
                    </section>
                  );
                })}
              </div>
              <section className="panel">
                <h2>Month-to-date trend</h2>
                {report.trend.length ? (
                  <div style={{ height: 260 }}>
                    <ResponsiveContainer>
                      <LineChart
                        data={report.trend.map((r) => ({
                          ...r,
                          label: r.date.slice(5) + " " + r.slot,
                        }))}
                      >
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis
                          dataKey="label"
                          interval="preserveStartEnd"
                          minTickGap={30}
                          tickFormatter={(v) => v.slice(0, 5)}
                        />
                        <YAxis unit="" />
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
                {table(report.daily.rows)}
              </section>
              <section className="panel">
                <h2>Reading history</h2>
                {table(history.rows)}
                <div className="pagination">
                  <button
                    className="small"
                    disabled={page === 1}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    Previous
                  </button>
                  <span>
                    Page {page} of {Math.max(1, Math.ceil(history.total / 10))}
                  </span>
                  <button
                    className="small"
                    disabled={page * 10 >= history.total}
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
        <div
          className="overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget && !busy) setForm(null);
          }}
        >
          <section
            className="panel modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="form-title"
          >
            <h2 id="form-title">{form.id ? "Edit reading" : "Add reading"}</h2>
            <form onSubmit={save} noValidate>
              <label>
                Date
                <input
                  type="date"
                  max={today()}
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                />
              </label>
              <label>
                Time slot
                <select
                  value={form.slot}
                  onChange={(e) => setForm({ ...form, slot: e.target.value })}
                >
                  {slots.map((s) => (
                    <option key={s}>{s}</option>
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
                  onChange={(e) => setForm({ ...form, value: e.target.value })}
                />
              </label>
              {formError && (
                <p className="error" role="alert">
                  {formError}
                </p>
              )}
              <div className="pagination">
                <button
                  type="button"
                  className="small"
                  disabled={busy}
                  onClick={() => setForm(null)}
                >
                  Cancel
                </button>
                <button disabled={busy}>
                  {busy ? "Saving…" : "Save reading"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
