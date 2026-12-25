"use client";

import Link from "next/link";
import AskBar from "@/components/stage/ask-bar";
import CursorView from "@/components/stage/cursor-view";
import SiteNav from "@/components/stage/site-nav";
import { StageContext } from "@/components/stage/stage-context";
import { useNewStage } from "@/components/stage/use-new-stage";
import shared from "@/components/stage/stage.module.css";
import styles from "./post.module.css";

/** For the address of a post that does not exist. */
export default function EmptyFolder() {
  const { stage, rootRef } = useNewStage({ welcome: "I looked twice.", arrivals: { top: () => "I looked twice." } });
  return (
    <StageContext value={stage}>
      <div ref={rootRef} className={`${shared.page} ${styles.empty}`} data-stage="" data-blog="" style={{ "--bg": "#ffd13d", "--on-folder": "#14181d" }}>
        <main id="top" data-section="" className={styles.top}>
          <SiteNav />
          <Link href="/blog" className={styles.back}>
            All posts
          </Link>
          <div className={styles.head}>
            <div>
              <h1 className={styles.title}>This folder is empty</h1>
              <p className={styles.subtitle}>The post may have moved, or it isn&apos;t published yet.</p>
            </div>
          </div>
          <span data-dock="top" className={`${shared.dock} ${styles.emptyDock}`} />
        </main>
        <AskBar />
        <CursorView />
      </div>
    </StageContext>
  );
}
