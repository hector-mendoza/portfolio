import { useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { LIGHTS_KEY } from "@/lib/lights-script";
import { isCalm } from "./motion";

const listeners = new Set();
const areOff = () => document.documentElement.dataset.lights === "off";
const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** The dark theme lives in <html data-lights>, set before first paint by the script in app/layout.jsx. */
export function useLightsOff() {
  return useSyncExternalStore(subscribe, areOff, () => false);
}

function apply(off) {
  document.documentElement.dataset.lights = off ? "off" : "on";
  for (const listener of listeners) listener();
}

/** Puts back what the visitor chose earlier. React clears the attribute when it remounts <html> in development. */
export function restoreLights() {
  try {
    if (localStorage.getItem(LIGHTS_KEY) === "off") apply(true);
  } catch {
    // Storage can be blocked. The page then starts with the lights on.
  }
}

/** Turns the lights on or off, sweeping out from `origin`. */
export function toggleLights(origin) {
  const off = !areOff();
  try {
    localStorage.setItem(LIGHTS_KEY, off ? "off" : "on");
  } catch {
    // The choice lasts until the page is closed.
  }
  if (!origin || !document.startViewTransition || isCalm()) return apply(off);

  const box = origin.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  const reach = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y)) + 10;
  const html = document.documentElement;
  html.dataset.lightsSweep = "";
  const sweep = document.startViewTransition(() => flushSync(() => apply(off)));
  sweep.ready
    .then(() => {
      html.animate(
        { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${reach}px at ${x}px ${y}px)`] },
        { duration: 720, easing: "cubic-bezier(.6,0,.3,1)", pseudoElement: "::view-transition-new(root)" },
      );
    })
    .catch(() => {}); // Skipped by the browser, for example in a hidden tab. The lights have changed anyway.
  sweep.finished.finally(() => delete html.dataset.lightsSweep);
}
