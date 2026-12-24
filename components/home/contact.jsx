"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { MAIL_TOPICS, mailDraft, mailtoHref } from "@/lib/mail-draft";
import { PERSON } from "@/lib/site";
import { Ask, SectionAsks, useHome } from "./home-context";
import shared from "./home.module.css";
import styles from "./contact.module.css";

const LINES = {
  website: ["Good choice.", "Fill in the brackets. I can only do so much."],
  systems: ["My favorite kind.", "Fill in the brackets. I can only do so much."],
  hello: ["Those are the best ones.", "Send it. I dare you."],
};
const EMPTY = { subject: "", body: "" };
const PROFILE_NAMES = { "github.com": "GitHub", "linkedin.com": "LinkedIn", "threads.com": "Threads" };

function profileName(url) {
  const host = new URL(url).hostname.replace(/^www\./, "");
  return PROFILE_NAMES[host] ?? host;
}

export default function Contact() {
  const { cursor, tennis } = useHome();
  const [mail, setMail] = useState(EMPTY);
  const [topic, setTopic] = useState(null);
  const [copied, setCopied] = useState("Copy");
  const addressRef = useRef(null);
  const copyRef = useRef(null);
  const copyTimer = useRef(null);
  const subjectRef = useRef(null);
  const bodyRef = useRef(null);

  function write(id) {
    const draft = mailDraft(id, tennis.current);
    const [first, last] = LINES[id];
    setTopic(id);
    cursor.task(null, async () => {
      setMail(EMPTY);
      cursor.say(first);
      await cursor.toElement(subjectRef.current, 0.42, 0.75);
      await cursor.press();
      await cursor.type(draft.subject, (subject) => setMail({ subject, body: "" }));
      await cursor.toElement(bodyRef.current, 0.62);
      await cursor.type(draft.body, (body) => setMail({ subject: draft.subject, body }));
      cursor.say(last);
    });
  }

  function edit(event) {
    cursor.giveWay();
    const { name, value } = event.target;
    setMail((now) => ({ ...now, [name]: value }));
  }

  async function copy() {
    let result = "Copied";
    try {
      await navigator.clipboard.writeText(PERSON.email);
    } catch {
      // No permission to copy. Select the address, so one key press does it.
      window.getSelection().selectAllChildren(addressRef.current);
      result = "Selected";
    }
    setCopied(result);
    clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => setCopied("Copy"), 2200);
  }

  function copyForMe() {
    cursor.task(null, async () => {
      cursor.say("On it.");
      await cursor.toElement(copyRef.current);
      await cursor.press();
      copy();
      await cursor.wait(500);
      cursor.say("Paste it somewhere nice.");
    });
  }

  return (
    <section id="contact" data-section="" className={`${shared.section} ${styles.section}`}>
      <div className={styles.columns}>
        <div className={styles.text}>
          <h2 className={styles.title}>
            Write <br />
            to me
          </h2>
          <div className={styles.topics}>
            {MAIL_TOPICS.map(({ id, label }) => (
              <button key={id} type="button" className={styles.topic} aria-pressed={topic === id} onClick={() => write(id)}>
                {label}
              </button>
            ))}
          </div>
        </div>

        <form className={styles.mail} onSubmit={(event) => event.preventDefault()}>
          <div className={styles.to}>
            <span ref={addressRef}>{PERSON.email}</span>
            <button ref={copyRef} type="button" className={styles.copy} onClick={copy}>
              <span aria-live="polite">{copied}</span>
            </button>
          </div>
          <label className={styles.subject}>
            <span>Subject</span>
            <input ref={subjectRef} type="text" name="subject" autoComplete="off" value={mail.subject} onChange={edit} onPointerDown={() => cursor.giveWay()} />
          </label>
          <textarea ref={bodyRef} name="body" aria-label="Message" className={styles.body} value={mail.body} onChange={edit} onPointerDown={() => cursor.giveWay()} />
          <a href={mailtoHref(PERSON.email, mail)} className={`${shared.push} ${styles.send}`}>
            Open in my mail app
          </a>
          <span data-dock="contact" className={`${shared.dock} ${styles.dock}`} />
        </form>
      </div>

      <footer className={styles.footer}>
        <div className={styles.links}>
          {PERSON.sameAs.map((url) => (
            <a key={url} href={url} rel="me" className={shared.link}>
              {profileName(url)}
            </a>
          ))}
          <Link href="/blog" className={shared.link}>
            Blog
          </Link>
        </div>
        <a href="#top" className={shared.link}>
          Back to the top
        </a>
      </footer>

      <SectionAsks section="contact">
        <Ask onClick={() => write("website")}>Start it for me</Ask>
        <Ask onClick={copyForMe}>Copy the address</Ask>
      </SectionAsks>
    </section>
  );
}
