import { describe, expect, it } from "vitest";
import { matchesFilter, queryChoice } from "./filter-url";

describe("queryChoice", () => {
  it("returns the param when it is allowed", () => {
    const params = new URLSearchParams("category=Design");
    expect(queryChoice(params, "category", ["All", "Design", "Notes"], "All")).toBe("Design");
  });

  it("falls back when the param is missing or unknown", () => {
    expect(queryChoice(new URLSearchParams(), "category", ["All", "Notes"], "All")).toBe("All");
    expect(queryChoice(new URLSearchParams("category=Spam"), "category", ["All", "Notes"], "All")).toBe("All");
  });
});

describe("matchesFilter", () => {
  it("shows everything for the catch-all filter", () => {
    expect(matchesFilter("Design", "All", "All")).toBe(true);
    expect(matchesFilter("Notes", "All", "All")).toBe(true);
  });

  it("matches only the chosen category", () => {
    expect(matchesFilter("Design", "Design", "All")).toBe(true);
    expect(matchesFilter("Notes", "Design", "All")).toBe(false);
  });
});