import React from "react";

const LETTERS = ["A", "θ", "B", "ð", "C", "ʃ", "Aa", "iː", "ŋ", "E", "?", "W", "L", "R", "S", "æ"];

/** Decorative page background: colour blobs, rising letters and small flying books. */
export default function Background() {
  return (
    <div className="ic-bg" aria-hidden="true">
      <i className="ic-blob" /><i className="ic-blob" /><i className="ic-blob" />
      {LETTERS.map((t, i) => (
        <span key={t + i} className="ic-up-letter" style={{
          left: `${(i * 37 + 3) % 97}%`, fontSize: 20 + ((i * 13) % 26),
          animationDuration: `${13 + (i % 6) * 2}s`, animationDelay: `-${(i * 2.3) % 17}s`,
        }}>{t}</span>
      ))}
      {[8, 34, 62, 86].map((top, i) => (
        <svg key={top} className="ic-fly" viewBox="0 0 48 32" style={{
          top: `${top}%`, animationDuration: `${18 + i * 4}s`, animationDelay: `-${i * 6}s`,
        }}>
          <path d="M24 6 C16 0 8 1 2 4 v24 c6-3 14-3 22 2 8-5 16-5 22-2 V4 C40 1 32 0 24 6 Z M24 6 v24" />
        </svg>
      ))}
    </div>
  );
}
