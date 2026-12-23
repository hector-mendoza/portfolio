import * as THREE from "three";
import { mergeGeometries, toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { shapeDef } from "../christmas-shapes.js";

const TAU = Math.PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/** Collects triangles; everything ends up as plain position + normal, like the bricks. */
class Soup {
  constructor() {
    this.pos = [];
  }

  tri(a, b, c) {
    this.pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  }

  quad(a, b, c, d) {
    this.tri(a, b, c);
    this.tri(a, c, d);
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    return g;
  }
}

/** Drops slivers and uvs, then smooths only across edges flatter than `crease`. */
function finish(geometry, crease = 0.75) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  for (const name of Object.keys(g.attributes)) if (name !== "position") g.deleteAttribute(name);
  g.clearGroups();
  const src = g.attributes.position.array;
  const keep = [];
  const [a, b, c] = [V(), V(), V()];
  for (let i = 0; i < src.length; i += 9) {
    a.fromArray(src, i);
    b.fromArray(src, i + 3).sub(a);
    c.fromArray(src, i + 6).sub(a);
    if (b.cross(c).lengthSq() > 1e-12) for (let k = 0; k < 9; k++) keep.push(src[i + k]);
  }
  const clean = new THREE.BufferGeometry();
  clean.setAttribute("position", new THREE.Float32BufferAttribute(keep, 3));
  const out = toCreasedNormals(clean, crease);
  if (g !== geometry) g.dispose();
  geometry.dispose();
  return out;
}

/** Segments round a curve: a berry gets a fraction of what a snowman's body does. */
const around = (seg, detail, least = 5) => Math.max(Math.min(seg, least), Math.round(seg * detail));

/**
 * One builder per definition type. `detail` is 1 for big pieces on a fast
 * machine and falls with the size of the piece; `low` drops bevels and needles.
 */
const builders = {
  ball(def, low, detail) {
    const seg = around(def.seg ?? 18, detail, low ? 4 : 5);
    return finish(new THREE.SphereGeometry(1, seg, Math.max(3, Math.round(seg * 0.66))), seg < 6 ? 0.2 : 1.2);
  },

  lathe(def, low, detail) {
    const arc = def.arc ?? TAU;
    const seg = def.arc ? Math.ceil((def.seg ?? 16) * (low ? 0.5 : 1)) : around(def.seg ?? 16, detail);
    // LatheGeometry faces outward for profiles that run upward: start from the bottom
    let pts = def.pts;
    if (def.closed || def.arc) pts = [...pts, pts[0]];
    else if (pts[0][1] > pts.at(-1)[1]) pts = [...pts].reverse();
    const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(0, r), y)), seg, 0, arc);
    return finish(g, def.crease ?? 0.75);
  },

  extrude(def, low, detail) {
    const toPath = (pts, T) => new T(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    if (def.peak) {
      // a faceted star: both faces rise to a point in the middle
      const soup = new Soup();
      const n = def.pts.length;
      for (let i = 0; i < n; i++) {
        const [a, b] = [def.pts[i], def.pts[(i + 1) % n]];
        for (const s of [1, -1]) {
          const tri = [V(a[0], a[1], 0), V(b[0], b[1], 0), V(0, 0, s * def.peak)];
          if (s > 0) soup.tri(...tri);
          else soup.tri(tri[1], tri[0], tri[2]);
        }
      }
      return finish(soup.build(), 0.1);
    }
    const outline = toPath(def.pts, THREE.Shape);
    for (const hole of def.holes ?? []) outline.holes.push(toPath(hole, THREE.Path));
    const b = low || detail < 0.6 ? 0 : (def.bevel ?? 0);
    const g = new THREE.ExtrudeGeometry(outline, { depth: def.depth - b * 2, bevelEnabled: b > 0, bevelSize: b, bevelOffset: -b, bevelThickness: b, bevelSegments: 1, curveSegments: 1 });
    g.translate(0, 0, -def.depth / 2 + b);
    return finish(g, def.crease ?? 0.6);
  },

  rbox(def, low, detail) {
    const { w, h, d } = def;
    const b = Math.min(def.b, w * 0.45, h * 0.45, d * 0.45);
    if (low || b <= 0 || detail < 0.6) {
      const g = new THREE.BoxGeometry(w, h, d);
      g.translate(0, h / 2, 0);
      return finish(g, 0.1);
    }
    // a chamfered box: six faces, twelve edge strips, eight corners
    const soup = new Soup();
    const half = [w / 2, h / 2, d / 2];
    const corner = (sx, sy, sz, axis) => {
      const s = [sx, sy, sz];
      const v = s.map((sign, i) => sign * (i === axis ? half[i] : half[i] - b));
      return V(v[0], v[1] + h / 2, v[2]);
    };
    const face = (a, bb, c, dd, out) => {
      const n = bb.clone().sub(a).cross(c.clone().sub(a));
      if (n.dot(out) < 0) [bb, dd] = [dd, bb];
      soup.quad(a, bb, c, dd);
    };
    for (let axis = 0; axis < 3; axis++) {
      const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
      const at = (sa, su, sv, on = axis) => {
        const s = [0, 0, 0];
        s[axis] = sa;
        s[u] = su;
        s[v] = sv;
        return corner(...s, on);
      };
      for (const sa of [1, -1]) {
        const out = V(...[0, 1, 2].map((i) => (i === axis ? sa : 0)));
        face(at(sa, -1, -1), at(sa, 1, -1), at(sa, 1, 1), at(sa, -1, 1), out);
      }
      for (const su of [1, -1]) {
        for (const sv of [1, -1]) {
          const out = V(...[0, 1, 2].map((i) => (i === u ? su : i === v ? sv : 0)));
          face(at(-1, su, sv, u), at(1, su, sv, u), at(1, su, sv, v), at(-1, su, sv, v), out);
        }
      }
    }
    for (const sx of [1, -1]) {
      for (const sy of [1, -1]) {
        for (const sz of [1, -1]) {
          const [p, q, r] = [0, 1, 2].map((axis) => corner(sx, sy, sz, axis));
          if (sx * sy * sz > 0) soup.tri(p, q, r);
          else soup.tri(p, r, q);
        }
      }
    }
    return finish(soup.build(), 0.1);
  },

  loft(def, low) {
    const radial = around(def.radial ?? 10, low ? 0.7 : 1, 4);
    const path = def.path.map(([x, y, z, r, r2]) => ({ c: V(x, y, z), rx: r, ry: r2 ?? r }));
    const n = path.length;
    const fixed = def.side ? V(...def.side).normalize() : null;
    let prev = null;
    const frames = path.map((p, i) => {
      const t = path[Math.min(n - 1, i + 1)].c.clone().sub(path[Math.max(0, i - 1)].c).normalize();
      let side = fixed ? fixed.clone() : (prev ?? (Math.abs(t.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0).cross(t)));
      side = side.addScaledVector(t, -side.dot(t)).normalize();
      if (!fixed) prev = side.clone();
      return { ...p, t, side, up: t.clone().cross(side).normalize() };
    });
    const ring = (f, shift, k) =>
      Array.from({ length: radial }, (_, j) => {
        const a = (j / radial) * TAU;
        return f.c.clone().addScaledVector(f.t, shift).addScaledVector(f.side, Math.cos(a) * f.rx * k).addScaledVector(f.up, Math.sin(a) * f.ry * k);
      });
    const rings = frames.map((f) => ring(f, 0, 1));
    const cap = (f, dir) => {
      const r = Math.min(f.rx, f.ry) * (def.flat ? 0 : (def.round ?? 0.9));
      return { rings: r ? [0.5, 0.86].map((s) => ring(f, dir * r * s, Math.sqrt(1 - s * s))) : [], tip: f.c.clone().addScaledVector(f.t, dir * r) };
    };
    const head = cap(frames[0], -1);
    const foot = cap(frames[n - 1], 1);
    const all = [...head.rings.reverse(), ...rings, ...foot.rings];
    const soup = new Soup();
    for (let i = 0; i < all.length - 1; i++) {
      for (let j = 0; j < radial; j++) {
        const k = (j + 1) % radial;
        soup.quad(all[i][j], all[i][k], all[i + 1][k], all[i + 1][j]);
      }
    }
    for (let j = 0; j < radial; j++) {
      const k = (j + 1) % radial;
      soup.tri(head.tip, all[0][k], all[0][j]);
      soup.tri(foot.tip, all.at(-1)[j], all.at(-1)[k]);
    }
    return finish(soup.build(), def.crease ?? 1.0);
  },

  /** The grid runs along the helix, so stripe edges stay crisp all the way round the hook. */
  cane({ height, r, hook, half }, low, detail) {
    const radial = around(10, detail, 6);
    const pitch = r * (r < 0.1 ? 6 : 4.4);
    const bend = Math.PI * 1.12;
    const length = height + (hook ? hook * bend : 0);
    const at = (s, a) => {
      const d = Math.min(length, Math.max(0, s));
      const [cos, sin] = [Math.cos(a) * r, Math.sin(a) * r];
      if (d <= height || !hook) return V(cos, d, sin);
      const t = (d - height) / hook;
      const out = hook - Math.cos(t) * (hook + cos * -1);
      return V(out, height + Math.sin(t) * (hook - cos), sin);
    };
    const soup = new Soup();
    const steps = low || detail < 0.6 ? 1 : 2;
    const turns = Math.ceil(length / pitch) + 1;
    for (let i = -1; i < turns; i++) {
      for (let k = 0; k < steps; k++) {
        const s0 = (i + half * 0.5 + (k / steps) * 0.5) * pitch;
        const s1 = s0 + (0.5 / steps) * pitch;
        for (let j = 0; j < radial; j++) {
          const [a0, a1] = [(j / radial) * TAU, ((j + 1) / radial) * TAU];
          const [l0, l1] = [(j / radial) * pitch, ((j + 1) / radial) * pitch];
          soup.quad(at(s0 + l0, a0), at(s1 + l0, a0), at(s1 + l1, a1), at(s0 + l1, a1));
        }
      }
    }
    if (!half) {
      // round off the tip
      const end = at(length, Math.PI / 2).add(at(length, -Math.PI / 2)).multiplyScalar(0.5);
      const tip = new THREE.SphereGeometry(r * 0.99, radial, Math.ceil(radial / 2)).toNonIndexed();
      tip.translate(end.x, end.y, end.z);
      soup.pos.push(...tip.attributes.position.array);
      tip.dispose();
    }
    return finish(soup.build(), 1.2);
  },

  tier({ points, snow }, low) {
    const n = low ? 6 : points;
    const soup = new Soup();
    const tip = V(0, 1, 0);
    const edge = Array.from({ length: n * 2 }, (_, i) => {
      const a = (i / (n * 2)) * TAU;
      const out = i % 2 ? 0.74 : 1;
      return V(Math.cos(a) * out, i % 2 ? 0.1 : 0, Math.sin(a) * out);
    });
    const m = edge.length;
    if (!snow) {
      const mid = V(0, 0.16, 0);
      for (let i = 0; i < m; i++) {
        soup.tri(tip, edge[(i + 1) % m], edge[i]);
        soup.tri(mid, edge[i], edge[(i + 1) % m]);
      }
      return finish(soup.build(), 0.2);
    }
    // a cap that follows the ridges and lies a little proud of them
    const over = edge.map((e, i) => tip.clone().lerp(e, i % 2 ? 0.46 : 0.72));
    const top = V(0, 1.05, 0);
    const lifted = over.map((e) => V(e.x * 1.05, e.y + 0.07, e.z * 1.05));
    for (let i = 0; i < m; i++) {
      const k = (i + 1) % m;
      soup.tri(top, lifted[k], lifted[i]);
      soup.quad(lifted[i], lifted[k], over[k], over[i]);
    }
    return finish(soup.build(), 0.9);
  },

  /** A fir sprig: a raised spine, needles as teeth down both sides, the tip curling up. */
  bough({ teeth, snow }, low) {
    const n = low ? 3 : teeth;
    const soup = new Soup();
    const drop = (t) => -0.34 * t * t + 0.12 * Math.max(0, t - 0.7);
    const width = (t) => 0.36 * Math.sin(Math.PI * Math.min(1, 0.22 + t * 0.78));
    const spine = [];
    const rim = [[], []];
    for (let i = 0; i <= n * 2; i++) {
      const t = i / (n * 2);
      const out = i % 2 ? 1 : 0.55;
      spine.push(V(0, drop(t) + 0.12 * (1 - t * 0.6), t));
      for (const s of [0, 1]) rim[s].push(V((s ? 1 : -1) * width(t) * out, drop(t) - (i % 2 ? 0.05 : 0), Math.min(1, t + (i % 2 ? 0.06 : 0))));
    }
    if (snow) {
      const lift = (v, k) => V(v.x * k, v.y + 0.05, v.z);
      const last = n * 2 - 1;
      for (let i = 1; i < last; i++) {
        for (const s of [0, 1]) {
          const [a, b] = [spine[i], spine[i + 1]].map((v) => lift(v, 1));
          const [c, d] = [i, i + 1].map((k) => lift(spine[k].clone().lerp(rim[s][k], k === 1 || k === last ? 0.25 : 0.72), 1));
          if (s) soup.quad(a, b, d, c);
          else soup.quad(a, c, d, b);
        }
      }
      return finish(soup.build(), 1.2);
    }
    for (let i = 0; i < n * 2; i++) {
      for (const s of [0, 1]) {
        const [a, b, c, d] = [spine[i], spine[i + 1], rim[s][i + 1], rim[s][i]];
        if (s) soup.quad(a, b, c, d);
        else soup.quad(a, d, c, b);
      }
      // the underside, so it never shows through from the street
      soup.quad(rim[0][i], rim[1][i], rim[1][i + 1], rim[0][i + 1]);
    }
    return finish(soup.build(), 0.35);
  },

  wreath({ around, tube }, low) {
    const n = low ? 14 : around;
    const m = low ? 5 : 7;
    const at = (i, j) => {
      const a = (i / n) * TAU;
      const b = (j / m) * TAU + (i % 2) * (Math.PI / m);
      const r = tube * ((i + j) % 2 ? 1.16 : 0.8);
      return V(Math.cos(a) * (1 + Math.cos(b) * r), Math.sin(a) * (1 + Math.cos(b) * r), Math.sin(b) * r);
    };
    const soup = new Soup();
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) soup.quad(at(i, j), at((i + 1) % n || n, j), at((i + 1) % n || n, j + 1), at(i, j + 1));
    return finish(soup.build(), 0.2);
  },

  group(def, low, detail) {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const list = def.parts.map(({ def: child, at = [0, 0, 0], rot = [0, 0, 0], k = 1 }) => {
      const real = typeof child === "string" ? shapeDef(child) : child;
      const g = builders[real.type](real, low, detail);
      const scale = Array.isArray(k) ? k : [k, k, k];
      return g.applyMatrix4(m.compose(V(...at), q.setFromEuler(e.set(rot[0], rot[1], rot[2], "YXZ")), V(...scale)));
    });
    const out = mergeGeometries(list, false);
    for (const g of list) g.dispose();
    return out;
  },
};

/** Geometry for a "shape" item, built once per name and level of detail. */
export function createShapes({ low = false } = {}) {
  const cache = new Map();
  const get = (item) => {
    const size = Math.max(item.w, item.h, item.d);
    const detail = (size > 1.4 ? 1 : size > 0.6 ? 0.68 : 0.42) * (low ? 0.7 : 1);
    const key = `${item.shape}|${detail}`;
    let g = cache.get(key);
    if (!g) {
      let def = shapeDef(item.shape);
      if (low && def.low) def = shapeDef(def.low);
      g = builders[def.type](def, low, detail);
      cache.set(key, g);
    }
    return g;
  };
  get.dispose = () => {
    for (const g of cache.values()) g.dispose();
    cache.clear();
  };
  return get;
}
