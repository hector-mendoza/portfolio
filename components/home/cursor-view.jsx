"use client";

import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { useHome } from "./home-context";
import styles from "./cursor-view.module.css";

/** The second cursor's arrow and speech bubble. Decoration: everything it does can also be done by hand. */
export default function CursorView({ rootRef, onDark }) {
  const { cursor } = useHome();
  const { line, quiet } = useSyncExternalStore(cursor.subscribe, cursor.getView, cursor.getView);
  const bodyRef = useRef(null);
  const arrowRef = useRef(null);
  const ringRef = useRef(null);
  const bubbleRef = useRef(null);

  useEffect(() => {
    cursor.attach({
      root: rootRef.current,
      body: bodyRef.current,
      arrow: arrowRef.current,
      ring: ringRef.current,
      bubble: bubbleRef.current,
    });
    return () => cursor.detach();
  }, [cursor, rootRef]);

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
