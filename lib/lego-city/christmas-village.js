/**
 * The Christmas village: every decoration as brick primitives, placed on top
 * of a compiled Pilleland without touching it. Pure JS, no renderer imports.
 *
 * The street behind Mendoza Square closes to traffic and becomes the market,
 * with the giant tree in the middle; the carousel takes North Park, the ice
 * rink takes Pond Park, and the train circles the town outside the ring road.
 */
import { createRng, GROUND, ROAD_TOP } from "./layout.js";
import { Parts } from "./parts.js";
import { bench, minifig } from "./builders.js";
import { buildLoop, makePath, planLoops, samplePath } from "./traffic.js";

const G = GROUND;
const TAU = Math.PI * 2;

const BULB_COLORS = ["#ff3b30", "#ffd23f", "#35d05a", "#3aa0ff", "#ff7ad9"];
const WARM = "#ffcf7a";
const GIFT_COLORS = ["bright-red", "bright-green", "dark-azure", "white", "magenta", "bright-light-orange"];

/** Lots whose own props make room for a village attraction while the mode is on. */
const CAROUSEL_LOT = "north-park";
const RINK_LOT = "east-park";
const MARKET_ROAD = 3;

/* --------------------------------------------------------------- helpers */

/** A box turned by any angle: local +z points along `angle` (0 = east, a quarter turn = south). */
function radialBox(p, x, y, z, w, h, d, angle, c, { pitch = 0, roll = 0, ...opts } = {}) {
  const item = p.box(x, y, z, w, h, d, c, opts);
  const [ww, wd] = [w, d];
  item.w = ww;
  item.d = wd;
  item.rot = { yaw: Math.PI / 2 - angle - (p.frame.rot * Math.PI) / 2, pitch, roll };
  return item;
}

/** Approximates a round obstacle with three boxes (the walker only knows AABBs). */
function roundBlocker(p, x, z, r) {
  p.blocker(x, z, r * 2, r * 0.8);
  p.blocker(x, z, r * 0.8, r * 2);
  p.blocker(x, z, r * 1.45, r * 1.45);
}

/** Bulbs hanging on a wire between two points. */
function garland(out, a, b, { sag = 1.6, step = 1.7, colors = BULB_COLORS, size = 0.5 } = {}) {
  const len = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
  const at = (t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t - 4 * sag * t * (1 - t), z: a.z + (b.z - a.z) * t });
  const segments = Math.max(4, Math.round(len / 4));
  for (let i = 0; i < segments; i++) out.wires.push(at(i / segments), at((i + 1) / segments));
  const n = Math.max(1, Math.round(len / step));
  for (let i = 0; i < n; i++) {
    const pt = at((i + 0.5) / n);
    out.bulbs.push({ x: pt.x, y: pt.y - 0.25, z: pt.z, color: colors[i % colors.length], size });
  }
}

function gift(p, x, y, z, s, color, ribbon) {
  p.box(x, y, z, s, s * 0.85, s, color);
  p.box(x, y, z, s * 0.22, s * 0.85 + 0.06, s + 0.06, ribbon);
  p.box(x, y, z, s + 0.06, s * 0.85 + 0.06, s * 0.22, ribbon);
  p.box(x - s * 0.16, y + s * 0.85, z, s * 0.3, 0.3, s * 0.2, ribbon);
  p.box(x + s * 0.16, y + s * 0.85, z, s * 0.3, 0.3, s * 0.2, ribbon);
}

function candyCane(p, x, z, { y = G, height = 6, dir = 1, r = 0.3 } = {}) {
  const step = 0.8;
  const n = Math.round(height / step);
  for (let i = 0; i < n; i++) p.cyl(x, y + i * step, z, r, step, i % 2 ? "white" : "bright-red", { seg: 10, solid: i === 0 });
  const top = y + n * step;
  for (let k = 0; k < 5; k++) {
    const a = (k / 4) * Math.PI;
    p.box(x + dir * (1 - Math.cos(a)) * 0.85, top + Math.sin(a) * 0.95 - 0.1, z, r * 2, r * 2, r * 2, (n + k) % 2 ? "white" : "bright-red");
  }
}

function snowman(p, x, z, rot = 0, { y = G, scarf = "bright-red", hat = "black" } = {}) {
  p.push(x, z, rot);
  p.cyl(0, y, 0, 1.45, 1.5, "white", { seg: 14, solid: true });
  p.cyl(0, y + 1.5, 0, 1.1, 1.2, "white", { seg: 14 });
  p.cyl(0, y + 2.7, 0, 0.8, 1.05, "white", { seg: 14 });
  p.cyl(0, y + 2.6, 0, 0.92, 0.26, scarf, { seg: 14 });
  p.box(0.5, y + 1.9, 0.98, 0.36, 0.85, 0.2, scarf);
  p.cyl(0, y + 3.75, 0, 1.05, 0.14, hat, { seg: 14 });
  p.cyl(0, y + 3.89, 0, 0.68, 0.9, hat, { seg: 14 });
  p.box(0, y + 3.15, 1.0, 0.2, 0.2, 0.7, "orange");
  for (const sx of [-0.28, 0.28]) p.box(sx, y + 3.4, 0.76, 0.16, 0.16, 0.12, "black");
  for (const k of [0, 0.45]) p.box(0, y + 1.75 + k, 1.08, 0.18, 0.18, 0.12, "black");
  for (const sx of [-1, 1]) radialBox(p, sx * 1.0, y + 2.1, 0, 0.16, 0.16, 1.5, sx > 0 ? 0 : Math.PI, "reddish-brown", { pitch: -0.5 });
  p.pop();
}

/** A snow-laden pine: green tiers with a white cap on each. */
function snowyPine(p, x, z, size, y, leaf, { solid = false, seg = 8 } = {}) {
  p.cyl(x, y, z, 0.7 * size, 2.6 * size, "reddish-brown", { seg: 6, solid });
  let ty = y + 2 * size;
  for (const r of [3.6, 2.7, 1.8]) {
    const h = 4 * size;
    p.cone(x, ty, z, r * size, h, leaf, { seg });
    p.cone(x, ty + h * 0.42, z, r * size * 0.66, h * 0.64, "white", { seg });
    ty += 2.7 * size;
  }
}

/** Santa hat in minifig coordinates (sits over hair or a cap). */
export function santaHat(p) {
  const y = 4.62;
  p.cyl(0, y, 0, 1.24, 0.42, "white", { part: "head" });
  p.cyl(0, y + 0.42, 0, 1.08, 0.42, "bright-red", { part: "head" });
  p.cyl(0.08, y + 0.84, 0.06, 0.84, 0.4, "bright-red", { part: "head" });
  p.cyl(0.26, y + 1.24, 0.14, 0.56, 0.38, "bright-red", { part: "head" });
  p.cyl(0.56, y + 1.42, 0.22, 0.36, 0.34, "bright-red", { part: "head" });
  p.cyl(0.92, y + 1.2, 0.3, 0.33, 0.44, "white", { part: "head" });
}

/* ------------------------------------------------------------------ tree */

export const TREE = { radius: 10.4, fence: 7, tiers: 10, base: 6.4, step: 4.7 };

const tierRadius = (k) => TREE.radius * (1 - k / (TREE.tiers + 0.5)) ** 0.9;

function buildTree(p, out, rng, low) {
  const y0 = ROAD_TOP;
  p.cyl(0, y0, 0, 1.7, TREE.base + 1, "reddish-brown", { seg: 12 });
  for (let k = 0; k < TREE.tiers; k++) {
    const r = tierRadius(k);
    const y = TREE.base + k * TREE.step;
    // a dark core so you never see through, then three courses of drooping branch plates
    p.cone(0, y - 0.2, 0, r * 0.86, TREE.step * 1.9, "dark-green", { seg: 14 });
    for (let j = 0; j < (low ? 2 : 3); j++) {
      const rr = Math.max(0.7, r * (1 - 0.2 * j));
      const n = Math.max(5, Math.round((TAU * rr) / 1.75));
      const len = Math.min(3.4, rr * 0.8);
      for (let i = 0; i < n; i++) {
        const a = ((i + (j % 2) * 0.5) / n) * TAU + k * 0.4 + rng.range(-0.05, 0.05);
        const c = rng.pick(["green", "green", "dark-green", "bright-green"]);
        const mid = rr - len / 2;
        const by = y + j * 1.05 + rng.range(-0.15, 0.15);
        radialBox(p, Math.cos(a) * mid, by, Math.sin(a) * mid, 1.7, 0.5, len, a, c, { pitch: 0.34 });
        if (rng.chance(0.42)) radialBox(p, Math.cos(a) * (mid + len * 0.14), by + 0.42, Math.sin(a) * (mid + len * 0.14), 1.4, 0.3, len * 0.62, a, "white", { pitch: 0.34 });
      }
    }
    // baubles under the tips
    const m = Math.max(3, Math.round(r * 0.9));
    for (let i = 0; i < m; i++) {
      const a = (i / m) * TAU + k * 0.9;
      const c = ["bright-red", "pearl-gold", "dark-azure", "chrome-silver"][(i + k) % 4];
      p.cyl(Math.cos(a) * (r - 0.2), y - 1.15, Math.sin(a) * (r - 0.2), 0.5, 0.85, c, { seg: 10, m: "chrome" });
    }
  }
  // star: two crossed five-point stars so it reads from every side
  const sy = TREE.base + TREE.tiers * TREE.step + 2.4;
  p.cyl(0, sy - 3.2, 0, 0.35, 2.4, "pearl-gold");
  for (const yaw of [0, Math.PI / 2]) {
    for (let k = 0; k < 5; k++) {
      const item = p.box(0, sy, 0, 1.15, 2.1, 0.7, "bright-yellow", { emissive: true });
      item.rot = { yaw, pitch: 0, roll: (k / 5) * TAU };
      const tip = p.box(0, sy, 0, 0.55, 3.2, 0.5, "bright-yellow", { emissive: true });
      tip.rot = item.rot;
    }
  }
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

  // presents piled around the trunk
  for (let i = 0; i < 18; i++) {
    const ga = (i / 18) * TAU + rng.range(-0.1, 0.1);
    const r = i % 2 ? 3.2 : 5.1;
    gift(p, Math.cos(ga) * r, y0, Math.sin(ga) * r, rng.range(1.3, 2.3), GIFT_COLORS[i % GIFT_COLORS.length], i % 3 ? "white" : "bright-yellow");
  }
  // low fence
  const posts = 26;
  for (let i = 0; i < posts; i++) {
    const fa = (i / posts) * TAU;
    const next = ((i + 0.5) / posts) * TAU;
    p.cyl(Math.cos(fa) * TREE.fence, y0, Math.sin(fa) * TREE.fence, 0.24, 1.9, i % 2 ? "white" : "bright-red", { seg: 8 });
    const chord = 2 * TREE.fence * Math.sin(Math.PI / posts) + 0.1;
    for (const ry of [0.7, 1.4]) radialBox(p, Math.cos(next) * TREE.fence, y0 + ry, Math.sin(next) * TREE.fence, chord, 0.24, 0.2, next, "white");
  }
  roundBlocker(p, 0, 0, TREE.fence);
}

/* ---------------------------------------------------------------- market */

const STALL = { w: 6.6, d: 3.8 };
const STALL_GOODS = ["gingerbread", "baubles", "candy", "cocoa", "toys", "stars"];

function stallGoods(p, kind, rng) {
  const y = 2.9;
  const z = 0.9;
  for (let i = 0; i < 6; i++) {
    const x = -2.5 + i;
    if (kind === "gingerbread") {
      p.box(x, y, z, 0.7, 0.16, 0.8, i % 2 ? "medium-nougat" : "dark-orange");
      p.box(x, y + 0.16, z, 0.4, 0.06, 0.5, "white");
    } else if (kind === "baubles") p.cyl(x, y, z, 0.36, 0.62, ["bright-red", "pearl-gold", "dark-azure", "bright-green"][i % 4], { seg: 10, m: "chrome" });
    else if (kind === "candy") for (let k = 0; k < 4; k++) p.box(x, y + k * 0.32, z, 0.26, 0.32, 0.26, k % 2 ? "white" : "bright-red");
    else if (kind === "cocoa") {
      p.cyl(x, y, z, 0.32, 0.56, i % 2 ? "bright-red" : "dark-green", { seg: 10 });
      p.cyl(x, y + 0.56, z, 0.26, 0.12, "white", { seg: 10 });
    } else if (kind === "toys") gift(p, x, y, z, rng.range(0.6, 0.85), GIFT_COLORS[i % GIFT_COLORS.length], "bright-yellow");
    else p.box(x, y, z, 0.6, 0.6, 0.24, "bright-yellow", { emissive: true });
  }
}

/** One market stall. Local +z is the counter side. */
function buildStall(p, out, x, z, rot, index, rng) {
  p.push(x, z, rot);
  const y = ROAD_TOP;
  const { w } = STALL;
  p.box(0, y, 0, w, 0.3, STALL.d, "reddish-brown");
  for (const sx of [-1, 1]) {
    p.box(sx * (w / 2 - 0.25), y, 1.5, 0.5, 6.4, 0.5, "white");
    p.box(sx * (w / 2 - 0.2), y + 0.3, -0.4, 0.4, 4.2, 2.6, "medium-nougat");
  }
  p.box(0, y, -1.6, w, 6.6, 0.5, "medium-nougat");
  for (let i = 0; i < 6; i++) p.box(-2.5 + i, y + 0.3, 1.5, 0.94, 2.2, 0.5, i % 2 ? "reddish-brown" : "dark-orange");
  p.box(0, y + 2.5, 0.95, w - 0.4, 0.2, 1.7, "tan");
  // striped awning, one wedge brick per stripe, with a scalloped edge
  const strips = 7;
  const sw = (w + 0.8) / strips;
  for (let i = 0; i < strips; i++) {
    const sx = -(w + 0.8) / 2 + sw * (i + 0.5);
    const c = i % 2 ? "white" : "bright-red";
    p.wedge(sx, y + 6.4, 0.5, sw, 1.7, 5.2, "s", c);
    p.box(sx, y + 5.8, 3.0, sw * 0.98, 0.65, 0.24, c);
  }
  // snow resting on the high edge
  p.box(0, y + 7.95, -1.5, w + 1, 0.45, 1.3, "white");
  p.box(-1.2, y + 7.6, -0.6, 2.8, 0.4, 1.2, "white");
  p.box(2, y + 7.65, -0.7, 1.6, 0.35, 0.9, "white");
  // shelf and lantern
  p.box(0, y + 4.4, -1.2, w - 1, 0.18, 0.7, "tan");
  for (let i = 0; i < 4; i++) p.box(-2 + i * 1.35, y + 4.58, -1.2, 0.6, 0.6, 0.5, GIFT_COLORS[(i + index) % GIFT_COLORS.length]);
  p.box(0, y + 5.2, 1.4, 0.6, 0.8, 0.6, "trans-yellow", { emissive: true });
  stallGoods(p, STALL_GOODS[index % STALL_GOODS.length], rng);
  // the stallholder, facing the street
  p.push(rng.range(-1, 1), -0.45, 2);
  const before = p.items.length;
  minifig(p, {
    torso: ["dark-green", "bright-red", "dark-blue", "dark-purple"][index % 4],
    legs: "black",
    print: index % 2 ? "buttons" : "jacket",
    accessory: "scarf",
    face: ["smile", "grin", "wink"][index % 3],
    hairStyle: index % 2 ? "long" : "short",
    hair: ["black", "reddish-brown", "orange"][index % 3],
  });
  santaHat(p);
  for (let i = before; i < p.items.length; i++) p.items[i].y += 0.5;
  p.pop();
  p.blocker(0, 0, w + 0.4, STALL.d);
  const [lx, lz] = p.world(0, 1.4);
  out.glows.push({ x: lx, y: y + 5.6, z: lz, color: WARM, size: 6 });
  const [fx, fz] = p.world(0, 3);
  out.pools.push({ x: fx, z: fz, color: WARM, size: 13 });
  out.lamps.push({ x: lx, y: y + 5.4, z: lz });
  // bulbs along the awning edge
  for (let i = 0; i < 9; i++) {
    const [bx, bz] = p.world(-(w + 0.6) / 2 + ((w + 0.6) / 8) * i, 3.2);
    out.bulbs.push({ x: bx, y: y + 5.7, z: bz, color: i % 2 ? "#fff0c9" : WARM, size: 0.42 });
  }
  p.pop();
}

function buildMarket(p, out, plan, rng) {
  plan.stalls.forEach((s, i) => buildStall(p, out, s.x, s.z, s.rot, i, rng));
  // candy-cane masts and a zig-zag of lights overhead
  for (const run of plan.masts) {
    run.forEach((m) => candyCane(p, m.x, m.z, { y: ROAD_TOP, height: 10.4, dir: m.dir, r: 0.32 }));
    for (let i = 1; i < run.length; i++) {
      const a = run[i - 1];
      const b = run[i];
      garland(out, { x: a.x, y: 10.6, z: a.z }, { x: b.x, y: 10.6, z: b.z }, { sag: 1.1, step: 1.5, colors: i % 2 ? BULB_COLORS : ["#fff0c9", WARM], size: 0.5 });
    }
  }
}

/* ----------------------------------------------------------------- rink */

export const RINK = { w: 23, d: 16 };

function buildRink(p, out, rng) {
  const { w, d } = RINK;
  p.box(0, G, 0, w + 1.6, 0.35, d + 1.6, "white", { top: true });
  p.box(0, G + 0.35, 0, w, 0.12, d, "trans-clear", { m: "ice", top: true });
  // boards with a gap on the market side
  const gap = 5;
  const wall = (x, z, bw, bd) => {
    p.box(x, G + 0.3, z, bw, 1.6, bd, "white", { solid: true });
    p.box(x, G + 1.0, z, bw + 0.06, 0.3, bd + 0.06, "bright-red");
    p.box(x, G + 1.9, z, bw + 0.1, 0.25, bd + 0.1, "dark-azure");
  };
  wall(0, -d / 2 - 0.4, w + 1.6, 0.6);
  wall(-w / 2 - 0.4, 0, 0.6, d);
  wall(w / 2 + 0.4, 0, 0.6, d);
  const side = (w + 1.6 - gap) / 2;
  for (const s of [-1, 1]) wall(s * (gap / 2 + side / 2), d / 2 + 0.4, side, 0.6);
  // corner masts carry the lights over the ice
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => [sx * (w / 2 + 0.5), sz * (d / 2 + 0.5)]);
  for (const [x, z] of corners) {
    p.cyl(x, G, z, 0.3, 9.4, "dark-bluish-gray", { seg: 8 });
    p.box(x, G + 9.4, z, 1, 1, 1, "trans-yellow", { emissive: true });
    p.box(x, G + 10.4, z, 1.3, 0.3, 1.3, "white");
    const [lx, lz] = p.world(x, z);
    out.glows.push({ x: lx, y: G + 9.9, z: lz, color: WARM, size: 8 });
    out.pools.push({ x: lx, z: lz, color: "#bcd8ff", size: 20 });
    out.lamps.push({ x: lx, y: G + 9.4, z: lz });
  }
  const at = ([x, z]) => {
    const [wx, wz] = p.world(x, z);
    return { x: wx, y: G + 9.6, z: wz };
  };
  for (let i = 0; i < 4; i++) garland(out, at(corners[i]), at(corners[(i + 1) % 4]), { sag: 1.8, step: 1.3 });
  garland(out, at(corners[0]), at(corners[2]), { sag: 1.2, step: 1.5, colors: ["#e8f4ff", "#9fd0ff"] });
  garland(out, at(corners[1]), at(corners[3]), { sag: 1.2, step: 1.5, colors: ["#e8f4ff", "#9fd0ff"] });
  // the park's three ducks wait beside the frozen pond
  for (const [x, z] of [[-6, 10.8], [-4.6, 11.4], [-7.4, 11.5]]) {
    p.box(x, G + 0.1, z, 0.8, 0.5, 1, "bright-yellow");
    p.box(x, G + 0.6, z + 0.3, 0.5, 0.5, 0.5, "bright-yellow");
    p.box(x, G + 0.7, z + 0.65, 0.3, 0.18, 0.3, "orange");
    p.box(x, G + 0.5, z + 0.25, 0.62, 0.16, 0.62, "bright-red");
  }
  for (const x of [-4.5, 5.5]) bench(p, x, 11.4, 0);
  for (const [x, z] of [[-11, -11.2], [0.5, -11.3], [11, -11.2], [11.5, 11.2]]) snowyPine(p, x, z, rng.range(0.7, 0.95), G, rng.pick(["green", "dark-green"]), { solid: true });
}

/* ------------------------------------------------------------- carousel */

export const CAROUSEL = { radius: 8.4, horses: 8, horseRadius: 5.7 };

function buildCarouselBase(p, out, rng) {
  const r = CAROUSEL.radius;
  p.cyl(0, G, 0, r + 1, 0.4, "white", { seg: 24 });
  p.cyl(0, G + 0.4, 0, r + 0.4, 0.4, "bright-red", { seg: 24 });
  roundBlocker(p, 0, 0, r + 0.6);
  const [wx, wz] = p.world(0, 0);
  out.pools.push({ x: wx, z: wz, color: WARM, size: 34 });
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    snowyPine(p, sx * 11.2, sz * 11.2, rng.range(0.8, 1.05), G, rng.pick(["green", "dark-green"]), { solid: true });
    const [lx, lz] = p.world(sx * 7.6, sz * 7.6);
    out.lamps.push({ x: lx, y: G + 8.6, z: lz });
  }
  for (const [x, z, rot] of [[0, 12, 2], [-12, 0, 1], [12, 0, 3]]) bench(p, x, z, rot);
}

/** The turning part, in its own frame (origin on the axis, y = 0 at the ground). */
export function carouselTop() {
  const p = new Parts();
  const r = CAROUSEL.radius;
  const n = 16;
  p.cyl(0, G + 0.8, 0, r, 0.4, "tan", { seg: 24 });
  p.cyl(0, G + 1.2, 0, 2.1, 8.6, "white", { seg: 12 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    radialBox(p, Math.cos(a) * 2.05, G + 1.6, Math.sin(a) * 2.05, 0.9, 7, 0.3, a, i % 2 ? "bright-red" : "pearl-gold");
  }
  // roof: four courses of sixteen bricks, striped red and white
  for (let k = 0; k < 4; k++) {
    const rr = r + 0.7 - k * 2.1;
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / n) * TAU;
      const c = i % 2 ? "white" : "bright-red";
      const mid = rr - 1.2;
      radialBox(p, Math.cos(a) * mid, G + 9.8 + k * 1.25, Math.sin(a) * mid, 2 * rr * Math.tan(Math.PI / n) + 0.04, 1.3, 2.4, a, c);
      if (k === 0) radialBox(p, Math.cos(a) * (rr - 0.1), G + 9.0, Math.sin(a) * (rr - 0.1), 2 * rr * Math.tan(Math.PI / n), 0.85, 0.3, a, i % 2 ? "bright-red" : "white");
    }
  }
  p.cyl(0, G + 14.8, 0, 0.7, 1, "pearl-gold", { seg: 10 });
  p.cyl(0, G + 15.8, 0, 0.18, 2, "pearl-gold", { seg: 8 });
  p.box(0.9, G + 16.9, 0, 1.6, 0.9, 0.14, "bright-green");
  for (let i = 0; i < CAROUSEL.horses; i++) {
    const a = (i / CAROUSEL.horses) * TAU;
    p.cyl(Math.cos(a) * CAROUSEL.horseRadius, G + 1.2, Math.sin(a) * CAROUSEL.horseRadius, 0.12, 8.6, "pearl-gold", { seg: 8 });
  }
  const bulbs = [];
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * TAU;
    bulbs.push({ x: Math.cos(a) * (r + 0.95), y: G + 9.1, z: Math.sin(a) * (r + 0.95), color: i % 2 ? WARM : "#ff5a4a", size: 0.55 });
  }
  return { items: p.items, bulbs };
}

/** A carousel horse, facing local -z, origin at its pole. */
export function carouselHorse() {
  const p = new Parts();
  p.box(0, 0, 0, 1.1, 1.1, 2.6, "white");
  p.box(0, 0.7, -1.3, 0.8, 1.7, 0.8, "white");
  p.box(0, 1.9, -1.8, 0.7, 0.8, 1.5, "white");
  p.box(0, 1.0, -0.85, 0.35, 1.8, 0.3, "bright-light-orange");
  p.box(0, 0.4, 1.5, 0.35, 1.0, 0.5, "bright-light-orange");
  p.box(0, 1.05, 0.1, 1.2, 0.25, 1.1, "bright-red");
  p.box(0, 0.3, 0.1, 1.2, 0.8, 0.4, "bright-red");
  for (const [x, z, lift] of [[-0.35, -1, 0.35], [0.35, -0.8, 0], [-0.35, 0.95, 0], [0.35, 1.1, 0.3]]) p.box(x, -1.2 + lift, z, 0.36, 1.25, 0.4, "white");
  for (const x of [-0.36, 0.36]) p.box(x, 2.35, -2, 0.05, 0.2, 0.2, "black");
  return p.items;
}

/* ---------------------------------------------------------------- train */

export const TRAIN = { offset: 9, corner: 20, gap: 1.4, cars: [12, 9.5, 11, 11, 11] };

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

function buildTrack(p, path) {
  const n = path.pts.length;
  for (let i = 0; i < n; i++) {
    const a = path.pts[i];
    const b = path.pts[(i + 1) % n];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const ang = Math.atan2(b.z - a.z, b.x - a.x);
    const mx = (a.x + b.x) / 2;
    const mz = (a.z + b.z) / 2;
    radialBox(p, mx, 0, mz, 5.6, 0.25, len + 0.6, ang, "light-bluish-gray");
    for (const off of [-1.6, 1.6]) radialBox(p, mx - Math.sin(ang) * off, 0.4, mz + Math.cos(ang) * off, 0.35, 0.25, len + 0.25, ang, "chrome-silver");
  }
  for (let s = 0; s < path.length; s += 2.6) {
    const at = samplePath(path, s);
    radialBox(p, at.x, 0.25, at.z, 4.4, 0.18, 0.9, Math.atan2(at.hz, at.hx), "reddish-brown");
  }
}

function wheels(p, zs, r = 0.85) {
  for (const z of zs) {
    for (const x of [-1.75, 1.75]) {
      p.cyl(x, r, z, r, 0.5, "black", { axis: "x", seg: 14 });
      p.cyl(x * 1.12, r, z, r * 0.45, 0.3, "pearl-gold", { axis: "x", seg: 10 });
    }
  }
}

function litWindows(p, zs, y, h, x = 2.32) {
  for (const z of zs) for (const s of [-1, 1]) p.box(s * x, y, z, 0.2, h, 1.5, "trans-yellow", { emissive: true, m: "plastic" });
}

/** The Christmas train, one part list per vehicle. Each faces local -z, y = 0 on the rails. */
export function trainVehicles() {
  const red = "bright-red";
  const engine = new Parts();
  wheels(engine, [-3.6, -1.4, 0.8, 4], 1);
  engine.box(0, 1.1, 0, 3.6, 0.8, 12, "black");
  engine.cyl(0, 3.6, -1.9, 1.75, 7.2, red, { axis: "z", seg: 18 });
  for (const z of [-4.6, -2.2, 0.4]) engine.cyl(0, 3.6, z, 1.83, 0.35, "pearl-gold", { axis: "z", seg: 18 });
  engine.cyl(0, 3.6, -5.6, 1.6, 0.4, "black", { axis: "z", seg: 18 });
  engine.cyl(0, 5, -4.2, 0.6, 2, "black", { seg: 12 });
  engine.cyl(0, 7, -4.2, 0.9, 0.6, red, { seg: 12 });
  engine.cyl(0, 5.2, -1.6, 0.65, 0.8, "pearl-gold", { seg: 12 });
  engine.box(0, 1.9, 3.7, 4.4, 5, 4.2, red);
  engine.box(0, 6.9, 3.7, 5, 0.5, 5, "dark-green");
  engine.box(0, 7.4, 3.7, 4.8, 0.4, 4.8, "white");
  litWindows(engine, [3.7], 4.1, 1.8, 2.22);
  engine.box(0, 4.4, 1.55, 2.8, 1.5, 0.2, "trans-yellow", { emissive: true, m: "plastic" });
  engine.cyl(0, 3.8, -5.95, 0.55, 0.4, "trans-yellow", { axis: "z", emissive: true, m: "plastic", seg: 12 });
  engine.wedge(0, 0.3, -6.6, 3.6, 1.4, 1.5, "n", "black");
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU;
    engine.box(Math.cos(a) * 1.15, 3.35 + Math.sin(a) * 1.15, -5.9, 0.5, 0.5, 0.35, "green"); // the wreath on the smokebox
  }
  engine.box(0, 2.1, -6.05, 0.8, 0.5, 0.3, red);

  const tender = new Parts();
  wheels(tender, [-2.6, 2.6]);
  tender.box(0, 1.1, 0, 4.2, 0.6, 9, "black");
  tender.box(0, 1.7, 0, 4.4, 2.8, 8.8, red);
  tender.box(0, 4.2, 0, 4.5, 0.35, 8.9, "pearl-gold");
  [[-1, -2.8, 1.9], [0.9, -2.4, 1.6], [0, 0, 2.2], [-1, 2.4, 1.7], [1, 2.7, 1.9]].forEach(([x, z, s], i) => gift(tender, x, 4.4, z, s, GIFT_COLORS[(i + 1) % GIFT_COLORS.length], i % 2 ? "bright-yellow" : "white"));

  const coach = (color, trim) => {
    const p = new Parts();
    wheels(p, [-3.4, 3.4]);
    p.box(0, 1.1, 0, 4, 0.6, 11, "black");
    p.box(0, 1.7, 0, 4.4, 4.2, 10.6, color);
    p.box(0, 3.1, 0, 4.5, 0.25, 10.7, trim);
    litWindows(p, [-3.8, -1.3, 1.3, 3.8], 3.5, 1.7);
    p.box(0, 5.9, 0, 4.9, 0.4, 11.2, trim);
    p.box(0, 6.3, 0, 4.6, 0.5, 10.8, "white");
    p.box(0, 6.8, 0, 3, 0.4, 9.6, "white");
    return p.items;
  };
  const flat = new Parts();
  wheels(flat, [-3.4, 3.4]);
  flat.box(0, 1.1, 0, 4.4, 0.7, 11, "dark-green");
  flat.cyl(0, 2.7, 3.4, 0.45, 2.2, "reddish-brown", { axis: "z", seg: 8 });
  [[2.4, 1.75], [0.7, 1.5], [-1, 1.2], [-2.5, 0.9], [-3.8, 0.55]].forEach(([z, r], i) => flat.cyl(0, 2.7, z, r, 1.7, i % 2 ? "green" : "bright-green", { axis: "z", seg: 10 }));
  for (const z of [-1.8, 1.6]) flat.box(0, 1.8, z, 4.4, 2.4, 0.2, "bright-light-orange");
  return [engine.items, tender.items, coach(red, "pearl-gold"), coach("dark-green", "bright-red"), flat.items];
}

/* --------------------------------------------------------------- sleigh */

/** Santa's sleigh in its own frame, facing local -z, runners at y = 0. */
export function sleighParts() {
  const p = new Parts();
  for (const x of [-1.5, 1.5]) {
    p.box(x, 0, 0.3, 0.35, 0.35, 7, "pearl-gold");
    p.box(x, 0.35, -3.4, 0.35, 0.8, 0.35, "pearl-gold");
    p.box(x, 1.05, -3.75, 0.35, 0.35, 0.7, "pearl-gold");
    for (const z of [-1.8, 2]) p.box(x, 0.35, z, 0.3, 0.8, 0.3, "pearl-gold");
  }
  p.box(0, 1.1, 0, 3.6, 0.5, 6.2, "bright-red");
  for (const x of [-1.65, 1.65]) {
    p.box(x, 1.6, 0.7, 0.35, 1.6, 4.6, "bright-red");
    p.box(x, 3.2, 1.6, 0.4, 0.5, 2.8, "bright-red");
    p.box(x, 3.2, -0.6, 0.45, 0.2, 2, "pearl-gold");
    p.box(x, 3.7, 1.6, 0.45, 0.2, 2.9, "pearl-gold");
  }
  p.box(0, 1.6, 3, 3.6, 3.3, 0.4, "bright-red");
  p.box(0, 4.9, 3, 3.7, 0.25, 0.5, "pearl-gold");
  p.box(0, 1.6, -2.6, 3.6, 1.5, 0.4, "bright-red");
  p.box(0, 1.6, 0.4, 3, 0.7, 1.2, "reddish-brown");
  // the sack
  p.cyl(0, 1.6, 1.75, 1.05, 3, "medium-nougat", { seg: 12 });
  p.cyl(0, 4.6, 1.75, 1.2, 0.5, "medium-nougat", { seg: 12 });
  gift(p, -0.5, 5.1, 1.5, 1, "bright-green", "white");
  gift(p, 0.5, 5.1, 2, 0.85, "dark-azure", "bright-yellow");
  // a wreath on the tailboard
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * TAU;
    p.box(Math.cos(a) * 0.95, 3.1 + Math.sin(a) * 0.95, 3.32, 0.5, 0.5, 0.35, k % 2 ? "green" : "dark-green");
  }
  p.box(0, 1.95, 3.45, 0.8, 0.45, 0.3, "pearl-gold");
  // Santa: a minifig at the reins, beard and all
  p.push(0, -0.7, 0);
  const from = p.items.length;
  minifig(p, { torso: "bright-red", legs: "bright-red", hairStyle: "bald", belt: "black", print: "buttons", face: "smile" });
  santaHat(p);
  p.box(0, 3.55, -0.98, 1.5, 0.75, 0.3, "white");
  p.box(0, 3.25, -0.9, 1, 0.4, 0.3, "white");
  for (const s of [-1, 1]) p.box(s * 0.86, 3.75, -0.5, 0.3, 0.9, 0.7, "white");
  for (let i = from; i < p.items.length; i++) p.items[i].y += 0.9;
  p.pop();
  return p.items;
}

/** One reindeer, facing local -z. `lead` gets the red nose. */
export function reindeerParts(lead = false) {
  const p = new Parts();
  const coat = "medium-nougat";
  p.box(0, 1.7, 0, 1.1, 1.2, 2.8, coat);
  p.box(0, 2.4, -1.4, 0.7, 1.5, 0.7, coat);
  p.box(0, 3.6, -1.75, 0.75, 0.8, 1.4, coat);
  p.box(0, 3.75, -2.55, 0.4, 0.4, 0.3, lead ? "bright-red" : "black", lead ? { emissive: true } : {});
  p.box(0, 2.6, 1.5, 0.4, 0.5, 0.3, "white");
  p.box(0, 2.35, -1.4, 0.85, 0.35, 0.85, "bright-red");
  p.box(0, 2.1, -1.85, 0.3, 0.3, 0.2, "pearl-gold");
  p.box(0, 1.65, 0.2, 1.2, 1.3, 0.4, "bright-red");
  for (const s of [-1, 1]) {
    p.box(s * 0.3, 4.4, -1.5, 0.16, 1.3, 0.16, "tan");
    p.box(s * 0.6, 5.1, -1.5, 0.7, 0.16, 0.16, "tan");
    p.box(s * 0.9, 5.1, -1.5, 0.16, 0.7, 0.16, "tan");
    p.box(s * 0.45, 4.8, -1.8, 0.16, 0.16, 0.6, "tan");
    // galloping legs: front pair reaching, back pair pushing
    radialBox(p, s * 0.36, 1.55, -1.1, 0.34, 0.34, 1.9, -Math.PI / 2, coat, { pitch: 0.75 });
    radialBox(p, s * 0.36, 1.55, 1.1, 0.34, 0.34, 1.9, Math.PI / 2, coat, { pitch: 0.75 });
  }
  return p.items;
}

/** Harness positions ahead of the sleigh: Rudolph, then pairs. */
export function reindeerTeam(pairs = 3) {
  const team = [{ x: 0, z: -8 - pairs * 5, lead: true }];
  for (let k = 0; k < pairs; k++) for (const x of [-1.7, 1.7]) team.push({ x, z: -8 - k * 5, lead: false });
  return team;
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

function wreath(p, door) {
  const size = Math.min(1.15, door.w * 0.34);
  const cx = door.x + door.nx * 0.45;
  const cz = door.z + door.nz * 0.45;
  const cy = door.y + door.h * 0.66;
  const across = (t) => [cx + (door.nz ? t : 0), cz + (door.nx ? t : 0)];
  const cube = (t, y, s, c, out = 0) => {
    const [x, z] = across(t);
    p.box(x + door.nx * out, y - s / 2, z + door.nz * out, s, s, s, c);
  };
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU;
    cube(Math.cos(a) * size, cy + Math.sin(a) * size, 0.55, k % 2 ? "green" : "dark-green");
    if (k % 3 === 0) cube(Math.cos(a) * size, cy + Math.sin(a) * size, 0.24, "bright-red", 0.3);
  }
  for (const t of [-0.32, 0, 0.32]) cube(t, cy - size - (t ? 0.08 : 0), t ? 0.4 : 0.3, "bright-red", 0.26);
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

/** A lip of white plates around a roof, drooping over the edge here and there. */
function snowLip(p, roof, rng, low) {
  const y = roof.y + roof.h;
  const { x, z, w, d } = roof;
  p.box(x, y, z - d / 2, w + 0.9, 0.5, 1.1, "white");
  p.box(x, y, z + d / 2, w + 0.9, 0.5, 1.1, "white");
  p.box(x - w / 2, y, z, 1.1, 0.5, d + 0.9, "white");
  p.box(x + w / 2, y, z, 1.1, 0.5, d + 0.9, "white");
  const step = low ? 5 : 2.6;
  const droop = (px, pz, alongX) => {
    const len = rng.range(0.8, 2);
    p.box(px, y - rng.range(0.3, 1), pz, alongX ? len : 0.35, 1, alongX ? 0.35 : len, "white");
  };
  for (let t = -w / 2 + 1; t < w / 2 - 0.6; t += step * rng.range(0.7, 1.3)) for (const s of [-1, 1]) if (rng.chance(0.7)) droop(x + t, z + s * (d / 2 + 0.36), true);
  for (let t = -d / 2 + 1; t < d / 2 - 0.6; t += step * rng.range(0.7, 1.3)) for (const s of [-1, 1]) if (rng.chance(0.7)) droop(x + s * (w / 2 + 0.36), z + t, false);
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

function dressBuildings(p, city, out, rng, low) {
  for (const door of findDoors(city)) wreath(p, door);
  for (const roof of findRoofs(city)) snowLip(p, roof, rng, low);
  const schemes = [BULB_COLORS, [WARM, "#fff0c9"], ["#ff4a3a", WARM], ["#35d05a", "#ff4a3a", WARM]];
  findEaves(city).forEach((b, k) => {
    const colors = schemes[k % schemes.length];
    const step = low ? 3.4 : 2;
    const hw = b.w / 2 + 0.3;
    const hd = b.d / 2 + 0.3;
    let i = 0;
    const add = (x, z) => out.bulbs.push({ x, y: b.y + 0.1, z, color: colors[i++ % colors.length], size: 0.5 });
    for (let t = -hw; t < hw; t += step) add(b.x + t, b.z + hd);
    for (let t = -hd; t < hd; t += step) add(b.x + hw, b.z - t);
    for (let t = -hw; t < hw; t += step) add(b.x - t, b.z - hd);
    for (let t = -hd; t < hd; t += step) add(b.x - hw, b.z + t);
  });
}

function dressStreets(p, city, out, rng, low) {
  const { colliders } = city;
  const clear = (x, z, r) => colliders.every((c) => Math.abs(x - c.x) > c.w / 2 + r || Math.abs(z - c.z) > c.d / 2 + r);
  for (const lot of city.lots) {
    const r = lot.rect;
    const c = r.half - 1.2; // the corner lamps
    for (const side of [-1, 1]) {
      const z = r.cz + side * c;
      garland(out, { x: r.cx - c, y: 7.5, z }, { x: r.cx + c, y: 7.5, z }, { sag: 1.5, step: low ? 3 : 1.8 });
    }
    // candy canes either side of the way in, on the kerb
    const front = r.cz + r.facing * (r.half - 0.55);
    for (const s of [-1, 1]) if (clear(r.cx + s * 5, front, 0.35)) candyCane(p, r.cx + s * 5, front, { height: 4.8, dir: -s });
    if (lot.kind === "park" || lot.kind === "residential" || lot.kind === "plaza") {
      if (lot.id === CAROUSEL_LOT || lot.id === RINK_LOT) continue;
      for (let tries = 0; tries < 24; tries++) {
        const x = r.cx + rng.range(-11, 11);
        const z = r.cz + rng.range(-11, 11);
        if (Math.abs(x - r.cx) < 3.2 || Math.abs(z - r.cz) < 3.2 || !clear(x, z, 2.1)) continue;
        snowman(p, x, z, r.facing === 1 ? 0 : 2, { scarf: rng.pick(["bright-red", "bright-green", "dark-azure"]), hat: rng.pick(["black", "dark-blue", "dark-red"]) });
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

function buildForest(p, city, track, rng, low) {
  const { half } = city.layout;
  const { bounds } = city;
  const steps = city.items.filter((i) => i.t === "cyl" && !i.g && i.r > 3 && Math.max(Math.abs(i.x), Math.abs(i.z)) > half);
  const samples = [];
  for (let s = 0; s < track.length; s += 5) samples.push(samplePath(track, s));
  const count = low ? 130 : 300;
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
    const size = rng.range(0.9, 1.9);
    snowyPine(p, x, z, size, y, rng.pick(["green", "dark-green", "dark-green"]), { seg: low ? 6 : 8, solid: near });
    placed.push({ x, z });
    i++;
  }
}

/* ----------------------------------------------------------------- build */

/**
 * All static decorations for a compiled Pilleland.
 * @returns items, colliders and heights (same shape as the compiler's), plus
 * bulbs, wires, glows, light pools and extra lamp heads for the night pass.
 */
export function buildChristmas(city, { low = false } = {}) {
  const plan = planChristmas(city);
  const p = new Parts();
  const out = { bulbs: [], wires: [], glows: [], pools: [], lamps: [], star: null };
  const track = trainPath(city.layout);

  p.push(plan.tree.x, plan.tree.z, 0);
  buildTree(p, out, createRng(2512), low);
  p.pop();
  out.glows.push({ ...out.star, color: "#ffe9a0", size: 30 });
  out.pools.push({ x: plan.tree.x, z: plan.tree.z, color: WARM, size: 46 });
  buildMarket(p, out, plan, createRng(612));
  p.push(plan.rink.x, plan.rink.z, 0);
  buildRink(p, out, createRng(77));
  p.pop();
  p.push(plan.carousel.x, plan.carousel.z, 0);
  buildCarouselBase(p, out, createRng(78));
  p.pop();
  dressBuildings(p, city, out, createRng(1224), low);
  dressStreets(p, city, out, createRng(1225), low);
  buildTrack(p, track);
  buildForest(p, city, track, createRng(106), low);

  return { plan, track, items: p.items, colliders: p.colliders, heights: p.heights, ...out };
}
