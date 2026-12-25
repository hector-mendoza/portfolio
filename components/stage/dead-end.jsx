"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import AskBar from "./ask-bar";
import CursorView from "./cursor-view";
import Face from "./face";
import SiteNav from "./site-nav";
import { Ask, SectionAsks, StageContext } from "./stage-context";
import { useNewStage } from "./use-new-stage";
import shared from "./stage.module.css";
import styles from "./dead-end.module.css";

const FINE = "200";
const EXCUSES = ["It does that.", "It really does that.", "I'll tell Hector."];

/**
 * A whole page for when there is nothing to show. `code` is the status the second cursor tries to turn into a 200.
 * With `onRetry` it offers to try again, otherwise a link to the home page. Hector looks on: `mood` is his face at
 * first, and `after` when the fix did not hold.
 */
export default function DeadEnd({ code, line, title, children, onRetry, mood, after = mood }) {
  const { stage, rootRef } = useNewStage({ welcome: line, arrivals: { top: () => line } });
  const { cursor } = stage;
  const codeRef = useRef(null);
  const tries = useRef(0);
  const [turned, setTurned] = useState(0);
  const [face, setFace] = useState(mood);
  const button = `${shared.push} ${styles.go}`;

  async function fix() {
    setTurned(0);
    setFace("sweat");
    const finished = await cursor.task(null, async () => {
      cursor.say("Let me try something.");
      for (let index = 0; index < code.length; index++) {
        if (code[index] !== FINE[index]) {
          await cursor.toElement(codeRef.current.children[index], 0.55, 0.45);
          await cursor.press();
        }
        setTurned(index + 1);
      }
      await cursor.wait(500);
      cursor.say("There. 200.");
      setFace("grin");
      await cursor.wait(1700);
    });
    // Asked again before it was done: the new try goes on from here.
    if (!finished && cursor.busy) return;
    setTurned(0);
    setFace(after);
    if (finished) cursor.say(EXCUSES[Math.min(tries.current++, EXCUSES.length - 1)]);
  }

  return (
    <StageContext value={stage}>
      <div ref={rootRef} className={shared.page} data-stage="">
        <main id="top" data-section="" className={styles.top}>
          <SiteNav />
          <div ref={codeRef} className={styles.code} aria-hidden="true">
            {[...code].map((digit, index) => (
              <span key={index} className={styles.wheel} data-turned={index < turned || undefined}>
                <span>{digit}</span>
                <span>{FINE[index]}</span>
              </span>
            ))}
          </div>
          <div className={styles.words}>
            <div>
              <h1 className={shared.title}>{title}</h1>
              <p className={styles.text}>{children}</p>
            </div>
            {onRetry ? (
              <button type="button" className={button} onClick={() => onRetry()}>
                Try again
              </button>
            ) : (
              <Link href="/" className={button}>
                Go to the home page
              </Link>
            )}
          </div>
          <Face mood={face} moods={[...new Set([mood, "sweat", "grin", after])]} sizes="(max-width: 899px) 340px, 40vw" className={styles.watcher} />
          <span data-dock="top" className={`${shared.dock} ${styles.dock}`} />
          <SectionAsks section="top">
            <Ask onClick={fix}>Fix it</Ask>
          </SectionAsks>
        </main>
        <AskBar />
        <CursorView />
      </div>
    </StageContext>
  );
}
