"use client";

import { useEffect, useRef, useState } from "react";
import { animate, isCalm } from "@/components/stage/motion";
import Pet from "./pet";
import { PETS } from "./pets";
import styles from "./orbit-demo.module.css";

/** Orbit's states. `pose` is what the avatar package calls them, as in Orbit's own src/config.js. */
const STATES = [
  { id: "working", pose: "working", line: "Claude Code is working." },
  { id: "waiting", pose: "waiting", line: "Cursor has something to tell you." },
  { id: "blocked", pose: "blocked", line: "Codex needs your permission." },
  { id: "failed", pose: "failed", line: "Something failed." },
  { id: "done", pose: "happy", line: "Finished." },
  { id: "idle", pose: "sleeping", line: "Nothing for five minutes." },
];
/** What an agent's day looks like, until the visitor picks a state. */
const RUN = ["working", "blocked", "working", "failed", "working", "done", "idle"];
const CONFETTI = ["#e65c5c", "#f5c15d", "#8b72cf", "#3f5f8f", "#f48aab", "#fff"];

const poseOf = (id) => STATES.find((state) => state.id === id).pose;

async function loadCharacter(id) {
  const response = await fetch(`/pets/${id}.json`);
  if (!response.ok) throw new Error(`No character for ${id}`);
  return response.json();
}

function throwConfetti(box) {
  if (isCalm()) return;
  for (let index = 0; index < 26; index++) {
    const piece = document.createElement("span");
    piece.style.background = CONFETTI[index % CONFETTI.length];
    box.append(piece);
    const side = (Math.random() - 0.5) * box.offsetWidth * 0.9;
    const up = box.offsetHeight * (0.25 + Math.random() * 0.3);
    const flight = animate(
      piece,
      {
        transform: [
          "translate(0, 0) rotate(0deg)",
          `translate(${side * 0.7}px, ${-up}px) rotate(${side * 2}deg)`,
          `translate(${side}px, ${up * 0.7}px) rotate(${side * 5}deg)`,
        ],
        opacity: [1, 1, 0],
        easing: ["cubic-bezier(.1,.8,.4,1)", "cubic-bezier(.5,0,.9,.6)", "linear"],
      },
      { duration: 1300 + Math.random() * 700 },
    );
    flight.finished.finally(() => piece.remove());
  }
}

/**
 * One of Orbit's pets, alive, going through its states. The avatar package is only loaded once `open` is true. Until
 * then, and when it cannot be loaded, a picture stands in for it.
 */
export default function OrbitDemo({ open }) {
  const [pet, setPet] = useState(PETS[0]);
  const [state, setState] = useState("working");
  const [chosen, setChosen] = useState(false);
  const [alive, setAlive] = useState(false);
  const hostRef = useRef(null);
  const confettiRef = useRef(null);
  const avatarRef = useRef(null);
  const stateRef = useRef(state);

  useEffect(() => {
    if (!open) return;
    let left = false;
    Promise.all([import("@bible-strong/avatar-web"), loadCharacter(pet.id)])
      .then(([{ createAvatar }, character]) => {
        if (left) return;
        avatarRef.current = createAvatar(hostRef.current, {
          character,
          state: poseOf(stateRef.current),
          size: "100%",
          followPointer: true,
          ariaLabel: pet.name,
        });
        setAlive(true);
      })
      .catch(() => {}); // The picture stays.
    return () => {
      left = true;
      avatarRef.current?.destroy();
      avatarRef.current = null;
      setAlive(false);
    };
  }, [open, pet]);

  useEffect(() => {
    stateRef.current = state;
    if (!open) return;
    avatarRef.current?.setState(poseOf(state));
    if (state === "done") throwConfetti(confettiRef.current);
  }, [open, state]);

  useEffect(() => {
    if (!open || chosen || isCalm()) return;
    let step = 0;
    const timer = setInterval(() => setState(RUN[++step % RUN.length]), 2600);
    return () => clearInterval(timer);
  }, [open, chosen]);

  function choose(id) {
    setChosen(true);
    setState(id);
    if (id === state) avatarRef.current?.poke("nod");
  }

  return (
    <div className={styles.demo}>
      <button type="button" aria-label={`Poke ${pet.name}`} className={styles.stand} onClick={() => avatarRef.current?.poke("bounce")}>
        <span ref={confettiRef} aria-hidden="true" className={styles.confetti} />
        <span ref={hostRef} className={styles.host} />
        {!alive && <Pet id={pet.id} className={styles.picture} />}
      </button>
      <p className={styles.line}>{STATES.find(({ id }) => id === state).line}</p>
      <div role="group" aria-label="State" className={styles.states}>
        {STATES.map(({ id }) => (
          <button key={id} type="button" aria-pressed={id === state} onClick={() => choose(id)}>
            {id}
          </button>
        ))}
      </div>
      <div role="group" aria-label="Pet" className={styles.pets}>
        {PETS.map((item) => (
          <button key={item.id} type="button" aria-label={item.name} aria-pressed={item === pet} onClick={() => setPet(item)}>
            <Pet id={item.id} />
          </button>
        ))}
      </div>
    </div>
  );
}
