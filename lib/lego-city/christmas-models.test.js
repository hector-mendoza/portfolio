import { PerspectiveCamera } from "three";
import { describe, expect, it } from "vitest";
import {
  carouselBase,
  carouselHorse,
  carouselTop,
  HORSES,
  isModelColor,
  reindeerParts,
  reins,
  santa,
  skates,
  sleighParts,
  trainVehicles,
  visitorHat,
  winterWear,
} from "./christmas-models.js";
import { minifig } from "./builders.js";
import { SHAPES } from "./christmas-shapes.js";
import { buildChristmas } from "./christmas-village.js";
import { compileCity } from "./compile.js";
import { Parts } from "./parts.js";
import { Baker } from "./three/christmas-baker.js";
import { createGeometries } from "./three/geometry.js";
import { VISITOR } from "./three/player.js";

const items = (model) => model.items ?? model;
const person = (hair, style) => {
  const p = new Parts();
  minifig(p, { hair, hairStyle: style });
  const eyes = p.items.filter((i) => i.part === "head" && i.c === "black" && Math.min(i.w ?? i.r * 2, i.h, i.d ?? i.r * 2) <= 0.11).length;
  winterWear(p, { hair, style });
  skates(p);
  return { p, eyes };
};

describe("christmas models", () => {
  const village = buildChristmas(compileCity());
  const moving = {
    ...Object.fromEntries(trainVehicles().map((v, i) => [`train ${i}`, items(v)])),
    ...Object.fromEntries(HORSES.map((h, i) => [`horse ${i}`, items(carouselHorse(h))])),
    "carousel base": items(carouselBase()),
    "carousel top": items(carouselTop()),
    sleigh: items(sleighParts()),
    santa: items(santa()),
    reins: items(reins(3)),
    reindeer: items(reindeerParts()),
    "lead reindeer": items(reindeerParts(true)),
    skater: person("black", "long").p.items,
    "visitor's hat": visitorHat(VISITOR),
  };
  const all = { ...moving, ...Object.fromEntries(village.models.map((m) => [m.name, m.items])), detail: village.fine };

  it("only uses colours that exist", () => {
    for (const [name, list] of Object.entries(all)) for (const i of list) expect(isModelColor(i.c), `${i.c} in ${name}`).toBe(true);
  });

  it.each([["high", false], ["low", true]])("moulds every piece cleanly on %s quality", (_, low) => {
    const baker = new Baker(createGeometries(), { low });
    for (const [name, list] of Object.entries(all)) {
      expect(list.length, name).toBeGreaterThan(0);
      for (const { geometry } of baker.layers(list)) {
        const { position, normal } = geometry.attributes;
        expect(position.array.every(Number.isFinite), `positions of ${name}`).toBe(true);
        let flat = 0;
        for (let i = 0; i < normal.count; i++) if (!normal.array[i * 4] && !normal.array[i * 4 + 1] && !normal.array[i * 4 + 2]) flat++;
        expect(flat, `corners without a direction in ${name}`).toBe(0);
        const { shade, far } = geometry.userData;
        for (const n of [shade, far, position.count]) expect(n % 3, name).toBe(0);
        expect(Math.max(shade, far)).toBeLessThanOrEqual(position.count);
      }
    }
    baker.dispose();
  });

  it("uses every named piece, and has a plainer one where it says so", () => {
    const used = new Set(Object.values(all).flat().map((i) => i.shape));
    const nested = JSON.stringify([...SHAPES.values()]);
    for (const [name, def] of SHAPES) {
      if (def.low) expect(SHAPES.has(def.low), def.low).toBe(true);
      expect(used.has(name) || nested.includes(`"${name}"`), `nothing uses "${name}"`).toBe(true);
    }
  });

  it("draws less of a model from afar, and all of it again up close", () => {
    const baker = new Baker(createGeometries());
    const [mesh] = baker.group(items(trainVehicles()[0])).children;
    const { geometry } = mesh;
    const camera = new PerspectiveCamera();
    const drawn = (z) => {
      camera.position.z = z;
      camera.updateMatrixWorld();
      mesh.onBeforeRender(null, null, camera);
      const { count } = geometry.drawRange;
      mesh.onAfterRender();
      return count;
    };
    expect(drawn(20)).toBe(Infinity);
    expect(drawn(400)).toBe(geometry.userData.far);
    expect(geometry.userData.far).toBeLessThan(geometry.attributes.position.count);
    expect(geometry.drawRange.count).toBe(Infinity);
  });

  it("leaves everyone their eyes when the hat goes on", () => {
    for (const hair of ["black", "reddish-brown"]) {
      for (const style of ["short", "long", "ponytail", "messy"]) {
        const { p, eyes } = person(hair, style);
        expect(eyes).toBeGreaterThan(1);
        const left = p.items.filter((i) => i.part === "head" && i.c === "black" && i.t !== "shape" && Math.min(i.w ?? i.r * 2, i.h, i.d ?? i.r * 2) <= 0.11);
        expect(left.length, `${hair} ${style}`).toBe(eyes);
      }
    }
  });
});
