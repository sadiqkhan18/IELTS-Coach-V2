import React, { useEffect, useRef } from "react";
import { StudyLamp } from "./art";

export const Logo = () => (<span className="sd-logo"><i>IC</i>IELTS-<b>Coach</b></span>);

/** Lamp illustration that tilts gently towards the mouse. */
export function Desk() {
  const ref = useRef(null);
  const tilt = (e) => {
    const r = ref.current.getBoundingClientRect();
    ref.current.style.setProperty("--rx", `${((e.clientY - r.top) / r.height - 0.5) * -5}deg`);
    ref.current.style.setProperty("--ry", `${((e.clientX - r.left) / r.width - 0.5) * 6}deg`);
  };
  const reset = () => { ref.current.style.setProperty("--rx", "0deg"); ref.current.style.setProperty("--ry", "0deg"); };
  return <div ref={ref} className="sd-desk" onMouseMove={tilt} onMouseLeave={reset}><StudyLamp /></div>;
}

/** Fades elements with data-reveal in when they scroll into view. */
export function useReveal() {
  const ref = useRef(null);
  useEffect(() => {
    const items = ref.current.querySelectorAll("[data-reveal]");
    const io = new IntersectionObserver((list) => list.forEach((x) => {
      if (x.isIntersecting) { x.target.classList.add("in"); io.unobserve(x.target); }
    }), { threshold: 0.2 });
    items.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  return ref;
}
