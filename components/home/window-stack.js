import { Loop, clamp, isCalm, isSmall, spring } from "@/components/stage/motion";

/** How far down its title bar a window is held. */
const GRIP = 24;
const KEYS = ["x", "y", "scale"];

/**
 * The windows on the first screen. CSS puts each one in its place; x and y here are distances from that place, so a
 * window with nothing to do sits at 0, 0. Windows follow their goal on a spring.
 */
export class WindowStack {
  constructor(hero, elements, tilts) {
    this.hero = hero;
    this.windows = elements.map((element, index) => ({
      element,
      tilt: tilts[index],
      now: { x: 0, y: 0, scale: 1, tilt: tilts[index] },
      goal: { x: 0, y: 0, scale: 1, tilt: tilts[index] },
      speed: { x: 0, y: 0, scale: 0, tilt: 0 },
      carried: false,
    }));
    this.held = null;
    this.top = elements.length;
    this.loop = new Loop((passed) => this.step(passed));
    this.draw();
  }

  place(pane) {
    const { offsetLeft: left, offsetTop: top, offsetWidth: width } = pane.element;
    return { left, top, width };
  }

  goals(tidy) {
    return this.windows.map((pane, index) => {
      if (!tidy) return { x: 0, y: 0, scale: 1, tilt: pane.tilt };
      const { left, top, width } = this.place(pane);
      const { offsetWidth: page, offsetHeight: height } = this.hero;
      if (isSmall()) {
        const inner = page - 36;
        return {
          x: 18 + (index % 2) * inner * 0.52 - left,
          y: height * 0.45 + Math.floor(index / 2) * 165 - top,
          scale: (inner * 0.48) / width,
          tilt: 0,
        };
      }
      const unit = page / 1440;
      return {
        x: (50 + index * 337) * unit - left,
        y: clamp(window.innerHeight - 250 * unit - 120, 275, 450) - top,
        scale: (330 * unit) / width,
        tilt: 0,
      };
    });
  }

  /** Sends every window to its place, in a row or scattered. */
  settle(tidy) {
    this.goals(tidy).forEach((goal, index) => Object.assign(this.windows[index].goal, goal));
    this.loop.start();
  }

  raise(pane) {
    pane.element.style.zIndex = ++this.top;
  }

  /* The visitor drags one. */

  grab(index, event) {
    const pane = this.windows[index];
    this.held = {
      pane,
      dx: event.clientX - pane.now.x,
      dy: event.clientY - pane.now.y,
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
    };
    this.raise(pane);
    this.loop.start();
  }

  drag(event) {
    const { held } = this;
    if (!held) return;
    if (Math.hypot(event.clientX - held.startX, event.clientY - held.startY) > 5) held.moved = true;
    held.pane.goal.x = event.clientX - held.dx;
    held.pane.goal.y = event.clientY - held.dy;
  }

  /** Lets go, with some of the speed it had. Returns whether the window was moved at all. */
  release() {
    const { held } = this;
    if (!held) return false;
    this.held = null;
    if (held.moved) {
      const { now, speed, goal } = held.pane;
      const { left, top, width: fullWidth } = this.place(held.pane);
      const width = fullWidth * now.scale;
      goal.x = clamp(left + now.x + speed.x * 7, width * -0.4, this.hero.offsetWidth - width * 0.6) - left;
      goal.y = clamp(top + now.y + speed.y * 7, 10, this.hero.offsetHeight - width * 0.42) - top;
    }
    this.loop.start();
    return held.moved;
  }

  /* The second cursor moves one. The hero starts where the page does, so its positions are the cursor's. */

  async carry(cursor, index, goal) {
    const pane = this.windows[index];
    const { left, top, width } = this.place(pane);
    const middle = width * pane.now.scale * 0.5;
    await cursor.move(left + pane.now.x + middle, top + pane.now.y + GRIP);
    await cursor.press();
    this.raise(pane);
    pane.carried = true;
    try {
      await cursor.move(left + goal.x + width * goal.scale * 0.5, top + goal.y + GRIP * goal.scale, (x, y) => {
        pane.goal.x = x - middle - left;
        pane.goal.y = y - GRIP - top;
        this.loop.start();
      });
      Object.assign(pane.goal, goal);
    } finally {
      pane.carried = false;
      this.loop.start();
    }
  }

  step(passed) {
    let moving = this.held !== null;
    for (const pane of this.windows) {
      const { now, goal, speed } = pane;
      if (isCalm()) {
        Object.assign(now, goal);
        continue;
      }
      const held = this.held?.pane === pane;
      const [pull, drag] = held ? [0.42, 0.5] : [0.1, 0.76];
      let unrest = 0;
      for (const key of KEYS) unrest += spring(now, speed, key, goal[key], pull, drag, passed) * (key === "scale" ? 200 : 1);
      const lean = held || pane.carried ? clamp(speed.x * 0.5, -9, 9) : 0;
      unrest += spring(now, speed, "tilt", goal.tilt + lean, 0.12, 0.74, passed);
      if (unrest > 0.15) moving = true;
    }
    this.draw();
    return moving;
  }

  draw() {
    for (const { element, now } of this.windows) {
      element.style.transform = `translate(${now.x}px, ${now.y}px) rotate(${now.tilt}deg) scale(${now.scale})`;
    }
  }

  destroy() {
    this.loop.stop();
  }
}
