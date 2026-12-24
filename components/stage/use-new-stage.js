import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { restoreLights } from "./lights";
import { SecondCursor } from "./second-cursor";

/** The section across the middle of the screen, and whether the ask bar has left the first one. */
function useWhereabouts(rootRef, barRef) {
  const [section, setSection] = useState("top");
  const [docked, setDocked] = useState(false);

  useEffect(() => {
    const sections = [...rootRef.current.querySelectorAll("[data-section]")];
    let frame = 0;
    const look = () => {
      frame = 0;
      const boxes = sections.map((element) => element.getBoundingClientRect());
      const middle = window.innerHeight / 2;
      const index = boxes.findIndex((box) => box.top <= middle && box.bottom > middle);
      setSection(sections[Math.max(0, index)].id);
      setDocked(boxes[0].bottom - barRef.current.getBoundingClientRect().top < 88);
    };
    const lookSoon = () => {
      frame ||= requestAnimationFrame(look);
    };
    look();
    window.addEventListener("scroll", lookSoon, { passive: true });
    window.addEventListener("resize", lookSoon);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", lookSoon);
      window.removeEventListener("resize", lookSoon);
    };
  }, [rootRef, barRef]);

  return { section, docked };
}

/**
 * Everything a page with a second cursor shares with its parts, for <StageContext>. The page's root element takes
 * `rootRef` and data-stage, and holds sections marked data-section with an id, the first one called "top".
 *
 * welcome: the cursor's first line
 * arrivals: what it says when a section comes on screen, as { id: () => line }. Without a line it stays where it is
 * paused: true while something covers the sections
 * scrollsAway: true when its tasks scroll from one section to the next, so a new section does not interrupt them
 */
export function useNewStage({ welcome, arrivals, paused = false, scrollsAway = false }) {
  const rootRef = useRef(null);
  const barRef = useRef(null);
  const [cursor] = useState(() => new SecondCursor(welcome));
  const [askSlot, setAskSlot] = useState(null);
  const { section, docked } = useWhereabouts(rootRef, barRef);

  useEffect(restoreLights, []);

  const lines = useRef(arrivals);
  useEffect(() => {
    lines.current = arrivals;
  });
  const greet = useCallback(() => {
    if (cursor.busy || cursor.playing) return;
    const line = lines.current[section]();
    if (!line) return;
    cursor.rest(section);
    cursor.say(line);
  }, [cursor, section]);

  const lastSection = useRef("top");
  useEffect(() => {
    if (lastSection.current === section) return;
    lastSection.current = section;
    if (!scrollsAway) cursor.giveWay(null);
    if (paused) return;
    const timer = cursor.later(greet, 260);
    return () => cursor.cancel(timer);
  }, [cursor, section, paused, scrollsAway, greet]);

  const stage = useMemo(
    () => ({ cursor, section, docked, askSlot, setAskSlot, barRef }),
    [cursor, section, docked, askSlot],
  );
  return { stage, rootRef, greet };
}
