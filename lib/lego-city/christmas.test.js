import { Matrix4 } from "three";
import { describe, expect, it } from "vitest";
import { compileCity } from "./compile.js";
import { christmasFromQuery, CHRISTMAS_STORAGE_KEY, isChristmasSeason, readChristmasChoice, resolveChristmas, saveChristmasChoice } from "./christmas.js";
import { TRAIN, TREE } from "./christmas-models.js";
import {
  buildChristmas,
  christmasColliders,
  christmasLoops,
  findDoors,
  findPeople,
  FLYOVER,
  hiddenForChristmas,
  planChristmas,
  RINK,
  sampleCurve,
  SLEIGH_RING,
  SLEIGH_TOUR,
} from "./christmas-village.js";
import { studSpots } from "./three/collectibles.js";
import { samplePath, Traffic } from "./traffic.js";
import { Baker } from "./three/christmas-baker.js";
import { createGeometries, geometryFor, itemMatrix } from "./three/geometry.js";

const storage = (value) => {
  const map = new Map(value === undefined ? [] : [[CHRISTMAS_STORAGE_KEY, value]]);
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, String(v)) };
};
const blocked = {
  getItem() {
    throw new Error("denied");
  },
  setItem() {
    throw new Error("denied");
  },
};
const SUMMER = new Date(2026, 6, 14);
const XMAS = new Date(2026, 11, 24);

describe("christmas activation", () => {
  it("is in season from Dec 1 to Jan 6, both included", () => {
    expect(isChristmasSeason(new Date(2026, 10, 30, 23, 59))).toBe(false);
    expect(isChristmasSeason(new Date(2026, 11, 1))).toBe(true);
    expect(isChristmasSeason(new Date(2026, 11, 31))).toBe(true);
    expect(isChristmasSeason(new Date(2027, 0, 6, 23, 59))).toBe(true);
    expect(isChristmasSeason(new Date(2027, 0, 7))).toBe(false);
  });

  it("reads ?xmas=1 and ?xmas=0 and ignores anything else", () => {
    expect(christmasFromQuery("?xmas=1")).toBe(true);
    expect(christmasFromQuery("?city=paris&xmas=0")).toBe(false);
    expect(christmasFromQuery("?xmas=maybe")).toBe(null);
    expect(christmasFromQuery("")).toBe(null);
  });

  it("lets the link win, then the saved choice, then the calendar", () => {
    expect(resolveChristmas({ date: SUMMER, storage: storage() })).toBe(false);
    expect(resolveChristmas({ date: XMAS, storage: storage() })).toBe(true);
    expect(resolveChristmas({ date: XMAS, storage: storage("0") })).toBe(false);
    expect(resolveChristmas({ date: SUMMER, storage: storage("1") })).toBe(true);
    expect(resolveChristmas({ search: "?xmas=1", date: SUMMER, storage: storage("0") })).toBe(true);
    expect(resolveChristmas({ search: "?xmas=0", date: XMAS, storage: storage("1") })).toBe(false);
  });

  it("remembers the choice and survives blocked storage", () => {
    const s = storage();
    saveChristmasChoice(s, true);
    expect(readChristmasChoice(s)).toBe(true);
    saveChristmasChoice(s, false);
    expect(readChristmasChoice(s)).toBe(false);
    expect(() => saveChristmasChoice(blocked, true)).not.toThrow();
    expect(readChristmasChoice(blocked)).toBe(null);
    expect(resolveChristmas({ storage: blocked, date: XMAS })).toBe(true);
    expect(resolveChristmas({ storage: null, date: SUMMER })).toBe(false);
  });
});

describe("christmas village", () => {
  const city = compileCity();
  const before = JSON.stringify({ items: city.items.length, colliders: city.colliders, heights: city.heights, first: city.items.slice(0, 500) });
  const village = buildChristmas(city);
  const plan = planChristmas(city);
  const { layout } = city;

  /** Distance from a point to the tram line. */
  const toTram = (x, z) => {
    const pts = city.route.points;
    let best = Infinity;
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = [pts[i - 1], pts[i]];
      const [dx, dz] = [b.x - a.x, b.z - a.z];
      const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
      best = Math.min(best, Math.hypot(x - a.x - dx * t, z - a.z - dz * t));
    }
    return best;
  };
  const overlap = (a, b) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 - 0.01 && Math.abs(a.z - b.z) < (a.d + b.d) / 2 - 0.01;

  it("leaves the compiled city untouched", () => {
    expect(JSON.stringify({ items: city.items.length, colliders: city.colliders, heights: city.heights, first: city.items.slice(0, 500) })).toBe(before);
  });

  it("is deterministic, and lighter on low quality", () => {
    const again = buildChristmas(city);
    for (const key of ["items", "fine", "models", "bulbs"]) expect(again[key], key).toEqual(village[key]);
    const low = buildChristmas(city, { low: true });
    expect(low.items.length).toBeLessThanOrEqual(village.items.length);
    const copies = ({ models }) => models.reduce((n, { places }) => n + places.length, 0);
    expect(copies(low)).toBeLessThan(copies(village) * 0.85);
    expect(low.bulbs.length).toBeLessThan(village.bulbs.length * 0.75);
  });

  it("keeps the market, the tree and every other obstacle clear of the tram", () => {
    for (const c of village.colliders) {
      const reach = Math.hypot(c.w, c.d) / 2;
      expect(toTram(c.x, c.z) - reach, `obstacle at ${c.x},${c.z}`).toBeGreaterThan(3.2);
    }
    expect(toTram(plan.tree.x, plan.tree.z)).toBeGreaterThan(TREE.radius + 11);
  });

  it("keeps the market on its closed street, off every lot", () => {
    for (const s of plan.stalls) {
      expect(Math.abs(s.z - plan.market.z)).toBeLessThan(plan.market.half);
      expect(s.x).toBeGreaterThan(plan.market.x0);
      expect(s.x).toBeLessThan(plan.market.x1);
    }
    for (const lot of city.lots) {
      const block = { x: lot.rect.cx, z: lot.rect.cz, w: lot.rect.size, d: lot.rect.size };
      for (const s of plan.stalls) expect(overlap(block, { x: s.x, z: s.z, w: 6.6, d: 3.8 }), `stall in ${lot.id}`).toBe(false);
      expect(overlap(block, { ...plan.tree, w: TREE.fence * 2, d: TREE.fence * 2 }), `tree in ${lot.id}`).toBe(false);
    }
  });

  it("never puts an obstacle into a building or a neighbour's", () => {
    const own = christmasColliders(city, []).filter((c) => c.w < 390 && c.d < 390);
    const lamps = (c) => Math.min(c.w, c.d) < 1.5;
    for (const c of village.colliders) {
      for (const o of own) if (!lamps(o) || !lamps(c)) expect(overlap(c, o), `${c.x},${c.z} hits ${o.lot} ${o.x},${o.z}`).toBe(false);
    }
  });

  it("only clears the two parks and the woods, never a landmark's bricks", () => {
    const hide = hiddenForChristmas(city);
    const gone = city.items.filter(hide);
    expect(gone.length).toBeGreaterThan(0);
    for (const i of gone) {
      const lot = city.lots.find((l) => Math.abs(i.x - l.rect.cx) <= l.rect.half && Math.abs(i.z - l.rect.cz) <= l.rect.half);
      if (lot) expect(["north-park", "east-park"]).toContain(lot.id);
      else expect(Math.max(Math.abs(i.x), Math.abs(i.z))).toBeGreaterThan(layout.half);
    }
    expect(city.items.filter((i) => i.g).some(hide)).toBe(false);
  });

  it("leaves a way through the market and onto the ice", () => {
    const solid = christmasColliders(city, village.colliders);
    const free = (x, z) => solid.every((c) => Math.abs(x - c.x) >= c.w / 2 + 1.1 || Math.abs(z - c.z) >= c.d / 2 + 1.1);
    expect(free(plan.walk.x, plan.walk.z)).toBe(true);
    for (let x = plan.walk.x; x > plan.tree.x + TREE.fence + 1.2; x -= 1) expect(free(x, plan.market.z), `aisle at ${x}`).toBe(true);
    const gate = plan.rink.z + RINK.d / 2 + 0.4;
    for (let z = gate - 3; z < gate + 2; z += 0.5) expect(free(plan.rink.x, z), `rink gate at ${z}`).toBe(true);
    for (const loop of plan.strolls) for (const p of loop) expect(free(p.x, p.z), `stroll corner ${p.x},${p.z}`).toBe(true);
  });

  it("keeps every gold stud within a walker's reach", () => {
    const [radius, pickup] = [1.1, 2.2]; // the player's own numbers
    const res = 4; // grid cells per stud: a coarser one closes gaps the player fits through
    const half = Math.ceil(city.bounds) * res;
    const size = half * 2 + 1;
    const cell = (x, z) => (z + half) * size + x + half;
    const flood = (colliders) => {
      const taken = new Uint8Array(size * size);
      const range = (c, w) => [Math.max(-half, Math.floor((c - w / 2 - radius) * res) + 1), Math.min(half, Math.ceil((c + w / 2 + radius) * res) - 1)];
      for (const c of colliders) {
        const [x0, x1] = range(c.x, c.w);
        const [z0, z1] = range(c.z, c.d);
        for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) taken[cell(x, z)] = 1;
      }
      const seen = new Uint8Array(size * size);
      const queue = [cell(Math.round(plan.walk.x * res), Math.round(plan.walk.z * res))];
      seen[queue[0]] = 1;
      for (let i = 0; i < queue.length; i++) {
        const x = queue[i] % size;
        const z = (queue[i] - x) / size;
        for (const [nx, nz] of [[x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]]) {
          const n = nz * size + nx;
          if (nx < 0 || nz < 0 || nx >= size || nz >= size || seen[n] || taken[n]) continue;
          seen[n] = 1;
          queue.push(n);
        }
      }
      return ({ x, z }) => {
        const reach = Math.ceil(pickup * res);
        for (let dz = -reach; dz <= reach; dz++) {
          for (let dx = -reach; dx <= reach; dx++) {
            if (Math.hypot(dx, dz) < pickup * res && seen[cell(Math.round(x * res) + dx, Math.round(z * res) + dz)]) return true;
          }
        }
        return false;
      };
    };
    const spots = studSpots(city);
    expect(spots.filter(flood(city.colliders))).toHaveLength(spots.length);
    const winter = flood(christmasColliders(city, village.colliders));
    expect(spots.filter((s) => !winter(s))).toEqual([]);
  });

  it("reroutes traffic around the market, without collisions", () => {
    const loops = christmasLoops(city, city.dynamic.filter((d) => d.kind === "car").map((d) => d.plan), plan.closed);
    expect(loops).toHaveLength(city.dynamic.filter((d) => d.kind === "car").length);
    for (const { path } of loops) {
      for (let s = 0; s < path.length; s += 2) {
        const p = samplePath(path, s);
        const inside = p.x > plan.closed.x0 && p.x < plan.closed.x1 && p.z > plan.closed.z0 && p.z < plan.closed.z1;
        expect(inside).toBe(false);
      }
    }
    const sim = new Traffic(loops, { seed: 12, intersections: city.intersections });
    for (let t = 0; t < 60; t += 0.05) sim.update(0.05);
    expect(sim.cars.some((c) => c.stuck > 40)).toBe(false);
  });

  it("runs the train on a closed loop outside the streets and inside the walls", () => {
    const { track } = village;
    for (let s = 0; s < track.length; s += 2) {
      const p = samplePath(track, s);
      const edge = Math.max(Math.abs(p.x), Math.abs(p.z));
      expect(edge + 2.8).toBeLessThan(city.bounds - 3);
      const hitsRoad = Math.abs(p.x) < layout.half && Math.abs(p.z) < layout.half;
      if (hitsRoad) expect(Math.hypot(layout.half - Math.abs(p.x), layout.half - Math.abs(p.z))).toBeLessThan(TRAIN.corner);
      for (const c of village.colliders) expect(Math.hypot(c.x - p.x, c.z - p.z), `obstacle on the rails at ${c.x},${c.z}`).toBeGreaterThan(3.2);
    }
    expect(TRAIN.cars.reduce((a, b) => a + b, 0)).toBeLessThan(track.length / 4);
  });

  it("flies the camera and the sleigh clear of everything solid", () => {
    const hide = hiddenForChristmas(city);
    const boxes = [...city.items.filter((i) => !i.g && !hide(i)), ...village.items].map((i) => ({ x: i.x, z: i.z, w: i.w ?? i.r * 2, d: i.d ?? i.r * 2, y0: i.y, y1: i.y + i.h }));
    // the models by the room they really take up, wherever a copy stands
    const solid = (b) => ({ x: (b.min.x + b.max.x) / 2, z: (b.min.z + b.max.z) / 2, w: b.max.x - b.min.x, d: b.max.z - b.min.z, y0: b.min.y, y1: b.max.y });
    const baker = new Baker(createGeometries());
    const m = new Matrix4();
    const bounds = (geometry) => geometry.boundingBox ?? (geometry.computeBoundingBox(), geometry.boundingBox);
    for (const item of village.fine) boxes.push(solid(bounds(geometryFor(baker.geos, item)).clone().applyMatrix4(itemMatrix(item, m))));
    for (const { items, places } of village.models) {
      for (const mesh of baker.instances(items, places)) {
        for (let i = 0; i < mesh.count; i++) boxes.push(solid(bounds(mesh.geometry).clone().applyMatrix4((mesh.getMatrixAt(i, m), m))));
      }
    }
    const gap = ([x, y, z]) => {
      let best = Infinity;
      for (const b of boxes) best = Math.min(best, Math.hypot(Math.max(0, Math.abs(x - b.x) - b.w / 2), Math.max(0, Math.abs(z - b.z) - b.d / 2), Math.max(0, b.y0 - y, y - b.y1)));
      return best;
    };
    for (let u = 0; u <= 1; u += 0.01) {
      expect(gap(sampleCurve(FLYOVER.map((k) => k.pos), u)), `flyover at ${u.toFixed(2)}`).toBeGreaterThan(2.5);
      expect(gap(sampleCurve(SLEIGH_RING, u, true)), `ring at ${u.toFixed(2)}`).toBeGreaterThan(6);
      expect(gap(sampleCurve(SLEIGH_TOUR, u, true)), `tour at ${u.toFixed(2)}`).toBeGreaterThan(6);
    }
    expect(FLYOVER.at(-1)).toEqual({ pos: [250, 195, 315], look: [0, 6, 0] }); // the turntable's own view
  });

  it("dresses everyone who stands about, over their hair and hands only", () => {
    const people = findPeople(city);
    expect(people.length).toBeGreaterThan(12);
    const hide = hiddenForChristmas(city);
    for (const { x, z, yaw, covered } of people) {
      expect(covered.length, `${x},${z}`).toBeGreaterThan(4);
      expect(Math.abs(Math.sin(yaw * 2)), `facing at ${x},${z}`).toBeLessThan(0.2); // people stand square to the studs
      for (const i of covered) {
        expect(["head", "leftArm", "rightArm"]).toContain(i.part);
        expect(hide(i)).toBe(false);
      }
      const eyes = city.items.filter((i) => i.part === "head" && i.t === "cyl" && i.r === 0.14 && Math.hypot(i.x - x, i.z - z) < 1.3);
      expect(eyes.length).toBeGreaterThan(0);
      for (const eye of eyes) {
        expect(village.dressed.has(eye)).toBe(false);
        expect((eye.x - x) * -Math.sin(yaw) + (eye.z - z) * -Math.cos(yaw), "eyes in front").toBeGreaterThan(0.8);
      }
    }
    expect(village.dressed.size).toBe(people.reduce((n, p) => n + p.covered.length, 0));
  });

  it("hangs a wreath on every door", () => {
    expect(findDoors(city).length).toBeGreaterThan(40);
  });
});
