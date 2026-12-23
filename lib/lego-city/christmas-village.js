/**
 * The Christmas village: where every decoration goes, on top of a compiled
 * Pilleland without touching it. Pure JS, no renderer imports. The models
 * themselves are in `christmas-models.js`.
 *
 * The street behind Mendoza Square closes to traffic and becomes the market,
 * with the giant tree in the middle; the carousel takes North Park, the ice
 * rink takes Pond Park, and the train circles the town outside the ring road.
 */
import { createRng, GROUND, ROAD_TOP } from "./layout.js";
import { Parts } from "./parts.js";
import { bench } from "./builders.js";
import { buildLoop, makePath, planLoops, samplePath } from "./traffic.js";
import {
  bareHand,
  bough,
  candyCane,
  CAROUSEL,
  carouselBase,
  drum,
  duck,
  fenceBay,
  FIRS,
  gift,
  GIFTS,
  iceMarks,
  lampPost,
  nutcracker,
  onFace,
  ORNAMENTS,
  pine,
  PINES,
  place,
  rinkGate,
  rinkPanel,
  sleeper,
  snowDrip,
  snowLip,
  snowman,
  SNOWMEN,
  STALL,
  stall,
  streetGarland,
  teddy,
  tierRadius,
  TRAIN,
  TREE,
  treeCore,
  treeStar,
  winterWear,
  wreath,
} from "./christmas-models.js";

const G = GROUND;
const TAU = Math.PI * 2;

const BULB_COLORS = ["#ff3b30", "#ffd23f", "#35d05a", "#3aa0ff", "#ff7ad9"];
const WARM = "#ffcf7a";

/** Lots whose own props make room for a village attraction while the mode is on. */
const CAROUSEL_LOT = "north-park";
const RINK_LOT = "east-park";
const MARKET_ROAD = 3;

/* --------------------------------------------------------------- helpers */

/**
 * Everything the builders below add to. All of it shares one local frame:
 *  - `p`     plain bricks for the city's own instanced pipeline, and all colliders
 *  - `f`     one-off detail, merged into a few meshes by area
 *  - `sketch` simple stand-ins that only the opening plan draws
 *  - `stand` puts a copy of a whole model somewhere; copies share one draw call.
 *    `near` models are too small to see from across town
 */
class Village {
  constructor(low) {
    this.low = low;
    this.p = new Parts();
    this.f = new Parts();
    this.sketch = new Parts();
    this.models = new Map();
    this.out = { bulbs: [], wires: [], glows: [], pools: [], lamps: [], star: null };
  }

  /** Runs `build` with (x, z) as the origin, turned by quarter turns. */
  at(x, z, rot, build) {
    const all = [this.p, this.f, this.sketch];
    for (const parts of all) parts.push(x, z, rot);
    build();
    for (const parts of all) parts.pop();
  }

  stand(name, make, x, y, z, { yaw = 0, shadow = true, near = false, ...rest } = {}) {
    let model = this.models.get(name);
    if (!model) {
      model = { name, items: make(), places: [], shadow, near };
      this.models.set(name, model);
    }
    const [wx, wz] = this.p.world(x, z);
    model.places.push({ x: wx, y, z: wz, yaw: yaw - (this.p.frame.rot * Math.PI) / 2, ...rest });
  }

  point(x, y, z) {
    const [wx, wz] = this.p.world(x, z);
    return { x: wx, y, z: wz };
  }
}

/** Items of a model made by a function that draws into a part list. */
const drawn = (draw, ...args) => () => {
  const p = new Parts();
  draw(p, 0, 0, 0, 1, ...args);
  return p.items;
};

/** A box turned by any angle: local +z points along `angle` (0 = east, a quarter turn = south). */
function radialBox(p, x, y, z, w, h, d, angle, c) {
  const item = p.box(x, y, z, w, h, d, c);
  item.w = w;
  item.d = d;
  item.rot = { yaw: Math.PI / 2 - angle - (p.frame.rot * Math.PI) / 2, pitch: 0, roll: 0 };
  return item;
}

/** Approximates a round obstacle with three boxes (the walker only knows AABBs). */
function roundBlocker(p, x, z, r) {
  p.blocker(x, z, r * 2, r * 0.8);
  p.blocker(x, z, r * 0.8, r * 2);
  p.blocker(x, z, r * 1.45, r * 1.45);
}

/** Bulbs hanging on a wire between two points. */
function garland(out, a, b, { sag = 1.6, step = 1.7, colors = BULB_COLORS, size = 0.5, drop = 0.25 } = {}) {
  const len = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
  const at = (t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t - 4 * sag * t * (1 - t), z: a.z + (b.z - a.z) * t });
  const segments = Math.max(4, Math.round(len / 4));
  for (let i = 0; i < segments; i++) out.wires.push(at(i / segments), at((i + 1) / segments));
  const n = Math.max(1, Math.round(len / step));
  for (let i = 0; i < n; i++) {
    const pt = at((i + 0.5) / n);
    out.bulbs.push({ x: pt.x, y: pt.y - drop, z: pt.z, color: colors[i % colors.length], size });
  }
}

function standPine(v, x, z, size, y, rng, { solid = false } = {}) {
  const kind = rng.int(0, PINES.length - 1);
  v.stand(`pine-${kind}`, () => pine(PINES[kind]), x, y, z, { k: size, yaw: rng.range(0, TAU) });
  if (solid) v.p.blocker(x, z, 1.4 * size, 1.4 * size);
  for (const [dy, r, h] of [[2, 3.6, 4], [4.7, 2.7, 4], [7.4, 1.8, 4]]) v.sketch.cone(x, y + dy * size, z, r * size, h * size, "white", { seg: 6 });
}

function standCane(v, x, z, { y = G, height, r, dir }) {
  v.stand(`cane-${height}`, () => candyCane(height, r), x, y, z, { yaw: dir > 0 ? 0 : Math.PI, shadow: !v.low });
  v.p.blocker(x, z, r * 2, r * 2);
  v.sketch.cyl(x, y, z, r, height, "white", { seg: 6 });
}

/* ------------------------------------------------------------------ tree */

function buildTree(v, rng) {
  const { p, out, low, sketch } = v;
  const y0 = ROAD_TOP;
  v.stand("tree-core", treeCore, 0, y0, 0);
  const ornaments = Object.keys(ORNAMENTS);
  for (let k = 0; k < TREE.tiers; k++) {
    const r = tierRadius(k);
    const y = TREE.base + k * TREE.step;
    sketch.cone(0, y - 1, 0, r, TREE.step * 1.9, "white", { seg: 14 });
    // rings of drooping boughs, each shorter and higher than the one below it
    const rings = low ? 3 : k < 6 ? 4 : 5;
    for (let j = 0; j < rings; j++) {
      const rr = Math.max(0.9, r * (1 - (0.4 / rings) * j));
      const n = Math.max(6, Math.round((TAU * rr) / (low ? 2.4 : 2)));
      const len = Math.min(4.4, rr * 0.88);
      for (let i = 0; i < n; i++) {
        const a = ((i + (j % 2) * 0.5) / n) * TAU + k * 0.4 + rng.range(-0.06, 0.06);
        const place = {
          yaw: Math.PI / 2 - a,
          pitch: 0.24 + rng.range(-0.08, 0.08),
          roll: rng.range(-0.18, 0.18),
          k: [Math.min(3.4, 1.1 + len * 0.52) * rng.range(0.9, 1.1), Math.max(1.6, len * 0.85), len * rng.range(0.92, 1.1)],
        };
        const from = rr - len;
        const by = y + 1.1 + (j * (TREE.step - 0.2)) / rings + rng.range(-0.15, 0.15);
        const at = [Math.cos(a) * from, by, Math.sin(a) * from];
        const c = rng.pick([1, 1, 0, 2]);
        v.stand(`bough-${c}`, () => bough(FIRS[c]), ...at, { ...place, shadow: !low });
        if (rng.chance(0.42)) v.stand("bough-snow", () => bough(null, true), ...at, { ...place, shadow: false });
      }
    }
    // ornaments from the tips of the lowest ring
    const m = Math.max(3, Math.round(r * (low ? 0.8 : 1.35)));
    for (let i = 0; i < m; i++) {
      const a = (i / m) * TAU + k * 0.9;
      const name = ornaments[(i * 5 + k * 2) % ornaments.length];
      const reach = r - 0.75;
      v.stand(`ornament-${name}`, ORNAMENTS[name], Math.cos(a) * reach, y - Math.min(4.4, r * 0.86) * 0.3 + 0.25, Math.sin(a) * reach, { yaw: Math.PI / 2 - a, k: k > 7 ? 0.75 : 1.05 });
    }
  }
  const sy = TREE.base + TREE.tiers * TREE.step + 2.4;
  v.stand("tree-star", treeStar, 0, sy, 0);
  const [wx, wz] = p.world(0, 0);
  out.star = { x: wx, y: sy, z: wz };
  for (const [y, size, c] of [[14, 40, "#ffb45c"], [28, 32, "#ffcf7a"], [41, 22, "#ffe0a0"]]) out.glows.push({ x: wx, y, z: wz, color: c, size });
  for (const [x, z] of [[-9, -5], [9, -5], [0, 9]]) out.lamps.push({ x: wx + x, y: 9, z: wz + z });

  // strings of bulbs spiralling up to the star
  const turns = 11;
  const topY = sy - 3.4;
  let a = 0;
  while (a < turns * TAU) {
    const t = a / (turns * TAU);
    const y = TREE.base + 0.6 + t * (topY - TREE.base - 0.6);
    const r = tierRadius((y - TREE.base) / TREE.step) + 0.35;
    out.bulbs.push({ x: wx + Math.cos(a) * r, y, z: wz + Math.sin(a) * r, color: BULB_COLORS[out.bulbs.length % BULB_COLORS.length], size: 0.74 });
    a += (low ? 1.9 : 1.2) / Math.max(0.8, r);
  }

  // presents piled around the trunk, with a few toys that would not fit in a box
  const toys = { 3: ["teddy", drawn(teddy), 1.5], 8: ["drum", drawn(drum), 1.7], 13: ["teddy", drawn(teddy), 1.3] };
  for (let i = 0; i < 18; i++) {
    const ga = (i / 18) * TAU + rng.range(-0.1, 0.1);
    const r = i % 2 ? 3.6 : 5.2;
    const spin = Math.PI / 2 - ga + rng.range(-0.4, 0.4);
    if (toys[i]) v.stand(toys[i][0], toys[i][1], Math.cos(ga) * r, y0, Math.sin(ga) * r, { yaw: Math.PI / 2 - ga, k: toys[i][2], near: true });
    else {
      const g = i % GIFTS.length;
      v.stand(`gift-${g}`, drawn(gift, GIFTS[g]), Math.cos(ga) * r, y0, Math.sin(ga) * r, { yaw: spin, k: rng.range(1.4, 2.3), near: true });
    }
  }
  // two nutcrackers keep watch up and down the street
  for (const s of [-1, 1]) v.stand("nutcracker", drawn(nutcracker), s * 6, y0, 1.3, { yaw: (s * Math.PI) / 2, k: 0.72, near: true });

  // low fence
  const posts = 26;
  const chord = 2 * TREE.fence * Math.tan(Math.PI / posts);
  for (let i = 0; i < posts; i++) {
    const fa = ((i + 0.5) / posts) * TAU;
    v.stand("fence", () => fenceBay(chord), Math.cos(fa) * TREE.fence, y0, Math.sin(fa) * TREE.fence, { yaw: Math.PI / 2 - fa });
  }
  sketch.cyl(0, y0, 0, TREE.fence, 2, "white", { seg: 26 });
  roundBlocker(p, 0, 0, TREE.fence);
}

/* ---------------------------------------------------------------- market */

/** One market stall. Local +z is the counter side. */
function buildStall(v, index, rng) {
  const { p, f, out } = v;
  const y = ROAD_TOP;
  const { w, d } = STALL;
  const from = f.items.length;
  stall(f, index, rng);
  for (let i = from; i < f.items.length; i++) f.items[i].y += y;
  v.sketch.box(0, y, 0, w, 6, d, "white");
  v.sketch.wedge(0, y + 6, 0.4, w + 0.8, 1.8, 5, "s", "white");
  p.blocker(0, 0, w + 0.4, d);
  for (const s of [-1, 1]) out.glows.push({ ...v.point(s * (w / 2 - 0.2), y + 4.4, 2.3), color: WARM, size: 3.4 });
  out.glows.push({ ...v.point(0, y + 5.2, 1.2), color: WARM, size: 6 });
  const front = v.point(0, 0, 3);
  out.pools.push({ x: front.x, z: front.z, color: WARM, size: 13 });
  out.lamps.push(v.point(0, y + 5.4, 1.4));
  // bulbs along the awning edge
  for (let i = 0; i < 9; i++) out.bulbs.push({ ...v.point(-(w + 0.7) / 2 + ((w + 0.7) / 8) * i, y + 5.98, 3.3), color: i % 2 ? "#fff0c9" : WARM, size: 0.36 });
}

function buildMarket(v, plan, rng) {
  plan.stalls.forEach((s, i) => v.at(s.x, s.z, s.rot, () => buildStall(v, i, rng)));
  // candy-cane masts and a zig-zag of lights overhead
  for (const run of plan.masts) {
    for (const m of run) standCane(v, m.x, m.z, { y: ROAD_TOP, height: 10.4, dir: m.dir, r: 0.32 });
    for (let i = 1; i < run.length; i++) {
      const [a, b] = [run[i - 1], run[i]];
      garland(v.out, { x: a.x, y: 10.6, z: a.z }, { x: b.x, y: 10.6, z: b.z }, { sag: 1.1, step: 1.5, colors: i % 2 ? BULB_COLORS : ["#fff0c9", WARM], size: 0.5 });
    }
  }
}

/* ----------------------------------------------------------------- rink */

export const RINK = { w: 23, d: 16 };

function buildRink(v, rng) {
  const { p, f, out } = v;
  const { w, d } = RINK;
  p.box(0, G, 0, w + 1.6, 0.35, d + 1.6, "white", { top: true });
  p.box(0, G + 0.35, 0, w, 0.12, d, "trans-clear", { m: "ice", top: true });
  const ice = G + 0.475;
  v.stand("ice-marks", () => iceMarks(w, d), 0, ice, 0, { shadow: false, near: true });
  // boards with a gap on the market side
  const gap = 5;
  const wall = (x, z, length, alongX) => {
    const n = Math.round(length / 3.1);
    const from = f.items.length;
    for (let i = 0; i < n; i++) {
      const t = -length / 2 + (length / n) * (i + 0.5);
      rinkPanel(f, alongX ? x + t : x, alongX ? z : z + t, length / n, alongX ? 0 : Math.PI / 2);
    }
    for (let i = from; i < f.items.length; i++) f.items[i].y += G + 0.3;
    p.blocker(x, z, alongX ? length : 0.6, alongX ? 0.6 : length);
    v.sketch.box(x, G, z, alongX ? length : 0.6, 2, alongX ? 0.6 : length, "white");
  };
  wall(0, -d / 2 - 0.4, w + 1.6, true);
  wall(-w / 2 - 0.4, 0, d, false);
  wall(w / 2 + 0.4, 0, d, false);
  const side = (w + 1.6 - gap) / 2;
  for (const s of [-1, 1]) wall(s * (gap / 2 + side / 2), d / 2 + 0.4, side, true);
  v.stand("rink-gate", () => rinkGate(gap), 0, G + 0.3, d / 2 + 0.4);
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    out.bulbs.push({ ...v.point((t - 0.5) * (gap + 0.4), G + 5.62 + 4.4 * t * (1 - t), d / 2 + 0.82), color: BULB_COLORS[i % BULB_COLORS.length], size: 0.42 });
  }
  // corner lamps carry the lights over the ice
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => [sx * (w / 2 + 0.5), sz * (d / 2 + 0.5)]);
  for (const [x, z] of corners) {
    v.stand("lamp-post", () => lampPost(9.4), x, G, z);
    const at = v.point(x, G + 10, z);
    out.glows.push({ ...at, color: WARM, size: 8 });
    out.pools.push({ x: at.x, z: at.z, color: "#bcd8ff", size: 20 });
    out.lamps.push({ ...at, y: G + 9.4 });
  }
  const at = ([x, z]) => v.point(x, G + 9.3, z);
  for (let i = 0; i < 4; i++) garland(out, at(corners[i]), at(corners[(i + 1) % 4]), { sag: 1.8, step: 1.3 });
  garland(out, at(corners[0]), at(corners[2]), { sag: 1.2, step: 1.5, colors: ["#e8f4ff", "#9fd0ff"] });
  garland(out, at(corners[1]), at(corners[3]), { sag: 1.2, step: 1.5, colors: ["#e8f4ff", "#9fd0ff"] });
  // the park's three ducks wait beside the frozen pond, wrapped up
  for (const [x, z, k, yaw, scarf] of [[-6, 10.8, 1.1, 0.3, "candy-red"], [-4.6, 11.4, 0.85, -0.5, "bright-green"], [-7.6, 11.5, 0.85, 0.9, "dark-azure"]]) duck(f, x, G, z, k, { yaw, scarf });
  for (const x of [-4.5, 5.5]) bench(p, x, 11.4, 0);
  for (const [x, z] of [[-11, -11.2], [0.5, -11.3], [11, -11.2], [11.5, 11.2]]) standPine(v, x, z, rng.range(0.66, 0.86), G, rng, { solid: true });
}

/* ------------------------------------------------------------- carousel */

function buildCarousel(v, rng) {
  const { p, out } = v;
  const r = CAROUSEL.radius;
  v.stand("carousel-base", carouselBase, 0, G, 0);
  roundBlocker(p, 0, 0, r + 0.6);
  v.sketch.cyl(0, G, 0, r + 1, 1, "white", { seg: 24 });
  v.sketch.cone(0, G + 9.8, 0, r + 0.9, 6, "white", { seg: 16 });
  const at = v.point(0, 0, 0);
  out.pools.push({ x: at.x, z: at.z, color: WARM, size: 34 });
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    standPine(v, sx * 11.2, sz * 11.2, rng.range(0.74, 0.95), G, rng, { solid: true });
    out.lamps.push(v.point(sx * 7.6, G + 8.6, sz * 7.6));
  }
  for (const [x, z, rot] of [[0, 12, 2], [-12, 0, 1], [12, 0, 3]]) bench(p, x, z, rot);
}

/* ---------------------------------------------------------------- track */

/** Closed rounded-rectangle track outside the ring road. */
function trainPath(layout) {
  const e = layout.half + TRAIN.offset;
  const c = e - TRAIN.corner;
  const pts = [];
  for (let q = 0; q < 4; q++) {
    const start = (q * Math.PI) / 2;
    const cx = c * (q === 0 || q === 3 ? 1 : -1);
    const cz = c * (q < 2 ? 1 : -1);
    for (let k = 0; k <= 10; k++) {
      const a = start + ((k / 10) * Math.PI) / 2;
      pts.push({ x: cx + Math.cos(a) * TRAIN.corner, z: cz + Math.sin(a) * TRAIN.corner });
    }
  }
  return makePath(pts);
}

function buildTrack(v, path) {
  const { p } = v;
  const n = path.pts.length;
  for (let i = 0; i < n; i++) {
    const a = path.pts[i];
    const b = path.pts[(i + 1) % n];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const ang = Math.atan2(b.z - a.z, b.x - a.x);
    const mx = (a.x + b.x) / 2;
    const mz = (a.z + b.z) / 2;
    radialBox(p, mx, 0, mz, 5.6, 0.25, len + 0.6, ang, "light-bluish-gray");
    for (const off of [-1.6, 1.6]) radialBox(p, mx - Math.sin(ang) * off, 0.47, mz + Math.cos(ang) * off, 0.3, 0.18, len + 0.2, ang, "chrome-silver");
  }
  const gap = path.length / Math.round(path.length / 2.6);
  for (let s = 0; s < path.length - gap / 2; s += gap) {
    const at = samplePath(path, s);
    v.stand("sleeper", () => sleeper(v.low), at.x, 0, at.z, { yaw: Math.PI / 2 - Math.atan2(at.hz, at.hx), shadow: false });
  }
}

/* ---------------------------------------------------------------- paths */

/** Catmull-Rom through [x, y, z] points; `u` 0..1. */
export function sampleCurve(points, u, closed = false) {
  const n = points.length;
  const spans = closed ? n : n - 1;
  const t = closed ? (((u % 1) + 1) % 1) * spans : Math.min(1, Math.max(0, u)) * spans;
  const i = Math.min(spans - 1, Math.floor(t));
  const f = t - i;
  const at = (k) => (closed ? points[(k + n) % n] : points[Math.min(n - 1, Math.max(0, k))]);
  const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
  return [0, 1, 2].map(
    (k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f),
  );
}

/** The sleigh's usual beat: a wide ring over the foothills. */
export const SLEIGH_RING = Array.from({ length: 16 }, (_, i) => {
  const a = -(i / 16) * TAU;
  return [Math.cos(a) * 226, 124 + Math.sin(a * 3) * 8, Math.sin(a) * 226];
});

/** "Ride with Santa": in over the avenue, back along the market, round the tree and out over the peaks. */
export const SLEIGH_TOUR = [
  [205, 92, 150],
  [140, 66, 56],
  [70, 50, 24],
  [0, 47, 18],
  [-66, 46, 18],
  [-116, 46, -2],
  [-104, 42, -34],
  [-58, 38, -38],
  [-6, 44, -52],
  [46, 46, -44],
  [96, 58, -66],
  [120, 82, -128],
  [70, 104, -200],
  [-60, 118, -222],
  [-172, 126, -160],
  [-218, 122, -20],
  [-196, 112, 124],
  [-90, 102, 210],
  [70, 98, 218],
];

/** Opening flyover once the plan has filled in: [camera, look-at] keyframes, ending on the turntable view. */
export const FLYOVER = [
  { pos: [0, 430, 6], look: [0, 0, 0] },
  { pos: [110, 240, 70], look: [4, 4, -10] },
  { pos: [142, 84, -6], look: [30, 10, -26] },
  { pos: [94, 26, -24], look: [20, 13, -25] },
  { pos: [47, 20, -23], look: [0, 21, -25] },
  { pos: [28, 30, 6], look: [0, 26, -24] },
  { pos: [34, 52, 82], look: [0, 24, -16] },
  { pos: [128, 108, 190], look: [0, 14, -8] },
  { pos: [250, 195, 315], look: [0, 6, 0] },
];

/* -------------------------------------------------------------- the plan */

/** Where everything goes, in world studs, derived from the layout. */
export function planChristmas(city) {
  const { layout } = city;
  const z = layout.roadCoord(MARKET_ROAD);
  const half = layout.road / 2;
  const centre = city.lots.find((l) => l.id === "plaza").rect.cx;
  const lot = (id) => city.lots.find((l) => l.id === id).rect;
  const rink = lot(RINK_LOT);
  const carousel = lot(CAROUSEL_LOT);
  const row = half - 0.4 - STALL.d / 2; // backs against the kerb
  const stalls = [];
  const masts = [];
  for (const side of [-1, 1]) {
    const block = centre + side * layout.pitch;
    for (const dx of [-10, 0, 10]) for (const s of [-1, 1]) stalls.push({ x: block + dx, z: z + s * row, rot: s < 0 ? 0 : 2 });
    // zig-zag across the aisle between the stalls
    masts.push([-15, -5, 5, 15].map((dx, i) => ({ x: block + dx, z: z + (i % 2 ? 1 : -1) * (half - 2.2), dir: 1 })));
  }
  return {
    tree: { x: centre, z },
    market: { z, x0: centre - layout.pitch * 1.5 + half, x1: centre + layout.pitch * 1.5 - half, half },
    stalls,
    masts,
    rink: { x: rink.cx, z: rink.cz + 0.6 },
    carousel: { x: carousel.cx, z: carousel.cz },
    /** Pedestrian-only while the mode is on. */
    closed: { x0: centre - layout.pitch * 1.5 + half + 2, x1: centre + layout.pitch * 1.5 - half - 2, z0: z - half, z1: z + half },
    walk: { x: centre + layout.pitch * 1.5 - half - 1, z, yaw: Math.PI / 2, pitch: 0.16 },
    /** Strolling loops up and down the market aisle, clear of the stalls and the tree. */
    strolls: [-1, 1].map((side) => {
      const a = centre + side * (TREE.fence + 3);
      const b = centre + side * (layout.pitch * 1.5 - half - 9);
      const [x0, x1] = a < b ? [a, b] : [b, a];
      return [{ x: x0, z: z - 1.9 }, { x: x1, z: z - 1.9 }, { x: x1, z: z + 1.9 }, { x: x0, z: z + 1.9 }];
    }),
  };
}

/** True for city bricks that step aside for the village (the parks' own trees and the outskirts' woods). */
export function hiddenForChristmas(city) {
  const parks = [CAROUSEL_LOT, RINK_LOT].map((id) => city.lots.find((l) => l.id === id).rect);
  const { half } = city.layout;
  const inPark = (x, z) => parks.some((r) => Math.abs(x - r.cx) <= r.innerHalf + 1 && Math.abs(z - r.cz) <= r.innerHalf + 1);
  const woods = (x, z) => Math.max(Math.abs(x), Math.abs(z)) > half + 0.5 && Math.max(Math.abs(x), Math.abs(z)) < city.bounds + 8;
  return (item) => {
    if (item.g || item.y < 0.3) return false;
    if (inPark(item.x, item.z)) return true;
    // the hills are wide green cylinders; anything else out here is a tree
    return woods(item.x, item.z) && !(item.t === "cyl" && item.c !== "reddish-brown");
  };
}

/**
 * Everyone who stands about in the city's own bricks: their spot, which way
 * they face, their hair, and the bricks (hair, hats, bare hands) that winter
 * clothes go over.
 */
export function findPeople(city) {
  const parts = city.items.filter((i) => i.part);
  const cleared = hiddenForChristmas(city);
  return parts
    .filter((i) => i.part === "head" && i.t === "cyl" && i.r === 1 && i.h === 1.25 && !cleared(i))
    .map((head) => {
      const y = head.y - 3.7;
      const own = parts.filter((i) => Math.hypot(i.x - head.x, i.z - head.z) < 2.6 && Math.abs(i.y - head.y) < 4);
      const print = own.filter((i) => i.part === "head" && onFace(i));
      const covered = own.filter((i) => (i.part === "head" ? i.c !== head.c && !onFace(i) : bareHand({ part: i.part, y: i.y - y })));
      const mean = (k) => print.reduce((n, i) => n + i[k] - head[k], 0);
      return { x: head.x, y, z: head.z, yaw: Math.atan2(-mean("x"), -mean("z")), hair: covered.find((i) => i.r === 1.06)?.c ?? "reddish-brown", covered };
    });
}

export function christmasColliders(city, extra) {
  const { half } = city.layout;
  const kept = city.colliders.filter((c) => {
    if (c.lot === CAROUSEL_LOT || c.lot === RINK_LOT) return false;
    const trunk = !c.lot && c.w < 10 && c.d < 10 && Math.max(Math.abs(c.x), Math.abs(c.z)) > half;
    return !trunk;
  });
  return [...kept, ...extra];
}

/** Car loops that keep out of the pedestrian street: any car that used it gets another round. */
export function christmasLoops(city, plans, closed) {
  const crosses = (path) => {
    for (let s = 0; s < path.length; s += 1) {
      const p = samplePath(path, s);
      if (p.x > closed.x0 - 4 && p.x < closed.x1 + 4 && p.z > closed.z0 - 3 && p.z < closed.z1 + 3) return true;
    }
    return false;
  };
  const spare = planLoops(city.layout, 80, 2412).filter((l) => !crosses(l.path));
  return plans.map((plan) => {
    const path = buildLoop(plan);
    if (!crosses(path)) return { path, cruise: plan.cruise };
    return { path: spare.shift().path, cruise: plan.cruise };
  });
}

/* --------------------------------------------------- dressing the city */

/** Doors, found by their knob (see `door` in builders.js): [{ x, y, z, nx, nz }]. */
export function findDoors(city) {
  const doors = [];
  city.items.forEach((knob, i) => {
    if (knob.g || knob.t !== "box" || knob.c !== "pearl-gold" || knob.h !== 0.3 || Math.min(knob.w, knob.d) !== 0.2) return;
    const slab = city.items[i - 2];
    if (!slab || slab.t !== "box" || Math.min(slab.w, slab.d) !== 0.6) return;
    const alongX = slab.w > slab.d;
    const nx = alongX ? 0 : Math.sign(knob.x - slab.x);
    const nz = alongX ? Math.sign(knob.z - slab.z) : 0;
    doors.push({ x: slab.x, y: slab.y, z: slab.z, w: Math.max(slab.w, slab.d), h: slab.h, nx, nz });
  });
  return doors;
}

function hangWreath(v, door) {
  const k = Math.min(1.15, door.w * 0.34) * 0.98;
  const out = 0.36 + 0.3 * k;
  v.stand("wreath", wreath, door.x + door.nx * out, door.y + door.h * 0.66, door.z + door.nz * out, { yaw: Math.atan2(door.nx, door.nz), k, near: true });
}

/** Wide flat roofs with nothing built on top of them. */
function findRoofs(city) {
  const boxes = city.items.filter((i) => i.t === "box" && !i.g && i.y > 1 && Math.min(i.w, i.d) >= 5 && !i.c.startsWith("trans-"));
  return boxes.filter((b) => {
    const top = b.y + b.h;
    if (top < 5 || Math.max(Math.abs(b.x), Math.abs(b.z)) > city.layout.half) return false;
    let covered = 0;
    for (const o of boxes) {
      if (o === b || Math.abs(o.y - top) > 0.5) continue;
      const ox = Math.min(o.x + o.w / 2, b.x + b.w / 2) - Math.max(o.x - o.w / 2, b.x - b.w / 2);
      const oz = Math.min(o.z + o.d / 2, b.z + b.d / 2) - Math.max(o.z - o.d / 2, b.z - b.d / 2);
      if (ox > 0 && oz > 0) covered = Math.max(covered, (ox * oz) / (b.w * b.d));
    }
    return covered < 0.5;
  });
}

/** A rounded lip of snow around a roof, sagging over the edge here and there with icicles under it. */
function snowRoof(v, roof, rng) {
  const y = roof.y + roof.h;
  const { x, z, w, d } = roof;
  const still = { shadow: false };
  for (const s of [-1, 1]) {
    v.stand("snow-lip", snowLip, x, y - 0.04, z + (s * d) / 2, { ...still, yaw: s > 0 ? 0 : Math.PI, k: [w + 1.1, 1, 1] });
    v.stand("snow-lip", snowLip, x + (s * w) / 2, y - 0.02, z, { ...still, yaw: (s * Math.PI) / 2, k: [d + 1.1, 1, 1] });
  }
  const step = v.low ? 5.4 : 3;
  const droop = (px, pz, yaw) => {
    const icy = !v.low && rng.chance(0.45);
    v.stand(icy ? "snow-drip-ice" : "snow-drip", () => snowDrip(icy), px, y + 0.1, pz, { ...still, near: true, yaw, k: [rng.range(0.7, 1.35), rng.range(0.7, 1.4), 1] });
  };
  for (let t = -w / 2 + 1; t < w / 2 - 0.6; t += step * rng.range(0.7, 1.3)) for (const s of [-1, 1]) if (rng.chance(0.7)) droop(x + t, z + s * (d / 2 + 0.5), s > 0 ? 0 : Math.PI);
  for (let t = -d / 2 + 1; t < d / 2 - 0.6; t += step * rng.range(0.7, 1.3)) for (const s of [-1, 1]) if (rng.chance(0.7)) droop(x + s * (w / 2 + 0.5), z + t, (s * Math.PI) / 2);
}

/** The highest trim band of every building: where its string lights go. */
function findEaves(city) {
  const best = new Map();
  for (const i of city.items) {
    if (i.t !== "box" || i.g || i.h !== 0.4 || i.y < 5 || Math.min(i.w, i.d) < 7) continue;
    const key = `${Math.round(i.x)}|${Math.round(i.z)}`;
    if (!best.has(key) || best.get(key).y < i.y) best.set(key, i);
  }
  return [...best.values()];
}

function dressBuildings(v, city, rng) {
  for (const door of findDoors(city)) hangWreath(v, door);
  for (const roof of findRoofs(city)) snowRoof(v, roof, rng);
  const schemes = [BULB_COLORS, [WARM, "#fff0c9"], ["#ff4a3a", WARM], ["#35d05a", "#ff4a3a", WARM]];
  findEaves(city).forEach((b, k) => {
    const colors = schemes[k % schemes.length];
    const step = v.low ? 3.4 : 2;
    const hw = b.w / 2 + 0.3;
    const hd = b.d / 2 + 0.3;
    let i = 0;
    const add = (x, z) => v.out.bulbs.push({ x, y: b.y + 0.1, z, color: colors[i++ % colors.length], size: 0.5 });
    for (let t = -hw; t < hw; t += step) add(b.x + t, b.z + hd);
    for (let t = -hd; t < hd; t += step) add(b.x + hw, b.z - t);
    for (let t = -hw; t < hw; t += step) add(b.x - t, b.z - hd);
    for (let t = -hd; t < hd; t += step) add(b.x - hw, b.z + t);
  });
}

function dressStreets(v, city, plan, rng) {
  const { colliders } = city;
  const { low, out, p } = v;
  const clear = (x, z, r) => colliders.every((c) => Math.abs(x - c.x) > c.w / 2 + r || Math.abs(z - c.z) > c.d / 2 + r);
  for (const lot of city.lots) {
    const r = lot.rect;
    const c = r.half - 1.2; // the corner lamps
    for (const side of [-1, 1]) {
      const z = r.cz + side * c;
      if (Math.abs(r.cx - plan.tree.x) < c && Math.abs(z - plan.tree.z) < TREE.radius) continue; // the tree's own branches are in the way
      garland(out, { x: r.cx - c, y: 7.5, z }, { x: r.cx + c, y: 7.5, z }, { sag: 1.5, step: low ? 3 : 1.8, drop: 0.42 });
      v.stand(`street-garland-${c}`, () => streetGarland(c * 2, 1.5, low), r.cx, 7.5, z, { shadow: false });
    }
    // candy canes either side of the way in, on the kerb
    const front = r.cz + r.facing * (r.half - 0.55);
    for (const s of [-1, 1]) if (clear(r.cx + s * 5, front, 0.35)) standCane(v, r.cx + s * 5, front, { height: 4.8, dir: -s, r: 0.3 });
    if (lot.kind === "park" || lot.kind === "residential" || lot.kind === "plaza") {
      if (lot.id === CAROUSEL_LOT || lot.id === RINK_LOT) continue;
      for (let tries = 0; tries < 24; tries++) {
        const x = r.cx + rng.range(-11, 11);
        const z = r.cz + rng.range(-11, 11);
        if (Math.abs(x - r.cx) < 3.2 || Math.abs(z - r.cz) < 3.2 || !clear(x, z, 2.1)) continue;
        const kind = rng.int(0, SNOWMEN.length - 1);
        v.stand(`snowman-${kind}`, () => snowman(SNOWMEN[kind]), x, G, z, { yaw: (r.facing === 1 ? 0 : Math.PI) + rng.range(-0.35, 0.35), k: 0.94 });
        p.blocker(x, z, 2.9, 2.9);
        break;
      }
    }
  }
}

/* --------------------------------------------------------------- forest */

/** Height of the landscape (hills, foothills, mountain steps) under a point outside town. */
function terrainAt(steps, x, z, base) {
  let y = base;
  for (const s of steps) if (Math.hypot(x - s.x, z - s.z) < s.r * 0.9) y = Math.max(y, s.y + s.h);
  return y;
}

function buildForest(v, city, track, rng) {
  const { half } = city.layout;
  const { bounds } = city;
  const steps = city.items.filter((i) => i.t === "cyl" && !i.g && i.r > 3 && Math.max(Math.abs(i.x), Math.abs(i.z)) > half);
  const samples = [];
  for (let s = 0; s < track.length; s += 5) samples.push(samplePath(track, s));
  const count = v.low ? 130 : 300;
  const placed = [];
  for (let i = 0, tries = 0; i < count && tries < count * 12; tries++) {
    const near = i % 3 === 0;
    const depth = near ? rng.range(half + 3, bounds - 1) : rng.range(bounds + 3, bounds + 58);
    const t = rng.range(-depth, depth);
    const [x, z] = [[t, -depth], [t, depth], [-depth, t], [depth, t]][rng.int(0, 3)];
    if (samples.some((s) => Math.hypot(s.x - x, s.z - z) < 8)) continue;
    if (placed.some((o) => Math.hypot(o.x - x, o.z - z) < 5)) continue;
    const y = terrainAt(steps, x, z, Math.max(Math.abs(x), Math.abs(z)) > bounds ? -1.2 : 0);
    if (y > 34) continue;
    standPine(v, x, z, rng.range(0.85, 1.75), y, rng, { solid: near });
    placed.push({ x, z });
    i++;
  }
}

/* ----------------------------------------------------------------- build */

/**
 * All static decorations for a compiled Pilleland.
 * @returns items, colliders and heights (same shape as the compiler's), `fine`
 * detail and repeated `models`, the `sketch` for the opening plan, plus bulbs,
 * wires, glows, light pools and extra lamp heads for the night pass.
 */
/** Hats, scarves and mittens for everyone at the stops and on the squares. */
function dressPeople(v, people) {
  const scarves = ["candy-red", "gold", "bauble-green", "bauble-blue"];
  people.forEach(({ x, y, z, yaw, hair }, i) => {
    const p = new Parts();
    const scarf = scarves[i % scarves.length];
    winterWear(p, { hair, style: i % 3 === 1 ? "long" : "short", scarf, stripe: scarf === "gold" ? "candy-red" : "candy-white", hat: i % 3 === 2 ? "beanie" : "santa", mittens: ["deep-red", "dark-green", "dark-blue"][i % 3] });
    place(v.f, p.items, x, y, z, 1, yaw);
  });
}

export function buildChristmas(city, { low = false } = {}) {
  const plan = planChristmas(city);
  const v = new Village(low);
  const { out } = v;
  const track = trainPath(city.layout);

  v.at(plan.tree.x, plan.tree.z, 0, () => buildTree(v, createRng(2512)));
  out.glows.push({ ...out.star, color: "#ffe9a0", size: 30 });
  out.pools.push({ x: plan.tree.x, z: plan.tree.z, color: WARM, size: 46 });
  buildMarket(v, plan, createRng(612));
  v.at(plan.rink.x, plan.rink.z, 0, () => buildRink(v, createRng(77)));
  v.at(plan.carousel.x, plan.carousel.z, 0, () => buildCarousel(v, createRng(78)));
  dressBuildings(v, city, createRng(1224));
  dressStreets(v, city, plan, createRng(1225));
  const people = findPeople(city);
  dressPeople(v, people);
  buildTrack(v, track);
  buildForest(v, city, track, createRng(106));

  return { plan, track, items: v.p.items, colliders: v.p.colliders, heights: v.p.heights, fine: v.f.items, models: [...v.models.values()], sketch: v.sketch.items, dressed: new Set(people.flatMap((p) => p.covered)), ...out };
}
