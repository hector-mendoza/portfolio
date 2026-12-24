"use client";

import { useEffect, useRef, useState } from "react";
import { CAREER_LANES, FIRST_YEAR, LAST_YEAR, YEAR_LINES } from "@/lib/career";
import { Ask, SectionAsks, useStage } from "@/components/stage/stage-context";
import { EASE_OUT, Loop, animate, boxIn, clamp, isCalm, spring } from "@/components/stage/motion";
import shared from "@/components/stage/stage.module.css";
import styles from "./experience.module.css";

const START = 2024;
const SPAN = LAST_YEAR - FIRST_YEAR;
/** The zero at the end is where a wheel rolls on from nine. */
const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0];
const STEPS = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 };

const inRange = (year) => clamp(year, FIRST_YEAR, LAST_YEAR);
const percent = (year) => ((year - FIRST_YEAR) / SPAN) * 100;

/** How far each wheel has turned, in digits. The tens move while the ones roll from nine to zero. */
function wheels(year) {
  const ones = year % 10;
  return [(Math.floor(year / 10) % 10) + Math.max(0, ones - 9), ones];
}

function Wheel({ turn, ref }) {
  return (
    <span ref={ref} className={styles.wheel} style={{ transform: `translateY(${-turn}em)` }}>
      {DIGITS.map((digit, index) => (
        <span key={index}>{digit}</span>
      ))}
    </span>
  );
}

function Span({ span, active }) {
  const { label, kind, from, to } = span;
  const left = percent(from);
  const width = percent(to) - left;
  return (
    <>
      <span
        className={styles.span}
        data-kind={kind}
        data-active={active || undefined}
        style={{ left: `calc(${left}% + 2px)`, width: `calc(${width}% - 4px)` }}
      />
      {kind === "short" ? (
        <span className={styles.label} style={{ left: `calc(${left + width}% + 10px)` }}>
          {label}
        </span>
      ) : (
        <span className={styles.label} data-active={active || undefined} style={{ left: `calc(${left}% + 16px)` }}>
          {label}
        </span>
      )}
    </>
  );
}

export default function Experience() {
  const { cursor } = useStage();
  const [year, setYear] = useState(START);
  const numberRef = useRef(null);
  const tensRef = useRef(null);
  const onesRef = useRef(null);
  const lineRef = useRef(null);
  const rulerRef = useRef(null);
  const headRef = useRef(null);
  const dial = useRef({ now: START, goal: START, speed: 0, grip: null, loop: null });

  useEffect(() => {
    const state = dial.current;
    const pointer = { year: state.now };
    const speed = { year: 0 };
    let shown = Math.round(state.now);
    state.loop = new Loop((passed) => {
      let moving = false;
      if (isCalm()) {
        pointer.year = state.goal;
      } else {
        const [pull, drag] = state.grip ? [0.4, 0.5] : [0.09, 0.74];
        moving = spring(pointer, speed, "year", state.goal, pull, drag, passed) > 0.002 || state.grip !== null;
        if (!moving) pointer.year = state.goal;
      }
      const [tens, ones] = wheels(pointer.year);
      tensRef.current.style.transform = `translateY(${-tens}em)`;
      onesRef.current.style.transform = `translateY(${-ones}em)`;
      headRef.current.style.left = `${percent(pointer.year)}%`;
      const rounded = Math.round(pointer.year);
      if (rounded !== shown) {
        shown = rounded;
        setYear(rounded);
      }
      return moving;
    });
    return () => state.loop.stop();
  }, []);

  useEffect(() => {
    animate(lineRef.current, { transform: ["translateY(16px)", "none"], opacity: [0, 1] }, { duration: 300, easing: EASE_OUT });
  }, [year]);

  function turnTo(goal) {
    dial.current.goal = inRange(goal);
    dial.current.loop.start();
  }

  /* The number moves with the pointer, a digit's width or so per year. The ruler jumps to it. */

  function grab(event, onRuler) {
    event.currentTarget.setPointerCapture(event.pointerId);
    cursor.giveWay();
    const ruler = rulerRef.current.getBoundingClientRect();
    if (onRuler) turnTo(FIRST_YEAR + ((event.clientX - ruler.left) / ruler.width) * SPAN);
    dial.current.grip = {
      x: event.clientX,
      year: dial.current.goal,
      perYear: onRuler ? ruler.width / SPAN : numberRef.current.getBoundingClientRect().width / 9,
    };
    dial.current.loop.start();
  }

  function drag(event) {
    const { grip } = dial.current;
    if (grip) turnTo(grip.year + (event.clientX - grip.x) / grip.perYear);
  }

  function letGo() {
    if (!dial.current.grip) return;
    dial.current.grip = null;
    turnTo(Math.round(dial.current.goal));
  }

  const grips = (onRuler) => ({
    onPointerDown: (event) => grab(event, onRuler),
    onPointerMove: drag,
    onPointerUp: letGo,
    onPointerCancel: letGo,
  });

  function onKeyDown(event) {
    const step = STEPS[event.key];
    if (event.key === "Home") turnTo(FIRST_YEAR);
    else if (event.key === "End") turnTo(LAST_YEAR);
    else if (step) turnTo(Math.round(dial.current.goal) + step);
    else return;
    event.preventDefault();
  }

  /** The cursor drags the ruler through `years`. */
  function visit(years, first, last) {
    cursor.task(null, async () => {
      cursor.say(first);
      for (const to of years) {
        const ruler = boxIn(rulerRef.current.closest("[data-stage]"), rulerRef.current);
        const xOf = (value) => ruler.x + (percent(value) / 100) * ruler.w;
        await cursor.move(xOf(dial.current.goal), ruler.y + 12);
        await cursor.press();
        await cursor.move(xOf(to), ruler.y + 12, (x) => turnTo(FIRST_YEAR + ((x - ruler.x) / ruler.w) * SPAN));
        turnTo(to);
        await cursor.wait(500);
      }
      cursor.say(last);
    });
  }

  const [tens, ones] = wheels(START);

  return (
    <section id="experience" data-section="" className={`${shared.section} ${styles.section}`}>
      <h2 className={shared.title}>I tend to stay</h2>
      <div className={styles.year}>
        <span data-dock="experience" className={`${shared.dock} ${styles.dock}`} />
        <div
          ref={numberRef}
          className={styles.number}
          role="slider"
          tabIndex={0}
          aria-label="Year"
          aria-valuemin={FIRST_YEAR}
          aria-valuemax={LAST_YEAR}
          aria-valuenow={year}
          aria-valuetext={`${year}. ${YEAR_LINES[year]}`}
          onKeyDown={onKeyDown}
          {...grips(false)}
        >
          <span>2</span>
          <span>0</span>
          <Wheel ref={tensRef} turn={tens} />
          <Wheel ref={onesRef} turn={ones} />
        </div>
        <p className={styles.line}>
          <span ref={lineRef}>{YEAR_LINES[year]}</span>
        </p>
      </div>

      <div ref={rulerRef} className={styles.ruler} {...grips(true)}>
        {CAREER_LANES.map((lane, index) => (
          <div key={index} className={styles.lane}>
            {lane.map((span) => (
              <Span key={span.label} span={span} active={year >= span.from && year <= span.to} />
            ))}
          </div>
        ))}
        <span ref={headRef} aria-hidden="true" className={styles.head} style={{ left: `${percent(START)}%` }} />
      </div>

      <SectionAsks section="experience">
        <Ask onClick={() => visit([2017], "Way back.", "This one.")}>First job?</Ask>
        <Ask onClick={() => visit([2017, 2023], "Hold on.", "Six years. Loyal type.")}>Longest job?</Ask>
        <Ask onClick={() => visit([LAST_YEAR], "Good question.", "Nobody tells me anything.")}>What&apos;s next?</Ask>
      </SectionAsks>
    </section>
  );
}
