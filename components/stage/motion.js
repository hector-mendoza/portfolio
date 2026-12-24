export const EASE_OUT = "cubic-bezier(.2,.9,.2,1)";
export const EASE_SWEEP = "cubic-bezier(.7,0,.12,1)";
export const EASE_POP = "cubic-bezier(.3,1.35,.5,1)";

const matches = (query) => typeof window !== "undefined" && window.matchMedia(query).matches;

/** True when the visitor asked for less motion. Read at the moment of moving, so a changed setting applies at once. */
export const isCalm = () => matches("(prefers-reduced-motion: reduce)");
export const isTouch = () => matches("(hover: none)");
/** The same width as the phone rules in the style sheets of this folder. */
export const isSmall = () => matches("(max-width: 899px)");

export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

/** Where `el` sits inside `frame`, in pixels. */
export function boxIn(frame, el) {
  const a = frame.getBoundingClientRect();
  const b = el.getBoundingClientRect();
  return { x: b.left - a.left, y: b.top - a.top, w: b.width, h: b.height };
}

/** element.animate that does nothing for visitors who asked for less motion. */
export function animate(el, keyframes, options) {
  if (!el || isCalm()) return null;
  return el.animate(keyframes, options);
}

/** Calls `step` once per frame until it returns false. `step` gets the time passed, counted in 60 Hz frames. */
export class Loop {
  constructor(step) {
    this.step = step;
    this.frame = 0;
  }

  start() {
    if (this.frame) return;
    let last = performance.now();
    const tick = (now) => {
      const passed = clamp((now - last) / (1000 / 60), 0.1, 2.5);
      last = now;
      this.frame = 0;
      if (this.step(passed) !== false && !this.frame) this.frame = requestAnimationFrame(tick);
    };
    this.frame = requestAnimationFrame(tick);
  }

  stop() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }
}

/** Moves `state[key]` one step towards `target` on a spring and returns how far from rest it is. */
export function spring(state, speed, key, target, pull, drag, passed) {
  speed[key] = (speed[key] + (target - state[key]) * pull * passed) * drag ** passed;
  state[key] += speed[key] * passed;
  return Math.abs(speed[key]) + Math.abs(target - state[key]);
}
