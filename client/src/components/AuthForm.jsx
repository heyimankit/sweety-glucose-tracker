import React, { useState } from "react";
import { apiRequest } from "../api.js";

export default function AuthForm({ onLogin }) {
  const [isRegister, setIsRegister] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);

    const payload = Object.fromEntries(new FormData(event.currentTarget));
    const endpoint = isRegister ? "/auth/register" : "/auth/login";

    try {
      const result = await apiRequest(endpoint, null, "POST", payload);
      if (isRegister) {
        setIsRegister(false);
        setNotice(result.message);
      } else {
        onLogin(result);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function toggleMode() {
    setIsRegister((prev) => !prev);
    setError("");
    setNotice("");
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
        <h2>{isRegister ? "Create your account" : "Welcome back"}</h2>
        <p className="muted">
          {isRegister
            ? "Start your glucose journal."
            : "Sign in to your private journal."}
        </p>

        <form onSubmit={handleSubmit}>
          {isRegister && (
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
              minLength={isRegister ? 8 : undefined}
              autoComplete={isRegister ? "new-password" : "current-password"}
            />
          </label>

          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}

          {notice && <p role="status">{notice}</p>}

          <button disabled={busy}>
            {busy ? "Please wait…" : isRegister ? "Create account" : "Sign in"}
          </button>
        </form>

        <button className="link" type="button" onClick={toggleMode}>
          {isRegister
            ? "Already registered? Sign in"
            : "New here? Create an account"}
        </button>
      </section>
    </main>
  );
}
