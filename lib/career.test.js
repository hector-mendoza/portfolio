import { describe, expect, it } from "vitest";
import { CAREER_LANES, FIRST_YEAR, LAST_YEAR, YEAR_LINES, parseYears } from "./career";
import { EDUCATION, EXPERIENCE } from "./site";

describe("career timeline", () => {
  it("reads the year ranges in lib/site.js", () => {
    expect(parseYears("2017–2023")).toEqual({ from: 2017, to: 2023 });
    expect(parseYears("2024–Present")).toEqual({ from: 2024, to: LAST_YEAR });
    expect(parseYears("2017").from).toBe(2017);
  });

  it("draws every company and school once, inside the dial's years", () => {
    const spans = CAREER_LANES.flat();
    expect(spans).toHaveLength(new Set(EXPERIENCE.map((job) => job.org)).size + EDUCATION.length);
    for (const { label, from, to } of spans) {
      expect(from, label).toBeGreaterThanOrEqual(FIRST_YEAR);
      expect(to, label).toBeLessThanOrEqual(LAST_YEAR);
      expect(to, label).toBeGreaterThan(from);
    }
  });

  it("has a line for every year", () => {
    for (let year = FIRST_YEAR; year <= LAST_YEAR; year++) expect(YEAR_LINES[year], String(year)).toBeTruthy();
  });
});
