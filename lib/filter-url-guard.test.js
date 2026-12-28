import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const drawer = fs.readFileSync(path.resolve(import.meta.dirname, "../components/blog/drawer.jsx"), "utf8");

describe("blog drawer filters", () => {
  it("uses lib/filter-url for category matching", () => {
    expect(
      drawer.includes("=== ALL || folder.category"),
      "Import matchesFilter from lib/filter-url.js. Do not copy the category comparison into drawer.jsx.",
    ).toBe(false);
  });
});