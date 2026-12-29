import React from "react";

const Svg = ({ children }) => (
  <svg className="ic-scene" viewBox="0 0 540 640" preserveAspectRatio="xMidYMid slice" aria-hidden="true">{children}</svg>
);
const delay = (s) => ({ animationDelay: `${s}s` });
export function StudyLamp() {
  return (
    <Svg>
      <rect width="540" height="640" fill="#173a33" />
      <path className="ic-beam" d="M300 175 h90 L520 455 H150 Z" fill="#f6e3a8" />
      <rect x="0" y="455" width="540" height="185" fill="#4a2c1c" />
      <rect x="0" y="455" width="540" height="12" fill="#6e4329" />
      <rect x="340" y="175" width="10" height="280" fill="#c9a55c" />
      <rect x="305" y="443" width="80" height="12" rx="5" fill="#c9a55c" />
      <path d="M285 175 q60 -70 120 0 z" fill="#2f8f6d" />
      {[[400, 425, 115, "#3f6d8c"], [412, 397, 95, "#c9914a"], [398, 369, 100, "#7a9e7e"]].map(([x, y, w, f], i) => (
        <g key={y} className="ic-drop" style={delay(0.35 + i * 0.2)}>
          <rect x={x} y={y} width={w} height="28" rx="5" fill={f} />
          <rect x={x + w - 34} y={y + 5} width="28" height="18" rx="2" fill="#f7ecd6" />
        </g>
      ))}
      <g className="ic-book">
        <path d="M55 318 v132 q75 -24 130 10 q55 -34 130 -10 V318 z" fill="#7b2434" />
        <path d="M68 310 q65 -45 117 6 v128 q-52 -35 -117 -13 z" fill="#fbf6e6" />
        <path d="M302 310 q-65 -45 -117 6 v128 q52 -35 117 -13 z" fill="#fbf6e6" />
        <path className="ic-turn" d="M185 316 q52 -51 117 -6 v121 q-65 -22 -117 13 z" fill="#fffdf4" />
        <g fill="none" stroke="#c9b68a" strokeWidth="4" strokeLinecap="round">
          {[0, 1, 2, 3].map((i) => (
            <g key={i}>
              <path className="ic-draw" style={delay(0.9 + i * 0.15)} d={`M88 ${338 + i * 24} q40 -22 80 2`} />
              <path className="ic-draw" style={delay(1.5 + i * 0.15)} d={`M202 ${340 + i * 24} q40 -24 80 -2`} />
            </g>
          ))}
        </g>
      </g>
      {Array.from({ length: 18 }, (_, i) => (
        <circle key={i} className="ic-dust" style={delay(i * 0.4)} cx={240 + ((i * 47) % 210)} cy={240 + ((i * 71) % 190)} r={1.5 + (i % 3)} />
      ))}
      {/* floating alphabet and sounds, like design 3 */}
      {[["A", 55, 150], ["B", 125, 215], ["θ", 160, 125], ["ð", 225, 190], ["ʃ", 250, 110], ["Aa?", 420, 135], ["iː", 485, 225], ["ŋ", 60, 260], ["C", 470, 320]].map(([t, x, y], i) => (
        <text key={t} className="ic-float" style={delay(i * 0.4)} x={x} y={y}>{t}</text>
      ))}
      {/* letters rising out of the open book */}
      {["a", "b", "c", "I", "E", "L", "T", "S"].map((t, i) => (
        <text key={"r" + t} className="ic-letter" style={delay(1.5 + i * 0.75)} x={95 + ((i * 53) % 185)} y="315">{t}</text>
      ))}
      {/* cup with steam */}
      <path d="M22 418 h44 v30 q0 10 -10 10 h-24 q-10 0 -10 -10 z" fill="#f1dfc0" />
      <path d="M22 426 q-18 8 0 20" fill="none" stroke="#f1dfc0" strokeWidth="5" />
      {[32, 45, 58].map((x, i) => (
        <path key={x} className="ic-steam" style={delay(i * 0.8)} d={`M${x} 408 q-10 -14 0 -28 q10 -14 0 -28`} />
      ))}
      {/* twinkling stars and a shooting star */}
      {Array.from({ length: 14 }, (_, i) => (
        <circle key={"s" + i} className="ic-star" style={delay(i * 0.35)} cx={25 + ((i * 83) % 500)} cy={75 + ((i * 41) % 150)} r={1.5 + (i % 2)} />
      ))}
      <path className="ic-shoot" d="M430 80 l70 -28" />
    </Svg>
  );
}
