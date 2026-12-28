/** Reads a query param when its value is one of `allowed`; otherwise `fallback`. */
export function queryChoice(searchParams, key, allowed, fallback) {
  const value = searchParams.get(key);
  return value && allowed.includes(value) ? value : fallback;
}

/** Whether `itemValue` matches the active filter, including the catch-all label. */
export function matchesFilter(itemValue, filter, all) {
  return filter === all || itemValue === filter;
}

/** Updates query params without dropping the hash in the address bar. */
export function replaceQuery(router, pathname, searchParams, changes) {
  const params = new URLSearchParams(searchParams.toString());
  for (const [key, value] of Object.entries(changes)) {
    if (value === null || value === undefined || value === "") params.delete(key);
    else params.set(key, value);
  }
  const query = params.toString();
  const hash = typeof window !== "undefined" ? window.location.hash : "";
  router.replace(`${pathname}${query ? `?${query}` : ""}${hash}`, { scroll: false });
}