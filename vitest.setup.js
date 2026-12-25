import "@testing-library/jest-dom/vitest";

// jsdom has no layout, so it leaves these out. Components only need them to exist.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
globalThis.IntersectionObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
Element.prototype.animate ??= () => ({ finished: Promise.resolve(), cancel() {} });
window.matchMedia ??= (query) => ({
  media: query,
  matches: false,
  addEventListener() {},
  removeEventListener() {},
});
