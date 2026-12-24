import { EASE_OUT, Loop, animate, boxIn, clamp, isCalm, spring } from "@/components/stage/motion";

/** From a plug's tip to where its cable starts. */
const PLUG_LENGTH = 71;
/** How far a plug has to be pulled to come out, and how near it has to be to go back in. */
const OUT_AFTER = 40;
const IN_WITHIN = 74;

const nextFrame = () => new Promise(requestAnimationFrame);

async function overTime(duration, draw) {
  const start = performance.now();
  let progress = 0;
  while (progress < 1) {
    progress = clamp(((await nextFrame()) - start) / duration, 0, 1);
    draw(progress);
  }
}

/**
 * Three cables between the booking form and the devices. A plug's x and y are the position of its tip on the bench.
 * `hand` is where a hand holds it, the visitor's or the second cursor's.
 */
export class Cables {
  constructor({ bench, spark, onChange }) {
    const all = (selector) => [...bench.querySelectorAll(selector)];
    this.bench = bench;
    this.spark = spark;
    this.onChange = onChange;
    this.jacks = all("[data-jack]");
    this.sockets = all("[data-socket]");
    this.devices = all("[data-device]");
    this.lines = all("[data-cable]");
    this.waiting = new Set();
    this.plugs = all("[data-plug]").map((element) => ({
      element,
      connected: true,
      hand: null,
      now: { x: 0, y: 0 },
      speed: { x: 0, y: 0 },
      sway: 0,
      swaySpeed: 0,
      tilt: 0,
    }));
    this.loop = new Loop((passed) => this.step(passed));
    this.fit();
  }

  ends(index) {
    const jack = boxIn(this.bench, this.jacks[index]);
    const socket = boxIn(this.bench, this.sockets[index]);
    return {
      jack: { x: jack.x + jack.w / 2, y: jack.y + jack.h - 3 },
      socket: { x: socket.x + socket.w / 2, y: socket.y + 11 },
    };
  }

  /** The bench changed size. */
  fit() {
    this.plugs.forEach((plug, index) => {
      if (plug.connected && !plug.hand) Object.assign(plug.now, this.ends(index).socket);
    });
    this.draw();
  }

  get firstLoose() {
    return this.plugs.findIndex((plug) => !plug.connected);
  }

  get isHeld() {
    return this.plugs.some((plug) => plug.hand);
  }

  hold(index, point = this.plugs[index].now) {
    this.plugs[index].hand = { ...point };
    this.loop.start();
  }

  letGo(index) {
    this.plugs[index].hand = null;
    this.loop.start();
  }

  pull(index, point) {
    this.hold(index, point);
    const { socket } = this.ends(index);
    if (this.plugs[index].connected && Math.hypot(point.x - socket.x, point.y - socket.y) > OUT_AFTER) this.unplug(index);
  }

  /** Lets go of a loose plug. It goes in when it is near its socket. */
  drop(index) {
    const { connected, now } = this.plugs[index];
    const { socket } = this.ends(index);
    this.letGo(index);
    if (connected || Math.hypot(now.x - socket.x, now.y - socket.y) >= IN_WITHIN) return false;
    this.plugIn(index);
    return true;
  }

  unplug(index) {
    this.plugs[index].connected = false;
    animate(
      this.devices[index],
      { transform: ["none", "translateY(7px)", "translateY(-3px)", "none"] },
      { duration: 320, easing: "ease-out" },
    );
    this.changed();
  }

  plugIn(index) {
    this.plugs[index].connected = true;
    this.letGo(index);
    animate(this.devices[index], { transform: ["none", "translateY(9px)", "none"] }, { duration: 260, easing: EASE_OUT });
    this.changed();
  }

  changed() {
    this.loop.start();
    this.onChange(this.plugs.map((plug) => plug.connected));
    for (const check of this.waiting) check();
  }

  whenConnected(index) {
    return new Promise((resolve) => {
      const check = () => {
        if (!this.plugs[index].connected) return;
        this.waiting.delete(check);
        resolve();
      };
      this.waiting.add(check);
      check();
    });
  }

  /** Sends a spark down a cable. Resolves to whether it reached the device, or fell out of a loose plug. */
  async send(index) {
    const plug = this.plugs[index];
    if (isCalm()) return plug.connected;
    const { spark } = this;
    const put = (x, y, opacity) => {
      spark.setAttribute("cx", x);
      spark.setAttribute("cy", y);
      spark.setAttribute("opacity", opacity);
    };
    const path = this.lines[index].querySelector("path");
    await overTime(520, (progress) => {
      const point = path.getPointAtLength(path.getTotalLength() * progress * progress * (3 - 2 * progress));
      put(point.x, point.y, 1);
    });
    const { connected } = plug;
    if (!connected) {
      const { x, y } = plug.now;
      await overTime(620, (progress) => put(x + progress * 30, y + progress * progress * 240, 1 - progress));
    }
    spark.setAttribute("opacity", 0);
    return connected;
  }

  step(passed) {
    let moving = false;
    this.plugs.forEach((plug, index) => {
      const { jack, socket } = this.ends(index);
      let goal = socket;
      let pull = 0.34;
      let drag = 0.62;
      if (plug.hand) {
        goal = plug.hand;
        pull = 0.42;
        drag = 0.5;
        if (plug.connected) {
          // Still in its socket, it only gives a little.
          const dx = plug.hand.x - socket.x;
          const dy = plug.hand.y - socket.y;
          const give = Math.min(1, 9 / (Math.hypot(dx, dy) || 1));
          goal = { x: socket.x + dx * give, y: socket.y + dy * give };
        }
      } else if (!plug.connected) {
        goal = { x: jack.x + (socket.x - jack.x) * 0.3, y: jack.y + (socket.y - jack.y) * 0.78 };
        pull = 0.035;
        drag = 0.93;
      }

      if (isCalm()) {
        Object.assign(plug.now, goal);
        Object.assign(plug, { sway: 0, tilt: 0 });
        return;
      }
      let unrest = spring(plug.now, plug.speed, "x", goal.x, pull, drag, passed);
      unrest += spring(plug.now, plug.speed, "y", goal.y, pull, drag, passed);
      plug.swaySpeed = (plug.swaySpeed + (plug.speed.x * 0.3 - plug.sway * 0.07) * passed) * 0.88 ** passed;
      plug.sway += plug.swaySpeed * passed;
      const lean = plug.connected ? 0 : clamp(plug.speed.x * 1.6, -26, 26);
      plug.tilt += (lean - plug.tilt) * Math.min(1, 0.2 * passed);
      unrest += Math.abs(plug.swaySpeed) + Math.abs(plug.sway) * 0.2;
      if (plug.hand || unrest > 0.4) moving = true;
    });
    this.draw();
    return moving;
  }

  draw() {
    this.plugs.forEach(({ element, connected, now, sway, tilt }, index) => {
      const { jack } = this.ends(index);
      const angle = (tilt * Math.PI) / 180;
      const top = { x: now.x + Math.sin(angle) * PLUG_LENGTH, y: now.y - Math.cos(angle) * PLUG_LENGTH };
      const slack = Math.max(46, Math.hypot(top.x - jack.x, top.y - jack.y) * 0.52);
      const path =
        `M${jack.x} ${jack.y}` +
        `C${jack.x + sway} ${jack.y + slack} ` +
        `${top.x + sway * 0.6 + Math.sin(angle) * slack} ${top.y - Math.cos(angle) * slack} ${top.x} ${top.y}`;
      element.style.transform = `translate(${now.x}px, ${now.y}px) rotate(${tilt}deg)`;
      element.style.zIndex = connected ? 2 : 5;
      for (const line of this.lines[index].querySelectorAll("path")) line.setAttribute("d", path);
    });
  }

  destroy() {
    this.loop.stop();
    this.waiting.clear();
  }
}
