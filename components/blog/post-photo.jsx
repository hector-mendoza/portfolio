"use client";

import { useRef, useState } from "react";
import { EASE_SWEEP, animate } from "@/components/stage/motion";
import { Morph } from "./folder";
import styles from "./post-photo.module.css";

/** The post's picture, clipped to the page. It is full of small print, so a click brings it up close. */
export default function PostPhoto({ slug, title, photo }) {
  const smallRef = useRef(null);
  const largeRef = useRef(null);
  const dialogRef = useRef(null);
  const [opened, setOpened] = useState(false);

  /** From the small picture to the large one, or the other way around. */
  function grow(back) {
    const small = smallRef.current.getBoundingClientRect();
    const large = largeRef.current.getBoundingClientRect();
    const scale = small.width / large.width;
    const x = small.left + small.width / 2 - large.left - large.width / 2;
    const y = small.top + small.height / 2 - large.top - large.height / 2;
    const animation = animate(
      largeRef.current,
      { transform: [`translate(${x}px, ${y}px) scale(${scale})`, "none"] },
      { duration: 460, easing: EASE_SWEEP, direction: back ? "reverse" : "normal", fill: "both" },
    );
    return animation?.finished ?? Promise.resolve();
  }

  async function enlarge() {
    setOpened(true);
    dialogRef.current.showModal();
    await largeRef.current.decode().catch(() => {});
    grow(false);
  }

  async function close() {
    dialogRef.current.dataset.closing = "";
    await grow(true).catch(() => {});
    delete dialogRef.current?.dataset.closing;
    dialogRef.current?.close();
  }

  return (
    <figure className={styles.figure}>
      <svg viewBox="0 0 34 84" aria-hidden="true" className={styles.clip}>
        <path d="M10 26v38a8 8 0 0 0 16 0V18a12 12 0 0 0-24 0v44" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
      </svg>
      <button type="button" className={styles.small} aria-label={`Enlarge the picture for ${title}`} onClick={enlarge}>
        <Morph part="photo" slug={slug}>
          <img ref={smallRef} src={photo.src} alt={photo.alt} width={photo.width} height={photo.height} />
        </Morph>
        <span aria-hidden="true">Enlarge</span>
      </button>
      <dialog
        ref={dialogRef}
        aria-label={title}
        className={styles.dialog}
        onCancel={(event) => {
          event.preventDefault();
          close();
        }}
        onClick={close}
      >
        <div className={styles.scroller}>
          <img ref={largeRef} src={opened ? photo.large : photo.src} alt={photo.alt} width={photo.width} height={photo.height} />
        </div>
        <button type="button" className={styles.close}>
          Close
        </button>
      </dialog>
    </figure>
  );
}
