"use client";

import { useLayoutEffect, useRef } from "react";
import { animate } from "./motion";
import styles from "./face.module.css";

/** Every picture is a square of the same size in public/hector/, so one can take the place of another. */
const LOOKS = {
  grin: "grinning",
  eek: "clenching his teeth",
  sweat: "smiling nervously, with a drop of sweat",
  bored: "rolling his eyes",
  think: "thinking, a hand on his chin",
  cry: "crying behind his laptop",
};

/** Hector as a clay figure with glasses and a beard. `moods` are the ones this page needs, `mood` the one to show. */
export default function Face({ mood, moods, sizes, className }) {
  const ref = useRef(null);
  const last = useRef(mood);

  useLayoutEffect(() => {
    if (last.current === mood) return;
    last.current = mood;
    animate(
      ref.current,
      { transform: ["scale(1.05, .92)", "scale(.98, 1.035)", "scale(1.005, .995)", "none"] },
      { duration: 420, easing: "ease-out" },
    );
  }, [mood]);

  return (
    <div ref={ref} className={`${styles.face} ${className}`} data-mood={mood}>
      {moods.map((name) => (
        <img
          key={name}
          src={`/hector/${name}-1024.webp`}
          srcSet={`/hector/${name}-512.webp 512w, /hector/${name}-1024.webp 1024w`}
          sizes={sizes}
          width="1024"
          height="1024"
          alt={`Hector as a clay figure, ${LOOKS[name]}`}
          data-on={name === mood || undefined}
        />
      ))}
    </div>
  );
}
