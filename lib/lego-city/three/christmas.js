import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { colorHex } from "../palette.js";
import { ROAD_TOP } from "../layout.js";
import { skyPhase } from "../environment.js";
import { samplePath, Traffic } from "../traffic.js";
import {
  buildChristmas,
  carouselHorse,
  carouselTop,
  CAROUSEL,
  christmasColliders,
  christmasLoops,
  FLYOVER,
  hiddenForChristmas,
  reindeerParts,
  reindeerTeam,
  RINK,
  sampleCurve,
  santaHat,
  SLEIGH_RING,
  SLEIGH_TOUR,
  sleighParts,
  TRAIN,
  trainVehicles,
} from "../christmas-village.js";
import { Parts } from "../parts.js";
import { geometryFor, itemMatrix } from "./geometry.js";
import { MaterialLibrary } from "./materials.js";
import { buildCityScene } from "./build-scene.js";
import { createMinifig } from "./player.js";
import { radialTexture } from "./night-lights.js";
import { createWireframe, WIRE_DURATION } from "./wireframe.js";
import { SnowCoat } from "./christmas-snow.js";
import { createBulbMaterial, createBulbs, createPools, Trail } from "./christmas-lights.js";

const UP = new THREE.Vector3(0, 1, 0);
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};
const C = (hex) => new THREE.Color(hex);

/** Opening sequence, in seconds: the plan is drawn, the colours spread, the camera swoops through and settles. */
const INTRO = { hold: 2, front: 2.3, filled: 7.5, length: 23, title: [0.7, 8.5] };

const SKY = {
  day: { top: C("#a3c1e6"), horizon: C("#e9f0f9"), hemiSky: C("#bcd3fa"), hemiGround: C("#c9d8f0"), sun: C("#fff1dc") },
  night: { top: C("#1a2f78"), horizon: C("#33549c"), hemiSky: C("#5673c4"), hemiGround: C("#2a3a6c"), sun: C("#a9c2ff") },
};
/** The sky shader writes raw values, so the paper needs the display-space colour there and the linear one for fog. */
const PAPER_SKY = new THREE.Color().setRGB(0.93, 0.945, 0.95, THREE.LinearSRGBColorSpace);
const PAPER_FOG = C("#edf1f2");

const WINTER = ["dark-red", "dark-green", "dark-blue", "bright-red", "dark-azure", "dark-purple", "sand-green", "reddish-brown"];

/* --------------------------------------------------------------- helpers */

/** Merges coloured meshes into one vertex-coloured geometry, so a whole vehicle costs one or two draw calls. */
function merge(list) {
  if (!list.length) return null;
  const color = new THREE.Color();
  const parts = list.map(({ geometry, matrix, hex }) => {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    for (const name of Object.keys(g.attributes)) if (name !== "position" && name !== "normal") g.deleteAttribute(name);
    g.applyMatrix4(matrix);
    const n = g.attributes.position.count;
    const c = new Float32Array(n * 3);
    color.set(hex);
    for (let i = 0; i < n; i++) color.toArray(c, i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(c, 3));
    return g;
  });
  const out = mergeGeometries(parts, false);
  for (const g of parts) g.dispose();
  return out;
}

/** Same tour of a closed curve at constant speed: arc-length table for `sampleCurve`. */
function measureCurve(points) {
  const n = 400;
  const cum = [0];
  let prev = sampleCurve(points, 0, true);
  for (let i = 1; i <= n; i++) {
    const p = sampleCurve(points, i / n, true);
    cum.push(cum[i - 1] + Math.hypot(p[0] - prev[0], p[1] - prev[1], p[2] - prev[2]));
    prev = p;
  }
  const length = cum[n];
  return {
    length,
    at(s, out) {
      const d = ((s % length) + length) % length;
      let lo = 0;
      let hi = n;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (cum[mid] <= d) lo = mid;
        else hi = mid;
      }
      return out.fromArray(sampleCurve(points, (lo + (d - cum[lo]) / (cum[hi] - cum[lo] || 1)) / n, true));
    },
  };
}

/** "Jingle Bells" (1857), as a very quiet music box: [semitones above C5, beats]. */
const TUNE = [
  [4, 1], [4, 1], [4, 2], [4, 1], [4, 1], [4, 2], [4, 1], [7, 1], [0, 1.5], [2, 0.5], [4, 4],
  [5, 1], [5, 1], [5, 1.5], [5, 0.5], [5, 1], [4, 1], [4, 1], [4, 1], [4, 1], [2, 1], [2, 1], [4, 1], [2, 2], [7, 2],
  [4, 1], [4, 1], [4, 2], [4, 1], [4, 1], [4, 2], [4, 1], [7, 1], [0, 1.5], [2, 0.5], [4, 4],
  [5, 1], [5, 1], [5, 1.5], [5, 0.5], [5, 1], [4, 1], [4, 1], [4, 1], [7, 1], [7, 1], [5, 1], [2, 1], [0, 4],
];

/**
 * Christmas mode for the home city. Everything it adds hangs from one group,
 * everything it borrows (materials, lamps, citizens, traffic, colliders, sky)
 * is swapped on `enable` and handed back untouched on `disable`.
 */
export class ChristmasMode {
  constructor(app) {
    this.app = app;
    this.on = false;
    this.low = app.quality === "low";
    this.calm = app.reducedMotion;
    this.time = 0;
    this.camera = null; // null | { kind: "flyover" | "glide" | "santa", ... }
    this.hat = true;
    this.look = new THREE.Vector3(0, 6, 0); // what this mode's camera is aimed at
    this.tmp = { a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3(), m: new THREE.Matrix4(), q: new THREE.Quaternion() };
  }

  /* ------------------------------------------------------------- building */

  build() {
    const { app, low } = this;
    const { city } = app;
    const village = buildChristmas(city, { low });
    this.village = village;
    this.root = new THREE.Group();
    this.root.name = "christmas";
    this.coat = new SnowCoat({ focus: village.plan.tree, street: village.plan.closed, half: city.layout.half, bounds: city.bounds });

    // static decorations go through the same instanced-brick pipeline as the city, with their own materials
    this.mats = new MaterialLibrary({ seams: !low });
    const ice = new THREE.MeshPhysicalMaterial({ color: "#bfe0f5", roughness: 0.12, metalness: 0, clearcoat: 1, envMapIntensity: 1.5 });
    this.mats.cache.set("trans-clear|ice|0", ice);
    const scenery = buildCityScene({ items: village.items, studs: {}, dynamic: [], labels: [], lots: [] }, app.geos, this.mats, { colorHex, quality: app.quality });
    this.scenery = scenery;
    for (const leaf of ["green", "dark-green", "bright-green"]) this.mats.get(leaf).userData.bare = true; // pines and the tree carry their own snow plates
    for (const mesh of scenery.staticMeshes) if (mesh.userData.items[0].c === "white") mesh.castShadow = false; // snow caps: thousands of them, no shadow worth drawing
    this.root.add(scenery.root);

    this.solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.04, envMapIntensity: 1.1 });
    this.lit = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, emissive: "#ffffff" });
    this.lit.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vColor.rgb;");
    };
    this.lit.customProgramCacheKey = () => "christmas-lit";
    this.baked = [];

    // lights
    this.bulbMat = createBulbMaterial(this.coat.uniforms);
    this.root.add(createBulbs(village.bulbs, village.glows, this.bulbMat));
    const wires = new THREE.BufferGeometry().setFromPoints(village.wires.map((p) => new THREE.Vector3(p.x, p.y, p.z)));
    this.wires = new THREE.LineSegments(wires, new THREE.LineBasicMaterial({ color: "#1c3324" }));
    this.poolTex = radialTexture([[0, "rgba(255,255,255,0.8)"], [0.45, "rgba(255,255,255,0.26)"], [1, "rgba(255,255,255,0)"]]);
    this.pools = createPools(village.pools, this.poolTex);
    this.root.add(this.wires, this.pools);

    this.buildCarousel();
    this.buildTrain();
    this.buildSleigh();
    this.buildSkaters();
    this.buildPeople();

    // what has to step aside, and how the streets change
    const hide = hiddenForChristmas(city);
    this.hidden = app.built.staticMeshes
      .map((mesh) => {
        const rest = mesh.userData.rest;
        const list = [];
        for (let i = 0; i < mesh.count; i++) {
          const item = mesh.userData.items?.[i] ?? { t: "stud", c: "", x: rest[i * 16 + 12], y: rest[i * 16 + 13], z: rest[i * 16 + 14] };
          if (item.t === "stud" && item.y < 0.6) continue; // the lawn's own studs stay
          if (hide(item)) list.push(i);
        }
        return { mesh, list };
      })
      .filter((h) => h.list.length);
    this.colliders = christmasColliders(city, village.colliders);
    this.heights = [...city.heights, ...village.heights];
    this.traffic = new Traffic(christmasLoops(city, app.cars.map((c) => c.plan), village.plan.closed), { seed: 12, intersections: city.intersections });
    this.lamps = [...app.nightLights.lamps, ...village.lamps];
    this.studSnow = this.mats.get("white", "plastic");
  }

  /** One group from a part list: a solid mesh plus, if anything glows, a lit one. */
  bake(items) {
    const { geos } = this.app;
    const group = new THREE.Group();
    const lists = { solid: [], lit: [] };
    for (const item of items) lists[item.e ? "lit" : "solid"].push({ geometry: geometryFor(geos, item), matrix: itemMatrix(item, new THREE.Matrix4()), hex: colorHex(item.c) });
    for (const kind of ["solid", "lit"]) {
      const geometry = merge(lists[kind]);
      if (!geometry) continue;
      const mesh = new THREE.Mesh(geometry, this[kind]);
      mesh.castShadow = kind === "solid";
      mesh.receiveShadow = true;
      group.add(mesh);
      this.baked.push(geometry);
    }
    return group;
  }

  buildCarousel() {
    const { carousel } = this.village.plan;
    const { items, bulbs } = carouselTop();
    this.carousel = this.bake(items);
    this.carousel.position.set(carousel.x, 0, carousel.z);
    this.carousel.add(createBulbs(bulbs, [], this.bulbMat));
    const horse = this.bake(carouselHorse());
    this.horses = Array.from({ length: CAROUSEL.horses }, (_, i) => {
      const h = horse.clone();
      const a = (i / CAROUSEL.horses) * Math.PI * 2;
      h.position.set(Math.cos(a) * CAROUSEL.horseRadius, 4, Math.sin(a) * CAROUSEL.horseRadius);
      h.rotation.y = -a + Math.PI; // nose along the turn
      this.carousel.add(h);
      return h;
    });
    this.root.add(this.carousel);
  }

  buildTrain() {
    this.trainS = 0;
    let back = 0;
    this.train = trainVehicles().map((items, i) => {
      const len = TRAIN.cars[i];
      const group = this.bake(items);
      if (i === 0) group.add(createBulbs([], [{ x: 0, y: 3.8, z: -6.4, color: "#fff1c0", size: 16 }], this.bulbMat));
      else if (i > 1) {
        const bulbs = [];
        for (const x of [-2.35, 2.35]) for (let z = -5; z <= 5; z += 1.25) bulbs.push({ x, y: i === 4 ? 4.3 : 6.1, z, color: ["#ff3b30", "#ffd23f", "#35d05a", "#3aa0ff"][Math.abs(Math.round(z / 1.25)) % 4], size: 0.45 });
        group.add(createBulbs(bulbs, [{ x: 0, y: 4, z: 0, color: "#ffcf7a", size: 15 }], this.bulbMat));
      }
      this.root.add(group);
      const car = { group, len, back: back + len / 2, x: 0, z: 0, hx: 1, hz: 0, w: 5 };
      back += len + TRAIN.gap;
      return car;
    });
    this.steam = new Trail({ count: this.low ? 24 : 60, life: 2.6, size: [1.4, 6], colors: ["#ffffff", "#e6edf5"], drift: [0.6, 3.2, 0.3], spread: 0.25, sparkle: false });
    this.root.add(this.steam.object);
  }

  buildSleigh() {
    this.sleigh = new THREE.Group();
    const body = this.bake(sleighParts());
    this.sleigh.add(body);
    const deer = this.bake(reindeerParts());
    const lead = this.bake(reindeerParts(true));
    this.team = reindeerTeam(3).map((t, i) => {
      const g = t.lead ? lead : deer.clone();
      g.position.set(t.x, 0, t.z);
      this.sleigh.add(g);
      return { g, phase: i * 0.7 };
    });
    // reins: two long traces from the sleigh to the leader
    const reins = new Parts();
    for (const x of [-0.75, 0.75]) reins.box(x, 2.55, -12.6, 0.12, 0.12, 18.4, "reddish-brown");
    for (const z of [-8, -13, -18]) reins.box(0, 2.5, z, 3.6, 0.12, 0.16, "reddish-brown");
    this.sleigh.add(this.bake(reins.items));
    this.sleigh.add(createBulbs([], [{ x: 0, y: 4, z: -26.2, color: "#ff4a3a", size: 9 }, { x: 0, y: 3, z: 1, color: "#ffd98a", size: 18 }], this.bulbMat));
    this.sleigh.scale.setScalar(1.35);
    this.root.add(this.sleigh);
    this.ring = measureCurve(SLEIGH_RING);
    this.tour = measureCurve(SLEIGH_TOUR);
    this.ringS = 180;
    this.tourS = 0;
    this.tourMix = 0;
    this.bank = 0;
    this.sleighDir = new THREE.Vector3(0, 0, -1);
    this.sparkle = new Trail({ count: this.low ? 90 : 260, life: 3.4, size: [1.5, 0.5], colors: ["#fff3c4", "#ffd23f", "#ffffff", "#ffb3d9"], drift: [0, -2.6, 0], spread: 1.7 });
    this.root.add(this.sparkle.object);
  }

  /** Skaters keep one graceful pose, so each is a single merged mesh gliding round the ice. */
  buildSkaters() {
    const { geos } = this.app;
    this.skaters = [];
    const count = this.low ? 4 : 7;
    for (let i = 0; i < count; i++) {
      const fig = createMinifig(
        geos,
        this.mats,
        { torso: WINTER[(i * 3) % WINTER.length], legs: ["black", "dark-blue", "dark-bluish-gray"][i % 3], hair: ["black", "reddish-brown", "orange"][i % 3], hairStyle: ["short", "long", "ponytail"][i % 3], print: "jacket", accessory: "scarf", face: ["smile", "grin", "wink"][i % 3] },
        (p) => {
          santaHat(p);
          for (const part of ["leftLeg", "rightLeg"]) p.box(part === "leftLeg" ? -0.5 : 0.5, -0.22, -0.1, 0.16, 0.24, 1.7, "chrome-silver", { part });
        },
      );
      fig.pivots.leftLeg.rotation.x = -0.75;
      fig.pivots.rightLeg.rotation.x = 0.12;
      fig.pivots.leftArm.rotation.x = 0.9;
      fig.pivots.rightArm.rotation.x = -0.8;
      const mesh = this.flatten(fig.root);
      const holder = new THREE.Group();
      holder.add(mesh);
      this.root.add(holder);
      this.skaters.push({ holder, mesh, rx: 3 + (i * 6.4) / count, rz: 1.8 + (i * 4.2) / count, a: i * 2.4, speed: 4.4 + (i % 3) * 1.1 });
    }
  }

  /** Bakes a posed figure into one mesh and frees the parts it was made of. */
  flatten(root) {
    root.updateMatrixWorld(true);
    const list = [];
    root.traverse((o) => {
      if (o.isMesh) list.push({ geometry: o.geometry, matrix: o.matrixWorld, hex: o.material.color });
    });
    const geometry = merge(list);
    for (const { geometry: g } of list) g.dispose();
    this.baked.push(geometry);
    const mesh = new THREE.Mesh(geometry, this.solid);
    mesh.castShadow = true;
    return mesh;
  }

  /** Winter wardrobe: a second figure per citizen, plus a hat for the visitor. */
  buildPeople() {
    const { app } = this;
    const strolls = this.village.plan.strolls;
    this.outfits = app.citizens.list.map((c, i) => ({
      citizen: c,
      fig: createMinifig(
        app.geos,
        this.mats,
        { torso: WINTER[i % WINTER.length], legs: ["black", "dark-blue", "dark-bluish-gray"][i % 3], hair: ["black", "reddish-brown", "orange", "dark-tan"][i % 4], hairStyle: ["short", "long", "messy", "ponytail"][i % 4], print: i % 2 ? "buttons" : "jacket", accessory: "scarf", face: ["smile", "grin", "wink", "glasses"][i % 4] },
        (p) => santaHat(p),
      ),
      // a few swap their block for the market street
      stroll: i % 3 === 0 ? { loop: strolls[(i / 3) % 2], f: ((i * 37) % 100) / 100, edge: i % 4 } : null,
    }));
    const hat = new Parts();
    santaHat(hat);
    for (const item of hat.items) item.y -= 3.55; // the head pivot
    this.hatMesh = this.bake(hat.items);
  }

  /* --------------------------------------------------------------- on/off */

  /** Plays the opening (plan, build-in, flyover) in Explore; the snow just settles in the other modes. */
  enable() {
    if (this.on) return;
    const { app } = this;
    app.finishIntro();
    if (!this.root) this.build();
    this.on = true;
    app.scene.add(this.root);

    const { env, player, nightLights } = app;
    this.saved = {
      timeMode: env.timeMode,
      traffic: app.traffic,
      colliders: player.colliders,
      heights: player.heights,
      dynamicColliders: player.dynamicColliders,
      lamps: nightLights.lamps,
      materials: new Map(),
    };
    for (const { mesh, list } of this.hidden) {
      for (const i of list) mesh.instanceMatrix.array.fill(0, i * 16, i * 16 + 15);
      mesh.instanceMatrix.needsUpdate = true;
    }
    app.traffic = this.traffic;
    player.colliders = this.colliders;
    player.heights = this.heights;
    const others = player.dynamicColliders;
    player.dynamicColliders = () => [...others(), ...this.train];
    this.dressPeople(true);
    nightLights.lamps = this.lamps;
    nightLights.fireflies.visible = false;
    app.minimap?.setWinter({ tree: this.village.plan.tree });
    this.coat.apply(app.renderer, [...app.mats.cache.values(), ...this.mats.cache.values(), this.solid, this.lit]);
    this.coat.uniforms.uSnow.value = 0;
    this.studsWhite = false;
    this.snowT = 0;
    this.level = -1;

    env.season = { weather: (day) => this.weather(day), grade: (a, day) => this.grade(a, day) };
    env.setTimeMode(skyPhase(env.computeTarget().elevation).day < 0.4 ? "night" : "day");
    this.freePlayer();
    this.bind();
    app.setState({ christmas: true, hat: this.hat });
    if (this.calm) {
      this.snowT = 1e3;
      env.snap = true;
    } else if (app.state.mode === "explore") this.playIntro();
  }

  disable() {
    if (!this.on) return;
    this.on = false;
    const { app, saved } = this;
    this.endIntro();
    this.releaseCamera({ settle: true });
    this.unbind();
    app.scene.remove(this.root);
    this.coat.remove();
    for (const [mesh, material] of saved.materials) mesh.material = material;
    for (const { mesh, list } of this.hidden) {
      const { rest } = mesh.userData;
      for (const i of list) mesh.instanceMatrix.array.set(rest.subarray(i * 16, i * 16 + 16), i * 16);
      mesh.instanceMatrix.needsUpdate = true;
    }
    app.traffic = saved.traffic;
    Object.assign(app.player, { colliders: saved.colliders, heights: saved.heights, dynamicColliders: saved.dynamicColliders });
    this.dressPeople(false);
    app.nightLights.lamps = saved.lamps;
    app.nightLights.fireflies.visible = true;
    app.minimap?.setWinter(null);
    app.env.season = null;
    app.env.snap = true;
    app.env.lastNight = -1; // makes the controller write every lamp again
    app.env.setTimeMode(saved.timeMode);
    this.freePlayer();
    this.saved = null;
    app.setState({ christmas: false, santa: false, flyover: false, title: false });
  }

  /** Swaps each citizen's figure for its winter double (and back), keeping place, pace and persona. */
  dressPeople(winter) {
    const { app } = this;
    for (const o of this.outfits) {
      const c = o.citizen;
      const from = c.root;
      if (winter) {
        o.home = { root: c.root, pivots: c.pivots, loop: c.loop, edge: c.edge, f: c.f, y: c.y };
        Object.assign(c, { root: o.fig.root, pivots: o.fig.pivots });
        if (o.stroll) Object.assign(c, o.stroll, { y: ROAD_TOP });
      } else {
        const { root, pivots, loop, edge, f, y } = o.home;
        Object.assign(c, { root, pivots });
        if (o.stroll) Object.assign(c, { loop, edge, f, y });
      }
      c.root.position.copy(from.position);
      c.root.rotation.copy(from.rotation);
      app.citizens.group.remove(from);
      app.citizens.group.add(c.root);
    }
    app.endTalk();
    app.player.pivots.head.remove(this.hatMesh);
    if (winter && this.hat) app.player.pivots.head.add(this.hatMesh);
  }

  setHat(on) {
    this.hat = on;
    if (!this.on) return;
    if (on) this.app.player.pivots.head.add(this.hatMesh);
    else this.app.player.pivots.head.remove(this.hatMesh);
    this.app.sounds.snap();
    this.app.setState({ hat: on });
  }

  /** The scenery just changed around the visitor: if something now stands on them, step to the nearest free spot. */
  freePlayer() {
    const { player, state } = this.app;
    if (state.mode !== "walk") return;
    const { x, z } = player.position;
    if (!player.blocked(x, z)) return;
    for (let r = 2; r < 40; r += 1.5) {
      for (let k = 0; k < 16; k++) {
        const nx = x + Math.cos((k / 16) * Math.PI * 2) * r;
        const nz = z + Math.sin((k / 16) * Math.PI * 2) * r;
        if (!player.blocked(nx, nz)) return void player.place(nx, nz, player.yaw);
      }
    }
  }

  /** "Take a walk" starts at the market's east gate, looking up the street at the tree. */
  walkStart() {
    return this.village.plan.walk;
  }

  /* ------------------------------------------------------------------ sky */

  /** Always snowing; the clouds part at night so the stars show. */
  weather(day) {
    const mix = (a, b) => a + (b - a) * day;
    return { cloud: mix(0.22, 0.62), rain: 0, snow: mix(0.6, 1), fog: mix(0.03, 0.1), storm: 0 };
  }

  /** Runs right after the controller wrote its own values, so normal weather maths stays untouched. */
  grade(app, day) {
    const { day: d, night: n } = SKY;
    const u = app.sky.uniforms;
    u.topColor.value.lerpColors(n.top, d.top, day);
    u.horizonColor.value.lerpColors(n.horizon, d.horizon, day);
    u.bottomColor.value.copy(u.horizonColor.value); // the snowfields run straight into the sky
    u.stars.value = 1 - day;
    app.scene.background.copy(u.horizonColor.value);
    app.scene.fog.color.copy(u.horizonColor.value);
    app.scene.fog.near = 300;
    app.scene.fog.far = 900 + 100 * day;
    app.hemi.color.lerpColors(n.hemiSky, d.hemiSky, day);
    app.hemi.groundColor.lerpColors(n.hemiGround, d.hemiGround, day);
    app.hemi.intensity = 0.62 + 0.2 * day;
    app.sun.color.lerpColors(n.sun, d.sun, day);
    app.sun.intensity = 0.5 + 1.75 * day;
    app.fill.intensity = 0.14 + 0.16 * day;
    app.scene.environmentIntensity = 0.16 + 0.24 * day;
    app.renderer.toneMappingExposure = 0.98 - 0.06 * day;
  }

  /* --------------------------------------------------------------- camera */

  playIntro() {
    const { app } = this;
    this.endIntro();
    this.snowT = 1e3; // the front carries the snow in, no separate build-up
    this.plan = createWireframe([...app.built.staticMeshes, ...this.scenery.staticMeshes], { size: app.city.layout.half * 2 + 30, ink: "#7d93a6", hot: "#c0392b", grid: ["#c3cfd8", "#d9e1e6"] });
    app.scene.add(this.plan.group);
    app.env.snap = true;
    this.camera = { kind: "flyover", start: performance.now() };
    app.orbit.enabled = false;
    app.setState({ flyover: true, title: false, santa: false });
  }

  erasePlan() {
    if (!this.plan) return;
    this.app.scene.remove(this.plan.group);
    this.plan.dispose();
    this.plan = null;
  }

  /** Drops whatever is left of the plan drawing and reveals the finished village. */
  endIntro() {
    this.erasePlan();
    this.coat.uniforms.uPlan.value = 0;
    this.app.nightLights.group.visible = this.app.nightLights.on;
    this.app.clouds.group.visible = true;
    this.wires.visible = this.pools.visible = true;
  }

  replay() {
    if (!this.on || this.calm) return;
    if (this.app.state.mode !== "explore") this.app.setMode("explore");
    this.playIntro();
  }

  skip() {
    if (this.camera?.kind === "flyover") this.overview();
  }

  /** "Whole village": back to the turntable, gliding there unless motion is reduced. */
  overview() {
    const { app } = this;
    if (app.state.mode !== "explore") app.setMode("explore");
    this.releaseCamera();
    const from = { pos: app.camera.position.clone(), look: app.orbit.target.clone() };
    app.orbitView("home");
    if (this.calm) return;
    this.camera = { kind: "glide", start: performance.now(), ...from, to: app.camera.position.clone() };
    app.camera.position.copy(from.pos);
    app.orbit.enabled = false;
  }

  /** Climb aboard, or hop off if already riding. */
  rideWithSanta() {
    const { app } = this;
    if (!this.on) return;
    if (this.camera?.kind === "santa") return this.overview();
    if (app.state.mode !== "explore") app.setMode("explore");
    this.releaseCamera();
    app.sounds.unlock();
    app.setState({ intro: false, santa: true });
    this.tourS = 0;
    this.tourMix = this.calm ? 1 : 0;
    this.camera = { kind: "santa", start: performance.now(), pos: app.camera.position.clone(), look: app.orbit.target.clone(), yaw: 0, pitch: 0, eye: null };
    app.orbit.enabled = false;
  }

  /** Gives the camera back to the city where it is now. `settle` parks it on the turntable view instead. */
  releaseCamera({ settle = false } = {}) {
    const { app } = this;
    if (!this.camera) return;
    const { kind } = this.camera;
    this.camera = null;
    this.drag = null;
    if (kind === "flyover") this.endIntro();
    app.setState({ flyover: false, santa: false, title: false });
    app.orbit.enabled = true;
    if (settle) app.orbitView("home");
    else app.orbit.target.copy(this.look);
  }

  /** Where shadows and the nearest real lamps should gather while this mode holds the camera. */
  get focus() {
    if (this.camera?.kind === "santa") return this.ground ?? null;
    return this.camera?.kind === "flyover" ? this.app.orbit.target : null;
  }

  get fov() {
    return this.camera?.kind === "santa" ? 60 : null;
  }

  /** @returns true when it placed the camera this frame */
  updateCamera(dt) {
    const cam = this.camera;
    if (!cam) return false;
    const { app, tmp } = this;
    const t = (performance.now() - cam.start) / 1000;
    if (cam.kind === "flyover") {
      const time = app.introFreeze ?? t;
      const u = smooth((time - INTRO.hold * 0.6) / (INTRO.length - INTRO.hold * 0.6));
      app.camera.position.fromArray(sampleCurve(FLYOVER.map((k) => k.pos), u));
      // on a tall phone screen the plan needs more height to fit
      const lift = Math.max(0, 1 / Math.max(0.5, app.camera.aspect) - 1);
      app.camera.position.y *= 1 + lift * 0.8 * Math.max(0, 1 - u * 6);
      app.camera.lookAt(this.look.fromArray(sampleCurve(FLYOVER.map((k) => k.look), u)));
      if (time >= INTRO.length && app.introFreeze == null) this.releaseCamera({ settle: true });
      return true;
    }
    if (cam.kind === "glide") {
      const u = smooth(t / 2.2);
      app.camera.position.lerpVectors(cam.pos, cam.to, u);
      app.camera.lookAt(this.look.lerpVectors(cam.look, app.orbit.target, u));
      if (t >= 2.2) {
        this.camera = null;
        app.orbit.enabled = true;
        app.orbit.update();
      }
      return true;
    }
    // behind Santa's shoulder, looking over the reindeer; dragging looks around
    const s = this.sleigh;
    if (!this.drag) {
      const back = 1 - Math.exp(-dt * 0.5);
      if (performance.now() > (cam.userUntil ?? 0)) {
        cam.yaw -= cam.yaw * back;
        cam.pitch -= cam.pitch * back;
      }
    }
    const heading = Math.atan2(-this.sleighDir.x, -this.sleighDir.z) + 0.42 + cam.yaw; // off to one side, so the team shows
    const dist = 30;
    const lift = 20 + Math.sin(cam.pitch) * 18;
    const eye = tmp.a.set(s.position.x + Math.sin(heading) * dist, s.position.y + lift, s.position.z + Math.cos(heading) * dist);
    const look = tmp.b.set(s.position.x - Math.sin(heading) * 34, s.position.y - 9, s.position.z - Math.cos(heading) * 34);
    cam.eye ??= eye.clone();
    cam.aim ??= look.clone();
    const k = this.calm ? 1 : 1 - Math.exp(-(app.camDt ?? dt) * 5);
    cam.eye.lerp(eye, k);
    cam.aim.lerp(look, k);
    const enter = this.calm ? 1 : smooth(t / 2.6);
    app.camera.position.lerpVectors(cam.pos, cam.eye, enter);
    app.camera.lookAt(this.look.lerpVectors(cam.look, cam.aim, enter));
    return true;
  }

  /* ---------------------------------------------------------------- input */

  bind() {
    const el = this.app.renderer.domElement;
    this.onDown = (e) => {
      if (this.camera?.kind === "flyover") this.skip();
      else if (this.camera?.kind === "santa") this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
      else if (this.camera?.kind === "glide") this.releaseCamera();
    };
    this.onMove = (e) => {
      if (!this.drag || this.drag.id !== e.pointerId || this.camera?.kind !== "santa") return;
      this.camera.yaw -= (e.clientX - this.drag.x) * 0.005;
      this.camera.pitch = Math.min(1.3, Math.max(-0.5, this.camera.pitch + (e.clientY - this.drag.y) * 0.004));
      this.drag.x = e.clientX;
      this.drag.y = e.clientY;
      this.camera.userUntil = performance.now() + 3500;
    };
    this.onUp = () => (this.drag = null);
    this.onKey = (e) => {
      if (e.key !== "Escape") return;
      if (this.camera?.kind === "flyover") this.skip();
      else if (this.camera?.kind === "santa") this.overview();
    };
    el.addEventListener("pointerdown", this.onDown);
    window.addEventListener("pointermove", this.onMove);
    window.addEventListener("pointerup", this.onUp);
    window.addEventListener("pointercancel", this.onUp);
    window.addEventListener("keydown", this.onKey);
  }

  unbind() {
    this.app.renderer.domElement.removeEventListener("pointerdown", this.onDown);
    window.removeEventListener("pointermove", this.onMove);
    window.removeEventListener("pointerup", this.onUp);
    window.removeEventListener("pointercancel", this.onUp);
    window.removeEventListener("keydown", this.onKey);
    this.drag = null;
  }

  /* ---------------------------------------------------------------- frame */

  /** Before the camera moves: everything that drives, turns or flies. */
  update(dt) {
    if (!this.on) return;
    const { app, calm } = this;
    const step = calm ? dt * 0.15 : dt; // reduced motion: the rides barely creep
    this.time += dt;
    this.updateSnow(dt);

    // carousel
    this.carousel.rotation.y -= step * 0.35;
    this.horses.forEach((h, i) => (h.position.y = 4.1 + Math.sin(this.time * (calm ? 0.2 : 1.6) + (i % 2) * Math.PI) * 0.75));

    // train
    this.trainS += step * 13;
    for (const car of this.train) {
      const s = this.trainS - car.back;
      const a = samplePath(this.village.track, s + car.len * 0.32);
      const b = samplePath(this.village.track, s - car.len * 0.32);
      const l = Math.hypot(a.x - b.x, a.z - b.z) || 1;
      Object.assign(car, { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, hx: (a.x - b.x) / l, hz: (a.z - b.z) / l });
      car.group.position.set(car.x, 0.65, car.z);
      car.group.rotation.y = Math.atan2(-car.hx, -car.hz);
    }
    const engine = this.train[0];
    this.steam.update(dt, this.tmp.a.set(engine.x + engine.hx * 4.2, 8.6, engine.z + engine.hz * 4.2), calm ? 2 : this.low ? 8 : 20);

    // skaters
    const { rink } = this.village.plan;
    for (const s of this.skaters) {
      s.a += (step * s.speed) / Math.hypot(s.rx, s.rz);
      const dx = -Math.sin(s.a) * s.rx;
      const dz = Math.cos(s.a) * s.rz;
      s.holder.position.set(rink.x + Math.cos(s.a) * s.rx, 1.15, rink.z + Math.sin(s.a) * s.rz);
      s.holder.rotation.y = Math.atan2(-dx, -dz);
      s.mesh.rotation.z = 0.16 + Math.sin(this.time * (calm ? 0.2 : 1.7) + s.rx) * 0.1;
      s.mesh.rotation.x = -0.14;
    }

    this.updateSleigh(dt, step);
    this.updateSound(dt);

    const u = this.bulbMat.uniforms;
    u.uTime.value = this.time;
    u.uTwinkle.value = calm ? 0 : 1;
    u.uScale.value = app.renderer.domElement.height * 0.5;
    for (const trail of [this.sparkle, this.steam]) trail.uniforms.uScale.value = u.uScale.value;
  }

  updateSnow(dt) {
    this.snowT += dt;
    const amount = smooth(this.snowT / 3.2);
    this.coat.uniforms.uSnow.value = amount;
    if (!this.studsWhite && amount > 0.55) {
      this.studsWhite = true;
      for (const mesh of this.app.built.staticMeshes) {
        if (!mesh.userData.stud) continue;
        this.saved.materials.set(mesh, mesh.material);
        mesh.material = this.studSnow;
      }
    }
  }

  updateSleigh(dt, step) {
    const { a, b, c, m, q } = this.tmp;
    const riding = this.camera?.kind === "santa";
    const still = this.calm && riding;
    this.ringS += step * 34;
    if (riding) this.tourS += still ? 0 : step * (22 + 6 * Math.min(1, (performance.now() - this.camera.start) / 4000));
    else if (this.tourMix > 0) this.tourS += step * 28;
    const want = riding ? 1 : 0;
    this.tourMix = this.calm ? want : clamp01(this.tourMix + Math.sign(want - this.tourMix) * dt * 0.45);
    const mix = smooth(this.tourMix);
    const tourS = this.calm ? this.tour.length * 0.045 : this.tourS;
    const sample = (ahead, out) => {
      this.ring.at(this.ringS + ahead, out);
      if (mix > 0) out.lerp(this.tour.at(tourS + ahead, c), mix);
      return out;
    };
    const s = this.sleigh;
    sample(0, a);
    sample(9, b);
    const dir = b.sub(a).normalize();
    const turn = this.sleighDir.x * dir.z - this.sleighDir.z * dir.x;
    this.bank += (THREE.MathUtils.clamp((turn / Math.max(dt, 1e-3)) * 0.9, -0.5, 0.5) - this.bank) * (1 - Math.exp(-dt * 2));
    this.sleighDir.copy(dir);
    a.y += Math.sin(this.time * 1.4) * (this.calm ? 0 : 0.7);
    s.position.copy(a);
    m.lookAt(a, c.copy(a).add(dir), UP);
    s.quaternion.setFromRotationMatrix(m).multiply(q.setFromAxisAngle(c.set(0, 0, 1), -this.bank));
    this.ground = (this.ground ?? new THREE.Vector3()).set(a.x + dir.x * 45, 0, a.z + dir.z * 45);
    for (const { g, phase } of this.team) {
      g.position.y = this.calm ? 0 : Math.sin(this.time * 7 + phase) * 0.35;
      g.rotation.x = this.calm ? 0 : Math.cos(this.time * 7 + phase) * 0.06;
    }
    this.sparkle.update(dt, c.set(0, 1, 5).applyMatrix4(m).multiplyScalar(1.35).add(a), this.calm ? 6 : this.low ? 26 : 75);
  }

  /** Sleigh bells near the sleigh and a soft music box, both through the existing synth (so M mutes them). */
  updateSound(dt) {
    const { sounds, camera, state } = this.app;
    if (!sounds.ctx || sounds.muted) return;
    const d = this.sleigh.position.distanceTo(camera.position);
    const near = this.camera?.kind === "santa" ? 1 : clamp01(1 - d / 170);
    this.bellT = (this.bellT ?? 0) - dt;
    if (near > 0.05 && this.bellT <= 0) {
      this.bellT = 0.34;
      this.bellN = ((this.bellN ?? 0) + 1) % 4;
      const gain = near * (this.bellN % 2 ? 0.018 : 0.034);
      for (const freq of [5274, 6272, 7459]) sounds.tone({ freq: freq * (1 + Math.random() * 0.015), type: "sine", duration: 0.16, gain });
      sounds.noise({ duration: 0.05, gain: gain * 1.4, freq: 8200 });
    }
    if (state.intro && !state.flyover) return;
    this.noteT = (this.noteT ?? 2.5) - dt;
    if (this.noteT > 0) return;
    this.noteI = this.noteI ?? 0;
    if (this.noteI >= TUNE.length) {
      this.noteI = 0;
      this.noteT = 9; // a breath between rounds
      return;
    }
    const [semi, beats] = TUNE[this.noteI++];
    const freq = 523.25 * 2 ** (semi / 12);
    sounds.tone({ freq, type: "sine", duration: 0.9, gain: 0.05 });
    sounds.tone({ freq: freq * 3, type: "sine", duration: 0.3, gain: 0.012 });
    if (beats >= 2) sounds.tone({ freq: freq / 2, type: "triangle", duration: 1.2, gain: 0.022 });
    this.noteT = beats * 0.42;
  }

  /** After the sky wrote its values: night levels, and the plan's paper during the opening. */
  lateUpdate() {
    if (!this.on) return;
    const { app } = this;
    const level = app.env.lastNight;
    if (Math.abs(level - this.level) > 0.005) {
      this.level = level;
      this.mats.setNight(level);
      this.lit.emissiveIntensity = 0.3 + 1.7 * level;
      this.bulbMat.uniforms.uNight.value = level;
      this.pools.material.opacity = 0.42 * level;
      // snow throws the lamplight back, so the lamps that follow the visitor burn lower than on dark plates
      for (const light of app.nightLights.pointLights) light.intensity = 26 * level;
    }
    if (this.camera?.kind !== "flyover") return;
    const t = app.introFreeze ?? (performance.now() - this.camera.start) / 1000;
    const title = t > INTRO.title[0] && t < INTRO.title[1];
    if (title !== !!app.state.title) app.setState({ title });
    const u = this.coat.uniforms;
    const open = clamp01((t - INTRO.front) / (INTRO.filled - INTRO.front));
    u.uPlan.value = open >= 1 ? 0 : 1;
    u.uFront.value = open <= 0 ? -40 : 460 * open ** 1.7;
    const paper = 1 - smooth((t - INTRO.front - 0.6) / 3.6);
    this.wires.visible = this.pools.visible = u.uFront.value > 90;
    app.nightLights.group.visible = app.nightLights.on && u.uFront.value > 220;
    if (this.plan) {
      this.plan.update((t / INTRO.hold) * WIRE_DURATION, 1 - smooth((t - INTRO.front) / 3));
      if (paper <= 0) this.erasePlan();
    }
    if (paper <= 0) return;
    const sky = app.sky.uniforms;
    for (const k of ["topColor", "horizonColor", "bottomColor"]) sky[k].value.lerp(PAPER_SKY, paper);
    sky.glow.value *= 1 - paper;
    sky.stars.value *= 1 - paper;
    app.scene.background.lerp(PAPER_FOG, paper);
    app.scene.fog.color.lerp(PAPER_FOG, paper);
    app.scene.fog.near += (1000 - app.scene.fog.near) * paper;
    app.scene.fog.far += (1500 - app.scene.fog.far) * paper;
    app.sunDisc.visible = app.sunDisc.visible && paper < 0.5;
    app.clouds.group.visible = paper < 0.25;
    app.env.snow.object.visible = app.env.snow.object.visible && paper < 0.6;
  }

  dispose() {
    if (this.on) {
      this.unbind();
      this.plan?.dispose();
    }
    if (!this.root) return;
    this.root.traverse((o) => {
      if (o.isPoints || o.isLineSegments) o.geometry.dispose();
    });
    for (const { fig } of this.outfits) fig.root.traverse((m) => m.isMesh && m.geometry.dispose());
    for (const g of this.baked) g.dispose();
    this.wires.material.dispose();
    this.pools.geometry.dispose();
    this.pools.material.dispose();
    this.poolTex.dispose();
    this.bulbMat.dispose();
    this.steam.dispose();
    this.sparkle.dispose();
    this.solid.dispose();
    this.lit.dispose();
    this.mats.dispose();
  }
}
