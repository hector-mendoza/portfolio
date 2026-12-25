import { animate, boxIn, clamp } from "@/components/stage/motion";

const POINTS_TO_WIN = 4;
/** Where in a shot the ball bounces, and where it is out of reach. */
const BOUNCE = 0.72;
const PASSED = 1.32;

const spread = (from, to) => from + Math.random() * (to - from);
const mix = (from, to, part) => from + (to - from) * part;

function heightAt(part, peak) {
  if (part < BOUNCE) return 4 * peak * (part / BOUNCE) * (1 - part / BOUNCE);
  const after = (part - BOUNCE) / 0.6;
  return Math.max(0, 4 * peak * 0.42 * after * (1 - after));
}

/**
 * A first-to-four game against the second cursor. The visitor plays on the left. The ball flies from shot to shot; a
 * racket that is near enough when it comes past hits it back by itself.
 */
export class TennisMatch {
  /** `parts`: court, mine, theirs, ball and shade elements. `onBall` gets where the ball is on the court, every frame. */
  constructor({ parts, cursor, isEasy, onBall, onPoint, onEnd }) {
    Object.assign(this, { parts, cursor, isEasy, onBall, onPoint, onEnd });
    this.width = parts.court.clientWidth;
    this.height = parts.court.clientHeight;
    const mine = { x: this.width * 0.14, y: this.height * 0.5 };
    this.me = { ...mine, speedY: 0 };
    this.goal = { ...mine };
    this.them = { x: this.width * 0.86, y: this.height * 0.5 };
    this.ball = { ...mine };
    this.score = { me: 0, them: 0 };
    this.shot = null;
    this.rally = 0;
    /** Between points the ball stays where the last one ended. */
    this.paused = false;
    this.timers = new Set();
    this.show(true);
    this.later(() => this.hit("me"), 900);
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.play);
  }

  show(visible) {
    const { mine, theirs, ball, shade } = this.parts;
    for (const element of [mine, theirs, ball, shade]) element.style.opacity = visible ? 1 : 0;
  }

  later(callback, ms) {
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      callback();
    }, ms);
    this.timers.add(timer);
  }

  stop() {
    cancelAnimationFrame(this.frame);
    for (const timer of this.timers) clearTimeout(timer);
    this.timers.clear();
    this.show(false);
  }

  aim(x, y) {
    this.goal = { x: clamp(x, 20, this.width * 0.46), y: clamp(y, 0, this.height) };
  }

  nudge(dx, dy) {
    this.aim(this.goal.x + dx, this.goal.y + dy);
  }

  hit(by) {
    const { ball, height } = this;
    const mine = by === "me";
    const easy = this.isEasy();
    this.rally++;
    // The visitor's racket sends the ball where it was moving.
    const aim = mine ? ball.y + this.me.speedY * 13 + spread(-0.25, 0.25) * height : height * spread(0.14, 0.86);
    this.shot = {
      by,
      from: { ...ball },
      to: {
        x: this.width * (mine ? spread(0.8, 0.9) : spread(0.1, 0.22)),
        y: clamp(aim, height * 0.16, height * 0.84),
      },
      passed: 0,
      duration: Math.max(easy ? 980 : 700, (easy ? 1350 : 1150) - this.rally * 28),
      peak: spread(70, 120),
    };
    // The cursor misses more as the rally goes on, and when it is winning.
    const chance = easy ? 0.42 : Math.min(0.55, 0.1 + 0.055 * this.rally + (this.score.me < this.score.them ? 0.12 : 0));
    this.miss = mine && this.rally > 1 && Math.random() < chance ? (Math.random() < 0.5 ? -96 : 96) : 0;
    const racket = (mine ? this.parts.mine : this.parts.theirs).firstElementChild;
    animate(
      racket,
      { transform: ["scale(1) rotate(0deg)", `scale(1.16) rotate(${mine ? 16 : -16}deg)`, "none"] },
      { duration: 240, easing: "ease-out" },
    );
  }

  play = (now) => {
    const seconds = Math.min(0.04, (now - this.last) / 1000);
    this.last = now;
    const { me, goal, ball } = this;
    const beforeY = me.y;
    const follow = 1 - 0.62 ** (seconds * 60);
    me.x += (goal.x - me.x) * follow;
    me.y += (goal.y - me.y) * follow;
    me.speedY = me.y - beforeY;

    let lift = 0;
    if (this.shot) lift = this.fly(seconds);
    else if (!this.paused) Object.assign(ball, { x: me.x + 8, y: me.y });
    this.runToBall(seconds);

    this.draw(lift);
    this.frame = requestAnimationFrame(this.play);
  };

  fly(seconds) {
    const { shot, ball, me } = this;
    shot.passed += seconds * 1000;
    const part = shot.passed / shot.duration;
    ball.x = mix(shot.from.x, shot.to.x, part);
    ball.y = mix(shot.from.y, shot.to.y, part);
    const lift = heightAt(part, shot.peak);
    if (shot.by === "me") {
      if (part >= 0.94 && !this.miss) this.hit("them");
      else if (part > PASSED) this.point("me");
    } else if (part > 0.5 && part < 1.3 && Math.hypot(me.x - ball.x, me.y - ball.y) < 66) this.hit("me");
    else if (part > PASSED) this.point("them");
    return lift;
  }

  runToBall(seconds) {
    const { shot, them } = this;
    const coming = shot?.by === "me";
    const goal = coming
      ? { x: mix(shot.from.x, shot.to.x, 0.98), y: mix(shot.from.y, shot.to.y, 0.98) + this.miss }
      : { x: this.width * 0.85, y: this.height * 0.5 };
    const dx = goal.x - them.x;
    const dy = goal.y - them.y;
    const distance = Math.hypot(dx, dy) || 1;
    const step = Math.min(distance * (1 - 0.84 ** (seconds * 60)), 1500 * seconds);
    them.x += (dx / distance) * step;
    them.y += (dy / distance) * step;
    if (coming && !this.miss && shot.passed / shot.duration > 0.7) {
      them.x += (goal.x - them.x) * 0.25;
      them.y += (goal.y - them.y) * 0.25;
    }
  }

  draw(lift) {
    const { me, them, ball, parts } = this;
    const put = (element, x, y, scale = 1) => {
      element.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
    };
    put(parts.mine, me.x, me.y);
    put(parts.theirs, them.x, them.y);
    put(parts.ball, ball.x, ball.y, 1 + lift / 130);
    put(parts.shade, ball.x + 5 + lift * 0.35, ball.y + 7 + lift * 0.45);
    const court = boxIn(parts.court.closest("[data-stage]"), parts.court);
    this.cursor.place(court.x + them.x + 5, court.y + them.y + 8);
    this.onBall(ball.x, ball.y - lift);
  }

  point(winner) {
    this.shot = null;
    this.rally = 0;
    this.paused = true;
    this.score = { ...this.score, [winner]: this.score[winner] + 1 };
    const over = this.score[winner] === POINTS_TO_WIN;
    this.onPoint(winner, this.score, over);
    if (over) {
      this.later(() => this.onEnd(), 1700);
      return;
    }
    // Whoever won the point serves next.
    this.later(() => {
      if (winner === "me") {
        this.paused = false;
        this.later(() => this.hit("me"), 350);
      } else {
        Object.assign(this.ball, this.them);
        this.paused = false;
        this.hit("them");
      }
    }, 850);
  }
}
