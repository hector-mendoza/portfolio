"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import AskBar from "@/components/stage/ask-bar";
import CursorView from "@/components/stage/cursor-view";
import Face from "@/components/stage/face";
import { animate, boxIn, isCalm, isSmall } from "@/components/stage/motion";
import ProfileLinks from "@/components/stage/profile-links";
import SiteNav from "@/components/stage/site-nav";
import { Ask, SectionAsks, StageContext } from "@/components/stage/stage-context";
import { useNewStage } from "@/components/stage/use-new-stage";
import { EDUCATION, EXPERIENCE, FAQ, PERSON } from "@/lib/site";
import shared from "@/components/stage/stage.module.css";
import styles from "./about.module.css";

const WELCOME = "That's Hector. I'm the help.";
const ARRIVALS = {
  top: () => "Still Hector.",
  // On a phone the bubble would cover the questions.
  questions: () => (isSmall() ? null : "Ask me. We work together."),
  record: () => "I checked the dates.",
};

/** The face Hector makes at each question in lib/site.js. */
const FACES = { who: "grin", work: "sweat", built: "eek", stack: "think", place: "bored", available: "grin", school: "eek" };
const POKES = [
  { mood: "eek", line: "Please don't poke Hector." },
  { mood: "sweat", line: "That tickles, apparently." },
  { mood: "bored", line: "I think that's enough." },
];

const RECORD = [
  { title: "Jobs", rows: EXPERIENCE.map(({ role, org, years, place }) => ({ years, what: role, where: `${org}, ${place}` })) },
  { title: "School", rows: EDUCATION.map(({ degree, school, years }) => ({ years, what: degree, where: school })) },
];

export default function About() {
  const router = useRouter();
  const { stage, rootRef } = useNewStage({ welcome: WELCOME, arrivals: ARRIVALS, scrollsAway: true });
  const { cursor } = stage;
  const questionsRef = useRef(null);
  const recordRef = useRef(null);
  const faceRef = useRef(null);
  const pokes = useRef(0);
  const calmDown = useRef(null);
  const [poked, setPoked] = useState("grin");
  const [asked, setAsked] = useState("grin");

  /** The answer is the cursor's speech bubble, so it goes and stands at its corner. */
  async function speak(question) {
    const answer = question.lastElementChild;
    animate(
      answer,
      { transform: ["scale(.6)", "none"], opacity: [0, 1] },
      { duration: 380, easing: "cubic-bezier(.3,1.35,.5,1)", fill: "backwards" },
    );
    cursor.hush(0);
    const { x, y } = boxIn(rootRef.current, answer);
    await cursor.move(x - 26, y - 28, null, 1.6);
  }

  /** On a click the browser opens the question itself, right after this. */
  function onAsk(event) {
    const question = event.currentTarget.parentElement;
    cursor.giveWay(null);
    if (question.open) return;
    setAsked(FACES[question.dataset.question]);
    cursor.later(() => cursor.errand(() => speak(question)), 20);
  }

  function poke() {
    const { mood, line } = POKES[pokes.current++ % POKES.length];
    cursor.giveWay(null);
    cursor.say(line);
    setPoked(mood);
    cursor.cancel(calmDown.current);
    calmDown.current = cursor.later(() => setPoked("grin"), 1900);
  }

  /* Requests */

  async function pokeForMe() {
    cursor.cancel(calmDown.current);
    const finished = await cursor.task(null, async () => {
      cursor.say("Watch this.");
      await cursor.toElement(faceRef.current, 0.33, 0.56);
      await cursor.press();
      cursor.hush(0);
      setPoked("eek");
      await cursor.wait(1300);
      setPoked("bored");
      cursor.say("Worth it.");
      await cursor.wait(1700);
    });
    // Something else it was asked for may be running by now.
    if (finished || !cursor.busy) setPoked("grin");
  }

  async function scrollTo(element, block) {
    element.scrollIntoView({ behavior: isCalm() ? "instant" : "smooth", block });
    await cursor.wait(750);
  }

  function answerNext() {
    const questions = [...questionsRef.current.children];
    const question = questions.find((element) => !element.open);
    cursor.task(null, async () => {
      if (!question) {
        cursor.say("That's all I know.");
        return;
      }
      await scrollTo(question, "center");
      await cursor.toElement(question.firstElementChild, 0.5, 0.6);
      await cursor.press();
      question.open = true;
      setAsked(FACES[question.dataset.question]);
      await speak(question);
    });
  }

  function showRecord() {
    cursor.task(null, async () => {
      cursor.say("This way.");
      await scrollTo(recordRef.current, "start");
      await cursor.toDock("record");
      cursor.say(ARRIVALS.record());
    });
  }

  return (
    <StageContext value={stage}>
      <div ref={rootRef} className={shared.page} data-stage="">
        <main>
          <section id="top" data-section="" className={styles.top}>
            <SiteNav />
            <div className={styles.intro}>
              <div className={styles.words}>
                <h1 className={styles.name}>{PERSON.name}</h1>
                <p className={styles.job}>
                  {PERSON.jobTitle} at {PERSON.employer}, in {PERSON.city}, {PERSON.country}.
                </p>
              </div>
              <div className={styles.picture}>
                <Face mood={poked} moods={["grin", "eek", "sweat", "bored"]} sizes="(max-width: 899px) 100vw, 60vw" className={styles.portrait} />
                <button ref={faceRef} type="button" aria-label="Poke Hector" className={styles.poke} onClick={poke} />
                <span data-dock="top" className={`${shared.dock} ${styles.topDock}`} />
              </div>
            </div>
            <SectionAsks section="top">
              <Ask onClick={answerNext}>Who&apos;s that?</Ask>
              <Ask onClick={pokeForMe}>Poke Hector</Ask>
            </SectionAsks>
          </section>
          <AskBar />

          <section id="questions" data-section="" className={`${shared.section} ${styles.questions}`}>
            <div className={styles.side}>
              <h2 className={shared.title}>
                Ask me <br />
                about Hector
              </h2>
              <div className={styles.stand}>
                <Face mood={asked} moods={["grin", "sweat", "think", "bored", "eek"]} sizes="(max-width: 899px) 130px, 36vw" className={styles.listener} />
              </div>
            </div>
            <span data-dock="questions" className={`${shared.dock} ${styles.questionsDock}`} />
            <div ref={questionsRef} className={styles.talk}>
              {FAQ.map(({ id, q, a }, index) => (
                <details key={id} data-question={id} className={styles.question} open={index === 0}>
                  <summary onClick={onAsk}>{q}</summary>
                  <p className={styles.answer}>{a}</p>
                </details>
              ))}
            </div>
            <SectionAsks section="questions">
              <Ask onClick={answerNext}>Next question</Ask>
              <Ask onClick={showRecord}>The jobs</Ask>
            </SectionAsks>
          </section>

          <section ref={recordRef} id="record" data-section="" className={`${shared.section} ${styles.record}`}>
            <span data-dock="record" className={`${shared.dock} ${styles.recordDock}`} />
            {RECORD.map(({ title, rows }) => (
              <div key={title} className={styles.part}>
                <h2 className={shared.title}>{title}</h2>
                <ul>
                  {rows.map(({ years, what, where }) => (
                    <li key={what} className={styles.row}>
                      <span className={styles.years}>{years}</span>
                      <div>
                        <h3>{what}</h3>
                        <p>{where}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            <footer className={styles.footer}>
              <ProfileLinks>
                <a href={`mailto:${PERSON.email}`} className={shared.link}>
                  {PERSON.email}
                </a>
                <Link href="/" className={shared.link}>
                  Home
                </Link>
              </ProfileLinks>
              <a href="#top" className={shared.link}>
                Back to the top
              </a>
            </footer>
            <SectionAsks section="record">
              <Ask onClick={() => router.push("/#experience")}>Show it year by year</Ask>
              <Ask onClick={() => router.push("/#projects")}>Show me the projects</Ask>
            </SectionAsks>
          </section>
        </main>
        <CursorView />
      </div>
    </StageContext>
  );
}
