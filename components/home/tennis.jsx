"use client";

import { useEffect, useRef, useState } from "react";
import { Ask, SectionAsks, useStage } from "@/components/stage/stage-context";
import TennisCrowd from "./tennis-crowd";
import { TennisMatch } from "./tennis-match";
import shared from "@/components/stage/stage.module.css";
import styles from "./tennis.module.css";

const POINTS = ["love", "15", "30", "40", "game"];
const NUDGES = { ArrowUp: [0, -60], ArrowDown: [0, 60], ArrowLeft: [-60, 0], ArrowRight: [60, 0] };
const LOST_POINT = ["Nice one.", "I was being polite.", "Okay, okay.", "Lucky."];
const WON_POINT = ["Sorry.", "That was the wind.", "Out? No. In.", "I barely touched it."];
const NO_SCORE = { me: 0, them: 0 };

export default function Tennis() {
  const { cursor, section, tennis, openProject } = useStage();
  const [score, setScore] = useState(NO_SCORE);
  const [playing, setPlaying] = useState(false);
  const [easy, setEasy] = useState(false);
  const easyRef = useRef(false);
  const matchRef = useRef(null);
  const pointsPlayed = useRef(0);
  const courtRef = useRef(null);
  const crowdRef = useRef(null);
  const booed = useRef(false);
  const mineRef = useRef(null);
  const theirsRef = useRef(null);
  const ballRef = useRef(null);
  const shadeRef = useRef(null);

  function finish() {
    matchRef.current?.stop();
    matchRef.current = null;
    cursor.playing = false;
    setPlaying(false);
  }

  const finishRef = useRef(finish);
  useEffect(() => {
    finishRef.current = finish;
  });
  useEffect(() => {
    if (section !== "tennis") return;
    return () => {
      if (matchRef.current) crowdRef.current?.leave();
      finishRef.current();
    };
  }, [section]);

  function onPoint(winner, newScore, over) {
    setScore(newScore);
    const boo = crowdRef.current.point(winner, over);
    if (over) {
      tennis.current = winner === "me" ? "won" : "lost";
      cursor.say(winner === "me" ? "Game to you. I let you." : "I live here. I get to practice.");
      return;
    }
    if (boo && !booed.current) {
      booed.current = true;
      cursor.say("That's just its name.");
      return;
    }
    const lines = winner === "me" ? LOST_POINT : WON_POINT;
    const deciding = newScore.me === 3 && newScore.them === 3;
    cursor.say(deciding ? "Next point wins." : lines[++pointsPlayed.current % lines.length]);
  }

  function serve() {
    cursor.stop();
    cursor.playing = true;
    cursor.say("Your serve. Just move.");
    setScore(NO_SCORE);
    setPlaying(true);
    crowdRef.current.wake();
    courtRef.current.focus({ preventScroll: true });
    matchRef.current = new TennisMatch({
      parts: {
        court: courtRef.current,
        mine: mineRef.current,
        theirs: theirsRef.current,
        ball: ballRef.current,
        shade: shadeRef.current,
      },
      cursor,
      isEasy: () => easyRef.current,
      onBall: (x, y) => crowdRef.current.follow(x, y),
      onPoint,
      onEnd: finish,
    });
  }

  function serveOrStop() {
    if (!matchRef.current) return serve();
    finish();
    crowdRef.current.leave();
    cursor.say("Another time.");
  }

  function changeLevel() {
    easyRef.current = !easy;
    setEasy(!easy);
    cursor.say(easy ? "You asked for it." : "I always do.");
  }

  function introduceCrowd() {
    cursor.task(null, async () => {
      cursor.say("Those? They're from Orbit.");
      await cursor.toElement(crowdRef.current.element, 0.5, 0.3);
      await cursor.press();
      crowdRef.current.wave();
      await cursor.wait(1700);
      cursor.say("Hector built it. Come and see.");
      await cursor.wait(1500);
      openProject("orbit");
    });
  }

  function swing(event) {
    if (!matchRef.current) return;
    const court = courtRef.current.getBoundingClientRect();
    // A finger covers the racket, so it goes a little above.
    const above = event.pointerType === "touch" ? 50 : 0;
    matchRef.current.aim(event.clientX - court.left, event.clientY - court.top - above);
  }

  function onKeyDown(event) {
    const nudge = NUDGES[event.key];
    if (event.key === "Enter" && !matchRef.current) serve();
    else if (event.key === "Escape" && matchRef.current) serveOrStop();
    else if (nudge && matchRef.current) matchRef.current.nudge(...nudge);
    else return;
    event.preventDefault();
  }

  return (
    <section id="tennis" data-section="" className={`${shared.section} ${styles.section}`}>
      <div className={styles.head}>
        <div className={styles.text}>
          <h2 className={shared.title}>Outside of work</h2>
          <p className={shared.lead}>
            I play tennis, I go to the gym, and I watch action and fiction movies. Only one of those works on a website.
          </p>
        </div>
        <div className={styles.score}>
          <dl aria-live="polite">
            <dt>You</dt>
            <dd>{POINTS[score.me]}</dd>
            <dt>Cursor</dt>
            <dd>{POINTS[score.them]}</dd>
          </dl>
          <button type="button" className={`${shared.push} ${styles.serve}`} onClick={serveOrStop}>
            {playing ? "Stop" : score.me + score.them > 0 ? "Rematch" : "Serve"}
          </button>
        </div>
      </div>

      <TennisCrowd ref={crowdRef} />
      <div
        ref={courtRef}
        className={styles.court}
        data-playing={playing || undefined}
        role="application"
        tabIndex={0}
        aria-label="Tennis court. Press Enter to serve, then move the racket with your pointer or the arrow keys."
        onPointerMove={swing}
        onPointerDown={swing}
        onKeyDown={onKeyDown}
      >
        <div aria-hidden="true" className={styles.lines} />
        <div aria-hidden="true" className={styles.net} />
        <span data-dock="tennis" className={`${shared.dock} ${styles.dock}`} />
        <span ref={shadeRef} aria-hidden="true" className={styles.shade} />
        <span ref={mineRef} aria-hidden="true" className={styles.racket}>
          <span className={styles.strings} />
          <span className={styles.grip} />
        </span>
        <span ref={theirsRef} aria-hidden="true" className={`${styles.racket} ${styles.theirs}`}>
          <span className={styles.strings} />
          <span className={styles.grip} />
        </span>
        <svg ref={ballRef} viewBox="0 0 100 100" aria-hidden="true" className={styles.ball}>
          <circle cx="50" cy="50" r="50" fill="#e7f04f" />
          <path d="M10 21C36 33 36 67 10 79M90 21C64 33 64 67 90 79" fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round" />
        </svg>
      </div>

      <SectionAsks section="tennis">
        <Ask onClick={serveOrStop}>{playing ? "I give up" : "Play me"}</Ask>
        <Ask onClick={changeLevel}>{easy ? "Play for real" : "Go easy on me"}</Ask>
        {!playing && <Ask onClick={introduceCrowd}>Who&apos;s watching?</Ask>}
      </SectionAsks>
    </section>
  );
}
