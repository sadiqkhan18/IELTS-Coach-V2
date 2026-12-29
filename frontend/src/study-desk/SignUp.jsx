import React, { useState } from "react";
import { Logo, Desk } from "./shared";
import "./pages.css";

const BANDS = ["5.5", "6.0", "6.5", "7.0", "7.5", "8.0"];

/** onRegister({name,email,password,targetBand}) - throw an Error to show a message. */
export default function SignUp({ onRegister, onSignIn, minPassword = 8 }) {
  const [form, setForm] = useState({ name: "", email: "", password: "", targetBand: "6.5" });
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState({ text: "", n: 0 });
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const fail = (text) => setError((x) => ({ text, n: x.n + 1 }));
  const strength = Math.min(1, form.password.length / minPassword);

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    if (!form.name.trim()) return fail("Enter your name.");
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) return fail("Enter a valid email address.");
    if (form.password.length < minPassword) return fail(`Password needs at least ${minPassword} characters.`);
    if (!onRegister) return fail("Sign up is not connected yet (pass the onRegister prop).");
    setError({ text: "", n: 0 });
    setBusy(true);
    try {
      await onRegister({ ...form, name: form.name.trim(), email: form.email.trim() });
    } catch (err) {
      fail(err?.message || "Could not create the account. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="sd-page sd-signup">
      <aside>
        <Logo />
        <Desk />
        <h2>Set your goal.<br /><span>Start practising.</span></h2>
        <p>Speaking · Reading · Writing · Listening</p>
      </aside>
      <main>
        <form onSubmit={submit} noValidate>
          <h1>Create your account</h1>
          <p className="sd-sub">Already have an account? <button type="button" className="sd-link" onClick={onSignIn}>Sign in</button></p>

          <label>Full name<input name="name" autoComplete="name" placeholder="Enter your name" value={form.name} onChange={set("name")} /></label>
          <label>Email address<input name="email" type="email" autoComplete="email" placeholder="you@example.com" value={form.email} onChange={set("email")} /></label>
          <label>Password
            <span className="sd-pass">
              <input name="password" type={show ? "text" : "password"} autoComplete="new-password"
                placeholder={`At least ${minPassword} characters`} value={form.password} onChange={set("password")} />
              <button type="button" onClick={() => setShow((s) => !s)}>{show ? "Hide" : "Show"}</button>
            </span>
          </label>
          <span className="sd-meter" aria-hidden="true"><i style={{ width: `${strength * 100}%` }} className={strength === 1 ? "ok" : ""} /></span>

          <fieldset>
            <legend>Target band</legend>
            {BANDS.map((b) => (
              <button type="button" key={b} aria-pressed={form.targetBand === b}
                onClick={() => setForm((f) => ({ ...f, targetBand: b }))}>{b}</button>
            ))}
          </fieldset>

          <p key={error.n} className="sd-error" role="alert">{error.text}</p>
          <button type="submit" className="sd-btn wide" disabled={busy}>
            {busy ? <><u className="sd-spin" /> Creating…</> : <>Create account <b>→</b></>}
          </button>
        </form>
      </main>
    </div>
  );
}
