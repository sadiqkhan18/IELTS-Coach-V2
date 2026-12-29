import React, { useState } from "react";
import { Logo, Desk, useReveal } from "./shared";
import "./pages.css";

const SKILLS = [
  ["Speaking", "Record answers and see what the evidence shows."],
  ["Reading", "Original booklets with timed questions."],
  ["Writing", "Practise tasks and review your mistakes."],
  ["Listening", "Listen, answer and check each response."],
];
const STEPS = [
  ["Set your goal", "Create an account and choose your target band."],
  ["Practise", "Work on one skill at a time in a focused workspace."],
  ["Review", "Read the feedback and go back over your mistakes."],
];

export default function Home({ onSignIn, onGetStarted }) {
  const ref = useReveal();
  const [scrolled, setScrolled] = useState(false);
  const go = (id) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });

  return (
    <div className="sd-page sd-home" ref={ref} onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 10)}>
      <header className={`sd-nav${scrolled ? " solid" : ""}`}>
        <Logo />
        <nav>
          <button onClick={() => go("sd-skills")}>Skills</button>
          <button onClick={() => go("sd-how")}>How it works</button>
          <button onClick={() => go("sd-about")}>About</button>
        </nav>
        <div>
          <button className="sd-ghost" onClick={onSignIn}>Sign in</button>
          <button className="sd-btn" onClick={onGetStarted}>Get started <b>→</b></button>
        </div>
      </header>

      <section className="sd-hero">
        <div className="sd-copy">
          <p className="sd-kicker">A focused workspace for real practice</p>
          <h1>
            <span><em>Your personal</em></span>
            <span><em className="accent">AI IELTS Coach.</em></span>
          </h1>
          <p className="sd-lead">Practise all four skills, get meaningful feedback, and walk into test day with confidence.</p>
          <div className="sd-actions">
            <button className="sd-btn big" onClick={onGetStarted}>Start your journey <b>→</b></button>
            <button className="sd-ghost" onClick={() => go("sd-skills")}>Explore skills →</button>
          </div>
          <p className="sd-ticks"><span>✓ No invented scores</span><span>✓ No fake activity</span><span>✓ Clear limitations</span></p>
        </div>
        <Desk />
      </section>

      <section className="sd-grid four" id="sd-skills">
        {SKILLS.map(([title, text], i) => (
          <article key={title} data-reveal style={{ "--d": `${i * 0.12}s` }}><h2>{title}</h2><p>{text}</p></article>
        ))}
      </section>

      <section className="sd-band" id="sd-how">
        <h2 data-reveal>How it works</h2>
        <div className="sd-grid three">
          {STEPS.map(([title, text], i) => (
            <article key={title} data-reveal style={{ "--d": `${i * 0.18}s` }}><i>{i + 1}</i><h3>{title}</h3><p>{text}</p></article>
          ))}
        </div>
      </section>

      <section className="sd-about" id="sd-about">
        <h2 data-reveal>Evidence before estimates.</h2>
        <p data-reveal>Four-skill practice with clear evidence labels, and a private learning desk for tutor conversations, vocabulary review and mistake evidence.</p>
      </section>

      <footer className="sd-foot">IELTS-Coach · AI powered IELTS preparation</footer>
    </div>
  );
}
