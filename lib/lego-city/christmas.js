/**
 * Christmas mode: when it is on. Pure helpers (no DOM, no renderer) so the
 * rules are unit-tested. The scenery lives in christmas-village.js and the
 * runtime in three/christmas.js.
 */

export const CHRISTMAS_STORAGE_KEY = "pilleland-christmas";
export const CHRISTMAS_PARAM = "xmas";

/** Dec 1 to Jan 6 (Three Kings), both included, in the visitor's own calendar. */
export function isChristmasSeason(date = new Date()) {
  const month = date.getMonth();
  const day = date.getDate();
  return month === 11 || (month === 0 && day <= 6);
}

/** `?xmas=1` / `?xmas=0` as true / false, or null when the URL says nothing. */
export function christmasFromQuery(search = "") {
  const value = new URLSearchParams(search).get(CHRISTMAS_PARAM);
  if (value === "1" || value === "true") return true;
  if (value === "0" || value === "false") return false;
  return null;
}

/** localStorage, or null where the browser refuses even to hand it over. */
export function browserStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** The visitor's last choice as true / false, or null when they never chose. */
export function readChristmasChoice(storage) {
  try {
    const value = storage?.getItem(CHRISTMAS_STORAGE_KEY);
    return value === "1" ? true : value === "0" ? false : null;
  } catch {
    return null; // private mode
  }
}

export function saveChristmasChoice(storage, on) {
  try {
    storage?.setItem(CHRISTMAS_STORAGE_KEY, on ? "1" : "0");
  } catch {
    /* private mode */
  }
}

/** The link wins, then the visitor's saved choice, then the calendar. */
export function resolveChristmas({ search = "", storage = null, date = new Date() } = {}) {
  return christmasFromQuery(search) ?? readChristmasChoice(storage) ?? isChristmasSeason(date);
}
