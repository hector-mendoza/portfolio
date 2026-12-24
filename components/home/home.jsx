"use client";

import { useCallback, useMemo, useRef } from "react";
import AskBar from "@/components/stage/ask-bar";
import CursorView from "@/components/stage/cursor-view";
import { isTouch } from "@/components/stage/motion";
import { StageContext } from "@/components/stage/stage-context";
import { useNewStage } from "@/components/stage/use-new-stage";
import Booking from "./booking";
import Contact from "./contact";
import Experience from "./experience";
import Hero from "./hero";
import { useOpenProject } from "./open-project";
import ProjectPages from "./project-pages";
import Projects from "./projects";
import Tennis from "./tennis";
import styles from "@/components/stage/stage.module.css";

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

export default function Home() {
  const tennis = useRef(null);
  const { project, open, turnTo, close } = useOpenProject();
  const projectOpen = project !== null;
  const { stage, rootRef, greet } = useNewStage({ welcome: WELCOME, arrivals: ARRIVALS, paused: projectOpen });
  const { cursor, section, askSlot } = stage;

  const openProject = useCallback(
    (slug, from) => {
      cursor.stop();
      open(slug, from);
    },
    [cursor, open],
  );

  const home = useMemo(() => ({ ...stage, openProject, projectOpen, tennis }), [stage, openProject, projectOpen]);

  return (
    <StageContext value={home}>
      <div ref={rootRef} className={styles.page} data-stage="">
        <main inert={projectOpen}>
          <Hero />
          <AskBar />
          <Projects />
          <Booking />
          <Experience />
          <Tennis />
          <Contact />
        </main>
        <ProjectPages project={project} live={askSlot !== null} onTurn={turnTo} onClose={close} onClosed={greet} />
        <CursorView onDark={section === "contact" && !projectOpen} />
      </div>
    </StageContext>
  );
}
