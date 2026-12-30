"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { PERSON } from "@/lib/site";
import { Ask, SectionAsks, onPlainClick, useStage } from "@/components/stage/stage-context";
import LightSwitch from "@/components/stage/light-switch";
import { boxIn, isSmall } from "@/components/stage/motion";
import { findProject } from "./project-looks";
import { DesktopShot } from "./shots";
import { WindowStack } from "./window-stack";
import shared from "@/components/stage/stage.module.css";
import styles from "./hero.module.css";

/** Percentages of the first screen. `phone` is the place on a narrow one. */
const WINDOWS = [
  { slug: "michoacan-auto", left: 58.2, top: 13.1, width: 34.7, tilt: 2.2, phone: { left: 36, top: 41 } },
  { slug: "milestone-massage", left: 41.4, top: 42.7, width: 30.6, tilt: -2.6, phone: { left: 5, top: 46 } },
  { slug: "astes", left: 67.1, top: 50.2, width: 28.5, tilt: 1.4, phone: { left: 30, top: 56 } },
  { slug: "vibe-theme", left: 4.9, top: 50.9, width: 29.9, tilt: 1.8, phone: { left: 8, top: 62 } },
];

const FORMAL = `I'm a software engineer in ${PERSON.city}, ${PERSON.country}. I lead web integrations at ${PERSON.employer}, and I build websites for people I like.`;
const PLAIN = "I get booking systems to talk to websites. If I do it well, nobody notices.";

export default function Hero() {
  const { cursor, openProject } = useStage();
  const heroRef = useRef(null);
  const introRef = useRef(null);
  const stackRef = useRef(null);
  const nextWindow = useRef(1);
  const explained = useRef(0);
  const tidyRef = useRef(false);
  const [tidy, setTidy] = useState(false);
  const [intro, setIntro] = useState(FORMAL);

  function markTidy(value) {
    tidyRef.current = value;
    setTidy(value);
  }

  useEffect(() => {
    const hero = heroRef.current;
    const elements = [...hero.querySelectorAll("[data-window]")];
    const stack = new WindowStack(hero, elements, WINDOWS.map(({ tilt }) => tilt));
    stackRef.current = stack;
    let width = hero.offsetWidth;
    const observer = new ResizeObserver(() => {
      if (hero.offsetWidth === width) return;
      width = hero.offsetWidth;
      stack.settle(tidyRef.current);
    });
    observer.observe(hero);
    return () => {
      observer.disconnect();
      stack.destroy();
    };
  }, []);

  function windowElement(index) {
    return stackRef.current.windows[index].element;
  }

  function grab(index, event) {
    if (event.button !== 0 || event.target.closest("a")) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    cursor.giveWay();
    stackRef.current.grab(index, event);
  }

  function letGo(index) {
    if (stackRef.current.held && !stackRef.current.release()) openProject(WINDOWS[index].slug, windowElement(index));
  }

  /* Requests */

  function showProject() {
    const stack = stackRef.current;
    const index = nextWindow.current;
    nextWindow.current = (index + 1) % WINDOWS.length;
    cursor.task(["Pick one", "Bring it to the front", "Open it"], async (at) => {
      cursor.say("Let me see.");
      stack.settle(tidy);
      const window = stack.windows[index];
      const { left, top, width } = stack.place(window);
      const { goal } = window;
      const page = heroRef.current.offsetWidth;
      await cursor.move(left + goal.x + width * goal.scale * 0.5, top + goal.y + 40);
      at(1);
      const target = isSmall() ? { x: (page - width) / 2, y: 300 } : { x: page * 0.88 - width, y: 210 };
      await stack.carry(cursor, index, { x: target.x - left, y: target.y - top, scale: window.now.scale, tilt: 0 });
      at(2);
      await cursor.wait(260);
      await cursor.press();
      openProject(WINDOWS[index].slug, window.element);
      stack.settle(tidy);
    });
  }

  async function explain() {
    const turn = ++explained.current;
    const line = turn % 2 ? PLAIN : FORMAL;
    await cursor.task(["Read the introduction", "Delete it", "Say it better"], async (at) => {
      const root = heroRef.current;
      const column = boxIn(root, introRef.current.parentElement);
      const text = boxIn(root, introRef.current);
      cursor.say("Too formal.");
      await cursor.move(Math.min(column.x + column.w - 40, text.x + text.w + 6), text.y + text.h - 12);
      await cursor.press();
      at(1);
      for (let length = intro.length; length > 0; length -= 3) {
        setIntro(intro.slice(0, length));
        await cursor.wait(16);
      }
      at(2);
      cursor.say("Hang on.");
      await cursor.type(line, setIntro);
      cursor.say("Better.");
    });
    if (turn === explained.current) setIntro(line);
  }

  async function tidyUp() {
    const to = !tidy;
    let finished = false;
    await cursor.task(to ? ["Look at the mess", "Line everything up"] : ["Admire the order", "Ruin it"], async (at) => {
      cursor.say(to ? "Who left this here?" : "If you insist.");
      await cursor.wait(420);
      at(1);
      markTidy(to);
      const goals = stackRef.current.goals(to);
      for (const index of [3, 1, 2, 0]) await stackRef.current.carry(cursor, index, goals[index]);
      finished = true;
      cursor.say(to ? "There. I can relax now." : "Creative.");
    });
    if (!finished) markTidy(false);
  }

  return (
    <section ref={heroRef} id="top" data-section="" className={styles.hero}>
      <div className={styles.head}>
        <h1 className={styles.name}>
          Hector <br />
          Mendoza
        </h1>
        <nav aria-label="Main" className={styles.nav}>
          <a href="#projects" className={shared.link}>
            Projects
          </a>
          <Link href="/blog" className={shared.link}>
            Blog
          </Link>
          <a href="#contact" className={shared.link}>
            Write to me
          </a>
          <LightSwitch />
        </nav>
      </div>

      <p className={styles.intro}>
        <span ref={introRef}>{intro}</span>
      </p>

      {WINDOWS.map(({ slug, left, top, width, tilt, phone }, index) => {
        const { name, bar, color } = findProject(slug);
        return (
          <div
            key={slug}
            className={styles.window}
            data-window={slug}
            style={{
              "--left": `${left}%`,
              "--top": `${top}%`,
              "--width": `${width}%`,
              "--phone-left": `${phone.left}%`,
              "--phone-top": `${phone.top}%`,
              background: bar,
              color,
              transform: `rotate(${tilt}deg)`,
            }}
            onPointerDown={(event) => grab(index, event)}
            onPointerMove={(event) => stackRef.current.drag(event)}
            onPointerUp={() => letGo(index)}
            onPointerCancel={() => stackRef.current.release()}
          >
            <div className={styles.titleBar}>
              <span data-title="">{name}</span>
              <a href={`#${slug}`} aria-label={`Open ${name}`} onClick={onPlainClick(() => openProject(slug, windowElement(index)))}>
                Open
              </a>
            </div>
            <DesktopShot slug={slug} alt={`${name} home page`} sizes="(max-width: 899px) 60vw, 35vw" />
          </div>
        );
      })}

      <span data-dock="top" className={`${shared.dock} ${styles.dock}`} />

      <SectionAsks section="top">
        <Ask onClick={showProject}>Show me a project</Ask>
        <Ask onClick={explain}>What do you do?</Ask>
        <Ask onClick={tidyUp}>{tidy ? "Mess it up again" : "Tidy up"}</Ask>
      </SectionAsks>
    </section>
  );
}
