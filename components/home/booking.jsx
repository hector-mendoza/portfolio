"use client";

import { useEffect, useRef, useState } from "react";
import { PERSON } from "@/lib/site";
import { Cables } from "./cables";
import { Ask, SectionAsks, useStage } from "@/components/stage/stage-context";
import { EASE_OUT, animate, boxIn, clamp } from "@/components/stage/motion";
import shared from "@/components/stage/stage.module.css";
import styles from "./booking.module.css";

/** What the form asks for, in order. Each device is at the end of a cable. */
const SYSTEMS = [
  { name: "the calendar", asking: "Asking the calendar", cable: "#1f4fd1", jack: "20%" },
  { name: "payments", asking: "Taking the payment", cable: "#d3222a", jack: "50%" },
  { name: "the door", asking: "Telling the door", cable: "#0d7a52", jack: "80%" },
];
const WHEN = "Saturday, 10 pm";
const BUTTON = { idle: "Book it", asking: "Booking", stuck: "Waiting", done: "Book again" };
const CAUGHT = ["I saw that.", "Really?", "Again?"];
const FIXED = ["There.", "Fixed. Again."];
const IDLE = { phase: "idle", step: 0, answered: 0 };

function statusOf({ phase, step }) {
  if (phase === "asking") return SYSTEMS[step].asking;
  if (phase === "stuck") return `No answer from ${SYSTEMS[step].name}`;
  return phase === "done" ? `You're in. ${WHEN}` : WHEN;
}

function Plug({ color }) {
  return (
    <svg viewBox="0 0 52 74" aria-hidden="true">
      <path d="M16 50v20M36 50v20" stroke="#dfe5ea" strokeWidth="7" strokeLinecap="round" />
      <path d="M16 50v20M36 50v20" stroke="#7d8790" strokeWidth="2" strokeLinecap="round" transform="translate(2.5 0)" />
      <path
        d="M19 2h14a4 4 0 0 1 4 4v8h4a7 7 0 0 1 7 7v26a8 8 0 0 1-8 8H12a8 8 0 0 1-8-8V21a7 7 0 0 1 7-7h4V6a4 4 0 0 1 4-4z"
        fill={color}
      />
      <path d="M12 22h28M12 30h28M12 38h28" stroke="rgb(0 0 0 / 0.28)" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/** What I do for a living, as something to play with: a booking that needs three systems to answer. */
export default function Booking() {
  const { cursor, section, projectOpen } = useStage();
  const sectionRef = useRef(null);
  const benchRef = useRef(null);
  const guestsRef = useRef(null);
  const moreRef = useRef(null);
  const bookRef = useRef(null);
  const sparkRef = useRef(null);
  const cablesRef = useRef(null);
  const run = useRef(0);
  const counts = useRef({ pulled: 0, fixed: 0 });
  const [guests, setGuests] = useState(2);
  const [booking, setBooking] = useState(IDLE);
  const [connected, setConnected] = useState([true, true, true]);
  const anyLoose = connected.includes(false);
  const onScreen = section === "job" && !projectOpen;

  const latest = useRef(null);
  useEffect(() => {
    latest.current = { guests, onScreen };
  });

  useEffect(() => {
    const cables = new Cables({ bench: benchRef.current, spark: sparkRef.current, onChange: setConnected });
    cablesRef.current = cables;
    const observer = new ResizeObserver(() => cables.fit());
    observer.observe(benchRef.current);
    const runs = run;
    return () => {
      runs.current++;
      observer.disconnect();
      cables.destroy();
    };
  }, []);

  /* The bench is the frame for plugs, the page for the cursor. */
  function benchOnPage() {
    return boxIn(benchRef.current.closest("[data-stage]"), benchRef.current);
  }

  /** The cursor takes a plug by its body, above the tip. */
  function toPlug(index) {
    const bench = benchOnPage();
    const { now } = cablesRef.current.plugs[index];
    return cursor.move(bench.x + now.x + 2, bench.y + now.y - 42);
  }

  function carryPlug(index, x, y, gripHeight = 42) {
    const bench = benchOnPage();
    return cursor.move(bench.x + x + 2, bench.y + y - gripHeight, (cursorX, cursorY) => {
      cablesRef.current.hold(index, { x: cursorX - 2 - bench.x, y: cursorY + 42 - bench.y });
    });
  }

  async function fix(index) {
    const cables = cablesRef.current;
    await toPlug(index);
    cables.hold(index);
    try {
      await cursor.press();
      const { socket } = cables.ends(index);
      await carryPlug(index, socket.x, socket.y, 62);
      cables.plugIn(index);
    } finally {
      cables.letGo(index);
    }
    await cursor.press();
    await cursor.toDock("job");
  }

  // A loose plug bothers the cursor. It puts it back as soon as it can.
  const fixRef = useRef(fix);
  useEffect(() => {
    fixRef.current = fix;
  });
  useEffect(() => {
    if (!anyLoose || !onScreen) return;
    let over = false;
    let timer;
    const tryToFix = async () => {
      const index = cablesRef.current.firstLoose;
      if (over || index < 0) return;
      if (!cursor.busy && !cablesRef.current.isHeld) {
        await cursor.task(null, async () => {
          await fixRef.current(index);
          cursor.say(FIXED[counts.current.fixed++] ?? "Same cable, same me.");
        });
      }
      if (!over) timer = setTimeout(tryToFix, 1300);
    };
    timer = setTimeout(tryToFix, 1300);
    return () => {
      over = true;
      clearTimeout(timer);
    };
  }, [anyLoose, onScreen, cursor]);

  function caught() {
    cursor.say(CAUGHT[counts.current.pulled++] ?? "I can do this all day.");
  }

  /* The visitor and the plugs */

  const grip = useRef(null);

  function pointOnBench(event) {
    const bench = benchRef.current.getBoundingClientRect();
    return { x: event.clientX - bench.left, y: event.clientY - bench.top };
  }

  function grabPlug(index, event) {
    event.currentTarget.setPointerCapture(event.pointerId);
    cursor.giveWay(null);
    const { now } = cablesRef.current.plugs[index];
    const point = pointOnBench(event);
    grip.current = { x: point.x - now.x, y: point.y - now.y };
    cablesRef.current.hold(index);
  }

  function dragPlug(index, event) {
    if (!grip.current) return;
    const point = pointOnBench(event);
    const wasConnected = cablesRef.current.plugs[index].connected;
    cablesRef.current.pull(index, { x: point.x - grip.current.x, y: point.y - grip.current.y });
    if (wasConnected && !cablesRef.current.plugs[index].connected) caught();
  }

  function dropPlug(index) {
    if (!grip.current) return;
    grip.current = null;
    if (cablesRef.current.drop(index)) cursor.say("Thank you.");
  }

  function togglePlug(index) {
    const cables = cablesRef.current;
    cursor.giveWay(null);
    if (cables.plugs[index].connected) {
      cables.unplug(index);
      caught();
    } else {
      cables.plugIn(index);
      cursor.say("Thank you.");
    }
  }

  /* The form */

  function changeGuests(by) {
    const to = clamp(latest.current.guests + by, 1, 12);
    if (to === latest.current.guests) return;
    latest.current.guests = to;
    setGuests(to);
    setBooking((now) => (now.phase === "done" ? IDLE : now));
    animate(
      guestsRef.current,
      { transform: [`translateY(${by > 0 ? 60 : -60}%)`, "none"], opacity: [0, 1] },
      { duration: 260, easing: EASE_OUT },
    );
  }

  async function book() {
    if (booking.phase === "asking" || booking.phase === "stuck") return;
    const cables = cablesRef.current;
    const mine = ++run.current;
    let trouble = false;
    for (let step = 0; step < SYSTEMS.length; step++) {
      setBooking({ phase: "asking", step, answered: step });
      while (!(await cables.send(step))) {
        if (mine !== run.current) return;
        trouble = true;
        setBooking({ phase: "stuck", step, answered: step });
        await cables.whenConnected(step);
        await new Promise((resolve) => setTimeout(resolve, 260));
        if (mine !== run.current) return;
        setBooking({ phase: "asking", step, answered: step });
      }
      if (mine !== run.current) return;
      setBooking({ phase: "asking", step, answered: step + 1 });
      animate(
        cables.devices[step].querySelector("[data-screen]"),
        { transform: ["scale(1)", "scale(1.09)", "scale(1)"] },
        { duration: 300, easing: "ease-out" },
      );
      await new Promise((resolve) => setTimeout(resolve, 260));
      if (mine !== run.current) return;
    }
    setBooking({ phase: "done", step: SYSTEMS.length - 1, answered: SYSTEMS.length });
    if (latest.current.onScreen) cursor.say(trouble ? "Nobody noticed. Well, you did." : "Nobody noticed. Perfect.");
  }

  /* Requests */

  function bookForMe() {
    cursor.task(["Press the button", "Watch the cables"], async (at) => {
      cursor.say(`Table for ${guests}. Coming up.`);
      await cursor.toElement(bookRef.current, 0.5, 0.55);
      await cursor.press();
      at(1);
      book();
      await cursor.wait(1700);
    });
  }

  function bookForEight() {
    cursor.task(["Count the friends", "Book it"], async (at) => {
      cursor.say("Big night.");
      await cursor.toElement(moreRef.current);
      while (latest.current.guests < 8) {
        cursor.press().catch(() => {}); // The wait below stops the task.
        changeGuests(1);
        await cursor.wait(190);
      }
      at(1);
      await cursor.toElement(bookRef.current);
      await cursor.press();
      book();
    });
  }

  function pullSomething() {
    const index = 1;
    const cables = cablesRef.current;
    if (!cables.plugs[index].connected) return;
    cursor.task(["Ask permission", "Pull it anyway", "Put it back"], async (at) => {
      cursor.say("I'm not allowed to.");
      await toPlug(index);
      await cursor.wait(900);
      at(1);
      cursor.say("But you asked.");
      await cursor.press();
      const { x, y } = cables.plugs[index].now;
      cables.hold(index);
      cables.unplug(index);
      try {
        await carryPlug(index, x + 88, y - 88);
        await cursor.wait(700);
      } finally {
        cables.letGo(index);
      }
      await cursor.wait(900);
      at(2);
      await fix(index);
      cursor.say("That never happened.");
    });
  }

  const screen = (index, before, after) => (connected[index] ? (booking.answered > index ? after : before) : "No cable");

  return (
    <section ref={sectionRef} id="job" data-section="" className={`${shared.section} ${styles.section}`}>
      <div className={styles.text}>
        <h2 className={`${shared.title} ${styles.title}`}>Book a table, and four systems have to agree</h2>
        <p className={shared.lead}>
          The website, the calendar, the payments and the door. Getting them to agree is my job at {PERSON.employer}. When it works,
          nobody notices.
        </p>
        <p className={`${shared.lead} ${styles.hint}`}>Pull a cable to see what happens.</p>
        <span data-dock="job" className={`${shared.dock} ${styles.dock}`} />
      </div>

      <div ref={benchRef} className={styles.bench}>
        <div className={styles.form}>
          <div className={styles.row}>
            <span className={styles.table}>
              Table for{" "}
              <span ref={guestsRef} className={styles.guests}>
                {guests}
              </span>
            </span>
            <span className={styles.steps}>
              <button type="button" className={styles.round} aria-label="One less" onClick={() => changeGuests(-1)}>
                −
              </button>
              <button ref={moreRef} type="button" className={styles.round} aria-label="One more" onClick={() => changeGuests(1)}>
                +
              </button>
            </span>
          </div>
          <div className={styles.row}>
            <span aria-live="polite" className={styles.status}>
              {statusOf(booking)}
            </span>
            <button ref={bookRef} type="button" className={`${shared.push} ${styles.book}`} onClick={book}>
              {BUTTON[booking.phase]}
            </button>
          </div>
          {SYSTEMS.map(({ name, jack }) => (
            <span key={name} data-jack="" aria-hidden="true" className={styles.jack} style={{ left: jack }} />
          ))}
        </div>

        <svg aria-hidden="true" className={styles.cables}>
          {SYSTEMS.map(({ name, cable }) => (
            <g key={name} data-cable="">
              <path stroke={cable} strokeWidth="12" className={styles.cable} />
              <path stroke="rgb(255 255 255 / 0.42)" strokeWidth="2.6" transform="translate(-2.5 -1)" />
            </g>
          ))}
          <circle ref={sparkRef} r="13" fill="#fff" stroke="#14181d" strokeWidth="4" opacity="0" />
        </svg>

        {SYSTEMS.map(({ name, cable }, index) => (
          <button
            key={name}
            type="button"
            className={styles.plug}
            data-plug={index}
            aria-label={`${connected[index] ? "Unplug" : "Plug in"} ${name}`}
            onPointerDown={(event) => grabPlug(index, event)}
            onPointerMove={(event) => dragPlug(index, event)}
            onPointerUp={() => dropPlug(index)}
            onPointerCancel={() => dropPlug(index)}
            onClick={(event) => {
              // A pointer pulls the plug. This is for the keyboard and assistive technology.
              if (event.detail === 0) togglePlug(index);
            }}
          >
            <Plug color={cable} />
          </button>
        ))}

        <div className={styles.devices}>
          <div data-device="" className={styles.calendar}>
            <span data-socket="" aria-hidden="true" className={styles.socket} />
            <span data-screen="" className={styles.page}>
              <span className={styles.day}>Sat</span>
              <span>{screen(0, "Open", "Held for you")}</span>
            </span>
          </div>
          <div data-device="" className={styles.terminal}>
            <span data-socket="" aria-hidden="true" className={styles.socket} />
            <span data-screen="" className={styles.display}>
              {screen(1, "Ready", "Paid. Once.")}
            </span>
            <span aria-hidden="true" className={styles.keys} />
          </div>
          <div data-device="" className={styles.clipboard}>
            <span data-socket="" aria-hidden="true" className={styles.socket} />
            <span data-screen="" className={styles.list}>
              <span className={styles.door}>Door</span>
              <span>{screen(2, "Nobody yet", guests === 1 ? "Just you" : `You, plus ${guests - 1}`)}</span>
            </span>
          </div>
        </div>
      </div>

      <SectionAsks section="job">
        <Ask onClick={bookForMe}>Book a table</Ask>
        <Ask onClick={bookForEight}>We&apos;re eight</Ask>
        <Ask onClick={pullSomething}>Unplug something</Ask>
      </SectionAsks>
    </section>
  );
}
