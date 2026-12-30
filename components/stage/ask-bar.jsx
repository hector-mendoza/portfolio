"use client";

import { useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { Ask, useStage } from "./stage-context";
import LightSwitch from "./light-switch";
import { toggleLights, useLightsOff } from "./lights";
import { EASE_OUT, animate } from "./motion";
import styles from "./ask-bar.module.css";

/** The checklist of what the second cursor is doing. */
function Plan({ plan }) {
  return (
    <div role="status" className={styles.planSlot}>
      {plan && (
        <ul className={styles.plan}>
          {plan.steps.map((text, index) => {
            const state = index < plan.step ? "done" : index === plan.step ? "doing" : "waiting";
            return (
              <li key={text} className={styles.step} data-state={state}>
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  <circle cx="10" cy="10" r="6" />
                  <path d="M4.5 10.5l3.8 3.8 7.2-8" />
                </svg>
                <span>{text}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function visibleSwitch() {
  const switches = [...document.querySelectorAll("[data-switch]")];
  return (
    switches.find((element) => {
      const box = element.getBoundingClientRect();
      return box.bottom > 0 && box.top < window.innerHeight;
    }) ?? switches[0]
  );
}

/** Follows the visitor down the page with the requests of the section on screen. Sections fill it with <SectionAsks>. */
export default function AskBar() {
  const { cursor, section, docked, askSlot, setAskSlot, barRef } = useStage();
  const { plan } = useSyncExternalStore(cursor.subscribe, cursor.getView, cursor.getView);
  const lightsOff = useLightsOff();
  const pillRef = useRef(null);
  const lastWidth = useRef(0);

  // The requests rise into place, and the bar stretches or shrinks to fit them. The first time it is there at its full
  // width: stretching would count as the page shifting while it loads.
  useLayoutEffect(() => {
    if (!askSlot) return;
    const pill = pillRef.current;
    const before = lastWidth.current;
    lastWidth.current = pill.offsetWidth;
    if (before && Math.abs(before - pill.offsetWidth) > 3) {
      animate(pill, { width: [`${before}px`, `${pill.offsetWidth}px`] }, { duration: 420, easing: EASE_OUT });
    }
    pill.querySelectorAll("[data-ask]").forEach((ask, index) => {
      animate(
        ask,
        { transform: ["translateY(14px)", "none"], opacity: [0, 1] },
        { duration: 340, delay: index * 45, easing: EASE_OUT, fill: "backwards" },
      );
    });
  }, [section, askSlot]);

  function askForLights() {
    if (cursor.playing) return toggleLights(visibleSwitch());
    cursor.task(["Find the switch", lightsOff ? "Lights on" : "Lights off"], async (at) => {
      cursor.say(lightsOff ? "Morning." : "My favorite button.");
      const button = visibleSwitch();
      await cursor.toElement(button, lightsOff ? 0.72 : 0.28);
      await cursor.press();
      at(1);
      toggleLights(button);
      await cursor.wait(500);
    });
  }

  return (
    <div ref={barRef} className={styles.bar} data-docked={docked || undefined} data-ready={askSlot ? "" : undefined}>
      <div className={styles.frame}>
        <Plan plan={plan} />
        <div ref={pillRef} className={styles.pill} role="group" aria-label="Ask the second cursor">
          <div ref={setAskSlot} className={styles.slot} />
          <Ask onClick={askForLights}>{lightsOff ? "Lights on" : "Lights off"}</Ask>
          {docked && <LightSwitch />}
        </div>
      </div>
    </div>
  );
}
