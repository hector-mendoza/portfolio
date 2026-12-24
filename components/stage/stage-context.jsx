"use client";

import { createContext, useContext } from "react";
import { createPortal } from "react-dom";
import styles from "./ask-bar.module.css";

/**
 * cursor: the SecondCursor
 * section: the id of the section on screen
 * docked: whether the ask bar has left the first screen
 * askSlot: the element in the ask bar that takes the section's requests, set with setAskSlot
 * barRef: the ask bar
 *
 * The home page adds:
 * openProject(slug, element): opens a project's page, growing out of the element
 * projectOpen: whether one is open
 * tennis: a ref with the last result, "won", "lost" or null
 */
export const StageContext = createContext(null);

export const useStage = () => useContext(StageContext);

/** What the visitor can ask for in a section. Shown in the ask bar while that section is on screen. */
export function SectionAsks({ section: id, children }) {
  const { section, askSlot } = useStage();
  return askSlot && section === id ? createPortal(children, askSlot) : null;
}

export function Ask({ onClick, children }) {
  return (
    <button type="button" className={styles.ask} data-ask="" onClick={onClick}>
      {children}
    </button>
  );
}

/** For links that open a project in place. A new tab or window still gets the link's own address. */
export function onPlainClick(action) {
  return (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    action(event);
  };
}
