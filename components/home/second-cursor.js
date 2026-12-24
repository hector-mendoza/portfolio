import { boxIn, clamp, isCalm } from "./motion";

/** Thrown into a running task when the visitor takes over. */
const STOPPED = Symbol("stopped");
const QUIET_AFTER = 6200;
const easeInOut = (q) => (q < 0.5 ? 4 * q ** 3 : 1 - (-2 * q + 2) ** 3 / 2);

/**
 * The cursor that works on this page. It moves, clicks, talks and runs tasks, and gives way the moment the visitor
 * grabs something: `stop` makes whatever the running task is waiting for throw, so the task ends there.
 * Positions are in pixels from the top left of the page's root element.
 */
export class SecondCursor {
  constructor(line) {
    this.view = { line, quiet: false, plan: null };
    this.position = { x: 0, y: 0 };
    this.run = 0;
    this.busy = false;
    /** True while it holds a racket. The tennis match moves it then. */
    this.playing = false;
    this.parts = null;
    this.timers = new Set();
    this.listeners = new Set();
  }

  /* For useSyncExternalStore. */
  subscribe = (listener) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
  getView = () => this.view;
  show(change) {
    this.view = { ...this.view, ...change };
    for (const listener of this.listeners) listener();
  }

  /** `parts`: root, body, arrow, ring and bubble elements. */
  attach(parts) {
    this.parts = parts;
    const start = this.dock("top");
    this.place(start.x, start.y);
    parts.body.hidden = false;
    this.hush();
  }

  detach() {
    this.run++;
    this.busy = false;
    this.playing = false;
    this.parts = null;
    for (const timer of this.timers) clearTimeout(timer);
    this.timers.clear();
  }

  later(callback, ms) {
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      callback();
    }, ms);
    this.timers.add(timer);
    return timer;
  }

  cancel(timer) {
    clearTimeout(timer);
    this.timers.delete(timer);
  }

  /* Talking */

  say(line) {
    if (!this.parts) return;
    this.show({ line, quiet: false });
    this.hush();
  }

  hush() {
    this.cancel(this.hushTimer);
    this.hushTimer = this.later(() => this.show({ quiet: true }), QUIET_AFTER);
  }

  /** Keeps the bubble on the screen: it flips to the left near the right edge, and above the arrow near the bottom. */
  lean() {
    if (!this.parts) return;
    const { root, bubble } = this.parts;
    const { x, y } = this.position;
    const page = root.offsetWidth;
    const width = bubble.offsetWidth;
    const above = y > window.innerHeight - root.getBoundingClientRect().top - 130;
    const left = x + 40 + width > page - 8;
    const noRoom = left && x - width < 6;
    Object.assign(bubble.style, {
      left: left ? (noRoom ? `${page - width - 8 - x}px` : "auto") : "26px",
      right: left && !noRoom ? "4px" : "auto",
      top: above ? "auto" : "28px",
      bottom: above ? "10px" : "auto",
      borderRadius: above ? `19px 19px ${left ? "5px 19px" : "19px 5px"}` : left ? "19px 5px 19px 19px" : "5px 19px 19px 19px",
      transformOrigin: `${left ? "right" : "left"} ${above ? "bottom" : "top"}`,
    });
  }

  /* Moving. Every method below can be awaited, and throws if the visitor takes over. */

  place(x, y) {
    this.position = { x, y };
    this.parts.body.style.transform = `translate(${x}px, ${y}px)`;
    this.lean();
  }

  wait(ms) {
    const { run } = this;
    return new Promise((resolve, reject) => {
      this.later(() => (run === this.run ? resolve() : reject(STOPPED)), isCalm() ? Math.min(ms, 60) : ms);
    });
  }

  /** `onMove` is called along the way, for carrying something. */
  move(x, y, onMove) {
    const { run } = this;
    const top = -this.parts.root.getBoundingClientRect().top;
    // Coming from off the screen, start at its edge instead of crossing the whole page.
    const from = onMove ? this.position : { x: this.position.x, y: clamp(this.position.y, top - 40, top + window.innerHeight + 40) };
    const dx = x - from.x;
    const dy = y - from.y;
    const distance = Math.hypot(dx, dy) || 1;
    const duration = isCalm() ? 1 : Math.min(1000, 300 + distance * 0.55);
    const bend = Math.min(60, distance * 0.12);

    return new Promise((resolve, reject) => {
      const start = performance.now();
      const tick = (now) => {
        if (run !== this.run || !this.parts) return reject(STOPPED);
        const progress = clamp((now - start) / duration, 0, 1);
        const eased = easeInOut(progress);
        const side = (Math.sin(eased * Math.PI) * bend) / distance;
        this.place(from.x + dx * eased + dy * side, from.y + dy * eased - dx * side);
        onMove?.(this.position.x, this.position.y);
        if (progress < 1) requestAnimationFrame(tick);
        else resolve();
      };
      requestAnimationFrame(tick);
    });
  }

  /** To a point inside `el`, as fractions of its size. */
  toElement(el, across = 0.5, down = 0.5) {
    const box = boxIn(this.parts.root, el);
    return this.move(box.x + box.w * across, box.y + box.h * down);
  }

  /** Each section has a resting place for the cursor: an empty element marked data-dock. */
  dock(section) {
    const { root } = this.parts;
    const { x, y } = boxIn(root, root.querySelector(`[data-dock="${section}"]`));
    return { x: Math.min(x, root.offsetWidth - 60), y };
  }

  toDock(section) {
    const { x, y } = this.dock(section);
    return this.move(x, y);
  }

  press() {
    if (!isCalm()) {
      this.parts.arrow.animate([{ transform: "scale(1)" }, { transform: "scale(.78)" }, { transform: "scale(1)" }], { duration: 260, easing: "ease-out" });
      this.parts.ring.animate([{ transform: "scale(.2)", opacity: 1 }, { transform: "scale(1.2)", opacity: 0 }], { duration: 480, easing: "cubic-bezier(.1,.7,.3,1)" });
    }
    return this.wait(200);
  }

  async type(text, put) {
    if (isCalm()) return put(text);
    for (let length = 1; length <= text.length; length++) {
      put(text.slice(0, length));
      await this.wait(".,?".includes(text[length - 1]) ? 210 : 24);
    }
  }

  /** A move nobody waits for. */
  wander(x, y) {
    this.run++;
    this.move(x, y).catch(ignoreStop);
  }

  rest(section) {
    const { x, y } = this.dock(section);
    this.wander(x, y);
  }

  /* Tasks */

  /**
   * Runs `body`, showing `steps` as a checklist (null for none). `body` gets a function that marks the current step.
   * Resolves to false when the visitor interrupted it.
   */
  async task(steps, body) {
    const run = ++this.run;
    const at = (step) => {
      if (run === this.run) this.show({ plan: steps && { steps, step } });
    };
    this.busy = true;
    at(0);
    try {
      await body(at);
      if (run !== this.run) return false;
      if (steps) {
        at(steps.length);
        await this.wait(1400);
        this.show({ plan: null });
      }
      return true;
    } catch (error) {
      ignoreStop(error);
      return false;
    } finally {
      if (run === this.run) this.busy = false;
    }
  }

  stop() {
    this.run++;
    this.busy = false;
    this.show({ plan: null });
  }

  /** The visitor grabbed something: drop everything, and say so if there was something to drop. */
  giveWay(line = "Oh. Your turn.") {
    if (!this.busy) return;
    this.stop();
    if (line) this.say(line);
  }
}

export function ignoreStop(error) {
  if (error !== STOPPED) throw error;
}
