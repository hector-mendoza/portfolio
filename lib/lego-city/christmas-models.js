/**
 * Every model of the Christmas village, as part lists in the model's own
 * frame. Pure data: `christmas-village.js` decides where they stand and
 * `three/christmas-baker.js` turns each one into a mesh.
 *
 * Things that stand still face local +z; things that move face local -z,
 * like the minifigs.
 */
import { colorHex, PALETTE } from "./palette.js";
import { Parts } from "./parts.js";
import { minifig } from "./builders.js";
import { arch, inline, rbox, shape, smooth } from "./christmas-shapes.js";

const TAU = Math.PI * 2;

/** Colours the city's palette has no use for. */
const COLORS = {
  snow: "#f2f6fd",
  frost: "#dcecfb",
  ice: "#bfe0f7",
  "candy-red": "#d0121d",
  "deep-red": "#8f0f18",
  "candy-white": "#fbf8f1",
  cream: "#f3e2bd",
  gold: "#f3b13c",
  steel: "#d5dbe1",
  "bauble-red": "#e2202b",
  "bauble-blue": "#2f7fe0",
  "bauble-silver": "#e4e9ee",
  "bauble-green": "#2fae5a",
  "fir-dark": "#12492f",
  fir: "#1d6a3a",
  "fir-light": "#3a8f48",
  wood: "#92603a",
  "wood-dark": "#633d24",
  "wood-light": "#b98452",
  coal: "#23282e",
  carrot: "#f47a1c",
  ginger: "#b86f2c",
  icing: "#fffaf0",
  cocoa: "#4d2914",
  deer: "#94623a",
  "deer-dark": "#5a3820",
  "deer-light": "#e3c8a4",
  antler: "#d9c096",
  pink: "#f3a3b8",
  lamp: "#ffd37a",
  starlight: "#ffdc62",
};

export const modelColor = (name) => COLORS[name] ?? colorHex(name);
export const isModelColor = (name) => name in COLORS || name in PALETTE;

/* --------------------------------------------------------------- helpers */

const SNOW = { m: "snow" };
const METAL = { m: "metal" };
const GLOW = { emissive: true };

/** A smooth tube through a few points [x, y, z, radius, radius up?]. */
function loft(p, pts, c, { x = 0, y = 0, z = 0, per = 4, radial = 8, side, round, flat, crease, ...opts } = {}) {
  const n = pts[0].length;
  const path = smooth(pts.map((q) => (q.length < n ? [...q, q[3]] : q)), per).map((q) => q.map((v) => Math.round(v * 1000) / 1000));
  return shape(p, inline({ type: "loft", path, radial, side, round, flat, crease }), x, y, z, c, opts);
}

/** A panel cut from a sheet: `pts` in the x/y plane, `depth` along z. */
const cut = (p, pts, depth, x, y, z, c, { bevel = 0, holes, crease, ...opts } = {}) => shape(p, inline({ type: "extrude", pts, holes, depth, bevel, crease }), x, y, z, c, opts);

/** The same, with `pts` as [z, y] and the thickness along x. */
const cutSide = (p, pts, width, x, y, z, c, opts = {}) => cut(p, pts, width, x, y, z, c, { ...opts, yaw: -Math.PI / 2 });

const turned = (p, pts, x, y, z, c, { seg = 16, crease, closed, arc, ...opts } = {}) => shape(p, inline({ type: "lathe", pts, seg, crease, closed, arc }), x, y, z, c, opts);

/** Lathe and disc pieces are made standing up; these lay them along x or z. */
const ALONG_X = { roll: -Math.PI / 2 };
const ALONG_Z = { pitch: Math.PI / 2 };

const ellipse = (rx, ry, n, from = 0, to = TAU) => Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n).map((a) => [Math.cos(a) * rx, Math.sin(a) * ry]);

/** A strap over a round body: open at the bottom, or all the way round. */
function strap(p, z, rx, ry, thick, width, c, { y = 0, from = -0.35, to = Math.PI + 0.35, n = 12, ...opts } = {}) {
  const pts = [...ellipse(rx + thick, ry + thick, n, from, to), ...ellipse(rx, ry, n, to, from)];
  return cut(p, pts, width, 0, y, z, c, opts);
}

/** A window or picture frame. */
function frame(p, w, h, t, depth, x, y, z, c, opts) {
  const box = (hw, y0, y1) => [[-hw, y0], [hw, y0], [hw, y1], [-hw, y1]];
  return cut(p, box(w / 2, 0, h), depth, x, y, z, c, { holes: [box(w / 2 - t, t, h - t)], ...opts });
}

/** A fir rope: its radius jumps in and out so it reads as needles. */
function firRope(p, pts, c = "fir", { r = 0.2, step = 0.42, per = 8, ...opts } = {}) {
  const line = smooth(pts, per);
  const path = [];
  let left = 0;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    for (; left < len; left += step / 2) path.push(a.map((v, k) => v + ((b[k] - v) * left) / len));
    left -= len;
  }
  path.push(line.at(-1));
  const round = (v) => Math.round(v * 1000) / 1000;
  return shape(p, inline({ type: "loft", path: path.map((q, i) => [...q.map(round), i % 2 ? r * 1.35 : r * 0.7]), radial: 5, crease: 0.2, round: 0.4 }), 0, 0, 0, c, opts);
}

const studs = (p, x, y, z, nx, nz, c, opts) => {
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) shape(p, "stud", x + i - (nx - 1) / 2, y, z + k - (nz - 1) / 2, c, opts);
};

/** A finished model placed inside another one: turned about y, scaled and moved. */
export function place(p, items, x, y, z, k = 1, yaw = 0) {
  const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
  for (const item of items) {
    const rot = item.rot ?? { yaw: 0, pitch: 0, roll: 0 };
    p.items.push({ ...item, x: x + (item.x * cos + item.z * sin) * k, y: y + item.y * k, z: z + (item.z * cos - item.x * sin) * k, w: item.w * k, h: item.h * k, d: item.d * k, k: item.k.map((v) => v * k), rot: { ...rot, yaw: rot.yaw + yaw } });
  }
}

function holly(p, x, y, z, k = 0.4, opts = {}) {
  for (const s of [-1, 1]) shape(p, "holly", x, y, z, "fir-light", { k, roll: 0.35, yaw: s > 0 ? 0 : Math.PI, ...opts });
  for (const [dx, dy] of [[-0.14, 0], [0.14, 0.02], [0, 0.2]]) shape(p, "pebble", x + dx * k * 2, y + dy * k * 2, z + 0.07 * k, "bauble-red", { k: 0.24 * k, ...opts });
}

/** Lantern with a lit glass body. Origin at its base; `hang` adds the ring and hook. */
function lantern(p, x, y, z, k = 1, { c = "coal", hang = false } = {}) {
  shape(p, "disc", x, y, z, c, { k: [0.6 * k, 0.12 * k, 0.6 * k] });
  shape(p, "glass-lamp", x, y + 0.12 * k, z, "lamp", { k: [0.9 * k, 1.16 * k, 0.9 * k], ...GLOW });
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) p.box(x + sx * 0.38 * k, y + 0.1 * k, z + sz * 0.38 * k, 0.07 * k, 0.95 * k, 0.07 * k, c);
  shape(p, "lamp-roof", x, y + 1.02 * k, z, c, { k });
  shape(p, "mound", x, y + 1.1 * k, z, "snow", { k: [0.56 * k, 0.3 * k, 0.56 * k], ...SNOW });
  if (hang) shape(p, "ring", x, y + 1.72 * k, z, c, { k: [0.16 * k, 0.16 * k, 0.16 * k], ...ALONG_Z });
}

/* ---------------------------------------------------------------- snowman */

export const SNOWMEN = [
  { scarf: "candy-red", trim: "candy-white", hat: "coal", band: "candy-red", broom: true },
  { scarf: "bright-green", trim: "candy-white", hat: "dark-blue", band: "gold" },
  { scarf: "dark-azure", trim: "bright-yellow", hat: "deep-red", band: "candy-white", broom: true },
];

export function snowman({ scarf, trim, hat, band, broom = false }) {
  const p = new Parts();
  shape(p, "mound", 0, -0.02, 0, "snow", { k: [2, 0.36, 1.9], ...SNOW });
  shape(p, "ball", 0, 1.3, 0, "snow", { k: [1.5, 1.28, 1.46], ...SNOW });
  shape(p, "ball", 0, 3.05, 0, "snow", { k: [1.12, 1.02, 1.08], ...SNOW });
  shape(p, "ball", 0, 4.5, 0, "snow", { k: [0.84, 0.8, 0.82], ...SNOW });
  // face and buttons, all lumps of coal
  for (const s of [-1, 1]) shape(p, "bead", s * 0.29, 4.72, 0.72, "coal", { k: 0.11 });
  for (let i = -2; i <= 2; i++) shape(p, "pebble", i * 0.16, 4.18 + i * i * 0.035, 0.76 - i * i * 0.022, "coal", { k: 0.065 });
  loft(p, [[0, 4.5, 0.7, 0.15], [0.02, 4.47, 1.1, 0.1], [0.05, 4.42, 1.55, 0.02]], "carrot", { per: 3, radial: 7 });
  for (const [y, z] of [[3.5, 0.98], [3.1, 1.09], [2.68, 1.02]]) shape(p, "bead", 0, y, z, "coal", { k: 0.12 });
  // knitted scarf: a double ring, a knot and two striped ends
  shape(p, "ring", 0, 3.84, 0, scarf, { k: [0.76, 1.15, 0.74] });
  shape(p, "ring", 0, 3.98, 0, trim, { k: [0.72, 0.6, 0.7] });
  shape(p, "ball", 0.42, 3.8, 0.72, scarf, { k: [0.22, 0.24, 0.18] });
  for (const [dx, lean, len] of [[0.42, 0.14, 4], [0.62, 0.42, 3]]) {
    for (let i = 0; i < len; i++) rbox(p, dx + i * lean * 0.36, 3.4 - i * 0.34, 0.92 + i * 0.05, 0.36, 0.36, 0.12, i % 2 ? trim : scarf, { b: 0.04, roll: lean });
  }
  // twig arms
  for (const s of [-1, 1]) {
    loft(p, [[s * 0.9, 3.3, 0.1, 0.09], [s * 1.6, 3.62, 0.24, 0.075], [s * 2.25, 4.15, 0.3, 0.05]], "wood-dark", { per: 3, radial: 5 });
    loft(p, [[s * 1.95, 3.88, 0.27, 0.05], [s * 2.35, 3.84, 0.4, 0.03]], "wood-dark", { per: 1, radial: 4 });
    loft(p, [[s * 2.0, 3.92, 0.27, 0.045], [s * 2.02, 4.35, 0.34, 0.03]], "wood-dark", { per: 1, radial: 4 });
  }
  if (broom) {
    loft(p, [[-2.12, 0.5, 0.5, 0.07], [-2.02, 5.3, 0.3, 0.07]], "wood", { per: 1, radial: 6 });
    turned(p, [[0, 0], [0.46, 0], [0.36, 0.5], [0.13, 1.05], [0, 1.1]], -2.12, 0.1, 0.52, "bright-light-orange", { seg: 9, crease: 0.4 });
    shape(p, "band", -2.12, 0.78, 0.5, "candy-red", { k: [0.24, 0.12, 0.24] });
  }
  // top hat, tipped, with holly in the band and snow on the brim
  const tip = { roll: -0.13, pitch: -0.06 };
  shape(p, "disc", 0, 5.08, -0.04, hat, { k: [1.04, 0.13, 1.04], ...tip });
  turned(p, [[0, 0], [0.62, 0], [0.6, 0.5], [0.7, 1.06], [0.66, 1.12], [0, 1.12]], 0, 5.18, -0.04, hat, tip);
  turned(p, [[0, 0], [0.66, 0], [0.64, 0.24], [0, 0.24]], 0, 5.2, -0.04, band, tip);
  holly(p, -0.24, 5.4, 0.66, 0.5);
  shape(p, "mound", 0.06, 6.28, -0.04, "snow", { k: [0.6, 0.2, 0.6], ...tip, ...SNOW });
  return p.items;
}

/* -------------------------------------------------------------- small things */

/** A candy cane whose hook leans towards +x. */
export function candyCane(height, r, { bow = true, drift = true } = {}) {
  const p = new Parts();
  const hook = r * 2.9;
  for (const half of [0, 1]) shape(p, `cane:${height}:${r}:${hook}:${half}`, 0, 0, 0, half ? "candy-white" : "candy-red");
  if (drift) shape(p, "mound", 0, -0.04, 0, "snow", { k: [r * 3.2, r * 1.5, r * 3], ...SNOW });
  if (bow) shape(p, "bow-s", 0, height * 0.72, 0, "fir-light", { k: [r * 2.1, r * 2.1, (r * 2 + 0.3) / 0.36] }); // tied right round, so it shows from both sides
  return p.items;
}

export const GIFTS = [
  { c: "candy-red", ribbon: "gold", metal: true },
  { c: "bright-green", ribbon: "candy-red", stripes: "candy-white" },
  { c: "dark-azure", ribbon: "candy-white" },
  { c: "candy-white", ribbon: "candy-red", stripes: "candy-red" },
  { c: "dark-purple", ribbon: "gold", metal: true, round: true },
  { c: "gold", ribbon: "fir" },
  { c: "bright-pink", ribbon: "candy-white", round: true },
];

/** A present one stud wide; scale it to size. */
export function gift(p, x, y, z, k, { c, ribbon, metal, stripes, round }, { yaw = 0 } = {}) {
  const ro = metal ? METAL : {};
  const at = (dx, dz) => [x + (dx * Math.cos(yaw) + dz * Math.sin(yaw)) * k, z + (dz * Math.cos(yaw) - dx * Math.sin(yaw)) * k];
  if (round) {
    shape(p, "disc", x, y, z, c, { k: [0.47 * k, 0.6 * k, 0.47 * k] });
    shape(p, "disc", x, y + 0.56 * k, z, c, { k: [0.52 * k, 0.24 * k, 0.52 * k] });
    shape(p, "band", x, y + 0.6 * k, z, ribbon, { k: [0.5 * k, 0.1 * k, 0.5 * k], ...ro });
  } else {
    shape(p, "rbox:0.92:0.66:0.92:0.03", x, y, z, c, { k, yaw });
    shape(p, "rbox:1:0.2:1:0.04", x, y + 0.62 * k, z, c, { k, yaw });
    if (stripes) {
      for (const s of [-0.3, 0.3]) {
        const [sx, sz] = at(s, 0);
        shape(p, "rbox:0.1:0.84:1.02:0", sx, y, sz, stripes, { k, yaw });
      }
    }
  }
  const wide = round ? 1.08 : 1.03;
  for (const turn of [0, Math.PI / 2]) shape(p, `rbox:0.18:0.84:${wide}:0`, x, y, z, ribbon, { k, yaw: yaw + turn, ...ro });
  for (const turn of [0.6, 0.6 + Math.PI / 2]) shape(p, "bow-s", x, y + 0.95 * k, z, ribbon, { k: 0.36 * k, yaw: yaw + turn, ...ro });
}

export function teddy(p, x, y, z, k, { yaw = 0, c = "deer", bow = "candy-red" } = {}) {
  const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
  const put = (name, dx, dy, dz, size, color, extra = {}) => shape(p, name, x + (dx * cos + dz * sin) * k, y + dy * k, z + (dz * cos - dx * sin) * k, color, { k: size.map((s) => s * k), yaw, ...extra });
  put("ball", 0, 0.52, 0, [0.46, 0.5, 0.4], c);
  put("bead", 0, 0.5, 0.2, [0.3, 0.34, 0.24], "deer-light");
  put("ball", 0, 1.24, 0.03, [0.42, 0.38, 0.38], c);
  put("bead", 0, 1.14, 0.34, [0.2, 0.15, 0.15], "deer-light");
  put("pebble", 0, 1.2, 0.48, [0.07, 0.05, 0.05], "coal");
  for (const s of [-1, 1]) {
    put("bead", s * 0.32, 1.56, 0, [0.16, 0.16, 0.09], c);
    put("pebble", s * 0.15, 1.33, 0.36, [0.045, 0.05, 0.04], "coal");
    put("bead", s * 0.5, 0.66, 0.14, [0.15, 0.3, 0.16], c, { roll: s * 0.7 });
    put("bead", s * 0.3, 0.16, 0.38, [0.17, 0.16, 0.34], c);
    put("bead", s * 0.3, 0.17, 0.68, [0.13, 0.14, 0.05], "deer-light");
  }
  put("bow-s", 0, 0.94, 0.36, [0.26, 0.26, 0.26], bow);
}

export function drum(p, x, y, z, k, { c = "candy-red" } = {}) {
  shape(p, "disc", x, y, z, c, { k: [0.5 * k, 0.66 * k, 0.5 * k] });
  for (const dy of [0, 0.56]) shape(p, "band", x, y + dy * k, z, "gold", { k: [0.5 * k, 0.1 * k, 0.5 * k], ...METAL });
  shape(p, "disc", x, y + 0.64 * k, z, "icing", { k: [0.47 * k, 0.05 * k, 0.47 * k] });
  for (let i = 0; i < 10; i++) {
    const a = ((i + 0.5) / 10) * TAU;
    shape(p, "rbox:0.05:0.52:0.03:0", x + Math.cos(a) * 0.51 * k, y + 0.1 * k, z + Math.sin(a) * 0.51 * k, "gold", { k, yaw: Math.PI / 2 - a, roll: i % 2 ? 0.5 : -0.5 });
  }
  for (const s of [-1, 1]) loft(p, [[s * 0.3, 0.76, -0.2, 0.04], [s * -0.1, 0.74, 0.36, 0.04], [s * -0.12, 0.74, 0.42, 0.08]], "wood-light", { x, y, z, k, per: 1, radial: 5 });
}

/** The wreath for doors, coaches and the sleigh: radius about 1.3, in the x/y plane. */
export function wreath({ bow = "candy-red" } = {}) {
  const p = new Parts();
  shape(p, "wreath", 0, 0, 0, "fir", {});
  shape(p, "wreath", 0, 0, 0.1, "fir-light", { k: [0.97, 0.97, 0.75], roll: 0.12 });
  for (let i = 0; i < 9; i++) {
    const a = 0.35 + (i / 9) * TAU;
    if (Math.abs(a - (Math.PI * 3) / 2) < 0.3) continue;
    const [cos, sin] = [Math.cos(a), Math.sin(a)];
    shape(p, "pebble", cos * (i % 2 ? 1.12 : 0.9), sin * (i % 2 ? 1.12 : 0.9), 0.36, i % 3 ? "bauble-red" : "gold", { k: i % 3 ? 0.12 : 0.15, ...(i % 3 ? {} : METAL) });
  }
  for (const [a, k] of [[1.25, 0.42], [1.75, 0.36], [2.4, 0.26], [0.7, 0.26]]) shape(p, "mound", Math.cos(a) * 1.06, Math.sin(a) * 1.1 + 0.12, 0.05, "snow", { k: [k, 0.18, 0.26], roll: a - Math.PI / 2, ...SNOW });
  shape(p, "bow-s", 0, -0.94, 0.4, bow, { k: 0.72 });
  return p.items;
}

/* ---------------------------------------------------------------- pines */

export const PINES = [
  { leaf: "fir", tiers: [[2.0, 3.7, 4.0], [4.5, 3.0, 3.8], [6.9, 2.2, 3.4], [9.0, 1.4, 3.0]] },
  { leaf: "fir-dark", tiers: [[1.6, 3.4, 4.2], [4.2, 2.8, 4.0], [6.8, 2.1, 3.8], [9.4, 1.4, 3.6]] },
  { leaf: "fir-dark", tiers: [[2.2, 3.9, 4.4], [5.3, 2.9, 4.0], [8.1, 1.8, 3.6]] },
];

/** A snow-laden pine about 12 studs tall: jagged skirts, each with its own cap of snow. */
export function pine({ leaf, tiers }) {
  const p = new Parts();
  shape(p, "mound", 0, -0.1, 0, "snow", { k: [1.7, 0.5, 1.7], ...SNOW });
  turned(p, [[0, 0], [0.86, 0], [0.56, 0.7], [0.46, 3]], 0, 0, 0, "wood-dark", { seg: 7, crease: 0.3 });
  tiers.forEach(([y, r, h], i) => {
    const at = { k: [r, h, r], yaw: i * 0.83 };
    shape(p, "tier", 0, y, 0, leaf, at);
    shape(p, "tier-snow", 0, y, 0, "snow", { ...at, ...SNOW });
  });
  return p.items;
}

/* ------------------------------------------------------------ the big tree */

export const TREE = { radius: 10.4, fence: 7, tiers: 10, base: 6.4, step: 4.7 };

export const tierRadius = (k) => TREE.radius * (1 - k / (TREE.tiers + 0.5)) ** 0.9;

/** Trunk with roots, and a dark cone behind every tier so you never see through the branches. */
export function treeCore() {
  const p = new Parts();
  turned(p, [[0, 0], [2.5, 0], [1.75, 0.7], [1.45, 2.2], [1.35, TREE.base + 1], [0, TREE.base + 1]], 0, 0, 0, "wood-dark", { seg: 11, crease: 0.35 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    loft(p, [[Math.cos(a) * 1.2, 1.1, Math.sin(a) * 1.2, 0.5], [Math.cos(a) * 2.3, 0.3, Math.sin(a) * 2.3, 0.36], [Math.cos(a) * 3.1, -0.05, Math.sin(a) * 3.1, 0.16]], "wood-dark", { per: 2, radial: 6 });
  }
  for (let k = 0; k < TREE.tiers; k++) p.cone(0, TREE.base + k * TREE.step - 0.2, 0, tierRadius(k) * 0.62, TREE.step * 1.9, "fir-dark", { seg: 12 });
  return p.items;
}

export const FIRS = ["fir-dark", "fir", "fir-light"];
export const bough = (c, snow) => {
  const p = new Parts();
  shape(p, snow ? "bough-snow" : "bough", 0, 0, 0, snow ? "snow" : c, snow ? SNOW : {});
  return p.items;
};

/** Ornaments hang from their own origin. */
export const ORNAMENTS = {
  red: () => baubleOf("bauble-red"),
  gold: () => baubleOf("gold", "candy-red"),
  blue: () => baubleOf("bauble-blue", "bauble-silver"),
  silver: () => baubleOf("bauble-silver"),
  bell() {
    const p = new Parts();
    shape(p, "bell", 0, -1.2, 0, "gold", { k: [0.62, 1.05, 0.62], ...METAL });
    shape(p, "bead", 0, -1.24, 0, "gold", { k: 0.17, ...METAL });
    shape(p, "bow-s", 0, -0.16, 0.12, "candy-red", { k: 0.5 });
    return p.items;
  },
  cane() {
    const p = new Parts();
    for (const half of [0, 1]) shape(p, `cane:1.35:0.13:0.36:${half}`, -0.36, -1.7, 0, half ? "candy-white" : "candy-red");
    shape(p, "bow-s", -0.36, -0.75, 0.15, "fir-light", { k: 0.32 });
    return p.items;
  },
};

function baubleOf(c, band) {
  const p = new Parts();
  shape(p, "ball", 0, -0.85, 0, c, { k: 0.62, ...METAL });
  if (band) shape(p, "band", 0, -0.93, 0, band, { k: [0.6, 0.16, 0.6], ...METAL });
  shape(p, "disc", 0, -0.27, 0, "gold", { k: [0.17, 0.16, 0.17], ...METAL });
  shape(p, "ring", 0, -0.06, 0, "gold", { k: 0.1, ...ALONG_Z, ...METAL });
  return p.items;
}

/** The glowing star, crossed so it reads from every side. Origin at its centre. */
export function treeStar() {
  const p = new Parts();
  turned(p, [[0, -5.2], [0.95, -5.2], [0.6, -4.2], [0.34, -3], [0.24, -1.4], [0, -1.4]], 0, 0, 0, "gold", { seg: 12, ...METAL });
  shape(p, "ring", 0, -3.3, 0, "gold", { k: [0.62, 0.9, 0.62], ...METAL });
  for (const yaw of [0, Math.PI / 2]) {
    shape(p, "star5", 0, 0, 0, "starlight", { k: [2.9, 2.9, 1.7], yaw, ...GLOW });
    shape(p, "star5", 0, 0, 0, "gold", { k: [2.35, 2.35, 0.9], yaw, roll: Math.PI, ...METAL });
  }
  shape(p, "ball", 0, 0, 0, "icing", { k: 0.72, ...GLOW });
  return p.items;
}

/** One bay of the fence round the tree, `w` wide, with its post at the left end. */
export function fenceBay(w) {
  const p = new Parts();
  for (const half of [0, 1]) shape(p, `cane:2:0.2:0:${half}`, -w / 2, 0, 0, half ? "candy-white" : "candy-red");
  shape(p, "ball", -w / 2, 2.2, 0, "gold", { k: 0.3, ...METAL });
  shape(p, "mound", -w / 2, 2.38, 0, "snow", { k: [0.26, 0.16, 0.26], ...SNOW });
  for (const y of [0.5, 1.25]) rbox(p, 0, y, -0.02, w - 0.2, 0.18, 0.14, "candy-white", { b: 0.04 });
  for (const x of [-0.3, 0, 0.3]) shape(p, "picket", x * w * 0.8, 0.12, 0.1, "candy-white", { k: [0.32, x ? 1.62 : 1.86, 0.12] });
  rbox(p, 0, 1.43, -0.04, w - 0.34, 0.14, 0.22, "snow", { b: 0.06, ...SNOW });
  return p.items;
}

/* --------------------------------------------------------------- market */

export const STALL = { w: 6.6, d: 3.8 };
export const STALL_KINDS = ["ginger", "baubles", "candy", "cocoa", "toys", "stars"];

/** The [z, y] line of the awning, back to front. */
const AWNING = [[-2.35, 7.75], [-1.2, 7.72], [0.2, 7.3], [1.6, 6.66], [3.05, 5.95]];

function awning(p, w, rng) {
  const strips = 8;
  const sw = w / strips;
  const line = smooth(AWNING, 3);
  const skin = [...line.map(([z, y]) => [z, y + 0.1]), ...[...line].reverse().map(([z, y]) => [z, y - 0.08])];
  const flap = [[-sw / 2, 0], ...ellipse(sw / 2, 0.34, 6, Math.PI, TAU).map(([x, y]) => [x, y - 0.42]), [sw / 2, 0]].reverse();
  for (let i = 0; i < strips; i++) {
    const x = -w / 2 + sw * (i + 0.5);
    const c = i % 2 ? "candy-white" : "candy-red";
    cutSide(p, skin, sw, x, 0, 0, c);
    cut(p, flap, 0.12, x, 6.02, 3.08, c);
  }
  rbox(p, 0, 5.92, 3.06, w + 0.08, 0.16, 0.24, "gold", { b: 0.05, ...METAL });
  // a thick blanket of snow that has slid down unevenly
  let reach = rng.range(0.1, 0.5);
  const lumps = 6;
  const lw = (w + 0.3) / lumps;
  for (let i = 0; i < lumps; i++) {
    reach = Math.min(1.35, Math.max(-0.5, reach + rng.range(-0.55, 0.55)));
    const top = smooth(AWNING, 5).filter(([z]) => z <= reach);
    const thick = (z) => 0.44 * Math.min(1, (reach - z) * 1.5 + 0.35);
    const profile = [...top.map(([z, y]) => [z, y + 0.08]), ...[...top].reverse().map(([z, y]) => [z, y + 0.08 + thick(z)])].map((q) => q.map((v) => Math.round(v * 100) / 100)).reverse();
    cutSide(p, profile, lw + 0.02, -(w + 0.3) / 2 + lw * (i + 0.5), 0, 0, "snow", SNOW);
    const [z, y] = top.at(-1);
    shape(p, "ball", -(w + 0.3) / 2 + lw * (i + 0.5), y + 0.2, z - 0.06, "snow", { k: [lw * 0.52, 0.22, 0.34], ...SNOW });
  }
  for (let i = 0; i < 7; i++) shape(p, "icicle", -w / 2 + 0.3 + rng.range(0, w - 0.6), 5.94, 3.12, "frost", { k: [0.07, rng.range(0.3, 0.7), 0.07] });
}

function stallSign(p, kind, y) {
  for (const s of [-1, 1]) rbox(p, s * 0.95, y - 1.1, 0.42, 0.14, 1.4, 0.14, "wood-dark", { b: 0.03 });
  shape(p, "disc", 0, y + 0.55, 0.36, "wood-dark", { k: [1.42, 0.24, 1.42], ...ALONG_Z });
  shape(p, "disc", 0, y + 0.55, 0.42, "cream", { k: [1.24, 0.24, 1.24], ...ALONG_Z });
  const z = 0.76;
  const cy = y + 0.55;
  if (kind === "ginger") gingerMan(p, 0, cy, z, 1.0);
  else if (kind === "baubles") {
    shape(p, "ball", 0, cy - 0.12, z, "bauble-red", { k: [0.7, 0.7, 0.24], ...METAL });
    rbox(p, 0, cy + 0.52, z, 0.32, 0.26, 0.2, "gold", { b: 0.04, ...METAL });
    rbox(p, 0, cy - 0.24, z + 0.02, 1.32, 0.2, 0.46, "candy-white", { b: 0.05 });
  } else if (kind === "candy") {
    for (const [s, yaw] of [[-1, 0], [1, Math.PI]]) for (const half of [0, 1]) shape(p, `cane:1.1:0.12:0.3:${half}`, s * 0.42, cy - 0.86, z, half ? "candy-white" : "candy-red", { yaw, roll: -0.32 });
    shape(p, "bow", 0, cy - 0.25, z + 0.18, "fir-light", { k: 0.42 });
  } else if (kind === "cocoa") mug(p, -0.08, cy - 0.62, z, 1.05, "candy-red", { flat: true });
  else if (kind === "toys") teddy(p, 0, cy - 0.86, z - 0.12, 0.95);
  else shape(p, "star5", 0, cy, z, "starlight", { k: [0.95, 0.95, 0.5], ...GLOW });
  shape(p, "mound", 0, y + 1.88, 0.48, "snow", { k: [0.86, 0.26, 0.3], ...SNOW });
}

function gingerMan(p, x, y, z, k, opts = {}) {
  shape(p, k < 0.6 ? "ginger-s" : "ginger", x, y, z, "ginger", { k, ...opts });
  if (opts.pitch) return; // lying on a tray: too small for icing
  const f = z + 0.13 * k;
  for (const s of [-1, 1]) shape(p, "pebble", x + s * 0.1 * k, y + 0.74 * k, f, "icing", { k: 0.045 * k });
  for (const dy of [0.28, 0.08, -0.12]) shape(p, "pebble", x, y + dy * k, f, "candy-red", { k: 0.06 * k });
  rbox(p, x, y + 0.54 * k, f - 0.02, 0.24 * k, 0.05 * k, 0.05 * k, "icing", { b: 0 });
  for (const s of [-1, 1]) {
    rbox(p, x + s * 0.56 * k, y + 0.16 * k, f - 0.02, 0.05 * k, 0.24 * k, 0.05 * k, "icing", { b: 0 });
    rbox(p, x + s * 0.3 * k, y - 0.74 * k, f - 0.02, 0.24 * k, 0.05 * k, 0.05 * k, "icing", { b: 0 });
  }
}

function mug(p, x, y, z, k, c, { flat = false } = {}) {
  const depth = flat ? 0.4 : 1;
  shape(p, "mug", x, y, z, c, { k: [k, k, k * depth] });
  shape(p, "disc", x, y + 0.8 * k, z, "cocoa", { k: [0.43 * k, 0.1 * k, 0.43 * k * depth] });
  for (const [dx, dz] of [[-0.16, 0.08], [0.14, 0.14], [0.02, -0.16]]) rbox(p, x + dx * k, y + 0.88 * k, z + dz * k * depth, 0.2 * k, 0.18 * k, 0.2 * k * depth, "icing", { b: 0.03 });
  if (flat) shape(p, "heart", x, y + 0.42 * k, z + 0.24 * k, "icing", { k: 0.24 * k });
}

function crate(p, x, y, z, w, d, c = "wood-light") {
  rbox(p, x, y, z, w, 0.08, d, c, { b: 0 });
  for (const s of [-1, 1]) {
    rbox(p, x, y, z + (s * d) / 2, w, 0.26, 0.07, c, { b: 0 });
    rbox(p, x + (s * w) / 2, y, z, 0.07, 0.26, d, c, { b: 0 });
  }
}

/** Two stepped shelves of goods on the counter, a shelf behind, and something hanging from the beam. */
function stallGoods(p, kind) {
  const y = 2.98;
  const pick = (list, i) => list[((i % list.length) + list.length) % list.length];
  const back = 4.62; // top of the shelf behind the stallholder
  const beam = 5.75;
  if (kind === "ginger") {
    for (const x of [-2.2, -0.4]) {
      crate(p, x, y, 1.35, 1.55, 0.9);
      for (let i = 0; i < 3; i++) gingerMan(p, x - 0.48 + i * 0.48, y + 0.2, 1.42, 0.42, { pitch: -1.15 });
    }
    // a gingerbread house, iced along the eaves
    rbox(p, 1.75, y, 1.2, 1.3, 0.8, 1.0, "ginger", { b: 0.03 });
    cut(p, [[-0.65, 0], [0.65, 0], [0, 0.66]], 1.0, 1.75, y + 0.8, 1.2, "ginger");
    for (const s of [-1, 1]) rbox(p, 1.75 + s * 0.4, y + 0.98, 1.2, 1.02, 0.12, 1.26, "icing", { b: 0.04, roll: -s * 0.79 });
    rbox(p, 1.75, y, 1.72, 0.32, 0.5, 0.06, "cocoa", { b: 0 });
    for (const s of [-1, 1]) shape(p, "heart", 1.75 + s * 0.42, y + 0.46, 1.73, "icing", { k: [0.14, 0.14, 0.3] });
    for (let i = 0; i < 5; i++) shape(p, "bead", 1.25 + i * 0.25, y + 1.2 + (0.24 - Math.abs(i - 2) * 0.24), 1.82, pick(["bauble-red", "bauble-green", "bright-yellow"], i), { k: 0.09 });
    for (let i = 0; i < 6; i++) shape(p, i % 2 ? "heart" : "cookie-star", -2.5 + i, beam - 0.62, 1.55, i % 2 ? "ginger" : "wood-light", { k: [0.36, 0.36, 0.5] });
    for (let i = 0; i < 5; i++) gingerMan(p, -2.1 + i * 1.05, back + 0.52, -1.24, 0.52);
  } else if (kind === "baubles") {
    const tones = ["bauble-red", "gold", "bauble-blue", "bauble-silver", "bauble-green"];
    for (const [k, x] of [-2.1, 0, 2.1].entries()) {
      crate(p, x, y, 1.3, 1.8, 1.05);
      for (let i = 0; i < 6; i++) shape(p, "ball", x - 0.55 + (i % 3) * 0.55, y + 0.32, 1.05 + Math.floor(i / 3) * 0.5, tones[(k + (i % 2 ? 0 : 3)) % 5], { k: 0.27, ...METAL });
      for (let i = 0; i < 2; i++) shape(p, "ball", x - 0.28 + i * 0.55, y + 0.72, 1.28, tones[(k + 1) % 5], { k: 0.27, ...METAL });
    }
    for (let i = 0; i < 7; i++) {
      const drop = 0.35 + (i % 2) * 0.4;
      p.box(-2.55 + i * 0.85, beam - drop, 1.55, 0.03, drop, 0.03, "gold");
      shape(p, "ball", -2.55 + i * 0.85, beam - drop - 0.28, 1.55, tones[i % 5], { k: 0.3, ...METAL });
    }
    for (let i = 0; i < 5; i++) shape(p, "ball", -2 + i, back + 0.36, -1.24, tones[(i + 2) % 5], { k: 0.36, ...METAL });
  } else if (kind === "candy") {
    for (const [i, x] of [-2.4, -1.45, -0.5].entries()) {
      shape(p, "jar", x, y, 1.3, "ice", { k: [0.8, 0.8, 0.8], m: "glass" });
      shape(p, "disc", x, y + 0.78, 1.3, "candy-red", { k: [0.34, 0.14, 0.34] });
      for (let k = 0; k < 7; k++) shape(p, "pebble", x + Math.cos(k * 2.4) * 0.4, y + 0.14 + k * 0.09, 1.3 + Math.sin(k * 2.4) * 0.4, pick(["bauble-red", "bright-yellow", "bauble-green", "pink"], k + i), { k: 0.13 });
    }
    // a pot of canes and a stand of lollipops
    turned(p, [[0, 0], [0.4, 0], [0.55, 0.8], [0.47, 0.8], [0, 0.6]], 0.65, y, 1.3, "fir", { seg: 12 });
    for (let i = 0; i < 6; i++) for (const half of [0, 1]) shape(p, `cane:1.35:0.07:0.18:${half}`, 0.65 + Math.cos(i) * 0.26, y + 0.2, 1.3 + Math.sin(i) * 0.26, half ? "candy-white" : "candy-red", { yaw: -i, roll: -0.14 });
    rbox(p, 2.05, y, 1.3, 1.5, 0.3, 0.9, "wood-light", { b: 0.04 });
    for (let i = 0; i < 6; i++) {
      const [lx, lz, lh] = [1.5 + (i % 3) * 0.55, 1.08 + Math.floor(i / 3) * 0.42, i < 3 ? 1.15 : 0.75];
      p.cyl(lx, y + 0.3, lz, 0.035, lh, "candy-white", { seg: 5 });
      shape(p, "disc", lx, y + 0.3 + lh, lz - 0.05, pick(["pink", "bauble-green", "bright-yellow", "bauble-blue"], i), { k: [0.26, 0.1, 0.26], ...ALONG_Z });
      shape(p, "ring", lx, y + 0.3 + lh, lz + 0.05, "candy-white", { k: [0.14, 0.2, 0.14], ...ALONG_Z });
    }
    for (let i = 0; i < 6; i++) for (const half of [0, 1]) shape(p, `cane:0.8:0.07:0.18:${half}`, -2.4 + i * 0.95, beam - 1.02, 1.55, half ? "candy-white" : "candy-red");
    for (let i = 0; i < 4; i++) shape(p, "jar", -1.9 + i * 1.25, back, -1.24, pick(["pink", "bauble-green", "bright-yellow", "bauble-red"], i), { k: 0.86 });
  } else if (kind === "cocoa") {
    // a copper urn with a tap, and mugs lined up under it
    turned(p, [[0, 0], [0.62, 0], [0.56, 0.16], [0.72, 0.5], [0.72, 1.3], [0.5, 1.62], [0.16, 1.72], [0.16, 1.9], [0, 1.94]], 2.1, y, 1.15, "ginger", { seg: 16, ...METAL });
    shape(p, "band", 2.1, y + 1.22, 1.15, "gold", { k: [0.72, 0.1, 0.72], ...METAL });
    loft(p, [[2.1, y + 0.55, 1.8, 0.07], [2.1, y + 0.52, 2.08, 0.07], [2.1, y + 0.36, 2.1, 0.06]], "gold", { per: 2, radial: 6, ...METAL });
    for (let i = 0; i < 8; i++) mug(p, -2.6 + (i % 4) * 0.98, y, 0.95 + Math.floor(i / 4) * 0.72, 0.56, pick(["candy-red", "fir", "candy-white", "dark-azure"], i));
    for (let i = 0; i < 6; i++) mug(p, -2.3 + i * 0.86, back, -1.24, 0.54, pick(["fir", "candy-red", "candy-white"], i));
    for (let i = 0; i < 5; i++) for (const half of [0, 1]) shape(p, `cane:0.8:0.07:0.18:${half}`, -2.4 + i * 1.1, beam - 1.02, 1.55, half ? "candy-white" : "candy-red");
  } else if (kind === "toys") {
    teddy(p, -2.35, y, 1.2, 0.82);
    drum(p, -1.15, y, 1.25, 1.05);
    // a little wooden train
    for (const [i, c] of ["candy-red", "bright-green", "dark-azure"].entries()) {
      rbox(p, 0.05 + i * 0.68, y + 0.14, 1.6, 0.58, 0.34, 0.42, c, { b: 0.04 });
      for (const s of [-1, 1]) for (const dz of [-1, 1]) shape(p, "disc", 0.05 + i * 0.68 + s * 0.17, y + 0.12, 1.6 + dz * 0.24, "coal", { k: [0.12, 0.08, 0.12], ...ALONG_Z });
    }
    p.cyl(-0.08, y + 0.48, 1.6, 0.09, 0.26, "gold", { seg: 8 });
    nutcracker(p, 2.45, y, 1.2, 0.36);
    for (const [i, [bx, by, c]] of [[0.2, 0, "bright-yellow"], [0.75, 0, "bauble-blue"], [0.48, 0.46, "candy-red"]].entries()) rbox(p, bx, y + by, 0.85, 0.46, 0.46, 0.46, c, { b: 0.05, yaw: i * 0.2 });
    teddy(p, -1.9, back, -1.2, 0.72, { c: "deer-light", bow: "dark-azure" });
    nutcracker(p, -0.8, back, -1.2, 0.3, "dark-azure");
    drum(p, 0.3, back, -1.2, 0.9, { c: "dark-azure" });
    teddy(p, 1.5, back, -1.2, 0.72, { bow: "bright-green" });
  } else {
    for (let i = 0; i < 4; i++) lantern(p, -2.4 + i * 0.95, y, 1.25 + (i % 2) * 0.3, 0.72, { c: pick(["candy-red", "gold", "fir"], i) });
    for (let i = 0; i < 6; i++) {
      const h = 0.45 + ((i * 7) % 3) * 0.24;
      const [cx, cz] = [1.35 + (i % 3) * 0.55, 1.0 + Math.floor(i / 3) * 0.55];
      p.cyl(cx, y, cz, 0.15, h, pick(["candy-red", "icing", "fir-light"], i), { seg: 9 });
      shape(p, "bead", cx, y + h + 0.11, cz, "lamp", { k: [0.06, 0.13, 0.06], ...GLOW });
    }
    for (let i = 0; i < 6; i++) {
      const drop = 0.45 + (i % 2) * 0.35;
      p.box(-2.4 + i * 0.96, beam - drop, 1.55, 0.03, drop, 0.03, "gold");
      shape(p, "star5", -2.4 + i * 0.96, beam - drop - 0.3, 1.55, i % 2 ? "icing" : "starlight", { k: [0.42, 0.42, 0.3], ...GLOW });
    }
    for (let i = 0; i < 4; i++) shape(p, "star5", -1.9 + i * 1.25, back + 0.42, -1.3, pick(["starlight", "candy-red"], i), { k: [0.48, 0.48, 0.34], ...(i % 2 ? {} : GLOW) });
  }
}

/** A wooden nutcracker soldier, facing +z; about 5.4 units tall before scaling. */
export function nutcracker(p, x, y, z, k, coat = "candy-red") {
  const at = (name, dx, dy, dz, size, c, extra = {}) => shape(p, name, x + dx * k, y + dy * k, z + dz * k, c, { k: size.map((s) => s * k), ...extra });
  at("disc", 0, 0, 0, [1.05, 0.25, 0.8], "fir");
  for (const s of [-1, 1]) {
    at("disc", s * 0.36, 0.25, 0, [0.3, 1.5, 0.3], "icing");
    at("disc", s * 0.36, 0.25, 0.06, [0.33, 0.7, 0.36], "coal");
    at("disc", s * 0.88, 1.9, 0, [0.22, 1.5, 0.24], coat);
    at("bead", s * 0.88, 1.8, 0.05, [0.24, 0.24, 0.24], "icing");
    at("ball", s * 0.8, 3.38, 0, [0.36, 0.2, 0.36], "gold", METAL);
  }
  at("disc", 0, 1.7, 0, [0.7, 1.75, 0.52], coat);
  at("disc", 0, 2.1, 0, [0.72, 0.2, 0.54], "coal");
  at("disc", 0, 3.4, 0, [0.52, 1.15, 0.5], "deer-light");
  at("disc", 0, 3.34, 0.18, [0.42, 0.42, 0.42], "icing");
  at("disc", 0, 4.42, 0, [0.58, 1.05, 0.56], "coal");
  at("band", 0, 4.42, 0, [0.58, 0.16, 0.56], "gold", METAL);
  at("bead", 0, 5.0, 0.52, [0.16, 0.2, 0.1], "gold", METAL);
  for (const s of [-1, 1]) {
    at("pebble", s * 0.2, 4.14, 0.47, [0.07, 0.08, 0.05], "coal");
    at("bead", s * 0.2, 3.86, 0.52, [0.22, 0.07, 0.08], "coal", { roll: s * -0.3 }); // the moustache
    at("bead", s * 0.33, 3.94, 0.4, [0.09, 0.08, 0.06], "pink");
  }
  at("bead", 0, 3.98, 0.54, [0.08, 0.09, 0.09], "pink");
  at("rbox:0.4:0.16:0.1:0", 0, 3.62, 0.56, [1, 1, 1], "coal");
  for (const dx of [-0.1, 0, 0.1]) at("rbox:0.08:0.1:0.04:0", dx, 3.65, 0.61, [1, 1, 1], "icing");
  for (const y of [2.5, 2.8, 3.1]) at("pebble", 0, y, 0.53, [0.07, 0.07, 0.05], "gold", METAL);
}

/** Everything on and in the stall is marked `near`: too small to see from across town. */
export function stall(p, index, rng) {
  const kind = STALL_KINDS[index % STALL_KINDS.length];
  const { w, d } = STALL;
  // floor and back wall of planks, side walls to waist height
  rbox(p, 0, 0, 0, w, 0.3, d, "wood-dark", { b: 0.06 });
  for (let i = 0; i < 6; i++) rbox(p, 0, 0.3 + i * 1.14, -1.62, w - 0.3, 1.12, 0.34, i % 2 ? "wood" : "wood-light", { b: 0.05 });
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) rbox(p, s * (w / 2 - 0.2), 0.3 + i * 1.02, -0.3, 0.3, 1.0, 2.5, i % 2 ? "wood-light" : "wood", { b: 0.05 });
    rbox(p, s * (w / 2 - 0.22), 0, 1.5, 0.44, 6.42, 0.44, "candy-white", { b: 0.06 });
    rbox(p, s * (w / 2 - 0.22), 0, -1.6, 0.46, 7.6, 0.46, "wood-dark", { b: 0.06 });
    loft(p, [[s * (w / 2 - 0.3), 5.1, 1.5, 0.12], [s * (w / 2 - 0.55), 5.6, 1.5, 0.12], [s * (w / 2 - 1.05), 5.95, 1.5, 0.12]], "candy-white", { per: 2, radial: 4, flat: true });
  }
  rbox(p, 0, 5.8, 1.5, w - 0.4, 0.3, 0.32, "candy-white", { b: 0.05 });
  // counter: boarded front, thick top with studs at the ends, fir swags and bows
  for (let i = 0; i < 6; i++) rbox(p, -2.5 + i, 0.3, 1.52, 0.97, 2.3, 0.36, i % 2 ? "deep-red" : "candy-red", { b: 0.05 });
  rbox(p, 0, 0.3, 1.74, w - 0.6, 0.3, 0.12, "gold", { b: 0.03, ...METAL });
  rbox(p, 0, 2.6, 1.15, w - 0.5, 0.36, 1.75, "wood-light", { b: 0.07 });
  awning(p, w + 0.9, rng);
  stallSign(p, kind, 7.9);
  const near = p.items.length;
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.22);
    lantern(p, x, 4.0, 2.12, 0.62, { c: "gold" });
    loft(p, [[x, 5.0, 1.7, 0.05], [x, 5.2, 2.0, 0.05], [x, 5.04, 2.12, 0.05]], "gold", { per: 2, radial: 5, ...METAL });
  }
  for (let i = 0; i < 3; i++) {
    const x = -2 + i * 2;
    firRope(p, [[x - 1, 2.56, 1.92], [x - 0.5, 2.12, 1.96], [x, 1.98, 1.98], [x + 0.5, 2.12, 1.96], [x + 1, 2.56, 1.92]], "fir", { r: 0.15 });
    for (const dx of [-0.6, -0.2, 0.25, 0.62]) shape(p, "pebble", x + dx, 2.02 + dx * dx * 0.62, 2.14, dx > 0 ? "gold" : "bauble-red", { k: 0.09 });
  }
  for (let i = 0; i < 4; i++) shape(p, "bow", -3 + i * 2, 2.52, 2.06, "candy-red", { k: 0.42 });
  rbox(p, 0, 4.44, -1.22, w - 1, 0.18, 0.76, "wood-dark", { b: 0.04 });
  stallGoods(p, kind);
  // the stallholder, wrapped up warm and facing the street
  const from = p.items.length;
  p.push(kind === "cocoa" ? 0.6 : 0, -0.4, 2);
  const outfit = {
    torso: ["dark-green", "bright-red", "dark-blue", "dark-purple"][index % 4],
    legs: "black",
    print: index % 2 ? "buttons" : "jacket",
    face: ["smile", "grin", "wink"][index % 3],
    hairStyle: index % 2 ? "long" : "short",
    hair: ["black", "reddish-brown", "orange"][index % 3],
  };
  minifig(p, outfit);
  winterWear(p, { hair: outfit.hair, style: outfit.hairStyle, scarf: ["candy-red", "gold", "bauble-green"][index % 3], hat: index % 4 === 3 ? "beanie" : "santa" });
  for (let i = from; i < p.items.length; i++) p.items[i].y -= 0.1;
  for (let i = near; i < p.items.length; i++) p.items[i].near = true;
  p.pop();
}

/* --------------------------------------------------------- winter clothes */

/** The features printed on a minifig's face are thin or tiny; its hair never is. */
export const onFace = (i) => Math.min(i.w, i.h, i.d) <= 0.11 || i.r <= 0.15;

/** Hands and the slot in their grip, which mittens cover. */
export const bareHand = (i) => (i.part === "leftArm" || i.part === "rightArm") && i.y < 2;

/** Hair as it sits under a hat: round the back of the head, down to the ears or the shoulders. */
function tuckedHair(p, c, style = "short") {
  const head = { part: "head" };
  const back = (r, y0, y1, open) => cut(p, [...ellipse(r, r, 9, Math.PI - open, TAU + open), ...ellipse(0.98, 0.98, 9, TAU + open, Math.PI - open)], y1 - y0, 0, (y0 + y1) / 2, 0, c, { pitch: -Math.PI / 2, crease: 0.9, ...head });
  back(1.13, style === "short" ? 4.02 : 3.86, 4.7, 0.3);
  if (style === "long") back(1.24, 3.2, 3.98, 0.12);
  if (style === "ponytail") {
    shape(p, "ring", 0, 4.16, 1.2, "candy-red", { k: [0.2, 0.5, 0.2], ...ALONG_Z, ...head });
    loft(p, [[0, 4.2, 1.05, 0.16], [0, 4.2, 1.4, 0.26], [0, 3.7, 1.62, 0.24], [0, 3.16, 1.5, 0.05]], c, { per: 3, radial: 7, ...head });
  }
  if (style === "messy") back(1.2, 4.2, 4.5, 0.45);
}

/** Hat, scarf and mittens over a minifig (faces -z), with its hair tucked in. `style` is the minifig's `hairStyle`. */
export function winterWear(p, { hair, style, scarf = "candy-red", stripe = "candy-white", hat = "santa", mittens = "deep-red" } = {}) {
  p.items = p.items.filter((i) => !(i.part === "head" && (i.c === hair || i.c === "bright-red") && !onFace(i)) && !bareHand(i));
  tuckedHair(p, hair, style);
  if (hat === "santa") santaHat(p);
  else if (hat === "beanie") beanie(p, scarf, stripe);
  const torso = { part: "torso" };
  shape(p, "ring", 0, 3.62, 0, scarf, { k: [0.94, 1.25, 0.74], ...torso });
  shape(p, "ring", 0, 3.76, 0, stripe, { k: [0.88, 0.6, 0.7], ...torso });
  for (let i = 0; i < 4; i++) rbox(p, -0.52 - i * 0.03, 3.2 - i * 0.32, -0.62, 0.44, 0.33, 0.14, i % 2 ? stripe : scarf, { b: 0.04, ...torso });
  for (const [s, part] of [[-1, "leftArm"], [1, "rightArm"]]) {
    shape(p, "ring", s * 1.4, 2.16, 0, "snow", { k: [0.34, 0.9, 0.34], part, ...SNOW });
    shape(p, "ball", s * 1.4, 1.84, -0.03, mittens, { k: [0.42, 0.38, 0.44], part });
    shape(p, "bead", s * 1.12, 1.94, -0.22, mittens, { k: [0.16, 0.2, 0.16], part });
  }
}

/** Santa hat in minifig coordinates: a fluffy brim and a tip that flops to one side. */
function santaHat(p) {
  const head = { part: "head" };
  loft(p, [[0, 4.66, 0, 1.1], [0, 5.15, 0, 1.0], [0.04, 5.62, 0.05, 0.76], [0.24, 6.06, 0.1, 0.52], [0.66, 6.3, 0.14, 0.36], [1.1, 6.12, 0.18, 0.25], [1.3, 5.72, 0.2, 0.19]], "candy-red", { per: 4, radial: 14, side: [0, 0, 1], round: 0.2, ...head });
  shape(p, "ring", 0, 4.76, 0, "snow", { k: [1.09, 1.5, 1.09], ...head, ...SNOW });
  shape(p, "ball", 1.33, 5.5, 0.2, "snow", { k: 0.31, ...head, ...SNOW });
}

/** The visitor's head under a Santa hat: worn over their bare head, so it brings the hair and the black print along. */
export function visitorHat(colors) {
  const p = new Parts();
  minifig(p, colors);
  p.items = p.items.filter((i) => i.part === "head" && i.c === colors.hair && onFace(i));
  santaHat(p);
  tuckedHair(p, colors.hair);
  return p.items;
}

function beanie(p, c, stripe) {
  const head = { part: "head" };
  turned(p, [[1.08, 4.66], [1.1, 5.05], [0.96, 5.42], [0.62, 5.72], [0, 5.84]], 0, 0, 0, c, { seg: 14, crease: 1.1, ...head });
  turned(p, [[1.06, 4.6], [1.2, 4.64], [1.2, 5.0], [1.06, 5.04]], 0, 0, 0, stripe, { seg: 14, closed: true, crease: 0.9, ...head });
  shape(p, "ball", 0, 6.02, 0, stripe, { k: 0.34, ...head, ...SNOW });
}

/** Skates for a minifig: a white boot and a curved blade on each leg. */
export function skates(p) {
  for (const [s, part] of [[-0.5, "leftLeg"], [0.5, "rightLeg"]]) {
    rbox(p, s, 0, -0.06, 1.06, 0.62, 1.2, "candy-white", { b: 0.08, part });
    rbox(p, s, 0.56, 0, 1.08, 0.16, 1.1, "snow", { b: 0.05, part, ...SNOW });
    cutSide(p, [[0.72, -0.3], [0.72, -0.12], [-0.8, -0.12], [-1.0, 0.02], [-1.06, -0.04], [-0.86, -0.3]], 0.12, s, 0, 0, "steel", { part, ...METAL });
    for (const z of [-0.42, 0.42]) p.box(s, -0.16, z, 0.16, 0.18, 0.2, "steel", { part, m: "metal" });
  }
}

/** Skating poses, as rotations of the minifig's joints: [x, y, z]. */
export const SKATER_POSES = [
  { pose: { leftLeg: [-0.75, 0, 0], rightLeg: [0.12, 0, 0], leftArm: [0.9, 0, 0], rightArm: [-0.8, 0, 0] }, lean: -0.14 }, // a long stride
  { pose: { leftLeg: [-1.25, 0, 0], rightLeg: [0.42, 0, 0], leftArm: [0.5, 0, -1.25], rightArm: [0.5, 0, 1.25], head: [0.4, 0, 0] }, lean: -0.42 }, // an arabesque
  { pose: { leftLeg: [0.35, 0, -0.08], rightLeg: [-0.4, 0, 0.08], leftArm: [-0.95, 0, 0.35], rightArm: [-0.95, 0, -0.35] }, lean: -0.1 }, // hands behind the back
  { pose: { leftLeg: [0.18, 0, -0.16], rightLeg: [-0.18, 0, 0.16], leftArm: [0, 0, -1.35], rightArm: [0, 0, 1.35] }, lean: -0.04 }, // first time on the ice
];

/* ----------------------------------------------------------------- rink */

/** One panel of the boards, `w` long, with a post at its left end. */
export function rinkPanel(p, x, z, w, yaw) {
  const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
  const at = (dx) => [x + dx * cos, z - dx * sin];
  rbox(p, x, 0, z, w - 0.1, 1.7, 0.34, "candy-white", { b: 0.05, yaw });
  rbox(p, x, 0.24, z, w - 0.5, 0.26, 0.42, "candy-red", { b: 0.04, yaw });
  snowflake(p, x + 0.25 * cos, 1.08, z - 0.25 * sin, 0.5, "dark-azure", { yaw, depth: 0.4 }); // right through, so it shows on both sides
  rbox(p, x, 1.66, z, w, 0.24, 0.56, "dark-azure", { b: 0.07, yaw });
  const [cx, cz] = at(w * 0.08);
  shape(p, "mound", cx, 1.86, cz, "snow", { k: [w * 0.36, 0.2, 0.3], yaw, ...SNOW });
  const [px, pz] = at(-w / 2);
  rbox(p, px, 0, pz, 0.5, 2.15, 0.5, "candy-red", { b: 0.06, yaw });
  shape(p, "ball", px, 2.36, pz, "gold", { k: 0.26, ...METAL });
}

/** The gate over the way onto the ice: striped posts, an arched board and a star. */
export function rinkGate(gap) {
  const p = new Parts();
  const w = gap + 0.6;
  for (const s of [-1, 1]) {
    for (const half of [0, 1]) shape(p, `cane:6.2:0.3:0:${half}`, (s * w) / 2, 0, 0, half ? "candy-white" : "candy-red");
    shape(p, "mound", (s * w) / 2, -0.04, 0, "snow", { k: [0.8, 0.4, 0.8], ...SNOW });
    shape(p, "ball", (s * w) / 2, 6.36, 0, "gold", { k: 0.42, ...METAL });
    shape(p, "bow", (s * w) / 2, 4.4, 0.36, "fir-light", { k: 0.66 });
  }
  cut(p, arch(w - 0.3, 1.1, 1.25), 0.42, 0, 5.5, 0, "dark-azure", { bevel: 0.05 });
  cut(p, arch(w - 0.1, 1.1, 0.18), 0.56, 0, 5.36, 0, "candy-white");
  cut(p, arch(w - 0.1, 1.1, 0.18), 0.56, 0, 6.72, 0, "candy-white");
  cut(p, arch(w - 0.2, 1.06, 0.24), 0.7, 0, 6.92, 0, "snow", SNOW);
  for (const s of [-1, 1]) {
    shape(p, "star5", 0, 6.7, s * 0.24, "starlight", { k: [0.58, 0.58, 0.4], ...GLOW });
    for (const dx of [-1.6, 1.6]) snowflake(p, dx, 6.32, s * 0.24, 0.44, "candy-white");
  }
  return p.items;
}

/** Six-armed snowflake in the x/y plane, or lying `flat`, which also gives it more barbs. */
function snowflake(p, x, y, z, k, c, { flat = false, yaw = 0, depth = 0.08 * k } = {}) {
  const barbs = flat ? [[0.42, 0.6, 0.27, 0.68, 0.22, 0.56], [0.7, 0.82, 0.17, 0.89, 0.12, 0.8]] : [[0.4, 0.62, 0.3, 0.74, 0.24, 0.62]];
  const side = [[0.05, 0], ...barbs.flatMap(([y0, y1, x1, y2, x2, y3], i) => [[0.05, y0], [x1, y1], [x2, y2], [i === barbs.length - 1 ? 0 : 0.05, i === barbs.length - 1 ? 1 : y3]])];
  const arm = [...side, ...side.slice(0, -1).reverse().map(([ax, ay]) => [-ax, ay])];
  const name = inline({ type: "group", size: [2, 1, 1], parts: Array.from({ length: 6 }, (_, i) => ({ def: { type: "extrude", pts: arm, depth: 1 }, rot: [0, 0, (i / 6) * TAU] })) });
  shape(p, name, x, y, z, c, { k: [k, k, flat ? 0.04 : depth], yaw, pitch: flat ? -Math.PI / 2 : 0 });
}

/** A frosted snowflake set in the ice, and the curls the skaters leave. */
export function iceMarks(w, d) {
  const p = new Parts();
  snowflake(p, 0, 0, 0, 4.6, "candy-white", { flat: true });
  shape(p, "band", 0, 0, 0, "candy-white", { k: [5.2, 0.02, 5.2] });
  for (const [x, z, r, yaw, len] of [[-7.4, -3.4, 2.2, 0.4, 3.2], [-6.6, 3.6, 2.9, 2.6, 2.4], [7.2, 3.2, 2.4, 1.1, 3.6], [6.6, -3.8, 3.0, 4.2, 2.6], [-2.2, 5.4, 3.4, 5.2, 1.6], [2.8, -5.6, 3.6, 2.1, 1.5]]) {
    if (Math.abs(x) + r > w / 2 || Math.abs(z) + r > d / 2 + 1) continue;
    turned(p, [[r, 0], [r + 0.07, 0], [r + 0.07, 0.02], [r, 0.02]], x, 0, z, "frost", { seg: 14, arc: len, yaw });
  }
  return p.items;
}

export function lampPost(height) {
  const p = new Parts();
  turned(p, [[0, 0], [0.62, 0], [0.62, 0.3], [0.4, 0.5], [0.34, 1.1], [0.42, 1.2], [0.2, 1.5], [0.16, height - 0.6], [0.3, height - 0.4], [0.3, height - 0.25], [0.12, height], [0, height]], 0, 0, 0, "coal", { seg: 10 });
  for (const s of [-1, 1]) loft(p, [[0, height - 1.3, 0, 0.07], [s * 0.5, height - 1.0, 0, 0.07], [s * 0.72, height - 1.4, 0, 0.06], [s * 0.46, height - 1.56, 0, 0.05]], "coal", { per: 3, radial: 5 });
  lantern(p, 0, height, 0, 1.15);
  shape(p, "mound", 0, -0.04, 0, "snow", { k: [1, 0.4, 1], ...SNOW });
  // fir wound round the pole, and a bow
  const turns = 3;
  firRope(p, Array.from({ length: 14 }, (_, i) => [Math.cos((i / 13) * turns * TAU) * 0.3, 1.9 + (i / 13) * (height - 4), Math.sin((i / 13) * turns * TAU) * 0.3]), "fir", { r: 0.13, step: 0.5, per: 3 });
  for (const s of [0, Math.PI]) shape(p, "bow", Math.sin(s) * 0.3, height - 2, Math.cos(s) * 0.3, "candy-red", { k: 0.7, yaw: s });
  return p.items;
}

/** A rubber duck in a scarf, facing +z. */
export function duck(p, x, y, z, k, { yaw = 0, scarf = "candy-red" } = {}) {
  const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
  const put = (name, dx, dy, dz, size, c, extra = {}) => shape(p, name, x + (dx * cos + dz * sin) * k, y + dy * k, z + (dz * cos - dx * sin) * k, c, { k: size.map((s) => s * k), yaw, ...extra });
  put("ball", 0, 0.42, 0, [0.48, 0.42, 0.66], "bright-yellow");
  put("bead", 0, 0.66, -0.6, [0.2, 0.2, 0.3], "bright-yellow", { pitch: 0.7 });
  put("ball", 0, 1.06, 0.36, [0.36, 0.36, 0.36], "bright-yellow");
  put("bead", 0, 0.98, 0.74, [0.2, 0.07, 0.2], "carrot");
  for (const s of [-1, 1]) {
    put("pebble", s * 0.17, 1.16, 0.65, [0.05, 0.06, 0.04], "coal");
    put("bead", s * 0.44, 0.5, -0.06, [0.12, 0.26, 0.42], "bright-light-orange");
  }
  put("ring", 0, 0.78, 0.3, [0.3, 0.6, 0.3], scarf);
  put("rbox:0.16:0.4:0.08:0", 0.2, 0.42, 0.58, [1, 1, 1], scarf);
}

/* ------------------------------------------------------------- carousel */

export const CAROUSEL = { radius: 8.4, horses: 8, horseRadius: 5.7 };

export function carouselBase() {
  const p = new Parts();
  const r = CAROUSEL.radius;
  shape(p, "disc", 0, 0, 0, "snow", { k: [r + 1.7, 0.16, r + 1.7], ...SNOW });
  shape(p, "disc", 0, 0, 0, "candy-white", { k: [r + 1.05, 0.42, r + 1.05] });
  shape(p, "disc", 0, 0.4, 0, "candy-red", { k: [r + 0.45, 0.36, r + 0.45] });
  shape(p, "band", 0, 0.62, 0, "gold", { k: [(r + 0.45) / 1.02, 0.14, (r + 0.45) / 1.02], ...METAL });
  for (let i = 0; i < 36; i++) shape(p, "stud", Math.cos((i / 36) * TAU) * (r + 0.8), 0.42, Math.sin((i / 36) * TAU) * (r + 0.8), "candy-white", { k: [0.8, 0.8, 0.8] });
  return p.items;
}

/** The turning part, in its own frame (origin on the axis, y = 0 at the lawn). */
export function carouselTop() {
  const p = new Parts();
  const r = CAROUSEL.radius;
  const n = 16;
  const slice = TAU / n;
  const put = (a, rad) => [Math.cos(a) * rad, Math.sin(a) * rad];
  // the lathe starts its arc at +z and turns towards +x
  const at = (i) => Math.PI / 2 - (i + 1) * slice;

  for (let i = 0; i < n; i++) turned(p, [[2, 0], [r, 0], [r, 0.4], [2, 0.4]], 0, 0.8, 0, i % 2 ? "wood-light" : "cream", { seg: 2, arc: slice, yaw: at(i) + slice / 2 });
  shape(p, "band", 0, 0.86, 0, "gold", { k: [r / 1.03, 0.3, r / 1.03], ...METAL });

  // the middle: mirrors in gold frames between turned mouldings
  turned(p, [[0, 0], [2.6, 0], [2.6, 0.5], [2.25, 0.8], [2.05, 1.1], [2.05, 6.6], [2.3, 6.9], [2.8, 7.3], [2.8, 7.7], [2.1, 8.2], [2.1, 9.2], [0, 9.2]], 0, 1.2, 0, "candy-white", { seg: 8, crease: 0.3, yaw: Math.PI / 8 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const yaw = Math.PI / 2 - a;
    const [x, z] = put(a, 1.94);
    rbox(p, x, 2.6, z, 1.2, 4.6, 0.12, i % 2 ? "candy-red" : "ice", { b: 0.02, yaw, m: i % 2 ? "fine" : "metal" });
    const [fx, fz] = put(a, 2.0);
    frame(p, 1.42, 4.9, 0.16, 0.16, fx, 2.45, fz, "gold", { yaw, ...METAL });
    if (i % 2) shape(p, "star5", ...((q) => [q[0], 5.1, q[1]])(put(a, 2.04)), "gold", { k: [0.46, 0.46, 0.3], yaw, ...METAL });
    const [bx, bz] = put(a, 2.62);
    shape(p, "bead", bx, 8.7, bz, "lamp", { k: 0.17, ...GLOW });
  }
  for (const y of [1.45, 8.1]) turned(p, [[2.62, 0], [2.72, 0.1], [2.62, 0.2]], 0, y, 0, "gold", { seg: 8, closed: true, yaw: Math.PI / 8, ...METAL });

  // the canopy: a swept tent of sixteen gores over a painted cornice
  const top = smooth([[r + 0.95, 10.15], [7.3, 11.0], [5, 12.0], [2.9, 13.3], [1.3, 14.9], [0.6, 15.9]], 3);
  const skin = [...top.map(([x, y]) => [x, y - 0.18]), ...[...top].reverse()].map((q) => q.map((v) => Math.round(v * 100) / 100));
  shape(p, "disc", 0, 9.75, 0, "cream", { k: [r + 0.7, 0.3, r + 0.7] });
  const rim = r + 0.86;
  const chord = 2 * rim * Math.tan(slice / 2);
  const flap = [[-chord / 2, 0], ...ellipse(chord / 2, 0.62, 8, Math.PI, TAU).map(([x, y]) => [x, y - 0.18]), [chord / 2, 0]].reverse();
  for (let i = 0; i < n; i++) {
    const red = i % 2 === 0;
    turned(p, [...skin].reverse(), 0, 0, 0, red ? "candy-red" : "candy-white", { seg: 2, arc: slice, yaw: at(i) + slice / 2, crease: 0.6 });
    const a = i * slice;
    const yaw = Math.PI / 2 - a;
    const [x, z] = put(a, rim);
    rbox(p, x, 9.35, z, chord + 0.02, 0.95, 0.24, red ? "candy-white" : "candy-red", { b: 0.03, yaw });
    cut(p, flap, 0.16, x, 9.4, z, red ? "candy-red" : "candy-white", { yaw });
    const [sx, sz] = put(a, rim + 0.12);
    shape(p, "star5", sx, 9.83, sz, "gold", { k: [0.36, 0.36, 0.24], yaw, ...METAL });
    const [kx, kz] = put(a + slice / 2, rim + 0.16);
    shape(p, "ball", kx, 10.28, kz, "gold", { k: 0.24, ...METAL });
    rbox(p, kx, 9.3, kz, 0.22, 1.05, 0.22, "gold", { b: 0.05, yaw: yaw - slice / 2, ...METAL });
    // snow that has slid to a ragged edge
    const start = [4.1, 3.2, 5.2, 3.7, 4.6, 3.0, 5.0, 4.0][(i * 5) % 8];
    const lie = top.filter(([q]) => q <= start + 0.4);
    const cap = [...lie.map(([q, y]) => [q, y + 0.02]), ...[...lie].reverse().map(([q, y]) => [q, y + 0.12 + 0.22 * Math.min(1, (start + 0.5 - q) * 1.2)])].map((q) => q.map((v) => Math.round(v * 100) / 100));
    if (lie.length > 2) turned(p, [...cap].reverse(), 0, 0, 0, "snow", { seg: 2, arc: slice, yaw: at(i) + slice / 2, crease: 0.9, ...SNOW });
  }
  shape(p, "finial", 0, 15.8, 0, "gold", { k: 0.95, ...METAL });
  p.cyl(0, 17.6, 0, 0.08, 2.1, "gold", { seg: 6, m: "metal" });
  cut(p, smooth([[0, 0], [0.7, 0.14], [1.4, -0.04], [2.2, 0.06]], 2).concat([[1.75, 0.5]], smooth([[2.2, 0.98], [1.4, 0.88], [0.7, 1.06], [0, 0.92]], 2)), 0.08, 0.08, 18.6, 0, "candy-red");

  for (let i = 0; i < CAROUSEL.horses; i++) {
    const [x, z] = put((i / CAROUSEL.horses) * TAU, CAROUSEL.horseRadius);
    p.cyl(x, 1.2, z, 0.12, 8.6, "gold", { seg: 8, m: "metal" });
    shape(p, "ball", x, 1.3, z, "gold", { k: [0.3, 0.2, 0.3], ...METAL });
    shape(p, "ball", x, 9.6, z, "gold", { k: [0.34, 0.3, 0.34], ...METAL });
  }
  const bulbs = [];
  for (let i = 0; i < 48; i++) {
    const [x, z] = put((i / 48) * TAU, r + 1.12);
    bulbs.push({ x, y: 9.36, z, color: i % 2 ? "#ffcf7a" : "#ff5a4a", size: 0.5 });
  }
  for (let i = 0; i < n; i++) for (const t of [0.25, 0.55]) {
    const [q, y] = top[Math.round(t * (top.length - 1))];
    const [x, z] = put((i + 0.5) * slice, q + 0.05);
    bulbs.push({ x, y: y + 0.12, z, color: "#ffcf7a", size: 0.42 });
  }
  return { items: p.items, bulbs };
}

export const HORSES = [
  { coat: "candy-white", mane: "gold", saddle: "candy-red", trim: "gold" },
  { coat: "wood", mane: "coal", saddle: "dark-azure", trim: "candy-white" },
  { coat: "cream", mane: "deer-dark", saddle: "fir", trim: "gold" },
  { coat: "bauble-silver", mane: "candy-white", saddle: "dark-purple", trim: "gold" },
];

/** A carousel horse at full gallop, facing -z, with the pole through its middle at the origin. */
export function carouselHorse({ coat, mane, saddle, trim }) {
  const p = new Parts();
  const S = { side: [1, 0, 0] };
  loft(p, [[0, 0.7, 1.45, 0.3, 0.34], [0, 0.76, 1.05, 0.56, 0.6], [0, 0.62, 0.35, 0.52, 0.54], [0, 0.6, -0.35, 0.53, 0.58], [0, 0.72, -0.95, 0.5, 0.6], [0, 0.95, -1.3, 0.34, 0.42]], coat, { ...S, per: 3, radial: 10 });
  loft(p, [[0, 0.95, -0.92, 0.38, 0.52], [0, 1.5, -1.28, 0.28, 0.42], [0, 2.05, -1.5, 0.21, 0.32], [0, 2.42, -1.56, 0.19, 0.26]], coat, { ...S, per: 3, radial: 9 });
  loft(p, [[0, 2.5, -1.46, 0.2, 0.22], [0, 2.42, -1.78, 0.23, 0.27], [0, 2.18, -2.15, 0.16, 0.19], [0, 1.98, -2.46, 0.15, 0.16]], coat, { ...S, per: 3, radial: 9 });
  for (const s of [-1, 1]) {
    loft(p, [[s * 0.13, 2.62, -1.5, 0.08], [s * 0.17, 2.95, -1.52, 0.015]], coat, { per: 1, radial: 5 });
    shape(p, "bead", s * 0.2, 2.46, -1.82, "coal", { k: [0.04, 0.07, 0.07] });
    shape(p, "pebble", s * 0.1, 2.0, -2.58, "deer-dark", { k: 0.035 });
    // front legs tucked and reaching, hind legs driving
    const front = s < 0 ? [[0.95, 0.75], [0.36, 1.5], [-0.12, 1.24], [-0.24, 1.0]] : [[0.92, 0.72], [0.34, 1.28], [0.12, 1.84], [-0.18, 2.12]];
    const hind = s < 0 ? [[0.8, 1.0], [0.18, 1.02], [-0.18, 1.52], [-0.72, 1.6]] : [[0.8, 1.02], [0.16, 1.3], [0.0, 1.9], [-0.42, 2.3]];
    const radii = [0.22, 0.15, 0.1, 0.1];
    for (const [leg, dir] of [[front, -1], [hind, 1]]) {
      loft(p, leg.map(([y, z], i) => [s * (0.26 + i * 0.02), y, dir * z, radii[i] * (dir > 0 && i < 2 ? 1.25 : 1)]), coat, { per: 3, radial: 7 });
      const [[y1, z1], [y2, z2]] = leg.slice(-2);
      const l = Math.hypot(y2 - y1, z2 - z1);
      loft(p, [[s * 0.32, y2, dir * z2, 0.11], [s * 0.32, y2 + ((y2 - y1) / l) * 0.2, dir * (z2 + ((z2 - z1) / l) * 0.2), 0.15]], trim, { per: 1, radial: 7, flat: true, ...METAL });
    }
  }
  // mane and tail in waves
  cutSide(p, smooth([[-1.62, 2.86], [-1.32, 2.78], [-1.02, 2.5], [-1.1, 2.24], [-0.8, 2.06], [-0.92, 1.82], [-0.56, 1.6], [-0.66, 1.36], [-0.34, 1.16], [-0.7, 1.1], [-1.2, 1.7], [-1.5, 2.4]], 2, true), 0.2, 0, 0, 0, mane, { crease: 0.4 });
  loft(p, [[0, 2.72, -1.62, 0.1, 0.12], [0, 2.7, -1.88, 0.1, 0.09], [0, 2.5, -1.98, 0.04, 0.04]], mane, { ...S, per: 2, radial: 6 });
  loft(p, [[0, 0.96, 1.5, 0.1], [0, 1.16, 1.84, 0.17], [0, 0.82, 2.22, 0.24], [0, 0.26, 2.2, 0.2], [0, -0.1, 2.42, 0.03]], mane, { per: 4, radial: 7, crease: 0.5 });
  // tack: blanket, saddle, girth, breast strap, bridle and a plume
  strap(p, 0.1, 0.55, 0.58, 0.05, 1.2, trim, { y: 0.62, from: -0.1, to: Math.PI + 0.1, n: 10 });
  strap(p, 0.1, 0.56, 0.6, 0.07, 1.0, saddle, { y: 0.62, from: -0.05, to: Math.PI + 0.05, n: 10 });
  loft(p, [[0, 1.42, 0.55, 0.3, 0.13], [0, 1.3, 0.2, 0.36, 0.1], [0, 1.3, -0.1, 0.3, 0.1], [0, 1.5, -0.32, 0.12, 0.12]], "deer-dark", { ...S, per: 3, radial: 8 });
  strap(p, 0.1, 0.54, 0.58, 0.05, 0.16, trim, { y: 0.61, from: 0, to: TAU, n: 14, ...METAL });
  for (const s of [-1, 1]) {
    loft(p, [[0, 0.78, -1.62, 0.05], [s * 0.4, 0.98, -1.24, 0.05], [s * 0.54, 1.02, -0.5, 0.05]], saddle, { per: 3, radial: 5 });
    loft(p, [[s * 0.18, 2.08, -2.24, 0.03], [s * 0.26, 1.9, -1.5, 0.03], [s * 0.2, 1.62, -0.6, 0.03]], saddle, { per: 3, radial: 4 });
  }
  shape(p, "ring", 0, 2.1, -2.26, saddle, { k: [0.2, 0.32, 0.22], pitch: -0.95 });
  shape(p, "ring", 0, 2.42, -1.7, saddle, { k: [0.27, 0.32, 0.31], pitch: -0.9 });
  shape(p, "bead", 0, 0.8, -1.62, "gold", { k: 0.12, ...METAL });
  loft(p, [[0, 2.76, -1.64, 0.05], [0, 3.1, -1.66, 0.12], [0, 3.36, -1.5, 0.1], [0, 3.4, -1.3, 0.02]], saddle, { per: 3, radial: 6 });
  return p.items;
}

/* ---------------------------------------------------------------- train */

export const TRAIN = { offset: 9, corner: 20, gap: 1.4, cars: [12, 9.5, 11, 11, 11] };

/** A spoked wheel lying in the y/z plane. */
function wheel(p, x, y, z, r, c, { spokes = 8, tyre = "steel" } = {}) {
  const out = Math.sign(x);
  turned(p, [[r * 0.8, -0.14], [r, -0.14], [r, 0.14], [r * 0.8, 0.14]], x, y, z, c, { seg: 18, closed: true, crease: 0.5, ...ALONG_X });
  turned(p, [[r * 0.98, -0.18], [r * 1.05, -0.18], [r * 1.05, 0.1], [r * 0.98, 0.1]], x - out * 0.08, y, z, tyre, { seg: 18, closed: true, crease: 0.5, ...ALONG_X, ...METAL });
  for (let i = 0; i < spokes / 2; i++) shape(p, `rbox:0.12:${Math.round(r * 170) / 100}:0.14:0`, x, y + -Math.cos((i / spokes) * TAU) * r * 0.85, z - Math.sin((i / spokes) * TAU) * r * 0.85, c, { pitch: (i / spokes) * TAU });
  shape(p, "disc", x - 0.17, y, z, "gold", { k: [r * 0.24, 0.34, r * 0.24], ...ALONG_X, ...METAL });
}

/** A two-axle bogie with sprung side frames. */
function bogie(p, z) {
  for (const s of [-1, 1]) {
    for (const dz of [-1.05, 1.05]) wheel(p, s * 1.72, 0.78, z + dz, 0.78, "candy-red", { spokes: 6 });
    rbox(p, s * 2.0, 0.66, z, 0.16, 0.36, 3, "coal", { b: 0.04 });
    for (const dz of [-1.05, 1.05]) rbox(p, s * 2.08, 0.58, z + dz, 0.16, 0.5, 0.5, "gold", { b: 0.05, ...METAL });
  }
  rbox(p, 0, 0.8, z, 3.4, 0.4, 0.6, "coal", { b: 0 });
}

/** A lit window with a gold frame on the side (`s` = -1 or 1) of a vehicle. */
function sideWindow(p, s, x, y, z, w, h) {
  const yaw = (s * Math.PI) / 2;
  rbox(p, s * x, y + 0.08, z, w - 0.16, h - 0.16, 0.1, "lamp", { b: 0, yaw, ...GLOW });
  frame(p, w, h, 0.14, 0.18, s * (x + 0.03), y, z, "gold", { yaw, ...METAL });
  rbox(p, s * (x + 0.04), y + 0.1, z, 0.07, h - 0.2, 0.14, "gold", { b: 0, yaw, ...METAL });
  shape(p, "mound", s * (x + 0.1), y + 0.02, z, "snow", { k: [w * 0.5, 0.12, 0.14], yaw, ...SNOW });
}

function coupling(p, z) {
  rbox(p, 0, 1.1, z, 0.3, 0.24, 0.9, "steel", { b: 0.04, ...METAL });
  for (const s of [-1, 1]) {
    shape(p, "disc", s * 1.35, 1.35, z - 0.32, "steel", { k: [0.16, 0.6, 0.16], ...ALONG_Z, ...METAL });
    shape(p, "disc", s * 1.35, 1.35, z + (z < 0 ? -0.36 : 0.26), "steel", { k: [0.36, 0.12, 0.36], ...ALONG_Z, ...METAL });
  }
}

/** Curved roof with a deep quilt of snow and icicles along both eaves. */
function snowyRoof(p, w, rise, length, y, z, c) {
  cut(p, arch(w, rise, 0.26, 10), length, 0, y, z, c, { crease: 0.5 });
  cut(p, arch(w - 0.34, rise * 0.98, 0.46, 10), length - 0.36, 0, y + 0.24, z, "snow", { bevel: 0.12, crease: 0.7, ...SNOW });
  const n = Math.round(length / 0.9);
  for (const s of [-1, 1]) {
    for (let i = 0; i < n; i++) {
      const dz = z - length / 2 + 0.5 + (i * (length - 1)) / (n - 1);
      const k = 0.5 + ((i * 7 + (s > 0 ? 3 : 0)) % 5) * 0.13;
      if (i % 3 === 1) shape(p, "icicle", s * (w / 2 - 0.02), y + 0.12, dz, "frost", { k: [0.08, k, 0.08] });
      else shape(p, "drip", s * (w / 2 - 0.12), y + 0.3, dz, "snow", { k: [0.24, k * 0.62, 0.5], ...SNOW });
    }
  }
}

const DIGITS = { 2: ["###", "  #", "###", "#  ", "###"], 4: ["# #", "# #", "###", "  #", "  #"] };

/** Raised numerals, `k` studs tall, centred on (x, y, z) and facing `yaw`. */
function number(p, text, x, y, z, k, yaw, c = "lamp") {
  const u = k / 5;
  [...text].forEach((digit, i) => {
    DIGITS[digit].forEach((row, r) => {
      for (const run of row.matchAll(/#+/g)) {
        const across = (i - (text.length - 1) / 2) * 4 * u + (run.index + run[0].length / 2 - 1.5) * u;
        rbox(p, x + Math.cos(yaw) * across, y + (1.5 - r) * u, z - Math.sin(yaw) * across, run[0].length * u, u, 0.1, c, { b: 0, yaw });
      }
    });
  });
}

function engine() {
  const p = new Parts();
  const red = "candy-red";
  // chassis, driving wheels and motion
  rbox(p, 0, 1.0, 0.3, 2.9, 0.7, 11.4, "coal", { b: 0.06 });
  for (const s of [-1, 1]) {
    for (const z of [-0.9, 1.75, 4.4]) wheel(p, s * 1.74, 1.24, z, 1.18, red, { spokes: 10 });
    for (const z of [-4.75, -3.2]) wheel(p, s * 1.62, 0.7, z, 0.66, red, { spokes: 6 });
    rbox(p, s * 2.02, 0.98, 1.75, 0.16, 0.26, 5.6, "steel", { b: 0.05, ...METAL });
    rbox(p, s * 2.14, 1.1, -0.9, 0.14, 0.2, 3.6, "steel", { b: 0.04, pitch: 0.06, ...METAL });
    for (const z of [-0.9, 1.75, 4.4]) shape(p, "disc", s * 2.1 - 0.12, 1.1, z, "gold", { k: [0.2, 0.26, 0.2], ...ALONG_X, ...METAL });
    shape(p, "disc", s * 1.86, 1.5, -4.7, "coal", { k: [0.62, 1.9, 0.62], ...ALONG_Z });
    for (const z of [-4.74, -2.94]) shape(p, "disc", s * 1.86, 1.5, z, "gold", { k: [0.66, 0.14, 0.66], ...ALONG_Z, ...METAL });
    // running board with a gold edge, and the handrail
    rbox(p, s * 1.9, 2.42, -1.4, 0.9, 0.2, 7.6, "coal", { b: 0.05 });
    rbox(p, s * 2.36, 2.38, -1.4, 0.08, 0.28, 7.6, "gold", { b: 0.02, ...METAL });
    studs(p, s * 1.98, 2.62, -1.6, 1, 6, "coal");
    loft(p, [[s * 1.72, 4.7, -5.2, 0.05], [s * 1.78, 4.72, -2, 0.05], [s * 1.72, 4.7, 1.6, 0.05]], "gold", { per: 1, radial: 5, ...METAL });
    for (const z of [-3.6, -1.4, 0.8]) shape(p, "bead", s * 1.72, 4.7, z, "gold", { k: 0.11, ...METAL });
  }
  // boiler, smokebox and door
  turned(p, [[0, 0], [1.56, 0], [1.56, 6.4], [0, 6.4]], 0, 3.95, -4.7, red, { seg: 22, ...ALONG_Z });
  for (const z of [-4.62, -2.6, -0.6, 1.3]) shape(p, "band", 0, 3.95, z, "gold", { k: [1.55, 0.2, 1.55], ...ALONG_Z, ...METAL });
  turned(p, [[0, 0], [1.4, 0.04], [1.62, 0.2], [1.62, 1.1], [0, 1.1]], 0, 3.95, -5.75, "coal", { seg: 22, ...ALONG_Z });
  turned(p, [[0, -0.34], [0.5, -0.28], [0.98, -0.06], [1.02, 0.06], [0, 0.06]], 0, 3.95, -5.75, "coal", { seg: 18, ...ALONG_Z });
  // funnel, domes, bell and whistle
  turned(p, [[0, 0], [0.86, 0], [0.56, 0.3], [0.5, 1.2], [0.62, 1.9], [0.96, 2.5], [0.98, 2.74], [0.72, 2.74], [0.5, 2.1], [0, 2.0]], 0, 5.35, -4.3, "coal", { seg: 16 });
  shape(p, "band", 0, 7.86, -4.3, "gold", { k: [0.96, 0.24, 0.96], ...METAL });
  turned(p, [[0, 0], [0.9, 0], [0.72, 0.24], [0.68, 0.8], [0.5, 1.1], [0, 1.24]], 0, 5.3, -1.7, "gold", { seg: 16, ...METAL });
  turned(p, [[0, 0], [0.76, 0], [0.62, 0.2], [0.58, 0.6], [0.4, 0.86], [0, 0.96]], 0, 5.35, 0.45, red, { seg: 14 });
  for (const s of [-1, 1]) rbox(p, s * 0.36, 5.4, -3.0, 0.1, 0.9, 0.14, "coal", { b: 0 });
  shape(p, "bell", 0, 5.62, -3.0, "gold", { k: [0.34, 0.6, 0.34], ...METAL });
  // headlamp with a snow cap, and a wreath round the smokebox door
  rbox(p, 0, 5.42, -5.4, 0.86, 0.9, 0.7, "coal", { b: 0.08 });
  shape(p, "disc", 0, 5.88, -5.86, "gold", { k: [0.46, 0.16, 0.46], ...ALONG_Z, ...METAL });
  shape(p, "disc", 0, 5.88, -5.9, "icing", { k: [0.36, 0.1, 0.36], ...ALONG_Z, ...GLOW });
  shape(p, "mound", 0, 6.3, -5.4, "snow", { k: [0.5, 0.24, 0.42], ...SNOW });
  place(p, wreath(), 0, 3.95, -5.98, 1.02, Math.PI);
  // cab: panelled sides, lit windows, an arched snowy roof
  rbox(p, 0, 1.9, 3.75, 4.4, 5.0, 3.9, red, { b: 0.08 });
  rbox(p, 0, 3.5, 3.75, 4.5, 0.16, 4.0, "gold", { b: 0.04, ...METAL });
  rbox(p, 0, 2.0, 3.75, 4.5, 0.16, 4.0, "gold", { b: 0.04, ...METAL });
  for (const s of [-1, 1]) {
    sideWindow(p, s, 2.2, 4.0, 3.75, 2.3, 2.2);
    number(p, "24", s * 2.24, 2.84, 3.75, 0.86, (s * Math.PI) / 2);
    // round windows looking out over the boiler and back along the train
    shape(p, "disc", s * 1.35, 5.75, 1.76, "gold", { k: [0.5, 0.12, 0.5], ...ALONG_Z, ...METAL });
    shape(p, "disc", s * 1.35, 5.75, 1.7, "lamp", { k: [0.38, 0.1, 0.38], ...ALONG_Z, ...GLOW });
    shape(p, "disc", s * 1.2, 5.95, 5.66, "gold", { k: [0.5, 0.12, 0.5], ...ALONG_Z, ...METAL });
    shape(p, "disc", s * 1.2, 5.95, 5.74, "lamp", { k: [0.38, 0.1, 0.38], ...ALONG_Z, ...GLOW });
    shape(p, "disc", s * 1.8, 2.5, 6.18, "gold", { k: [0.28, 0.12, 0.28], ...ALONG_Z, ...METAL });
    shape(p, "disc", s * 1.8, 2.5, 6.24, "candy-red", { k: [0.2, 0.1, 0.2], ...ALONG_Z, ...GLOW });
  }
  // the coal bunker on the back, heaped up and dusted with snow
  rbox(p, 0, 1.6, 6.0, 4.3, 2.9, 0.56, red, { b: 0.06 });
  rbox(p, 0, 4.42, 6.02, 4.46, 0.16, 0.7, "gold", { b: 0.04, ...METAL });
  rbox(p, 0, 2.0, 6.02, 4.4, 0.14, 0.62, "gold", { b: 0.03, ...METAL });
  for (let i = 0; i < 9; i++) shape(p, "pebble", -1.7 + i * 0.42, 4.6 + (i % 3) * 0.08, 6.0, "coal", { k: [0.34, 0.3, 0.26], yaw: i });
  shape(p, "mound", 0.5, 4.78, 6.0, "snow", { k: [1.0, 0.2, 0.26], ...SNOW });
  number(p, "24", 0, 3.2, 6.32, 1.0, 0);
  snowyRoof(p, 5.2, 0.85, 4.9, 6.8, 3.75, "fir-dark");
  // buffer beam, lamps and the cowcatcher
  rbox(p, 0, 1.35, -5.75, 4.3, 0.75, 0.34, red, { b: 0.06 });
  for (const s of [-1, 1]) {
    shape(p, "disc", s * 1.5, 1.72, -6.3, "steel", { k: [0.34, 0.14, 0.34], ...ALONG_Z, ...METAL });
    shape(p, "disc", s * 1.5, 1.72, -6.2, "steel", { k: [0.16, 0.4, 0.16], ...ALONG_Z, ...METAL });
    lantern(p, s * 1.85, 2.62, -5.45, 0.6, { c: "gold" });
  }
  for (let i = -3; i <= 3; i++) loft(p, [[i * 0.34, 1.4, -5.9, 0.09], [i * 0.5, 0.7, -6.4, 0.09], [i * 0.62, 0.22, -7.0 + Math.abs(i) * 0.12, 0.09]], i % 2 ? "gold" : "coal", { per: 2, radial: 5 });
  rbox(p, 0, 0.16, -6.84, 3.9, 0.16, 0.24, "gold", { b: 0.05, ...METAL });
  coupling(p, 6.2);
  return p.items;
}

function giftWagon() {
  const p = new Parts();
  bogie(p, -2.6);
  bogie(p, 2.6);
  rbox(p, 0, 1.3, 0, 4.1, 0.5, 9.2, "coal", { b: 0.06 });
  // an open wagon with flared, boarded sides
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) rbox(p, s * (2.02 + i * 0.05), 1.8 + i * 0.84, 0, 0.26, 0.82, 8.8, i === 1 ? "fir" : "candy-red", { b: 0.05 });
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) rbox(p, 0, 1.8 + i * 0.84, s * 4.35, 4.1, 0.82, 0.26, i === 1 ? "fir" : "candy-red", { b: 0.05 });
    rbox(p, s * 2.14, 4.28, 0, 0.42, 0.18, 9.1, "gold", { b: 0.05, ...METAL });
    rbox(p, 0, 4.28, s * 4.42, 4.6, 0.18, 0.42, "gold", { b: 0.05, ...METAL });
    for (const z of [-4.3, -1.45, 1.45, 4.3]) rbox(p, s * 2.24, 1.75, z, 0.18, 2.6, 0.3, "gold", { b: 0.04, ...METAL });
    for (const z of [-2.85, 0, 2.85]) snowflake(p, s * 2.27, 3.04, z, 0.42, "candy-white", { yaw: Math.PI / 2 });
  }
  rbox(p, 0, 3.4, 0, 3.8, 0.4, 8.4, "snow", { b: 0.1, ...SNOW });
  const load = [[-0.95, -3.3, 1.7, 0, 0.1], [0.95, -3.1, 1.5, 1, -0.2], [-0.8, -1.4, 1.5, 4, 0], [1.0, -1.2, 1.7, 3, 0.25], [-0.85, 0.7, 1.8, 2, -0.12], [1.1, 0.9, 1.4, 5, 0.2], [0.95, 2.9, 1.7, 0, 0], [-1.0, 2.9, 1.5, 6, 0.3]];
  for (const [x, z, k, i, yaw] of load) gift(p, x, 3.7, z, k, GIFTS[i], { yaw });
  gift(p, 0.1, 5.15, -2.3, 1.45, GIFTS[2], { yaw: 0.4 });
  teddy(p, 0.1, 5.0, 0.2, 1.25, { yaw: Math.PI });
  gift(p, 0.2, 5.2, 2.7, 1.3, GIFTS[1], { yaw: 0.7 });
  drum(p, -0.2, 4.95, 1.6, 1.1);
  coupling(p, -4.75);
  coupling(p, 4.75);
  return p.items;
}

function coach(color, panel, bow) {
  const p = new Parts();
  bogie(p, -3.4);
  bogie(p, 3.4);
  rbox(p, 0, 1.3, 0, 4.1, 0.5, 10.9, "coal", { b: 0.06 });
  rbox(p, 0, 1.75, 0, 4.3, 4.25, 9.9, color, { b: 0.08 });
  rbox(p, 0, 1.95, 0, 4.42, 1.1, 9.6, panel, { b: 0.05 });
  for (const y of [1.84, 3.06, 5.62]) rbox(p, 0, y, 0, 4.48, 0.14, 10, "gold", { b: 0.04, ...METAL });
  for (const s of [-1, 1]) {
    for (const z of [-3.9, -1.95, 1.95, 3.9]) sideWindow(p, s, 2.16, 3.4, z, 1.5, 1.95);
    // the door, with a wreath on it
    rbox(p, s * 2.18, 1.8, 0, 0.12, 3.7, 1.5, panel, { b: 0.03 });
    rbox(p, s * 2.27, 3.0, 0.5, 0.12, 0.3, 0.1, "gold", { b: 0.02, ...METAL });
    place(p, wreath({ bow }), s * 2.3, 4.4, 0, 0.5, (s * Math.PI) / 2);
    for (let i = 0; i < 4; i++) {
      const z = -3.75 + i * 2.5;
      firRope(p, [[s * 2.4, 6.0, z - 1.25], [s * 2.42, 5.66, z - 0.6], [s * 2.42, 5.56, z], [s * 2.42, 5.66, z + 0.6], [s * 2.4, 6.0, z + 1.25]], "fir-light", { r: 0.12, step: 0.5, per: 4 });
    }
    for (let i = 0; i < 5; i++) shape(p, "bow-s", s * 2.5, 5.96, -5 + i * 2.5, bow, { k: 0.34, yaw: (s * Math.PI) / 2 });
    // end platforms with railings and a tail lamp
    for (const x of [-1.9, -0.95, 0.95, 1.9]) p.cyl(x, 1.8, s * 5.36, 0.07, 1.3, "gold", { seg: 6, m: "metal" });
    for (const x of [-1.42, 1.42]) rbox(p, x, 3.06, s * 5.36, 1.1, 0.12, 0.12, "gold", { b: 0.03, ...METAL });
    rbox(p, 0, 1.8, s * 4.96, 1.3, 3.3, 0.1, panel, { b: 0.03 });
    rbox(p, 0, 3.5, s * 5.0, 0.8, 1.1, 0.1, "lamp", { b: 0, ...GLOW });
    coupling(p, s * 5.5);
  }
  snowyRoof(p, 4.95, 0.85, 11.1, 5.8, 0, "coal");
  for (const z of [-3, 0, 3]) {
    turned(p, [[0, 0], [0.34, 0], [0.3, 0.5], [0.46, 0.6], [0.2, 0.86], [0, 0.9]], 0, 7.1, z, "gold", { seg: 10, ...METAL });
    shape(p, "mound", 0, 7.8, z, "snow", { k: [0.34, 0.24, 0.34], ...SNOW });
  }
  return p.items;
}

/** Flat wagon with a freshly cut tree strapped down on it. */
function treeWagon() {
  const p = new Parts();
  bogie(p, -3.4);
  bogie(p, 3.4);
  rbox(p, 0, 1.3, 0, 4.1, 0.4, 10.9, "coal", { b: 0.06 });
  for (let i = 0; i < 12; i++) rbox(p, 0, 1.68, -5 + i * 0.91, 4.4, 0.22, 0.86, i % 2 ? "wood" : "wood-light", { b: 0.05 });
  for (const s of [-1, 1]) {
    rbox(p, s * 2.24, 1.55, 0, 0.12, 0.34, 11, "candy-red", { b: 0.03 });
    for (const z of [-3.9, -1.3, 1.3, 3.9]) {
      for (const half of [0, 1]) shape(p, `cane:2:0.13:0:${half}`, s * 2.08, 1.88, z, half ? "candy-white" : "candy-red");
      shape(p, "ball", s * 2.08, 3.98, z, "gold", { k: 0.2, ...METAL });
    }
  }
  const flat = { pitch: -Math.PI / 2 };
  turned(p, [[0, 0], [0.5, 0], [0.42, 1.8], [0, 1.8]], 0, 3.1, 5.2, "wood-dark", { seg: 9, crease: 0.4, ...flat });
  shape(p, "disc", 0, 3.1, 5.24, "wood-light", { k: [0.42, 0.06, 0.42], ...flat });
  for (const [i, [z, r, h]] of [[4, 1.72, 3.6], [2, 1.56, 3.4], [0, 1.3, 3.2], [-1.9, 1.0, 3.0]].entries()) {
    const at = { k: [r, h, r], ...flat, yaw: 0 };
    shape(p, "tier", 0, 3.1, z, i % 2 ? "fir" : "fir-light", at);
    shape(p, "mound", 0, 3.1 + r * 0.62, z - 0.9, "snow", { k: [r * 0.5, 0.26, 0.8], ...SNOW });
  }
  for (const [z, r] of [[-2.2, 0.98], [0.4, 1.24], [2.7, 1.4]]) strap(p, z, r, r, 0.08, 0.2, "candy-red", { y: 3.1, from: -0.7, to: Math.PI + 0.7, n: 14 });
  gift(p, 1.2, 1.9, -4.6, 1.2, GIFTS[0], { yaw: 0.2 });
  gift(p, -1.25, 1.9, -4.5, 1.0, GIFTS[2], { yaw: -0.3 });
  gift(p, 1.45, 1.9, 4.9, 1.0, GIFTS[3]);
  gift(p, -1.4, 1.9, 4.8, 1.1, GIFTS[4]);
  coupling(p, -5.5);
  coupling(p, 5.5);
  return p.items;
}

/** The Christmas train, one part list per vehicle. Each faces local -z, y = 0 on the rails. */
export const trainVehicles = () => [engine(), giftWagon(), coach("candy-red", "deep-red", "gold"), coach("fir", "fir-dark", "candy-red"), treeWagon()];

/** One sleeper with its rail chairs and the snow between; the rail runs along local z. */
export function sleeper(low = false) {
  const p = new Parts();
  rbox(p, 0, 0.25, 0, 4.6, 0.22, 0.86, "wood-dark", { b: low ? 0 : 0.05 });
  if (!low) for (const s of [-1, 1]) rbox(p, s * 1.6, 0.45, 0, 0.74, 0.08, 0.5, "steel", { b: 0, ...METAL });
  if (low) rbox(p, 0, 0.2, 1.3, 2.2, 0.12, 1.2, "snow", { b: 0, ...SNOW });
  else shape(p, "mound", 0, 0.2, 1.3, "snow", { k: [1.3, 0.2, 0.9], ...SNOW });
  return p.items;
}

/* --------------------------------------------------------------- sleigh */

/** Santa's sleigh in its own frame, facing local -z, runners at y = 0. Santa sits in it as a figure of his own. */
export function sleighParts() {
  const p = new Parts();
  // the side: a high scrolled back sweeping down to the step and up to the dash
  const rail = smooth([[3.55, 4.55], [3.3, 5.1], [2.75, 4.95], [2.2, 4.2], [1.3, 3.62], [0.1, 3.0], [-1.0, 2.62], [-1.9, 2.86], [-2.7, 3.72], [-3.3, 4.1], [-3.85, 3.9], [-3.95, 3.45]], 4);
  const belly = smooth([[-3.72, 3.2], [-3.35, 2.4], [-2.6, 1.55], [-1.5, 1.22], [0.4, 1.12], [2.2, 1.2], [3.1, 1.8], [3.42, 3.0], [3.55, 4.1]], 3);
  const outline = [...rail, ...belly].map((q) => q.map((v) => Math.round(v * 100) / 100)).reverse();
  for (const s of [-1, 1]) {
    cutSide(p, outline, 0.26, s * 1.72, 0, 0, "candy-red", { bevel: 0.05 });
    // gold piping, and a painted scroll with holly
    loft(p, rail.filter((_, i) => i % 2 === 0).map(([z, y]) => [s * 1.72, y + 0.02, z, 0.17]), "gold", { per: 2, radial: 6, ...METAL });
    loft(p, belly.filter((_, i) => i % 3 === 0).map(([z, y]) => [s * 1.84, y + 0.24, z * 0.95, 0.06]), "gold", { per: 2, radial: 5, ...METAL });
    loft(p, [[s * 1.88, 2.0, -1.6, 0.05], [s * 1.88, 2.24, -0.6, 0.06], [s * 1.88, 1.86, 0.4, 0.07], [s * 1.88, 2.3, 1.5, 0.07], [s * 1.88, 2.9, 1.9, 0.06], [s * 1.88, 2.96, 1.4, 0.05], [s * 1.88, 2.66, 1.36, 0.04]], "gold", { per: 4, radial: 5, ...METAL });
    shape(p, "star5", s * 1.86, 3.6, 2.45, "gold", { k: [0.42, 0.42, 0.24], yaw: (s * Math.PI) / 2, ...METAL });
    for (const [z, y] of [[-2.3, 2.3], [-0.2, 1.62], [0.95, 2.62]]) shape(p, "bead", s * 1.88, y, z, "gold", { k: 0.1, ...METAL });
    // runners that curl over at the front, on turned struts
    loft(p, [[s * 1.55, 0.3, 4.1, 0.13], [s * 1.55, 0.16, 3.2, 0.15], [s * 1.55, 0.14, -2.2, 0.15], [s * 1.55, 0.44, -3.8, 0.15], [s * 1.55, 1.36, -4.7, 0.14], [s * 1.55, 2.2, -4.6, 0.12], [s * 1.55, 2.36, -4.08, 0.1], [s * 1.55, 2.02, -3.92, 0.08]], "gold", { per: 5, radial: 7, ...METAL });
    for (const [z, top] of [[-1.9, 1.5], [0.4, 1.3], [2.5, 1.5]]) loft(p, [[s * 1.55, 0.16, z - 0.28, 0.1], [s * 1.52, 0.7, z, 0.08], [s * 1.6, top, z + 0.24, 0.12]], "gold", { per: 3, radial: 6, ...METAL });
    lantern(p, s * 1.72, 4.12, -3.32, 0.62, { c: "gold" });
  }
  for (const z of [-1.9, 0.4, 2.5]) rbox(p, 0, 0.6, z, 3.1, 0.14, 0.2, "gold", { b: 0.03, ...METAL });
  // floor, dash and back, curved like the sides
  rbox(p, 0, 1.2, 0, 3.3, 0.24, 5.2, "deep-red", { b: 0.04 });
  const sheet = (line, t) => [...line.map(([z, y]) => [z, y]), ...[...line].reverse().map(([z, y]) => [z + t, y + 0.06])].map((q) => q.map((v) => Math.round(v * 100) / 100));
  cutSide(p, sheet(smooth([[-1.6, 1.26], [-2.5, 1.6], [-3.2, 2.5], [-3.5, 3.4], [-3.7, 3.8]], 3), 0.24).reverse(), 3.3, 0, 0, 0, "candy-red");
  cutSide(p, sheet(smooth([[2.1, 1.22], [2.9, 1.7], [3.15, 3.0], [3.2, 4.3], [3.05, 4.85]], 3), 0.24), 3.3, 0, 0, 0, "candy-red");
  loft(p, [[-1.7, 4.95, 3.2, 0.17], [0, 5.12, 3.2, 0.17], [1.7, 4.95, 3.2, 0.17]], "gold", { per: 3, radial: 6, ...METAL });
  // buttoned seat
  rbox(p, 0, 1.42, 0.35, 3.1, 0.9, 1.5, "wood-dark", { b: 0.05 });
  for (const x of [-1, 0, 1]) {
    rbox(p, x, 2.3, 0.3, 1.0, 0.4, 1.5, "fir", { b: 0.16 });
    rbox(p, x, 2.6, 1.08, 1.0, 1.5, 0.42, "fir", { b: 0.16, pitch: 0.12 });
    shape(p, "bead", x, 3.35, 0.95, "gold", { k: 0.09, ...METAL });
  }
  // the sack, full to bursting
  shape(p, "sack", 0, 1.4, 2.12, "deer", { k: [1.42, 3.5, 0.92] });
  shape(p, "ring", 0, 4.26, 2.12, "candy-red", { k: [0.8, 0.8, 0.54] });
  gift(p, -0.62, 4.6, 2.05, 0.95, GIFTS[1], { yaw: 0.3 });
  gift(p, 0.68, 4.6, 2.2, 0.85, GIFTS[2], { yaw: -0.4 });
  teddy(p, 0.02, 4.86, 1.95, 0.72, { yaw: Math.PI });
  for (const half of [0, 1]) shape(p, `cane:1.6:0.12:0.34:${half}`, 0.5, 4.5, 2.6, half ? "candy-white" : "candy-red", { yaw: 0.6, roll: -0.2 });
  // a wreath on the tailboard
  place(p, wreath({ bow: "gold" }), 0, 3.3, 3.62, 0.95);
  return p.items;
}

/** Santa, facing -z: a minifig with a proper beard, belly and fur. Pose him with SANTA_POSE. */
export const SANTA_POSE = { leftLeg: [1.42, 0, 0], rightLeg: [1.42, 0, 0], leftArm: [1.05, 0, 0.12], rightArm: [1.05, 0, -0.12] };

export function santa() {
  const p = new Parts();
  minifig(p, { torso: "bright-red", legs: "bright-red", hairStyle: "bald", belt: null, face: "smile" });
  for (const i of p.items) if (i.c === "bright-red") i.c = "candy-red";
  p.items = p.items.filter((i) => !(i.part === "head" && i.y < 4.2 && i.c === "black") && !bareHand(i)); // the beard covers the mouth
  const torso = { part: "torso" };
  shape(p, "ball", 0, 2.6, -0.3, "candy-red", { k: [1.0, 0.82, 0.72], ...torso });
  rbox(p, 0, 2.2, -0.24, 2.12, 0.34, 1.46, "coal", { b: 0.1, ...torso });
  frame(p, 0.62, 0.5, 0.12, 0.12, 0, 2.12, -1.02, "gold", { ...torso, ...METAL });
  rbox(p, 0, 1.76, -0.08, 2.3, 0.34, 1.36, "snow", { b: 0.12, ...torso, ...SNOW });
  rbox(p, 0, 2.5, -0.96, 0.3, 0.9, 0.16, "snow", { b: 0.05, ...torso, ...SNOW });
  shape(p, "ring", 0, 3.6, 0, "snow", { k: [0.98, 1.3, 0.76], ...torso, ...SNOW });
  for (const [s, part] of [[-1, "leftArm"], [1, "rightArm"]]) {
    shape(p, "ring", s * 1.4, 2.16, 0, "snow", { k: [0.36, 1.1, 0.36], part, ...SNOW });
    shape(p, "ball", s * 1.4, 1.84, -0.03, "fir", { k: [0.42, 0.4, 0.44], part });
  }
  for (const [s, part] of [[-0.5, "leftLeg"], [0.5, "rightLeg"]]) {
    rbox(p, s, 0, -0.08, 1.06, 0.72, 1.24, "coal", { b: 0.1, part });
    rbox(p, s, 0.66, -0.02, 1.08, 0.2, 1.14, "snow", { b: 0.07, part, ...SNOW });
  }
  // beard in overlapping curls, moustache, brows, cheeks and spectacles
  const head = { part: "head" };
  const fur = { ...head, ...SNOW };
  for (const [x, y, z, r] of [[0, 3.62, -0.98, 0.5], [-0.5, 3.8, -0.8, 0.42], [0.5, 3.8, -0.8, 0.42], [-0.86, 4.16, -0.46, 0.34], [0.86, 4.16, -0.46, 0.34], [-0.24, 3.28, -1.0, 0.36], [0.24, 3.28, -1.0, 0.36], [0, 3.0, -1.0, 0.27]]) shape(p, "ball", x, y, z, "snow", { k: r, ...fur });
  for (const s of [-1, 1]) {
    loft(p, [[s * 0.04, 4.2, -1.16, 0.1], [s * 0.34, 4.18, -1.14, 0.13], [s * 0.66, 4.06, -0.92, 0.04]], "snow", { per: 3, radial: 6, ...fur });
    loft(p, [[s * 0.14, 4.68, -1.02, 0.05], [s * 0.34, 4.74, -0.98, 0.07], [s * 0.54, 4.64, -0.88, 0.04]], "snow", { per: 2, radial: 5, ...fur });
    shape(p, "bead", s * 0.52, 4.28, -0.88, "pink", { k: [0.15, 0.11, 0.07], ...head });
    shape(p, "ring", s * 0.3, 4.44, -1.06, "gold", { k: [0.2, 0.26, 0.2], pitch: Math.PI / 2, ...head, ...METAL });
  }
  shape(p, "bead", 0, 4.3, -1.12, "pink", { k: 0.14, ...head });
  tuckedHair(p, "snow", "short");
  santaHat(p);
  return p.items;
}

/** The traces from Santa's hands through the team to the leader. */
export function reins(pairs = 3) {
  const p = new Parts();
  const front = -8 - pairs * 5;
  for (const s of [-1, 1]) {
    loft(p, [[s * 1.4, 4.3, -1.1, 0.06], [s * 1.1, 3.7, -3.4, 0.06], [s * 0.85, 2.7, -6, 0.06], [s * 0.8, 2.75, -11, 0.06], [s * 0.8, 2.75, -16, 0.06], [s * 0.6, 2.9, front + 0.4, 0.06]], "deer-dark", { per: 4, radial: 5 });
    for (let k = 0; k < pairs; k++) for (const dz of [0.9, -0.7]) shape(p, "bead", s * 0.82, 2.74, -8 - k * 5 + dz, "gold", { k: 0.14, ...METAL });
  }
  for (let k = 0; k < pairs; k++) loft(p, [[-1.9, 2.5, -7 - k * 5, 0.09], [0, 2.66, -7 - k * 5, 0.09], [1.9, 2.5, -7 - k * 5, 0.09]], "wood-dark", { per: 2, radial: 5 });
  return p.items;
}

/** One reindeer at a gallop, facing local -z. `lead` gets the red nose. */
export function reindeerParts(lead = false) {
  const p = new Parts();
  const coat = "deer";
  const S = { side: [1, 0, 0] };
  loft(p, [[0, 2.5, 1.66, 0.24, 0.28], [0, 2.5, 1.2, 0.56, 0.6], [0, 2.38, 0.4, 0.55, 0.6], [0, 2.36, -0.4, 0.57, 0.66], [0, 2.5, -1.05, 0.5, 0.62], [0, 2.66, -1.4, 0.32, 0.42]], coat, { ...S, per: 3, radial: 10 });
  loft(p, [[0, 1.98, 0.9, 0.3, 0.16], [0, 1.86, 0, 0.36, 0.16], [0, 1.98, -0.8, 0.32, 0.2]], "deer-light", { ...S, per: 3, radial: 8 });
  loft(p, [[0, 2.66, -1.05, 0.4, 0.5], [0, 3.16, -1.42, 0.3, 0.38], [0, 3.66, -1.62, 0.26, 0.3]], coat, { ...S, per: 3, radial: 9 });
  for (const [y, z, r] of [[2.5, -1.56, 0.3], [2.86, -1.7, 0.27], [3.18, -1.78, 0.22]]) shape(p, "bead", 0, y, z, "deer-light", { k: [r, r * 1.1, r * 0.8] });
  loft(p, [[0, 3.96, -1.44, 0.24, 0.27], [0, 3.98, -1.78, 0.32, 0.33], [0, 3.8, -2.2, 0.23, 0.24], [0, 3.68, -2.5, 0.2, 0.18]], coat, { ...S, per: 3, radial: 9 });
  shape(p, "bead", 0, 3.62, -2.46, "deer-light", { k: [0.21, 0.17, 0.25] });
  shape(p, "ball", 0, 3.78, -2.72, lead ? "candy-red" : "coal", { k: lead ? 0.25 : 0.14, ...(lead ? GLOW : {}) });
  for (const s of [-1, 1]) {
    shape(p, "bead", s * 0.27, 4.08, -1.98, "coal", { k: [0.06, 0.09, 0.08] });
    shape(p, "pebble", s * 0.31, 4.12, -2.02, "icing", { k: 0.025 });
    loft(p, [[s * 0.22, 4.16, -1.5, 0.08, 0.05], [s * 0.56, 4.26, -1.44, 0.13, 0.05], [s * 0.82, 4.2, -1.42, 0.02, 0.02]], coat, { side: [0, 0, 1], per: 3, radial: 6 });
    // antlers: a swept beam with four tines
    loft(p, [[s * 0.14, 4.2, -1.66, 0.09], [s * 0.42, 4.7, -1.4, 0.085], [s * 0.86, 5.1, -1.24, 0.075], [s * 1.04, 5.6, -1.4, 0.06], [s * 0.94, 6.0, -1.7, 0.025]], "antler", { per: 4, radial: 6 });
    for (const [a, b] of [[[0.3, 4.48, -1.5], [0.34, 4.84, -1.96]], [[0.78, 5.02, -1.26], [1.24, 5.2, -1.12]], [[0.98, 5.36, -1.28], [1.42, 5.66, -1.3]], [[1.0, 5.72, -1.5], [0.72, 6.06, -1.44]]]) loft(p, [[s * a[0], a[1], a[2], 0.06], [s * b[0], b[1], b[2], 0.02]], "antler", { per: 1, radial: 5 });
    // legs: front pair reaching, back pair pushing off
    const front = s < 0 ? [[2.35, 1.0], [1.72, 1.6], [1.36, 2.16], [0.94, 2.42]] : [[2.35, 0.95], [1.66, 1.36], [1.44, 1.94], [1.86, 2.3]];
    const hind = s < 0 ? [[2.4, 1.15], [1.7, 1.3], [1.32, 1.98], [0.78, 2.3]] : [[2.4, 1.15], [1.76, 1.52], [1.52, 2.24], [1.02, 2.74]];
    for (const [leg, dir] of [[front, -1], [hind, 1]]) {
      loft(p, leg.map(([y, z], i) => [s * (0.28 + i * 0.03), y, dir * z, [0.26, 0.17, 0.105, 0.1][i] * (dir > 0 && i < 2 ? 1.2 : 1)]), coat, { per: 3, radial: 7 });
      const [[y1, z1], [y2, z2]] = leg.slice(-2);
      const l = Math.hypot(y2 - y1, z2 - z1);
      const end = (d) => [s * 0.37, y2 + ((y2 - y1) / l) * d, dir * (z2 + ((z2 - z1) / l) * d)];
      loft(p, [[...end(-0.05), 0.1], [...end(0.22), 0.13]], "coal", { per: 1, radial: 7, flat: true });
      shape(p, "bead", ...end(-0.12), "deer-light", { k: 0.13 });
    }
  }
  shape(p, "bead", 0, 2.86, 1.72, "icing", { k: [0.16, 0.26, 0.18], pitch: 0.6 });
  // harness: girth, blanket, collar with bells
  strap(p, 0.05, 0.57, 0.64, 0.05, 1.15, "gold", { y: 2.37, from: -0.05, to: Math.PI + 0.05, n: 10 });
  strap(p, 0.05, 0.58, 0.66, 0.07, 0.95, "candy-red", { y: 2.37, from: 0, to: Math.PI, n: 10 });
  strap(p, 0.05, 0.57, 0.66, 0.06, 0.2, "deep-red", { y: 2.36, from: 0, to: TAU, n: 14 });
  shape(p, "ring", 0, 2.92, -1.3, "candy-red", { k: [0.5, 0.9, 0.58], pitch: -0.72 });
  for (let i = 0; i < 5; i++) {
    const a = -0.9 + i * 0.45;
    shape(p, "bead", Math.sin(a) * 0.54, 2.46 + (1 - Math.cos(a)) * 0.5, -1.78 + (1 - Math.cos(a)) * 0.46, "gold", { k: 0.12, ...METAL });
  }
  return p.items;
}

/** Harness positions ahead of the sleigh: Rudolph, then pairs. */
export function reindeerTeam(pairs = 3) {
  const team = [{ x: 0, z: -8 - pairs * 5, lead: true }];
  for (let k = 0; k < pairs; k++) for (const x of [-1.7, 1.7]) team.push({ x, z: -8 - k * 5, lead: false });
  return team;
}

/* ------------------------------------------------------ snow and garlands */

/** Snow lying along a roof edge (along local x, one stud long): stretch it to length. */
export function snowLip() {
  const p = new Parts();
  cut(p, [[-0.62, 0], [0.62, 0], [0.7, 0.16], [0.6, 0.42], [0.3, 0.58], [-0.2, 0.6], [-0.56, 0.46], [-0.7, 0.2]], 1, 0, 0, 0, "snow", { crease: 0.9, yaw: Math.PI / 2, ...SNOW });
  return p.items;
}

/** Snow hanging over an edge, about two studs wide, with an icicle or two. */
export function snowDrip(icicles) {
  const p = new Parts();
  for (const [x, k, h] of [[-0.62, 0.5, 0.6], [0, 0.62, 1.0], [0.66, 0.46, 0.7]]) shape(p, "drip", x, 0.16, 0, "snow", { k: [k, h, 0.42], ...SNOW });
  if (icicles) for (const [x, h] of [[-0.95, 0.9], [-0.3, 1.35], [0.34, 1.1], [0.98, 0.7]]) shape(p, "icicle", x, 0.02, 0.1, "frost", { k: [0.11, h, 0.11] });
  return p.items;
}

/** The fir garland between two lamp posts, `span` long, hung from y = 0 with a bow at each end and berries along it. */
export function streetGarland(span, sag, low) {
  const p = new Parts();
  const n = 9;
  const y = (t) => -4 * sag * t * (1 - t);
  firRope(p, Array.from({ length: n + 1 }, (_, i) => [(i / n - 0.5) * span, y(i / n), 0]), "fir", { r: 0.26, step: low ? 2.6 : 0.95, per: 3 });
  for (const s of [-1, 1]) shape(p, "bow-s", s * (span / 2 - 0.2), 0.05, 0, "candy-red", { k: [0.95, 0.95, 1.8] });
  if (!low) for (let i = 1; i < 12; i++) shape(p, "pebble", (i / 12 - 0.5) * span, y(i / 12) - 0.2, i % 2 ? 0.26 : -0.26, i % 3 ? "bauble-red" : "gold", { k: 0.17 });
  return p.items;
}
