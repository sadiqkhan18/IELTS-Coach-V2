import React, { useState } from "react";

const Mail = () => (<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m4 7 8 6 8-6" /></svg>);
const Lock = () => (<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>);
const Eye = ({ off }) => (<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" /><circle cx="12" cy="12" r="3" />{off && <path d="M4 4l16 16" />}</svg>);

/** Shared by all 5 pages. Props: onLogin({email,password,remember}), onForgot(), onRegister() */
export default function AuthLayout({ theme, art, flip = false, background, onLogin, onForgot, onRegister }) {
  const [form, setForm] = useState({ email: "", password: "", remember: false });
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState({ text: "", n: 0 });

  const set = (key) => (e) =>
    setForm((f) => ({ ...f, [key]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));
  const fail = (text) => setError((x) => ({ text, n: x.n + 1 }));

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) return fail("Enter a valid email address.");
    if (!form.password) return fail("Enter your password.");
    if (!onLogin) return fail("Login is not connected yet (pass the onLogin prop).");
    setError({ text: "", n: 0 });
    setBusy(true);
    try {
      await onLogin({ ...form, email: form.email.trim() });
    } catch (err) {
      fail(err?.message || "Could not sign in. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className={`ic-auth ic-${theme}${flip ? " ic-flip" : ""}`}>
      {background}
      <div className="ic-card">
        <section className="ic-art">
          {art}
          <span className="ic-logo">IELTS-Coach</span>
          <div className="ic-headline">
            <h2><span>Read. Speak.</span><span>Succeed.</span></h2>
            <p>Your IELTS preparation starts here.</p>
          </div>
        </section>

        <form className="ic-form" onSubmit={submit} noValidate>
          <h1>Welcome back</h1>
          <p className="ic-sub">Sign in to continue your IELTS practice</p>

          <label className="ic-field">
            <Mail />
            <input type="email" name="email" placeholder="Email address" aria-label="Email address"
              autoComplete="email" value={form.email} onChange={set("email")} />
          </label>

          <label className="ic-field">
            <Lock />
            <input type={show ? "text" : "password"} name="password" placeholder="Password" aria-label="Password"
              autoComplete="current-password" value={form.password} onChange={set("password")} />
            <button type="button" className="ic-eye" onClick={() => setShow((s) => !s)}
              aria-label={show ? "Hide password" : "Show password"}><Eye off={show} /></button>
          </label>

          <div className="ic-row">
            <label><input type="checkbox" checked={form.remember} onChange={set("remember")} /> Remember me</label>
            <button type="button" className="ic-link" onClick={onForgot}>Forgot password?</button>
          </div>

          {/* key restarts the shake on every new error */}
          <p key={error.n} className="ic-error" role="alert">{error.text}</p>

          <button type="submit" className="ic-submit" disabled={busy}>
            {busy ? <><i className="ic-spin" /> Signing in…</> : <>Log In <b>→</b></>}
          </button>

          <p className="ic-new">New student?{" "}
            <button type="button" className="ic-link" onClick={onRegister}>Create an account</button>
          </p>
          <p className="ic-skills">Speaking · Reading · Writing · Listening</p>
        </form>
      </div>
    </main>
  );
}
