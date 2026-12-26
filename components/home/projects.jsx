"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { replaceQuery } from "@/lib/filter-url";
import { flushSync } from "react-dom";
import { inWords } from "@/lib/in-words";
import { Ask, SectionAsks, onPlainClick, useStage } from "@/components/stage/stage-context";
import { EASE_POP, animate, boxIn, isCalm } from "@/components/stage/motion";
import { findProject, homeProjects } from "./project-looks";
import OrbitTile from "./orbit-tile";
import { DesktopShot, PhoneShot } from "./shots";
import shared from "@/components/stage/stage.module.css";
import styles from "./projects.module.css";

const FILTERS = [
  { id: "all", label: "All", line: "Everything, then.", shows: () => true },
  { id: "client", label: "Clients", line: "The ones with invoices.", shows: (project) => Boolean(project.client) },
  { id: "mine", label: "Mine", line: "The ones without invoices.", shows: (project) => !project.client },
];

const clientCount = homeProjects.filter((project) => project.client).length;
const FAVORITE = "agent-ready";

function TilePicture({ project, wide }) {
  switch (wide && project.shape === "phone" ? "desktop" : project.shape) {
    case "desktop":
      return <DesktopShot slug={project.slug} alt="" loading="lazy" sizes="(max-width: 899px) 100vw, 50vw" className={styles.desktop} />;
    case "phone":
      return <PhoneShot slug={project.slug} alt="" loading="lazy" className={styles.phone} />;
    case "files":
      return project.files.map((file, index) => (
        <span key={file} aria-hidden="true" className={styles.file} style={{ "--index": index }}>
          {file}
        </span>
      ));
    case "pets":
      return <OrbitTile />;
    default:
      return (
        <span aria-hidden="true" className={styles.countdown}>
          <span>0</span>
          <span>days to go</span>
        </span>
      );
  }
}

export default function Projects() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { cursor, openProject } = useStage();
  const fromUrl = searchParams.get("filter");
  const initial = FILTERS.some((item) => item.id === fromUrl) ? fromUrl : "all";
  const [filterId, setFilterId] = useState(initial);
  const wallRef = useRef(null);
  const filtersRef = useRef(null);
  const peekTimer = useRef(null);
  const at = FILTERS.findIndex(({ id }) => id === filterId);
  const filter = FILTERS[at];

  useEffect(() => {
    const next = searchParams.get("filter");
    const id = FILTERS.some((item) => item.id === next) ? next : "all";
    setFilterId(id);
  }, [searchParams]);

  /** Tiles that stay slide to their new place, and tiles that come back rise in. */
  function sort(id) {
    const tiles = [...wallRef.current.children];
    const wall = wallRef.current;
    const before = new Map(tiles.map((tile) => [tile, tile.offsetWidth ? boxIn(wall, tile) : null]));
    replaceQuery(router, pathname, searchParams, { filter: id === "all" ? null : id });
    flushSync(() => setFilterId(id));
    let order = 0;
    for (const tile of tiles) {
      if (!tile.offsetWidth) continue;
      const from = before.get(tile);
      const to = boxIn(wall, tile);
      const keyframes = from
        ? { transform: [`translate(${from.x - to.x}px, ${from.y - to.y}px)`, "none"], width: [`${from.w}px`, `${to.w}px`] }
        : { transform: ["translateY(60px) scale(.9)", "none"], opacity: [0, 1] };
      animate(tile, keyframes, { duration: 640, easing: "cubic-bezier(.3,1.12,.4,1)", delay: order++ * 22, fill: "backwards" });
    }
  }

  function choose({ id, line }) {
    cursor.giveWay(null);
    if (id !== filterId) sort(id);
    cursor.say(line);
  }

  function askToSort(id) {
    cursor.task(null, async () => {
      cursor.say(FILTERS.find((item) => item.id === id).line);
      await pressFilter(id);
      await cursor.wait(300);
    });
  }

  async function pressFilter(id) {
    await cursor.toElement(filtersRef.current.querySelector(`[data-filter="${id}"]`));
    await cursor.press();
    sort(id);
  }

  function openFavorite() {
    cursor.task(null, async () => {
      cursor.say("Easy.");
      if (!filter.shows(findProject(FAVORITE))) {
        await pressFilter("all");
        await cursor.wait(700);
      }
      const tile = wallRef.current.querySelector(`[data-tile="${FAVORITE}"]`);
      tile.scrollIntoView({ behavior: isCalm() ? "auto" : "smooth", block: "center" });
      await cursor.wait(700);
      await cursor.toElement(tile, 0.4);
      await cursor.press();
      openProject(FAVORITE, tile);
    });
  }

  /** The cursor comes over to say something about the tile under the mouse. */
  function peek(project, event) {
    if (event.pointerType !== "mouse") return;
    const tile = event.currentTarget;
    const box = tile.getBoundingClientRect();
    const onRight = event.clientX > box.left + box.width / 2;
    cursor.cancel(peekTimer.current);
    peekTimer.current = cursor.later(() => {
      if (cursor.busy) return;
      const { x, y, w, h } = boxIn(tile.closest("[data-stage]"), tile);
      cursor.wander(x + w * (onRight ? 0.16 : 0.62), y + h * 0.34);
      cursor.say(project.line);
    }, 240);
  }

  return (
    <section id="projects" data-section="" className={`${shared.section} ${styles.section}`}>
      <span data-dock="projects" className={`${shared.dock} ${styles.dock}`} />
      <div className={styles.head}>
        <h2 className={`${shared.title} ${styles.title}`}>
          {inWords(clientCount)} for clients, <br />
          {inWords(homeProjects.length - clientCount).toLowerCase()} for me
        </h2>
        <div ref={filtersRef} role="group" aria-label="Filter projects" className={styles.filters} style={{ "--at": at }}>
          <span aria-hidden="true" className={styles.thumb} style={{ transitionTimingFunction: EASE_POP }} />
          {FILTERS.map((item) => (
            <button key={item.id} type="button" data-filter={item.id} aria-pressed={item.id === filterId} onClick={() => choose(item)}>
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div ref={wallRef} className={styles.wall}>
        {homeProjects.map((project) => {
          const columns = project.columns[filterId === "all" ? 0 : 1];
          return (
            <a
              key={project.slug}
              href={`#${project.slug}`}
              className={styles.tile}
              data-tile={project.slug}
              hidden={!filter.shows(project)}
              style={{
                "--columns": columns,
                "--phone-columns": project.phoneColumns,
                background: project.background,
                color: project.color,
              }}
              onClick={onPlainClick((event) => {
                cursor.cancel(peekTimer.current);
                openProject(project.slug, event.currentTarget);
              })}
              onPointerEnter={(event) => peek(project, event)}
              onPointerLeave={() => cursor.cancel(peekTimer.current)}
            >
              <div className={styles.label}>
                <h3 className={styles.name}>
                  <span data-title="">{project.name}</span>
                </h3>
                <p className={styles.what}>{project.what}</p>
              </div>
              <TilePicture project={project} wide={columns > 4} />
              <span aria-hidden="true" className={styles.arrow}>
                <svg viewBox="0 0 24 24">
                  <path d="M7 17L17 7M8 7h9v9" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            </a>
          );
        })}
      </div>

      <SectionAsks section="projects">
        <Ask onClick={() => askToSort(filterId === "client" ? "all" : "client")}>
          {filterId === "client" ? "Show everything" : "Only client work"}
        </Ask>
        <Ask onClick={openFavorite}>Open your favorite</Ask>
      </SectionAsks>
    </section>
  );
}
