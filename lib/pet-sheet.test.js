import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PET_CELL, PET_DIRECTIONS, PET_FACES, PET_SHEET_HEIGHT, PET_SHEET_WIDTH } from "./pet-sheet";

const root = path.resolve(import.meta.dirname, "..");

describe("pet sheet layout", () => {
  it("matches the SVG viewBox on every crowd sprite", () => {
    const viewBox = `0 0 ${PET_SHEET_WIDTH} ${PET_SHEET_HEIGHT}`;
    for (const file of fs.readdirSync(path.join(root, "public/pets")).filter((name) => name.endsWith(".svg"))) {
      const svg = fs.readFileSync(path.join(root, "public/pets", file), "utf8");
      expect(svg, file).toContain(`viewBox="${viewBox}"`);
    }
  });

  it("keeps draw-pets on the shared layout", () => {
    const script = fs.readFileSync(path.join(root, "scripts/draw-pets.mjs"), "utf8");
    expect(script).toContain('from "../lib/pet-sheet.js"');
    expect(script).not.toMatch(/const FACES = \[/);
    expect(script).not.toMatch(/const DIRECTIONS = \d/);
  });

  it("indexes faces for the third row of the sheet", () => {
    expect(PET_FACES).toHaveLength(4);
    expect(PET_DIRECTIONS * PET_CELL).toBe(PET_SHEET_WIDTH);
    expect(PET_CELL).toBe(340);
  });
});