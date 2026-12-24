"use client";

import { useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { useStage } from "./stage-context";
import styles from "./cursor-view.module.css";

/** The second cursor's arrow and speech bubble. Decoration: everything it does can also be done by hand. */
export default function CursorView({ onDark }) {
  const { cursor } = useStage();
  const { line, quiet } = useSyncExternalStore(cursor.subscribe, cursor.getView, cursor.getView);
  const bodyRef = useRef(null);
  const arrowRef = useRef(null);
  const ringRef = useRef(null);
  const bubbleRef = useRef(null);

  // Before the first paint, so that a page transition can take the cursor along. The root's ref is not set yet by then.
  useLayoutEffect(() => {
    cursor.attach({
      root: bodyRef.current.closest("[data-stage]"),
      body: bodyRef.current,
      arrow: arrowRef.current,
      ring: ringRef.current,
      bubble: bubbleRef.current,
    });
    return () => cursor.detach();
  }, [cursor]);

  useLayoutEffect(() => cursor.lean(), [cursor, line]);

  return (
    <div ref={bodyRef} className={styles.body} aria-hidden="true" hidden data-cursor="">
      <span ref={ringRef} className={styles.ring} />
      <svg ref={arrowRef} viewBox="0 0 32 36" className={styles.arrow}>
        <path
          d="M3 3L28.5 15.2 16.8 18.7 11.6 30z"
          fill="#ff4d1c"
          stroke="#fff"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
      </svg>
      <span ref={bubbleRef} className={styles.bubble} data-quiet={quiet || undefined} data-dark={onDark || undefined}>
        {line}
      </span>
    </div>
  );
}
