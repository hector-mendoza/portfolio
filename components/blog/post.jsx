"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, ViewTransition } from "react";
import AskBar from "@/components/stage/ask-bar";
import CursorView from "@/components/stage/cursor-view";
import { isCalm } from "@/components/stage/motion";
import ProfileLinks from "@/components/stage/profile-links";
import SiteNav from "@/components/stage/site-nav";
import { Ask, SectionAsks, StageContext } from "@/components/stage/stage-context";
import { useNewStage } from "@/components/stage/use-new-stage";
import { readingTime, sayTime } from "@/lib/blog-folders";
import { mailtoHref } from "@/lib/mail-draft";
import { LinkedInIcon, XIcon } from "@/components/stage/brand-icons";
import { PERSON } from "@/lib/site";
import Folder, { Morph } from "./folder";
import PostPhoto from "./post-photo";
import { dropPhotos, measureFolder, pullPhoto } from "./pull-photo";
import { PUT_BACK } from "./put-back";
import { readAlong } from "./read-along";
import shared from "@/components/stage/stage.module.css";
import styles from "./post.module.css";

const SCROLL_KEYS = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "]);

function shareLinks(url, title) {
  const query = (values) => new URLSearchParams(values).toString();
  return [
    { label: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?${query({ url })}`, Icon: LinkedInIcon },
    { label: "X", href: `https://twitter.com/intent/tweet?${query({ text: title, url })}`, Icon: XIcon },
  ];
}

/** A post, taken out of its folder. `children` is the text, and `next` the folder of the post before this one. */
export default function Post({ folder, photo, next, url, children }) {
  const { slug, title, subtitle, category, date, seconds, background, color, asks } = folder;
  const { amount, unit } = readingTime(seconds);
  const { stage, rootRef } = useNewStage({
    welcome: "I timed it.",
    arrivals: {
      top: () => "Back at the top.",
      text: () => "I can read it with you.",
      next: () => (next ? `The next one takes ${sayTime(next.seconds)}.` : "That was all of it."),
    },
    scrollsAway: true,
  });
  const { cursor } = stage;
  const router = useRouter();
  const bodyRef = useRef(null);
  const nextRef = useRef(null);
  const nextTimer = useRef(null);
  const [reading, setReading] = useState(false);
  const [nextUp, setNextUp] = useState(false);
  const [canShare, setCanShare] = useState(false);

  useEffect(() => setCanShare(typeof navigator.share === "function"), []);

  /* Reading along. Scrolling by hand ends it. */

  useEffect(() => {
    if (!reading) return;
    const takeOver = () => cursor.giveWay();
    const onKeyDown = (event) => SCROLL_KEYS.has(event.key) && takeOver();
    window.addEventListener("wheel", takeOver, { passive: true });
    window.addEventListener("touchmove", takeOver, { passive: true });
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("wheel", takeOver);
      window.removeEventListener("touchmove", takeOver);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [reading, cursor]);

  async function read() {
    if (reading) return cursor.giveWay("Fine. You read it.");
    setReading(true);
    const finished = await cursor.task(null, async () => {
      cursor.say("Follow me.");
      cursor.hush(1100);
      await readAlong(cursor, rootRef.current, bodyRef.current, seconds);
      cursor.say(`${sayTime(seconds)}. As promised.`);
    });
    setReading(false);
    // Out of the way of the text.
    if (!finished && !cursor.busy) cursor.rest("text");
  }

  /* The next folder */

  function pointAtNext() {
    cursor.cancel(nextTimer.current);
    if (cursor.busy) return;
    setNextUp(true);
    nextTimer.current = cursor.later(() => {
      cursor.errand(async () => {
        await pullPhoto(cursor, nextRef.current);
        cursor.say(next.line);
      });
    }, 110);
  }

  function leaveNext() {
    cursor.cancel(nextTimer.current);
    if (cursor.busy) return;
    setNextUp(false);
    dropPhotos(nextRef.current);
  }

  function openNext() {
    cursor.task(["Put this one back", "Take out the next", "Open it"], async (at) => {
      cursor.say("Next.");
      nextRef.current.scrollIntoView({ behavior: isCalm() ? "instant" : "smooth", block: "center" });
      await cursor.wait(900);
      at(1);
      setNextUp(true);
      await cursor.wait(120);
      await pullPhoto(cursor, nextRef.current);
      at(2);
      await cursor.wait(350);
      await cursor.press();
      measureFolder(nextRef.current);
      router.push(`/blog/${next.slug}`);
      await cursor.wait(2500);
    });
  }

  /* Passing it on */

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      cursor.say("Copied. Paste it somewhere nice.");
    } catch {
      cursor.say("I'm not allowed to copy here. It's in the address bar.");
    }
  }

  function share() {
    // Rejects when the visitor closes the menu again.
    navigator.share({ title, url }).catch(() => {});
  }

  const requests = (
    <>
      <Ask onClick={read}>{reading ? "Stop reading" : "Read it with me"}</Ask>
      <Ask onClick={copy}>Copy the link</Ask>
      {next && <Ask onClick={openNext}>Next post</Ask>}
    </>
  );

  return (
    <StageContext value={stage}>
      <ViewTransition enter="post-in" exit={{ [PUT_BACK]: "post-out", default: "none" }} default="none">
        <div ref={rootRef} className={`${shared.page} ${styles.post}`} data-stage="" data-blog="" data-post="" style={{ "--bg": background, "--folder": background, "--on-folder": color }}>
          <Morph part="folder" slug={slug}>
            <div className={styles.backdrop} />
          </Morph>
          <div className={styles.front}>
            <main>
              <article>
                <section id="top" data-section="" className={styles.top}>
                  <SiteNav />
                  <Link href={`/blog#${slug}`} transitionTypes={[PUT_BACK]} className={styles.back}>
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M20 12H5M11 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    All posts
                  </Link>
                  <div className={styles.head}>
                    <div>
                      <Morph part="title" slug={slug}>
                        <h1 className={styles.title}>{title}</h1>
                      </Morph>
                      {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
                      <p className={styles.facts}>
                        {category}, {date}
                        <br />
                        by{" "}
                        <Link href="/about" rel="author" className={shared.link}>
                          {PERSON.name}
                        </Link>
                        <span data-dock="top" className={`${shared.dock} ${styles.factsDock}`} />
                      </p>
                    </div>
                    <p className={styles.time}>
                      <span>{amount}</span> {unit} to read
                    </p>
                  </div>
                  <SectionAsks section="top">{requests}</SectionAsks>
                </section>

                <AskBar />

                <section id="text" data-section="" className={styles.paper}>
                  <div ref={bodyRef} className={styles.body}>
                    {children}
                  </div>
                  <aside className={styles.aside}>
                    {photo && <PostPhoto slug={slug} title={title} photo={photo} />}
                    <div className={styles.reply}>
                      <p>{asks ? "That question was for you." : "Did it help? Did I get something wrong?"}</p>
                      <a href={mailtoHref(PERSON.email, { subject: `Re: ${title}`, body: "" })} className={`${shared.push} ${styles.answer}`}>
                        Answer by email
                      </a>
                    </div>
                    <div className={styles.share}>
                      {shareLinks(url, title).map(({ label, href, Icon }) => (
                        <a
                          key={label}
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`${shared.link} ${styles.shareBrand}`}
                          aria-label={`Share on ${label}`}
                          title={`Share on ${label}`}
                        >
                          <Icon />
                        </a>
                      ))}
                      {canShare && (
                        <button type="button" className={shared.link} onClick={share}>
                          Share
                        </button>
                      )}
                    </div>
                    <span data-dock="text" className={`${shared.dock} ${styles.textDock}`} />
                  </aside>
                  <SectionAsks section="text">{requests}</SectionAsks>
                </section>
              </article>

              <section id="next" data-section="" className={styles.next} style={next && { "--folder": next.background, "--on-folder": next.color }}>
                <span data-dock="next" className={`${shared.dock} ${styles.nextDock}`} />
                {next && (
                  <Folder
                    ref={nextRef}
                    folder={next}
                    label="Next post"
                    up={nextUp}
                    morphs={nextUp}
                    front
                    onPointerDown={() => setNextUp(true)}
                    onPointerEnter={(event) => event.pointerType === "mouse" && pointAtNext()}
                    onPointerLeave={leaveNext}
                    onFocus={(event) => event.currentTarget.matches(":focus-visible") && pointAtNext()}
                    onBlur={leaveNext}
                    onClick={() => cursor.stop()}
                  />
                )}
                <footer className={styles.footer}>
                  <ProfileLinks>
                    <Link href={`/blog#${slug}`} transitionTypes={[PUT_BACK]} className={shared.link}>
                      All posts
                    </Link>
                  </ProfileLinks>
                  <a href="#top" className={shared.link}>
                    Back to the top
                  </a>
                </footer>
                <SectionAsks section="next">{requests}</SectionAsks>
              </section>
            </main>
            <CursorView />
          </div>
        </div>
      </ViewTransition>
    </StageContext>
  );
}
