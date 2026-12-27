"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { replaceQuery } from "@/lib/filter-url";
import { flushSync } from "react-dom";
import AskBar from "@/components/stage/ask-bar";
import CursorView from "@/components/stage/cursor-view";
import { EASE_POP, animate, isCalm, isTouch } from "@/components/stage/motion";
import ProfileLinks from "@/components/stage/profile-links";
import SiteNav from "@/components/stage/site-nav";
import { Ask, SectionAsks, StageContext } from "@/components/stage/stage-context";
import { useNewStage } from "@/components/stage/use-new-stage";
import { blogLength, sayTime } from "@/lib/blog-folders";
import { inWords } from "@/lib/in-words";
import Folder from "./folder";
import { dropPhotos, measureFolder, pullPhoto } from "./pull-photo";
import shared from "@/components/stage/stage.module.css";
import styles from "./drawer.module.css";

const WELCOME = "I did the filing.";
const ALL = "All";

/** The blog: every post is a folder in a drawer, newest at the back. */
export default function Drawer({ folders, notice }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const categories = useMemo(() => [ALL, ...new Set(folders.map((folder) => folder.category))], [folders]);
  const fromUrl = searchParams.get("category");
  const initial = fromUrl && categories.includes(fromUrl) ? fromUrl : ALL;
  const [category, setCategory] = useState(initial);
  const [raised, setRaised] = useState(null);
  const { stage, rootRef } = useNewStage({
    welcome: WELCOME,
    arrivals: {
      top: () => "Back at the top.",
      posts: () => (raised ? null : isTouch() ? "Tap one. They're short." : "Point at one. I'll pull it out."),
    },
    scrollsAway: true,
  });
  const { cursor } = stage;
  const drawerRef = useRef(null);
  const filtersRef = useRef(null);
  const pullTimer = useRef(null);
  const lastPick = useRef(null);

  const isShown = (folder) => category === ALL || folder.category === category;
  const shown = folders.filter(isShown);
  useLayoutEffect(() => {
    const root = filtersRef.current;
    if (!root) return;

    const placeThumb = () => {
      const button = root.querySelector(`[data-filter="${category}"]`);
      if (!button) return;
      root.style.setProperty("--thumb-x", `${button.offsetLeft}px`);
      root.style.setProperty("--thumb-w", `${button.offsetWidth}px`);
    };

    placeThumb();
    const watch = new ResizeObserver(placeThumb);
    watch.observe(root);
    for (const button of root.querySelectorAll("button")) watch.observe(button);
    window.addEventListener("resize", placeThumb);
    return () => {
      watch.disconnect();
      window.removeEventListener("resize", placeThumb);
    };
  }, [category, categories]);

  useEffect(() => {
    const next = searchParams.get("category");
    const name = next && categories.includes(next) ? next : ALL;
    setCategory(name);
  }, [searchParams, categories]);

  const element = (slug) => drawerRef.current.querySelector(`[data-folder="${slug}"]`);

  function raise(slug) {
    dropPhotos(drawerRef.current, slug && element(slug));
    setRaised(slug);
  }

  /** The visitor points at a folder: it rises at once, and the cursor comes to pull out the photo. */
  function point(folder, wait = 110) {
    cursor.cancel(pullTimer.current);
    if (cursor.busy) return;
    raise(folder.slug);
    pullTimer.current = cursor.later(() => {
      cursor.errand(async () => {
        // On a phone the bubble would cover the folders.
        if (isTouch()) cursor.hush(0);
        await pullPhoto(cursor, element(folder.slug));
        if (!isTouch()) cursor.say(folder.line);
      });
    }, wait);
  }

  function leave() {
    cursor.cancel(pullTimer.current);
    if (!cursor.busy) raise(null);
  }

  // Nothing points on a touch screen. There, the folder in the middle of the screen counts as pointed at.
  const latest = useRef(null);
  useEffect(() => {
    latest.current = { point, leave, raised, shown };
  });
  useEffect(() => {
    if (!isTouch() || isCalm()) return;
    let frame = 0;
    const look = () => {
      frame = 0;
      const now = latest.current;
      const line = window.innerHeight * 0.5;
      const folder = now.shown.find(({ slug }) => {
        const { top, bottom } = element(slug).getBoundingClientRect();
        return top <= line && bottom > line;
      });
      if ((folder?.slug ?? null) === now.raised) return;
      if (folder) now.point(folder, 200);
      else now.leave();
    };
    const lookSoon = () => {
      frame ||= requestAnimationFrame(look);
    };
    window.addEventListener("scroll", lookSoon, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", lookSoon);
    };
  }, []);

  /* Sorting */

  function sort(next) {
    const items = [...drawerRef.current.children];
    const before = new Map(items.map((item) => [item, item.firstChild.hidden ? null : item.offsetTop]));
    replaceQuery(router, pathname, searchParams, { category: next === ALL ? null : next });
    flushSync(() => {
      setCategory(next);
      setRaised(null);
    });
    let order = 0;
    for (const item of items) {
      if (item.firstChild.hidden) continue;
      const from = before.get(item);
      const keyframes =
        from === null
          ? { transform: ["translateY(220px)", "none"], opacity: [0, 1] }
          : { transform: [`translateY(${from - item.offsetTop}px)`, "none"] };
      animate(item, keyframes, { duration: 560, easing: "cubic-bezier(.3,1.15,.4,1)", delay: order++ * 24, fill: "backwards" });
    }
  }

  function choose(next) {
    cursor.giveWay(null);
    if (next === category) return;
    dropPhotos(drawerRef.current);
    sort(next);
    const list = folders.filter((folder) => next === ALL || folder.category === next);
    const seconds = list.reduce((sum, folder) => sum + folder.seconds, 0);
    cursor.say(next === ALL ? "Everything back in." : `${inWords(list.length)} of those. ${sayTime(seconds)} in total.`);
  }

  /* Requests */

  /** Brings a folder to the middle of the screen, if it is not on it. */
  async function show(slug) {
    const box = element(slug).getBoundingClientRect();
    if (box.top > window.innerHeight * 0.3 && box.top < window.innerHeight * 0.75) return;
    window.scrollTo({ top: window.scrollY + box.top - window.innerHeight * 0.45, behavior: isCalm() ? "instant" : "smooth" });
    await cursor.wait(650);
  }

  async function takeOut(slug) {
    raise(slug);
    await cursor.wait(120);
    await pullPhoto(cursor, element(slug));
  }

  async function open(slug) {
    await cursor.wait(380);
    await cursor.press();
    measureFolder(element(slug));
    router.push(`/blog/${slug}`);
    await cursor.wait(2500);
  }

  function openNewest() {
    const { slug } = shown[0];
    cursor.task(["Find the newest", "Pull it out", "Open it"], async (at) => {
      cursor.say("Fresh from the back.");
      await show(slug);
      at(1);
      await takeOut(slug);
      at(2);
      await open(slug);
    });
  }

  function pickOne() {
    const others = shown.filter(({ slug }) => slug !== lastPick.current);
    const list = others.length ? others : shown;
    const { slug } = list[Math.floor(Math.random() * list.length)];
    lastPick.current = slug;
    cursor.task(["Flick through them", "Stop at a good one", "Open it"], async (at) => {
      cursor.say("Say stop. No, I'll say it.");
      await show(slug);
      const end = shown.findIndex((folder) => folder.slug === slug);
      for (const folder of [...shown.slice(Math.max(0, end - 4), end), ...shown.slice(end, end + 4), ...shown.slice(end + 1, end + 4).reverse()]) {
        raise(folder.slug);
        await cursor.wait(80);
      }
      at(1);
      await takeOut(slug);
      cursor.say("Stop. This one.");
      at(2);
      await open(slug);
    });
  }

  function findShortest() {
    const { slug, seconds } = shown.reduce((best, folder) => (folder.seconds < best.seconds ? folder : best));
    cursor.task(null, async () => {
      cursor.say("In a hurry?");
      await show(slug);
      await takeOut(slug);
      cursor.say(`This one. ${sayTime(seconds)}.`);
    });
  }

  const front = shown.at(-1)?.slug;

  return (
    <StageContext value={stage}>
      <div ref={rootRef} className={shared.page} data-stage="" data-blog="">
        <section id="top" data-section="" className={styles.top}>
          <SiteNav />
          <h1 className={styles.title}>
            {folders.length > 0 ? (
              <>
                The whole blog <br />
                is {blogLength(folders)} long
              </>
            ) : (
              "The blog is empty"
            )}
            <span data-dock="top" className={`${shared.dock} ${styles.dock}`} />
          </h1>
          <p className={styles.lead}>{notice ?? "Short posts about building websites and working with AI."}</p>
          {folders.length > 0 && (
            <SectionAsks section="top">
              <Ask onClick={openNewest}>What&apos;s new?</Ask>
              <Ask onClick={pickOne}>Pick one for me</Ask>
              <Ask onClick={findShortest}>I&apos;m in a hurry</Ask>
            </SectionAsks>
          )}
        </section>
        <AskBar />
        <main id="posts" data-section="" className={styles.posts}>
          <span data-dock="posts" className={`${shared.dock} ${styles.postsDock}`} />
          {folders.length > 0 && (
            <div
              ref={filtersRef}
              role="group"
              aria-label="Filter posts"
              className={styles.filters}
              style={{ "--count": categories.length }}
            >
              <span aria-hidden="true" className={styles.thumb} style={{ transitionTimingFunction: EASE_POP }} />
              {categories.map((name) => (
                <button key={name} type="button" data-filter={name} aria-pressed={name === category} onClick={() => choose(name)}>
                  {name}
                </button>
              ))}
            </div>
          )}
          <ul ref={drawerRef} className={styles.drawer} onPointerLeave={leave}>
            {folders.map((folder, index) => (
              <li key={folder.slug}>
                <Folder
                  folder={folder}
                  tab={index}
                  up={raised === folder.slug}
                  front={front === folder.slug}
                  hidden={!isShown(folder)}
                  onPointerEnter={(event) => event.pointerType === "mouse" && point(folder)}
                  onFocus={(event) => event.currentTarget.matches(":focus-visible") && point(folder)}
                  onBlur={leave}
                  onClick={() => cursor.stop()}
                />
              </li>
            ))}
          </ul>
          <footer className={styles.front}>
            <span aria-hidden="true" className={styles.handle} />
            <div className={styles.links}>
              <ProfileLinks>
                <Link href="/" className={shared.link}>
                  Home
                </Link>
                <Link href="/about" className={shared.link}>
                  About
                </Link>
              </ProfileLinks>
              <a href="#top" className={shared.link}>
                Back to the top
              </a>
            </div>
          </footer>
          {folders.length > 0 && (
            <SectionAsks section="posts">
              <Ask onClick={openNewest}>What&apos;s new?</Ask>
              <Ask onClick={pickOne}>Pick one for me</Ask>
              <Ask onClick={findShortest}>I&apos;m in a hurry</Ask>
            </SectionAsks>
          )}
        </main>
        <CursorView />
      </div>
    </StageContext>
  );
}
