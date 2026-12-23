import * as THREE from "three";
import { Parts } from "../parts.js";
import { minifig } from "../builders.js";
import { modelColor } from "../christmas-models.js";
import { createShapes } from "./christmas-geometry.js";
import { geometryFor, itemMatrix } from "./geometry.js";
import { PIVOTS } from "./player.js";

/** Finish of a piece as [metalness, roughness]; baked into the vertices so one material covers them all. */
const FINISH = { fine: [0.03, 0.34], plastic: [0.04, 0.3], snow: [0, 0.95], metal: [0.88, 0.27], chrome: [0.88, 0.24], glass: [0, 0.12], matte: [0, 0.9] };

/** Smallest piece, in studs, worth drawing a second time into the shadow map. */
const SHADE = { high: 1.1, low: 1.8 };
/** Past this many studs from the camera, pieces under FAR_PIECE are a pixel or two: skip them. */
const FAR = 170;
const FAR_PIECE = 0.8;

const _eye = new THREE.Vector3();
const _at = new THREE.Vector3();

/**
 * Models are merged with their biggest pieces first, so drawing less of one is
 * only a matter of stopping early: for its shadow, and when it is far away.
 * `near` models are not drawn at all from afar. `box` is where a set of
 * instances stands; anything else is measured from its own origin.
 */
function drawByDistance(mesh, near, box) {
  const { geometry } = mesh;
  const { shade, far } = geometry.userData;
  const isFar = (camera) => {
    _eye.setFromMatrixPosition(camera.matrixWorld);
    return (box ? box.distanceToPoint(_eye) : _eye.distanceTo(_at.setFromMatrixPosition(mesh.matrixWorld))) > FAR;
  };
  mesh.userData.near = near;
  const most = near ? 0 : far;
  const whole = () => geometry.setDrawRange(0, Infinity);
  mesh.onBeforeRender = (renderer, scene, camera) => isFar(camera) && geometry.setDrawRange(0, most);
  mesh.onBeforeShadow = (renderer, object, camera) => geometry.setDrawRange(0, isFar(camera) ? Math.min(shade, most) : shade);
  mesh.onAfterRender = whole;
  mesh.onAfterShadow = whole;
}

const _m = new THREE.Matrix4();
const _pose = new THREE.Matrix4();
const _n = new THREE.Matrix3();
const _v = new THREE.Vector3();
const _color = new THREE.Color();

function modelMaterial(options) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, ...options });
  const lit = !!options.emissive;
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 aFinish;\nvarying vec2 vFinish;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvFinish = aFinish;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vFinish;")
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = vFinish.y;")
      .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor = vFinish.x;");
    if (lit) shader.fragmentShader = shader.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vColor.rgb;");
  };
  mat.customProgramCacheKey = () => `christmas-model${lit ? "-lit" : ""}`;
  return mat;
}

/**
 * Turns part lists into vertex-coloured meshes: one for whatever is plain
 * plastic, snow or metal, one for whatever glows. However detailed a model is,
 * it costs one or two draw calls, and so does a whole forest of the same one.
 */
export class Baker {
  constructor(geos, { low = false } = {}) {
    this.shapes = createShapes({ low });
    this.geos = { ...geos, shape: this.shapes };
    this.solid = modelMaterial({ envMapIntensity: 1.15 });
    this.lit = modelMaterial({ emissive: "#ffffff" });
    this.owned = [];
    this.shade = low ? SHADE.low : SHADE.high;
  }

  /** `pose`: { part: [x, y, z] rotation } for minifig parts, about the minifig's own joints. */
  merge(items, { pose = null, origin = null } = {}) {
    const size = (item) => Math.max(item.w ?? item.r * 2, item.h, item.d ?? item.r * 2);
    const sources = items.map((item) => ({ item, size: size(item), geometry: geometryFor(this.geos, item) })).sort((a, b) => b.size - a.size);
    let [count, shade, far] = [0, 0, 0];
    for (const { size, geometry } of sources) {
      count += geometry.index ? geometry.index.count : geometry.attributes.position.count;
      if (size >= this.shade) shade = count;
      if (size >= FAR_PIECE) far = count;
    }
    if (!count) return null;
    const position = new Float32Array(count * 3);
    const normal = new Int8Array(count * 4);
    const color = new Uint16Array(count * 4);
    const finish = new Uint8Array(count * 4);
    let o = 0;
    for (const { item, geometry } of sources) {
      itemMatrix(item, _m, origin ?? undefined);
      const bend = pose?.[item.part];
      if (bend) {
        const [px, py, pz] = PIVOTS[item.part];
        _pose.makeRotationFromEuler(new THREE.Euler(...bend)).setPosition(px, py, pz).multiply(new THREE.Matrix4().makeTranslation(-px, -py, -pz));
        _m.premultiply(_pose);
      }
      _n.getNormalMatrix(_m);
      _color.set(modelColor(item.c));
      const rgb = _color.toArray().map((c) => Math.round(c * 65535));
      const [metal, rough] = (FINISH[item.m] ?? FINISH.plastic).map((f) => Math.round(f * 255));
      const { position: src, normal: srcN } = geometry.attributes;
      const { index } = geometry;
      const n = index ? index.count : src.count;
      for (let i = 0; i < n; i++, o++) {
        const k = index ? index.getX(i) : i;
        _v.fromBufferAttribute(src, k).applyMatrix4(_m).toArray(position, o * 3);
        _v.fromBufferAttribute(srcN, k).applyMatrix3(_n).normalize();
        normal[o * 4] = Math.round(_v.x * 127);
        normal[o * 4 + 1] = Math.round(_v.y * 127);
        normal[o * 4 + 2] = Math.round(_v.z * 127);
        color[o * 4] = rgb[0];
        color[o * 4 + 1] = rgb[1];
        color[o * 4 + 2] = rgb[2];
        color[o * 4 + 3] = 65535;
        finish[o * 4] = metal;
        finish[o * 4 + 1] = rough;
      }
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute("position", new THREE.BufferAttribute(position, 3));
    out.setAttribute("normal", new THREE.BufferAttribute(normal, 4, true));
    out.setAttribute("color", new THREE.BufferAttribute(color, 4, true));
    out.setAttribute("aFinish", new THREE.BufferAttribute(finish, 4, true));
    out.userData = { shade, far };
    this.owned.push(out);
    return out;
  }

  /** Both halves of a model: [{ geometry, material, casts }]. */
  layers(items, options) {
    const solid = this.merge(items.filter((i) => !i.e), options);
    const lit = this.merge(items.filter((i) => i.e), options);
    return [solid && { geometry: solid, material: this.solid, casts: solid.userData.shade > 0 }, lit && { geometry: lit, material: this.lit, casts: false }].filter(Boolean);
  }

  /** A model as one group. `near`: too small to be worth drawing from afar. `box`: where it is, for one that never moves. */
  group(items, { shadow = true, near = false, box, ...options } = {}) {
    const group = new THREE.Group();
    for (const { geometry, material, casts } of this.layers(items, options)) {
      const mesh = new THREE.Mesh(geometry, material);
      drawByDistance(mesh, near, box);
      mesh.castShadow = casts && shadow;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  }

  /** Another of the same group, sharing its geometry. */
  copy(group) {
    const out = group.clone();
    out.traverse((o) => o.isMesh && drawByDistance(o, o.userData.near));
    return out;
  }

  /** The same model at many places: [{ x, y, z, yaw, pitch, roll, k }]. */
  instances(items, places, { shadow = true, near = false } = {}) {
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const s = new THREE.Vector3();
    return this.layers(items).map(({ geometry, material, casts }) => {
      const mesh = new THREE.InstancedMesh(geometry, material, places.length);
      places.forEach(({ x, y, z, yaw = 0, pitch = 0, roll = 0, k = 1 }, i) => {
        if (Array.isArray(k)) s.fromArray(k);
        else s.setScalar(k);
        mesh.setMatrixAt(i, _m.compose(_v.set(x, y, z), q.setFromEuler(e.set(pitch, yaw, roll, "YXZ")), s));
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.castShadow = casts && shadow;
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      mesh.computeBoundingBox();
      drawByDistance(mesh, near, mesh.boundingBox);
      return mesh;
    });
  }

  /** A minifig with working joints, one mesh a joint: same handles as `createMinifig`. */
  figure(colors, dress) {
    const p = new Parts();
    minifig(p, colors);
    dress?.(p);
    const root = new THREE.Group();
    const pivots = {};
    const parts = new Map([["root", []]]);
    for (const item of p.items) {
      const part = PIVOTS[item.part] ? item.part : "root";
      if (!parts.has(part)) parts.set(part, []);
      parts.get(part).push(item);
    }
    for (const [part, items] of parts) {
      if (!items.length) continue;
      const at = PIVOTS[part];
      const mesh = this.group(items, at && { origin: { x: at[0], y: at[1], z: at[2] } });
      if (at) {
        mesh.position.set(...at);
        pivots[part] = mesh;
      }
      root.add(mesh);
    }
    return { root, pivots };
  }

  dispose() {
    for (const g of this.owned) g.dispose();
    this.shapes.dispose();
    this.solid.dispose();
    this.lit.dispose();
  }
}
