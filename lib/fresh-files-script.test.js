import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { FRESH_FILES_SCRIPT, RELOADS_KEY, WAITS } from "./fresh-files-script";

let listeners;
let reload;

/** Opens the page: runs the script the way <head> does, with a location that can be watched. */
function open() {
  listeners = {};
  const listen = (type, listener) => (listeners[type] = listener);
  const forget = (type) => delete listeners[type];
  new Function("location", "addEventListener", "removeEventListener", FRESH_FILES_SCRIPT)({ reload }, listen, forget);
}

const fail = (src) => listeners.error?.({ target: { src } });
const chunk = "https://www.hectormendoza.me/_next/static/chunks/a.js";

beforeEach(() => {
  vi.useFakeTimers();
  reload = vi.fn();
  sessionStorage.clear();
  performance.getEntriesByType = () => [];
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  delete performance.getEntriesByType;
  document.head.innerHTML = "";
});

it("reloads when a file of the site is missing, and gives up after the last wait", () => {
  for (const [index, wait] of WAITS.entries()) {
    open();
    fail(chunk);
    fail(chunk);
    vi.advanceTimersByTime(wait - 1);
    expect(reload).toHaveBeenCalledTimes(index);
    vi.advanceTimersByTime(1);
    expect(reload).toHaveBeenCalledTimes(index + 1);
  }
  open();
  fail(chunk);
  vi.runAllTimers();
  expect(reload).toHaveBeenCalledTimes(WAITS.length);
});

it("notices files that failed before it ran", () => {
  open();
  performance.getEntriesByType = () => [{ name: chunk, responseStatus: 404 }];
  listeners.load();
  vi.runAllTimers();
  expect(reload).toHaveBeenCalledOnce();
});

it("leaves the page alone when all is well, when a picture is missing and after it has loaded", () => {
  open();
  performance.getEntriesByType = () => [{ name: chunk, responseStatus: 200 }];
  fail("https://www.hectormendoza.me/work/astes-800.webp");
  listeners.load();
  fail(chunk);
  vi.runAllTimers();
  expect(reload).not.toHaveBeenCalled();
});

it("does not reload when it can't count, so it never goes on forever", () => {
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("blocked");
  });
  open();
  fail(chunk);
  vi.runAllTimers();
  expect(reload).not.toHaveBeenCalled();
  expect(sessionStorage.getItem(RELOADS_KEY)).toBeNull();
});
