"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import AskBar from "./ask-bar";
import Booking from "./booking";
import Contact from "./contact";
import CursorView from "./cursor-view";
import Experience from "./experience";
import Hero from "./hero";
import { HomeContext } from "./home-context";
import { restoreLights } from "./lights";
import { isTouch } from "./motion";
import { useOpenProject } from "./open-project";
import ProjectPages from "./project-pages";
import Projects from "./projects";
import { SecondCursor } from "./second-cursor";
import Tennis from "./tennis";
import styles from "./home.module.css";

const WELCOME = "Hi. I work here. Ask me for something.";

/** What the cursor says when a section comes on screen. */
const ARRIVALS = {
  top: () => "Back at the top.",
  projects: () => (isTouch() ? "Tap one. I have opinions." : "Point at one. I have opinions."),
  job: () => "Please don't unplug anything.",
  experience: () => "Drag the year.",
  tennis: () => "I'm free now, if you are.",
  contact: () => "I can start it for you.",
};

/** The section across the middle of the screen, and whether the ask bar has left the first one. */
function useWhereabouts(rootRef, barRef) {
  const [section, setSection] = useState("top");
  const [docked, setDocked] = useState(false);

  useEffect(() => {
    const sections = [...rootRef.current.querySelectorAll("[data-section]")];
    let frame = 0;
    const look = () => {
      frame = 0;
      const boxes = sections.map((element) => element.getBoundingClientRect());
      const middle = window.innerHeight / 2;
      const index = boxes.findIndex((box) => box.top <= middle && box.bottom > middle);
      setSection(sections[Math.max(0, index)].id);
      setDocked(boxes[0].bottom - barRef.current.getBoundingClientRect().top < 88);
    };
    const lookSoon = () => {
      frame ||= requestAnimationFrame(look);
    };
    look();
    window.addEventListener("scroll", lookSoon, { passive: true });
    window.addEventListener("resize", lookSoon);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", lookSoon);
      window.removeEventListener("resize", lookSoon);
    };
  }, [rootRef, barRef]);

  return { section, docked };
}

export default function Home() {
  const rootRef = useRef(null);
  const barRef = useRef(null);
  const tennis = useRef(null);
  const [cursor] = useState(() => new SecondCursor(WELCOME));
  const [askSlot, setAskSlot] = useState(null);
  const { section, docked } = useWhereabouts(rootRef, barRef);
  const { project, open, turnTo, close } = useOpenProject();
  const projectOpen = project !== null;

  useEffect(restoreLights, []);

  const greet = useCallback(() => {
    if (cursor.busy || cursor.playing) return;
    cursor.rest(section);
    cursor.say(ARRIVALS[section]());
  }, [cursor, section]);

  const lastSection = useRef("top");
  useEffect(() => {
    if (lastSection.current === section) return;
    lastSection.current = section;
    cursor.giveWay(null);
    if (projectOpen) return;
    const timer = cursor.later(greet, 260);
    return () => cursor.cancel(timer);
  }, [cursor, section, projectOpen, greet]);

  const openProject = useCallback(
    (slug, from) => {
      cursor.stop();
      open(slug, from);
    },
    [cursor, open],
  );

  const home = useMemo(
    () => ({ cursor, section, docked, askSlot, openProject, projectOpen, tennis }),
    [cursor, section, docked, askSlot, openProject, projectOpen],
  );

  return (
    <HomeContext value={home}>
      <div ref={rootRef} className={styles.page} data-home="">
        <main inert={projectOpen}>
          <Hero />
          <AskBar ref={barRef} onSlot={setAskSlot} />
          <Projects />
          <Booking />
          <Experience />
          <Tennis />
          <Contact />
        </main>
        <ProjectPages project={project} live={askSlot !== null} onTurn={turnTo} onClose={close} onClosed={greet} />
        <CursorView rootRef={rootRef} onDark={section === "contact" && !projectOpen} />
      </div>
    </HomeContext>
  );
}
