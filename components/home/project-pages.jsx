"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { safeHref } from "@/lib/safe-href";
import { useStage } from "@/components/stage/stage-context";
import { EASE_OUT, EASE_SWEEP, animate, boxIn, isCalm } from "@/components/stage/motion";
import { findProject, homeProjects } from "./project-looks";
import OrbitDemo from "./orbit-demo";
import { Seam } from "./seam";
import { DesktopShot, PhoneShot } from "./shots";
import styles from "./project-pages.module.css";

const FULL = "inset(0px 0px 0px 0px round 0px)";

function nextOf(slug) {
  const index = homeProjects.findIndex((project) => project.slug === slug);
  return homeProjects[(index + 1) % homeProjects.length];
}

/** An element's place on the screen, as a clip-path for something that fills the screen. */
function insetTo(box, panel) {
  return `inset(${box.top}px ${panel.offsetWidth - box.right}px ${panel.offsetHeight - box.bottom}px ${box.left}px round 20px)`;
}

const onScreen = (element) => {
  if (!element?.offsetWidth) return false;
  const box = element.getBoundingClientRect();
  return box.bottom > 40 && box.top < window.innerHeight - 40;
};

function Figure({ project, open }) {
  switch (project.shape) {
    case "files":
      return (
        <div className={styles.files}>
          <PhoneShot slug={project.slug} alt={`${project.name} on GitHub`} loading="lazy" />
          {project.files.map((file, index) => (
            <span key={file} aria-hidden="true" className={styles.file} style={{ "--index": index }}>
              {file}
            </span>
          ))}
        </div>
      );
    case "pets":
      return <OrbitDemo open={open} />;
    case "zero":
      return (
        <div aria-hidden="true" className={styles.countdown}>
          <span>0</span>
          <span>days to go</span>
        </div>
      );
    default:
      return (
        <>
          <div className={styles.desktop}>
            <DesktopShot slug={project.slug} alt={`${project.name} home page`} loading="lazy" sizes="(max-width: 899px) 90vw, 60vw" />
          </div>
          <PhoneShot slug={project.slug} alt="" loading="lazy" className={styles.phone} />
        </>
      );
  }
}

function ProjectPage({ project, place }) {
  return (
    <article
      id={project.slug}
      className={styles.page}
      data-place={place}
      inert={place === "next"}
      style={{ background: project.background, color: project.color }}
    >
      <div className={styles.columns} data-shape={project.shape}>
        <div className={styles.text}>
          <h2 className={styles.name}>
            <span data-big="">{project.name}</span>
          </h2>
          <div data-rest="">
            <p className={styles.description}>{project.description}</p>
            {project.why && (
              <div className={styles.story}>
                <p>{project.why}</p>
                <p>{project.how}</p>
              </div>
            )}
            <p className={styles.facts}>
              {project.year}, {project.client ? "for a client" : "my own"}
              {!project.client && (
                <>
                  <br />
                  {project.tags.join(", ")}
                </>
              )}
            </p>
            <a href={safeHref(project.url)} className={styles.visit} style={{ background: project.color, color: project.background }}>
              {project.url.startsWith("https://github.com/") ? "See the code" : "Open the site"}
            </a>
          </div>
        </div>
        <div data-figure="" className={styles.figure}>
          <Figure project={project} open={place === "current"} />
        </div>
      </div>
    </article>
  );
}

/**
 * Every project's page, one at a time over the whole screen. All of them are in the HTML the server sends, and each
 * one is the target of its own link (/#astes), so without JavaScript the links still open them.
 */
export default function ProjectPages({ project, live, onTurn, onClose, onClosed }) {
  const { cursor } = useStage();
  const panelRef = useRef(null);
  const closeRef = useRef(null);
  const handleRef = useRef(null);
  const seamRef = useRef(null);
  const guideTimers = useRef([]);
  const turnedOnce = useRef(false);
  const lastProject = useRef(null);
  const slug = project?.slug ?? null;
  // Stays set while the page folds away.
  const [shown, setShown] = useState(null);
  if (slug && slug !== shown) setShown(slug);
  const next = shown ? nextOf(shown) : null;

  const actions = useRef(null);
  useLayoutEffect(() => {
    actions.current = { turn: () => onTurn(nextOf(slug).slug), close: onClose, closed: onClosed };
  });

  const pageAt = (place) => panelRef.current.querySelector(`[data-place="${place}"]`);

  /** The cursor says its line, then shows how to get to the next project. */
  function guide(delay) {
    forgetGuide();
    const toHandle = (dx, dy) => {
      const top = boxIn(panelRef.current.parentElement, panelRef.current).y;
      const { x, y } = seamRef.current.restingHandle;
      cursor.wander(x + dx, top + y + dy);
    };
    const { narrow } = seamRef.current;
    guideTimers.current = [
      cursor.later(() => {
        if (narrow) toHandle(-60, -112);
        else toHandle(-330, -40);
        cursor.say(findProject(slug).line);
      }, isCalm() ? 0 : delay),
      cursor.later(() => {
        toHandle(narrow ? -40 : -20, narrow ? -112 : -78);
        cursor.say(turnedOnce.current ? "And the next one." : "Pull this one sideways.");
      }, (isCalm() ? 0 : delay) + 3600),
    ];
  }

  function forgetGuide() {
    guideTimers.current.forEach((timer) => cursor.cancel(timer));
    guideTimers.current = [];
  }

  /** Grows out of the tile or window it was opened from. */
  function unfold(from) {
    const panel = panelRef.current;
    closeRef.current?.focus({ preventScroll: true });
    if (!onScreen(from) || isCalm()) return 0;

    const page = pageAt("current");
    const title = from.querySelector("[data-title]");
    const big = page.querySelector("[data-big]");
    const small = title.getBoundingClientRect();
    const large = big.getBoundingClientRect();
    const fromSize = parseFloat(getComputedStyle(title).fontSize) * (from.getBoundingClientRect().width / from.offsetWidth);
    const scale = fromSize / parseFloat(getComputedStyle(big).fontSize);

    animate(panel, { clipPath: [insetTo(from.getBoundingClientRect(), panel), FULL] }, { duration: 640, easing: EASE_SWEEP });
    animate(
      big,
      { transform: [`translate(${small.left - large.left}px, ${small.top - large.top}px) scale(${scale})`, "none"] },
      { duration: 640, easing: EASE_SWEEP },
    );
    animate(
      page.querySelector("[data-rest]"),
      { transform: ["translateY(40px)", "none"], opacity: [0, 1] },
      { duration: 460, delay: 420, easing: EASE_OUT, fill: "backwards" },
    );
    animate(
      page.querySelector("[data-figure]"),
      { transform: [`translateY(${panel.offsetHeight * 0.5}px) rotate(3deg)`, "none"] },
      { duration: 860, delay: 120, easing: "cubic-bezier(.2,1.05,.3,1)", fill: "backwards" },
    );
    animate(
      closeRef.current,
      { transform: ["translateY(-90px)", "none"] },
      { duration: 420, delay: 480, easing: "cubic-bezier(.3,1.4,.5,1)", fill: "backwards" },
    );
    return 620;
  }

  /** Folds into the element it came from, the project's tile, or the bottom of the screen. */
  function fold({ slug: last, from, openedAs }) {
    const panel = panelRef.current;
    const tile = document.querySelector(`[data-tile="${last}"]`);
    const candidates = openedAs === last ? [from, tile] : [tile, from];
    const target = candidates.find(onScreen);
    const finish = () => {
      seamRef.current.clear();
      setShown(null);
      const link = from?.matches("a") ? from : from?.querySelector("a");
      (link ?? tile)?.focus({ preventScroll: true });
      cursor.later(() => actions.current.closed(), 200);
    };
    const { offsetWidth: width, offsetHeight: height } = panel;
    const box = target?.getBoundingClientRect() ?? { left: width * 0.4, right: width * 0.6, top: height, bottom: height + 10 };
    const animation = animate(panel, { clipPath: [FULL, insetTo(box, panel)] }, { duration: 520, easing: "cubic-bezier(.7,0,.15,1)", fill: "forwards" });
    if (!animation) {
      finish();
      return null;
    }
    animation.finished.then(
      () => {
        flushSync(finish);
        animation.cancel();
      },
      () => {}, // Cancelled: another project was opened meanwhile.
    );
    return animation;
  }

  useLayoutEffect(() => {
    if (shown) return;
    const html = document.documentElement;
    const measure = () => html.style.setProperty("--scrollbar", `${window.innerWidth - html.clientWidth}px`);
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [shown]);

  const folding = useRef(null);
  useLayoutEffect(() => {
    const before = lastProject.current;
    if ((before?.slug ?? null) === slug) return;
    lastProject.current = slug && { slug, from: project.from, openedAs: before?.openedAs ?? slug };

    if (!slug) {
      forgetGuide();
      folding.current = fold(before);
      return;
    }

    folding.current?.cancel();
    pageAt("current").scrollTop = 0;
    const seam = seamRef.current;
    seam.reset(pageAt("next"));
    if (before) {
      seam.slideIn();
      guide(250);
    } else {
      const unfolded = unfold(project.from);
      cursor.later(() => seam.slideIn(), unfolded);
      guide(unfolded + 280);
    }
  });

  useLayoutEffect(() => {
    const seam = new Seam({
      panel: panelRef.current,
      handle: handleRef.current,
      onThrough: () => {
        turnedOnce.current = true;
        actions.current.turn();
      },
    });
    seamRef.current = seam;
    const observer = new ResizeObserver(() => seam.fit());
    observer.observe(panelRef.current);
    return () => {
      observer.disconnect();
      seam.clear();
    };
  }, []);

  useEffect(() => {
    if (!slug) return;
    const onKeyDown = (event) => {
      // Something else, such as the site search, may be open on top.
      if (event.target !== document.body && !panelRef.current.contains(event.target)) return;
      if (event.key === "Escape") actions.current.close();
      else if (event.key === "ArrowRight" || event.key === "ArrowLeft") seamRef.current.turn();
      else return;
      event.preventDefault();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [slug]);

  const closeLabel = (
    <>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
      Close
    </>
  );

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-modal="true"
      aria-label={shown ? findProject(shown).name : "Project"}
      className={styles.panel}
      data-live={live || undefined}
      data-open={shown ? "" : undefined}
    >
      {homeProjects.map((item) => (
        <ProjectPage
          key={item.slug}
          project={item}
          place={item.slug === shown ? "current" : item === next ? "next" : undefined}
        />
      ))}
      {live ? (
        <button ref={closeRef} type="button" className={styles.close} onClick={onClose}>
          {closeLabel}
        </button>
      ) : (
        <a href="#projects" className={styles.close}>
          {closeLabel}
        </a>
      )}
      <button
        ref={handleRef}
        type="button"
        className={styles.handle}
        aria-label={next ? `Next project: ${next.name}` : "Next project"}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          forgetGuide();
          seamRef.current.grab(event);
        }}
        onPointerMove={(event) => seamRef.current.drag(event)}
        onPointerUp={() => {
          if (!seamRef.current.release()) cursor.say("A bit further.");
        }}
        onPointerCancel={() => seamRef.current.cancel()}
        onClick={(event) => {
          // A pointer has already turned the page. This is for the keyboard and assistive technology.
          if (event.detail === 0) seamRef.current.turn();
        }}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M20 12H5M11 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span>{next?.name}</span>
      </button>
    </div>
  );
}
