import { Loop, clamp, isCalm, spring } from "@/components/stage/motion";

/** The seam's rest is this far above the bottom of the screen. */
const REST_HEIGHT = 84;

/**
 * The elastic edge between the open project's page and the next one. The next page lies on top, cut along the seam.
 * `edge` is how far left the seam is at its ends, `middle` at its bulge, and `y` the height of the bulge.
 */
export class Seam {
  constructor({ panel, handle, onThrough }) {
    this.panel = panel;
    this.handle = handle;
    this.onThrough = onThrough;
    this.page = null;
    this.pull = null;
    this.turning = false;
    this.loop = new Loop((passed) => this.step(passed));
  }

  get width() {
    return this.panel.offsetWidth;
  }

  get height() {
    return this.panel.offsetHeight;
  }

  get narrow() {
    return this.width < 700;
  }

  /** Puts the seam out of sight on the right, with `page` behind it. `slideIn` brings it to its rest. */
  reset(page) {
    this.clear();
    this.page = page;
    this.pull = null;
    this.turning = false;
    this.now = { edge: this.width + 90, middle: this.width + 90, y: this.height - REST_HEIGHT };
    this.speed = { edge: 0, middle: 0 };
    this.settle();
    this.draw();
  }

  slideIn() {
    this.loop.start();
  }

  settle() {
    this.goal = { x: this.width - (this.narrow ? 20 : 54), y: this.height - REST_HEIGHT };
  }

  /** The window changed size. */
  fit() {
    if (!this.page || this.turning) return;
    this.settle();
    this.now.y = this.goal.y;
    this.loop.start();
  }

  /** Where the handle rests, in the panel. */
  get restingHandle() {
    return {
      x: this.width - (this.narrow ? 20 : 54) - this.handle.offsetWidth + (this.narrow ? 6 : 24),
      y: this.height - REST_HEIGHT - 30,
    };
  }

  grab(event) {
    if (!this.page || this.turning) return;
    this.pull = { startX: event.clientX, dx: event.clientX - this.now.middle, moved: false };
    this.loop.start();
  }

  drag(event) {
    if (!this.pull) return;
    if (Math.abs(event.clientX - this.pull.startX) > 5) this.pull.moved = true;
    this.goal = {
      x: Math.min(this.width + 10, event.clientX - this.pull.dx),
      y: clamp(event.clientY - this.panel.getBoundingClientRect().top, 60, this.height - 60),
    };
    this.loop.start();
  }

  /** Lets go of the handle. Returns false when the seam falls back instead of turning the page. */
  release() {
    if (!this.pull) return true;
    const { moved } = this.pull;
    this.pull = null;
    if (!moved || this.now.middle < this.width * 0.66 || this.speed.middle < -9) {
      this.turn();
      return true;
    }
    this.cancel();
    return false;
  }

  cancel() {
    this.pull = null;
    if (this.turning) return;
    this.settle();
    this.loop.start();
  }

  turn() {
    if (!this.page || this.turning) return;
    this.turning = true;
    this.goal.x = -260;
    this.loop.start();
  }

  step(passed) {
    if (!this.page) return false;
    const { now, speed, goal } = this;
    let unrest = 0;
    if (isCalm()) {
      Object.assign(now, { edge: goal.x, middle: goal.x, y: goal.y });
    } else {
      const [pull, drag] = this.pull ? [0.5, 0.45] : [0.15, 0.76];
      unrest += spring(now, speed, "middle", goal.x, pull, drag, passed);
      unrest += spring(now, speed, "edge", goal.x, 0.075, 0.78, passed);
      now.y += (goal.y - now.y) * Math.min(1, 0.3 * passed);
      unrest += Math.abs(goal.y - now.y);
    }
    this.draw();
    if (this.turning && now.edge < 0 && now.middle < 0) {
      this.clear();
      this.onThrough();
      return false;
    }
    return this.pull !== null || unrest > 0.3;
  }

  draw() {
    const { width, height } = this;
    const { edge, middle, y } = this.now;
    const reach = Math.min(height * 0.46, 330);
    const far = width + 200;
    const bottom = Math.max(height, y + reach);
    this.page.style.clipPath =
      `path("M${far} 0L${edge} 0L${edge} ${y - reach}` +
      `C${edge} ${y - reach * 0.5} ${middle} ${y - reach * 0.42} ${middle} ${y}` +
      `C${middle} ${y + reach * 0.42} ${edge} ${y + reach * 0.5} ${edge} ${y + reach}` +
      `L${edge} ${bottom}L${far} ${bottom}Z")`;
    this.handle.style.transform = `translate(${middle - this.handle.offsetWidth + (this.narrow ? 6 : 24)}px, ${y - 30}px)`;
  }

  clear() {
    this.loop.stop();
    if (this.page) this.page.style.clipPath = "";
    this.page = null;
  }
}
