/**
 * Moulded pieces for Christmas mode: the curved, tapered and jagged elements
 * that plain bricks cannot do (sleigh panels, antlers, pine boughs, bows).
 * Pure data; `three/christmas-geometry.js` turns a definition into a mesh.
 *
 * Definition types
 *   ball     unit sphere (radius 1, centred)
 *   lathe    { pts: [[r, y]...], seg, arc }        turned about y; `arc` keeps only a slice
 *   extrude  { pts: [[x, y]...], holes, depth, bevel }  a panel in the x/y plane, centred on z
 *   loft     { path: [[x, y, z, r, r2?]...], radial, side, flat }  a tube of changing radius
 *   rbox     { w, h, d, b }                        a bevelled brick, y = bottom
 *   cane     { height, r, hook, pitch, half }      one colour of a helical candy stripe
 *   tier     { points, snow }                      one skirt of a pine, tip at y = 1
 *   bough    { teeth, snow }                       a fir sprig along +z, 0..1
 *   wreath   { around, tube }                      a leafy ring in the x/y plane
 *   group    { parts: [{ def, at, rot, k }] }      several of the above as one piece
 * Any of them can name a plainer piece as `low`, for phones.
 */
export const SHAPES = new Map();

export function define(name, def) {
  SHAPES.set(name, def);
  return name;
}

/** Definitions with their size in the name (`rbox:2:1:3:0.1`, `cane:4.8:0.3:0`) are made on demand. */
export function shapeDef(name) {
  const known = SHAPES.get(name);
  if (known) return known;
  const [type, ...rest] = name.split(":");
  const n = rest.map(Number);
  let def;
  if (type === "rbox") def = { type, w: n[0], h: n[1], d: n[2], b: n[3] };
  else if (type === "cane") def = { type, height: n[0], r: n[1], hook: n[2], half: n[3] };
  else throw new Error(`Unknown Christmas shape "${name}"`);
  SHAPES.set(name, def);
  return def;
}

const span = (list, k, pad = 0) => [Math.min(...list.map((p) => p[k])) - pad, Math.max(...list.map((p) => p[k])) + pad];

/** Width, top and depth of a piece, for the overlap tests. */
function shapeSize(name) {
  const def = shapeDef(name);
  if (def.size) return def.size;
  switch (def.type) {
    case "rbox":
      return [def.w, def.h, def.d];
    case "cane":
      return [def.hook * 2 + def.r * 2, def.height + def.hook + def.r, def.r * 2];
    case "lathe": {
      const r = span(def.pts, 0)[1];
      return [r * 2, span(def.pts, 1)[1], r * 2];
    }
    case "extrude": {
      const [x0, x1] = span(def.pts, 0);
      return [Math.max(-x0, x1) * 2, span(def.pts, 1)[1], def.depth];
    }
    case "loft": {
      const r = span(def.path, 3)[1];
      const [x0, x1] = span(def.path, 0, r);
      const [z0, z1] = span(def.path, 2, r);
      return [Math.max(-x0, x1) * 2, span(def.path, 1, r)[1], Math.max(-z0, z1) * 2];
    }
    default:
      return [2, 1, 2];
  }
}

/**
 * Adds a piece to a part list. (x, y, z) is where its own origin goes; `k` scales it.
 * `m`: fine (moulded plastic, no seams), snow, metal, clear.
 */
export function shape(p, name, x, y, z, c, { k = 1, yaw = 0, pitch = 0, roll = 0, m = "fine", emissive = false, part } = {}) {
  const [wx, wz] = p.world(x, z);
  const scale = Array.isArray(k) ? k : [k, k, k];
  const size = shapeSize(name);
  const turned = yaw - (p.frame.rot * Math.PI) / 2;
  const item = { t: "shape", shape: name, x: wx, y, z: wz, w: size[0] * scale[0], h: size[1] * scale[1], d: size[2] * scale[2], k: scale, c, m };
  if (turned || pitch || roll) item.rot = { yaw: turned, pitch, roll };
  p.tag(item, { emissive, part });
  p.items.push(item);
  return item;
}

/** A one-off piece: the definition itself is the name, so equal pieces share one mesh. */
export function inline(def) {
  const name = JSON.stringify(def);
  if (!SHAPES.has(name)) SHAPES.set(name, def);
  return name;
}

/** A bevelled brick: same arguments as `Parts.box`, with real rounded-off edges. */
export function rbox(p, x, y, z, w, h, d, c, { b = 0.08, ...opts } = {}) {
  const n = (v) => Math.round(v * 100) / 100;
  return shape(p, `rbox:${n(w)}:${n(h)}:${n(d)}:${b}`, x, y, z, c, opts);
}

/** Catmull-Rom through points of any dimension, `per` samples a span. */
export function smooth(points, per = 6, closed = false) {
  const n = points.length;
  const out = [];
  const spans = closed ? n : n - 1;
  const at = (i) => (closed ? points[(i + n) % n] : points[Math.min(n - 1, Math.max(0, i))]);
  for (let i = 0; i < spans; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let j = 0; j < per; j++) {
      const t = j / per;
      out.push(b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)));
    }
  }
  if (!closed) out.push([...points[n - 1]]);
  return out;
}

export function star(points, outer, inner, turn = Math.PI / 2) {
  return Array.from({ length: points * 2 }, (_, i) => {
    const a = turn + (i / (points * 2)) * Math.PI * 2;
    const r = i % 2 ? inner : outer;
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
}

/** Outline of a circular arch: a slab that curves from -w/2 to w/2 and rises by `rise`. */
export function arch(w, rise, thick, n = 10) {
  const curve = (t, lift) => [(t - 0.5) * w, rise * (1 - (2 * t - 1) ** 2) + lift];
  const top = Array.from({ length: n + 1 }, (_, i) => curve(i / n, thick));
  const under = Array.from({ length: n + 1 }, (_, i) => curve(1 - i / n, 0));
  return [...top, ...under];
}

/* --------------------------------------------------------------- shared pieces */

const TAU = Math.PI * 2;
const circle = (r, n, y = 0) => Array.from({ length: n }, (_, i) => [Math.cos((i / n) * TAU) * r, y + Math.sin((i / n) * TAU) * r]);

define("ball", { type: "ball" });
define("bead", { type: "ball", seg: 8 });
define("pebble", { type: "ball", seg: 5 });
define("disc", { type: "lathe", pts: [[0, 0], [0.94, 0], [1, 0.06], [1, 0.94], [0.94, 1], [0, 1]], seg: 24 });
define("ring", { type: "lathe", pts: circle(0.16, 6).map(([x, y]) => [1 + x, y]), seg: 20, closed: true, crease: 1.2 });
define("band", { type: "lathe", pts: [[1, 0], [1.06, 0], [1.06, 1], [1, 1]], seg: 24, closed: true });
define("mound", { type: "lathe", pts: [[0, 1], [0.45, 0.88], [0.82, 0.45], [1, 0]], seg: 12, crease: 1.1 });
define("drip", { type: "lathe", pts: [[0, -1], [0.3, -0.48], [0.68, -0.04], [1, 0.14], [0, 0.3]], seg: 6, crease: 1.1 });
define("icicle", { type: "lathe", pts: [[0, -1], [0.5, -0.4], [1, 0]], seg: 5, crease: 1.1 });
define("bell", { type: "lathe", pts: [[0, 1], [0.3, 0.97], [0.46, 0.78], [0.54, 0.4], [0.72, 0.12], [1, 0], [0.92, -0.04], [0, 0.1]], seg: 16 });
define("star5", { type: "extrude", pts: star(5, 1, 0.45), depth: 0.3, peak: 0.42 });
define("cookie-star", { type: "extrude", pts: star(5, 1, 0.52), depth: 0.3, bevel: 0.06 });
const HEART = [[0, -1], [0.62, -0.38], [0.98, 0.18], [0.86, 0.66], [0.42, 0.78], [0, 0.42], [-0.42, 0.78], [-0.86, 0.66], [-0.98, 0.18], [-0.62, -0.38]];
define("heart", { type: "extrude", low: "heart-s", pts: smooth(HEART, 3, true), depth: 0.3, bevel: 0.06 });
define("heart-s", { type: "extrude", pts: HEART, depth: 0.3 });

const loop = (s) => ({
  type: "extrude",
  pts: smooth([[0, 0], [0.42, 0.5], [0.98, 0.5], [1.12, 0.06], [0.88, -0.3], [0.4, -0.22]], 3, true).map(([x, y]) => [x * s, y]),
  holes: [smooth([[0.3, 0.06], [0.52, 0.32], [0.86, 0.32], [0.94, 0.06], [0.76, -0.12], [0.5, -0.08]], 3, true).map(([x, y]) => [x * s, y])],
  depth: 0.42,
});
const tail = (s) => ({ type: "extrude", pts: [[0, 0], [0.34 * s, -0.1], [0.8 * s, -1.06], [0.5 * s, -0.98], [0.3 * s, -1.22]], depth: 0.16 });
define("bow", { type: "group", low: "bow-s", size: [2.2, 0.6, 0.5], parts: [{ def: loop(1) }, { def: loop(-1) }, { def: tail(1) }, { def: tail(-1) }, { def: { type: "rbox", w: 0.36, h: 0.4, d: 0.54, b: 0.08 }, at: [0, -0.18, 0] }] });

/** The same bow for places nobody gets close to: a fifth of the triangles. */
const petal = (s) => ({ type: "extrude", pts: [[0, 0], [0.46, 0.46], [1.02, 0.42], [1.02, -0.26], [0.42, -0.24]].map(([x, y]) => [x * s, y]), depth: 0.36 });
define("bow-s", { type: "group", size: [2, 0.6, 0.5], parts: [{ def: petal(1) }, { def: petal(-1) }, { def: tail(1) }, { def: tail(-1) }, { def: { type: "rbox", w: 0.34, h: 0.4, d: 0.5, b: 0 }, at: [0, -0.18, 0] }] });

define("wreath", { type: "wreath", around: 22, tube: 0.3 });
define("holly", { type: "extrude", pts: [[0, 0], [0.2, 0.22], [0.3, 0.14], [0.46, 0.34], [0.62, 0.2], [0.76, 0.26], [1, 0], [0.76, -0.26], [0.62, -0.2], [0.46, -0.34], [0.3, -0.14], [0.2, -0.22]], depth: 0.1 });

define("tier", { type: "tier", points: 9 });
define("tier-snow", { type: "tier", points: 9, snow: true });
define("bough", { type: "bough", teeth: 5 });
define("bough-snow", { type: "bough", teeth: 5, snow: true });

define("lamp-roof", { type: "lathe", pts: [[0, 0], [0.66, 0], [0.7, 0.06], [0.36, 0.34], [0.14, 0.42], [0.14, 0.56], [0, 0.6]], seg: 8, crease: 0.4 });
define("stud", { type: "lathe", pts: [[0, 0], [0.3, 0], [0.3, 0.2], [0, 0.2]], seg: 10 });
define("glass-lamp", { type: "lathe", pts: [[0, 0], [0.42, 0.06], [0.54, 0.4], [0.46, 0.72], [0, 0.78]], seg: 10 });
define("mug", {
  type: "group",
  size: [1.5, 1, 1],
  parts: [{ def: { type: "lathe", pts: [[0, 0], [0.44, 0], [0.5, 0.08], [0.5, 1], [0.42, 1], [0.42, 0.2], [0, 0.2]], seg: 14 } }, { def: { type: "loft", path: smooth([[0.46, 0.82, 0, 0.08], [0.86, 0.76, 0, 0.08], [0.86, 0.34, 0, 0.08], [0.46, 0.24, 0, 0.08]], 3), radial: 6, side: [0, 0, 1] } }],
});
define("jar", { type: "lathe", pts: [[0, 0], [0.46, 0], [0.5, 0.06], [0.5, 0.86], [0.36, 1], [0, 1]], seg: 14 });
define("sack", { type: "lathe", pts: [[0, 0], [0.86, 0.02], [1, 0.2], [0.98, 0.46], [0.78, 0.7], [0.52, 0.82], [0.66, 0.96], [0.7, 1], [0.5, 0.94], [0, 0.9]], seg: 14 });
define("finial", { type: "lathe", pts: [[0, 0], [0.7, 0], [0.8, 0.14], [0.44, 0.3], [0.34, 0.5], [0.72, 0.8], [0.8, 1.06], [0.58, 1.36], [0.24, 1.52], [0.12, 1.9], [0, 2.4]], seg: 14 });
define("picket", { type: "extrude", pts: [[-0.5, 0], [0.5, 0], [0.5, 0.8], [0, 1], [-0.5, 0.8]], depth: 1, bevel: 0.08 });

/** Gingerbread man: for the stall sign, and a plainer one for the trays. */
const GINGER = [[0, 1.0], [0.27, 0.9], [0.3, 0.6], [0.16, 0.44], [0.5, 0.42], [0.72, 0.34], [0.7, 0.14], [0.46, 0.1], [0.3, 0.06], [0.32, -0.3], [0.46, -0.76], [0.36, -0.98], [0.14, -0.94], [0, -0.42], [-0.14, -0.94], [-0.36, -0.98], [-0.46, -0.76], [-0.32, -0.3], [-0.3, 0.06], [-0.46, 0.1], [-0.7, 0.14], [-0.72, 0.34], [-0.5, 0.42], [-0.16, 0.44], [-0.3, 0.6], [-0.27, 0.9]];
define("ginger", { type: "extrude", low: "ginger-s", pts: smooth(GINGER, 2, true), depth: 0.24, bevel: 0.05 });
define("ginger-s", { type: "extrude", pts: GINGER, depth: 0.24 });
