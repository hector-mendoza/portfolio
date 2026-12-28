/**
 * Draws public/pets/<id>.svg from public/pets/<id>.json, the characters of Orbit (src/characters/ in its repository).
 * Moving nine of them live costs more time than a frame has, so the crowd on the home page switches between pictures:
 * nine directions looking up, nine looking down, and the faces in FACES. lib/pet-sheet.js owns this order.
 *
 *   node scripts/draw-pets.mjs
 */
import fs from "node:fs";
import path from "node:path";
import {
  advanceEngine,
  characterOf,
  createAvatarEngine,
  engineFrame,
  renderCharacterFrame,
  setEngineFace,
  setEngineLookAt,
  setEngineState,
} from "@bible-strong/avatar-core";
import { PET_CELL, PET_DIRECTIONS, PET_FACES, PET_SHEET_HEIGHT, PET_SHEET_WIDTH } from "../lib/pet-sheet.js";

const DIRECTIONS = PET_DIRECTIONS;
const FACES = PET_FACES;
const CELL = PET_CELL;
/** How far an outline may be from the real one, in units of the drawing. */
const TOLERANCE = 0.6;
const FRAME = 1 / 60;

const folder = path.resolve(import.meta.dirname, "../public/pets");
const short = (value) => String(Math.round(value * 10) / 10).replace(/^(-?)0\./, "$1.");

/** Ramer-Douglas-Peucker: leaves out the points that a straight line passes close to. */
function thin(points) {
  if (points.length < 3) return points;
  const [a, b] = [points[0], points.at(-1)];
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const length = Math.hypot(dx, dy);
  let far = 0;
  let at = 0;
  for (let index = 1; index < points.length - 1; index++) {
    const [x, y] = [points[index][0] - a[0], points[index][1] - a[1]];
    const distance = length < 1e-6 ? Math.hypot(x, y) : Math.abs(x * dy - y * dx) / length;
    if (distance > far) [far, at] = [distance, index];
  }
  if (far <= TOLERANCE) return [a, b];
  return [...thin(points.slice(0, at + 1)).slice(0, -1), ...thin(points.slice(at))];
}

/** The renderer's outlines are hundreds of tiny curves. Straight lines between fewer points look the same. */
function simplify(outline) {
  const commands = [...(outline ?? "").matchAll(/([A-Z])([^A-Z]*)/g)].map(([, letter, rest]) => [
    letter,
    (rest.match(/-?[\d.]+/g) ?? []).map(Number),
  ]);
  if (commands.some(([letter]) => letter === "A")) {
    return commands.map(([letter, values]) => letter + values.map(short).join(" ")).join("");
  }
  let result = "";
  let points = [];
  const flush = () => {
    if (points.length) result += `M${thin(points).map((point) => point.map(short).join(" ")).join("L")}`;
    points = [];
  };
  for (const [letter, values] of commands) {
    if (letter === "M") {
      flush();
      points = [values];
    } else if (letter === "L") {
      for (let index = 0; index < values.length; index += 2) points.push(values.slice(index, index + 2));
    } else if (letter === "C") {
      for (let index = 4; index < values.length; index += 6) points.push(values.slice(index, index + 2));
    } else {
      points.push(points[0]);
      flush();
      result += "Z";
    }
  }
  flush();
  return result.replaceAll(" -", "-");
}

/** The avatar package has no closed eyes: a line that hangs down a little, as wide as the eye was. */
function closed(eye) {
  const points = [...simplify(eye).matchAll(/(-?[\d.]+?)[ ]?(-?(?:\d+\.?\d*|\.\d+))(?=[MLZ]|$)/g)];
  const range = (index) => {
    const values = points.map((point) => Number(point[index]));
    return [Math.min(...values), Math.max(...values)];
  };
  const [left, right] = range(1);
  const [top, bottom] = range(2);
  const middle = (top + bottom) / 2;
  return `M${short(left)} ${short(middle)}Q${short((left + right) / 2)} ${short(middle + (right - left) * 0.55)} ${short(right)} ${short(middle)}`;
}

function drawSheet(character) {
  const outline = character.style?.outline?.enabled ? character.style.outline : null;
  let ids = 0;

  function draw(lookAt, face) {
    const engine = createAvatarEngine({ seed: 7 });
    setEngineState(engine, "idle");
    setEngineLookAt(engine, lookAt);
    if (face) setEngineFace(engine, face === "asleep" ? "squinted" : face);
    for (let time = 0; time < 1.2; time += FRAME) advanceEngine(engine, FRAME);
    // Not in the middle of a blink.
    for (let tries = 0; tries < 40 && engineFrame(engine).lids > 0.02; tries++) advanceEngine(engine, FRAME);

    const { geometry, colors, bodyColors, transform } = renderCharacterFrame(character, engineFrame(engine));
    const head = `h${ids++}`;
    const shapes = (outlines, fills) =>
      outlines
        .map((shape, index) => shape && `<path d="${simplify(shape)}"${fills ? ` fill="${fills[index] ?? colors.body}"` : ""}/>`)
        .join("");
    const front = geometry.frontPaths
      .map((shape, index) => {
        if (!shape) return "";
        const fill = bodyColors.front[index] ?? colors.body;
        const clip = simplify(geometry.frontClipPaths[index]);
        if (!clip) return `<path d="${simplify(shape)}" fill="${fill}"/>`;
        const id = `c${ids++}`;
        return `<clipPath id="${id}"><path d="${clip}"/></clipPath><path d="${simplify(shape)}" fill="${fill}" clip-path="url(#${id})"/>`;
      })
      .join("");
    const eyes = [geometry.leftVisible && geometry.leftPath, geometry.rightVisible && geometry.rightPath].filter(Boolean);
    const features = [...(face === "asleep" ? [] : eyes), geometry.nosePath, geometry.mouthPath];
    return [
      `<g transform="matrix(${transform.map((value) => Number(value.toFixed(3))).join(" ")})">`,
      `<defs><path id="${head}" d="${simplify(geometry.headPath)}"/><clipPath id="${head}c"><use href="#${head}"/></clipPath></defs>`,
      outline &&
        `<g fill="none" stroke="${outline.color}" stroke-width="${outline.width * 2}" stroke-linejoin="round" opacity="${outline.opacity ?? 1}">${shapes(geometry.backPaths)}<use href="#${head}"/>${shapes(geometry.frontPaths)}</g>`,
      shapes(geometry.backPaths, bodyColors.back),
      `<use href="#${head}" fill="${colors.body}"/>`,
      `<path clip-path="url(#${head}c)" fill="${colors.eyes}" d="${features.map((shape) => simplify(shape || "")).join("")}"/>`,
      face === "asleep" &&
        `<path fill="none" stroke="${colors.eyes}" stroke-width="7" stroke-linecap="round" d="${eyes.map(closed).join("")}"/>`,
      front,
      "</g>",
    ]
      .filter(Boolean)
      .join("");
  }

  const directions = Array.from({ length: DIRECTIONS }, (_, index) => (index / (DIRECTIONS - 1)) * 2 - 1);
  const rows = [
    directions.map((x) => draw([x, 0.55])),
    directions.map((x) => draw([x, -0.55])),
    FACES.map((face) => draw([0, -0.3], face)),
  ];
  const cells = rows.flatMap((row, y) =>
    row.map((picture, x) => `<g transform="translate(${(x + 0.5) * CELL} ${(y + 0.5) * CELL})">${picture}</g>`),
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PET_SHEET_WIDTH} ${PET_SHEET_HEIGHT}">${cells.join("")}</svg>\n`;
}

for (const file of fs.readdirSync(folder).filter((name) => name.endsWith(".json"))) {
  const character = characterOf(JSON.parse(fs.readFileSync(path.join(folder, file), "utf8")));
  const sheet = drawSheet(character);
  fs.writeFileSync(path.join(folder, file.replace(".json", ".svg")), sheet);
  console.log(`${file.replace(".json", ".svg")} ${Math.round(sheet.length / 1024)} KB`);
}
