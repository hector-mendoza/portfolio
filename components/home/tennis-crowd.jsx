"use client";

import { useEffect, useImperativeHandle, useRef } from "react";
import { isCalm } from "@/components/stage/motion";
import { useStage } from "@/components/stage/stage-context";
import Pet from "./pet";
import { Crowd, PETS } from "./pets";
import styles from "./tennis-crowd.module.css";

const nameOf = (id) => PETS.find((pet) => pet.id === id).name;
const FACE_FOR = 1250;

/**
 * Orbit's pets behind the wall of the court. They sleep until someone serves and then follow the ball. The five on the
 * left are for the visitor, the four on the right for the cursor. `ref` gets what a match can tell them.
 */
export default function TennisCrowd({ ref }) {
  const { cursor } = useStage();
  const boxRef = useRef(null);
  const crowdRef = useRef(null);
  const timers = useRef(new Set());
  const awake = useRef(false);
  const introduced = useRef(0);

  useEffect(() => {
    crowdRef.current = new Crowd(boxRef.current);
    const running = timers.current;
    return () => running.forEach(clearTimeout);
  }, []);

  function later(callback, ms) {
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      callback();
    }, ms);
    timers.current.add(timer);
  }

  function forgetPlans() {
    timers.current.forEach(clearTimeout);
    timers.current.clear();
    boxRef.current.removeAttribute("data-booing");
  }

  function sleep() {
    awake.current = false;
    boxRef.current.removeAttribute("data-awake");
    crowdRef.current.make("asleep");
  }

  useImperativeHandle(ref, () => ({
    get element() {
      return boxRef.current;
    },
    wake() {
      forgetPlans();
      awake.current = true;
      boxRef.current.dataset.awake = "";
      crowdRef.current.make("surprised");
      crowdRef.current.jump(undefined, { height: 26, apart: 60 });
      later(() => crowdRef.current.make(null), 800);
    },
    follow(x, y) {
      crowdRef.current.lookAt(x, y + boxRef.current.offsetHeight);
    },
    /** Returns true when somebody booed. */
    point(winner, over) {
      const crowd = crowdRef.current;
      forgetPlans();
      const left = crowd.pets.slice(0, 5);
      const right = crowd.pets.slice(5);
      const [glad, sorry] = winner === "me" ? [left, right] : [right, left];
      crowd.make("happy", glad);
      crowd.make("sad", sorry);
      crowd.jump(glad, { times: over ? 3 : 1, apart: over ? 90 : 45 });
      boxRef.current.toggleAttribute("data-booing", winner === "them");
      later(() => boxRef.current.removeAttribute("data-booing"), FACE_FOR);
      if (over) later(sleep, 4200);
      else later(() => crowd.make(null), FACE_FOR);
      return winner === "them";
    },
    leave() {
      if (!awake.current) return;
      forgetPlans();
      crowdRef.current.make("surprised");
      later(sleep, 1100);
    },
    /** A wave from left to right. */
    wave() {
      if (awake.current) return;
      forgetPlans();
      crowdRef.current.make("happy");
      crowdRef.current.jump(undefined, { apart: 90 });
      later(sleep, isCalm() ? 1500 : 2600);
    },
  }));

  /** Woken up by the visitor: it says who it is and goes back to sleep. */
  function nudge(event) {
    const pet = crowdRef.current.pets.find(({ element }) => element === event.target.closest("[data-pet]"));
    if (!pet || awake.current) return;
    crowdRef.current.make("surprised", [pet]);
    crowdRef.current.jump([pet]);
    cursor.giveWay(null);
    cursor.say(`${nameOf(pet.element.dataset.pet)} was asleep.${introduced.current++ ? "" : " So were the others."}`);
    later(() => !awake.current && crowdRef.current.make("asleep", [pet]), 1700);
  }

  return (
    <div ref={boxRef} aria-hidden="true" className={styles.crowd} onClick={nudge}>
      {PETS.map(({ id }) => (
        <div key={id} className={styles.seat}>
          <Pet id={id} face="asleep" />
          {id === "ghost" && <span className={styles.boo}>Boo.</span>}
        </div>
      ))}
    </div>
  );
}
