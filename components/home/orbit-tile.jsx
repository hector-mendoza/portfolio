"use client";

import { useEffect, useRef } from "react";
import { useStage } from "@/components/stage/stage-context";
import { boxIn, isCalm } from "@/components/stage/motion";
import Pet from "./pet";
import { Crowd, PETS } from "./pets";
import styles from "./orbit-tile.module.css";

const BACK_ROW = PETS.slice(0, 4);
const FRONT_ROW = PETS.slice(4);
/** How long after the last move of the mouse they turn to the second cursor instead. */
const BORED_AFTER = 2500;

/** Orbit's pets on the project wall. They watch the visitor's pointer, and the second cursor when that keeps still. */
export default function OrbitTile() {
  const { cursor } = useStage();
  const boxRef = useRef(null);

  useEffect(() => {
    if (isCalm()) return;
    const box = boxRef.current;
    const crowd = new Crowd(box);
    let pointer = null;
    let timer = 0;

    const look = () => {
      // A filter has just hidden the tile, and the observer below has not noticed yet.
      if (!box.offsetParent) return;
      const { left, top } = box.getBoundingClientRect();
      if (pointer && performance.now() - pointer.time < BORED_AFTER) return crowd.lookAt(pointer.x - left, pointer.y - top);
      const { x, y } = boxIn(box.closest("[data-stage]"), box);
      crowd.lookAt(cursor.position.x - x, cursor.position.y - y);
    };
    const follow = (event) => {
      pointer = { x: event.clientX, y: event.clientY, time: performance.now() };
      look();
    };
    const observer = new IntersectionObserver(([{ isIntersecting }]) => {
      clearInterval(timer);
      window.removeEventListener("pointermove", follow);
      if (!isIntersecting) return;
      timer = setInterval(look, 120);
      window.addEventListener("pointermove", follow, { passive: true });
      crowd.jump();
    });
    observer.observe(box);
    return () => {
      observer.disconnect();
      clearInterval(timer);
      window.removeEventListener("pointermove", follow);
    };
  }, [cursor]);

  return (
    <span ref={boxRef} className={styles.box}>
      {[BACK_ROW, FRONT_ROW].map((row) => (
        <span key={row[0].id} className={styles.row}>
          {row.map(({ id }) => (
            <Pet key={id} id={id} className={styles.pet} />
          ))}
        </span>
      ))}
    </span>
  );
}
