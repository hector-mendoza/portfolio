import * as THREE from "three";
import { createRng } from "../layout.js";

/** Display-space colour: these shaders write straight to the screen, without a colour-space conversion. */
const display = (hex) => new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace);

const REVEAL = /* glsl */ `
  uniform float uPlan; uniform float uFront; uniform vec2 uFocus;
  float revealed(vec3 p) { return 1.0 - uPlan * smoothstep(uFront - 14.0, uFront - 2.0, length(p.xz - uFocus)); }
`;

/** Colour over whatever is behind it, plus an additive halo: a glow without a post-processing pass. */
const GLOW_BLENDING = {
  transparent: true,
  depthWrite: false,
  fog: false,
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
};

/** Every bulb of the village in one draw call: twinkle, bulb and halo all happen in the shader. */
export function createBulbMaterial(coat) {
  return new THREE.ShaderMaterial({
    ...GLOW_BLENDING,
    uniforms: {
      uTime: { value: 0 },
      uTwinkle: { value: 1 },
      uNight: { value: 0 },
      uScale: { value: 800 },
      uPlan: coat.uPlan,
      uFront: coat.uFront,
      uFocus: coat.uFocus,
    },
    vertexShader: /* glsl */ `
      attribute vec3 aColor; attribute float aSize; attribute float aPhase; attribute float aGlow;
      uniform float uTime; uniform float uTwinkle; uniform float uNight; uniform float uScale;
      varying vec3 vColor; varying float vLevel; varying float vGlow;
      ${REVEAL}
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vec4 mv = viewMatrix * world;
        float blink = 0.72 + 0.28 * sin(uTime * (1.6 + aPhase * 1.8) + aPhase * 40.0);
        vLevel = mix(1.0, blink, uTwinkle * (1.0 - aGlow)) * revealed(world.xyz) * (1.0 - smoothstep(520.0, 900.0, -mv.z));
        vColor = aColor;
        vGlow = aGlow;
        float px = aSize * mix(4.6, 1.0, aGlow) * uScale * projectionMatrix[1][1] / max(0.5, -mv.z);
        gl_PointSize = clamp(px, mix(2.6, 0.0, aGlow), 220.0);
        gl_Position = projectionMatrix * mv;
        gl_Position.z -= 0.0004 * gl_Position.w;
        if (vLevel < 0.02 || (aGlow > 0.5 && uNight < 0.05)) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uNight;
      varying vec3 vColor; varying float vLevel; varying float vGlow;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        float soft = (1.0 - d) * (1.0 - d);
        float bulb = (1.0 - vGlow) * smoothstep(0.34, 0.2, d);
        vec3 hot = mix(vColor, vec3(1.0), smoothstep(0.2, 0.0, d) * 0.55);
        vec3 col = hot * bulb * mix(0.96, 1.05, uNight) * (0.6 + 0.4 * vLevel);
        col += vColor * soft * mix(0.75 * (1.0 - bulb), 0.42, vGlow) * uNight * vLevel;
        gl_FragColor = vec4(col, bulb * step(0.02, vLevel));
      }`,
  });
}

/** `bulbs`: [{x, y, z, color, size}]; `glows` are halos without a bulb, lit only at night. */
export function createBulbs(bulbs, glows, material) {
  const all = [...bulbs, ...glows];
  const rng = createRng(2025);
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(all.length * 3);
  const col = new Float32Array(all.length * 3);
  const size = new Float32Array(all.length);
  const phase = new Float32Array(all.length);
  const glow = new Float32Array(all.length);
  const cache = new Map();
  all.forEach((b, i) => {
    if (!cache.has(b.color)) cache.set(b.color, display(b.color).toArray());
    pos.set([b.x, b.y, b.z], i * 3);
    col.set(cache.get(b.color), i * 3);
    size[i] = b.size;
    phase[i] = rng.next();
    glow[i] = i >= bulbs.length ? 1 : 0;
  });
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
  geo.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
  geo.setAttribute("aPhase", new THREE.BufferAttribute(phase, 1));
  geo.setAttribute("aGlow", new THREE.BufferAttribute(glow, 1));
  const points = new THREE.Points(geo, material);
  points.frustumCulled = false;
  points.renderOrder = 6;
  return points;
}

/** Warm light on the snow under the stalls, the tree and the rink (same trick as the lamp pools). */
export function createPools(pools, texture) {
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ map: texture, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const mesh = new THREE.InstancedMesh(geo, mat, pools.length);
  const m = new THREE.Matrix4();
  const c = new THREE.Color();
  pools.forEach((p, i) => {
    m.makeScale(p.size, 1, p.size).setPosition(p.x, 1.05, p.z);
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, c.set(p.color));
  });
  mesh.renderOrder = 1;
  mesh.frustumCulled = false;
  return mesh;
}

/**
 * A trail of particles left behind something that moves: the sleigh's
 * sparkles, the engine's steam. Each one is written once, when it is born;
 * drift, growth and fade happen in the shader.
 */
export class Trail {
  constructor({ count, life, size, colors, drift = [0, -2, 0], spread = 1, sparkle = true }) {
    Object.assign(this, { count, life, spread });
    this.next = 0;
    this.due = 0;
    this.time = 0;
    this.rng = createRng(count + 5);
    this.colors = colors.map((c) => display(c).toArray());
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    geo.setAttribute("aColor", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    geo.setAttribute("aBorn", new THREE.BufferAttribute(new Float32Array(count).fill(-1e3), 1));
    geo.setAttribute("aSeed", new THREE.BufferAttribute(new Float32Array(count), 1));
    this.uniforms = {
      uTime: { value: 0 },
      uLife: { value: life },
      uSize: { value: new THREE.Vector2(...size) },
      uDrift: { value: new THREE.Vector3(...drift) },
      uScale: { value: 800 },
      uSparkle: { value: sparkle ? 1 : 0 },
    };
    this.object = new THREE.Points(
      geo,
      new THREE.ShaderMaterial({
        ...GLOW_BLENDING,
        uniforms: this.uniforms,
        vertexShader: /* glsl */ `
          attribute vec3 aColor; attribute float aBorn; attribute float aSeed;
          uniform float uTime; uniform float uLife; uniform vec2 uSize; uniform vec3 uDrift; uniform float uScale; uniform float uSparkle;
          varying vec3 vColor; varying float vA;
          void main() {
            float age = (uTime - aBorn) / uLife;
            vec3 p = position + uDrift * (uTime - aBorn) * (0.5 + aSeed);
            p.x += sin(uTime * 1.3 + aSeed * 50.0) * age * 1.6;
            vec4 mv = viewMatrix * vec4(p, 1.0);
            vColor = aColor;
            vA = (1.0 - age) * mix(1.0, 0.45 + 0.55 * sin(uTime * 9.0 + aSeed * 60.0), uSparkle);
            gl_PointSize = clamp(mix(uSize.x, uSize.y, age) * (0.5 + aSeed) * uScale * projectionMatrix[1][1] / max(0.5, -mv.z), 1.5, 160.0);
            gl_Position = projectionMatrix * mv;
            if (age < 0.0 || age > 1.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform float uSparkle;
          varying vec3 vColor; varying float vA;
          void main() {
            float d = length(gl_PointCoord - 0.5) * 2.0;
            if (d > 1.0) discard;
            float a = max(0.0, vA);
            float core = smoothstep(0.45, 0.1, d);
            float shape = mix(1.0 - d, core + (1.0 - d) * (1.0 - d) * 0.6, uSparkle);
            gl_FragColor = vec4(vColor * shape * a, mix(shape * a * 0.9, core * a, uSparkle));
          }`,
      }),
    );
    this.object.frustumCulled = false;
    this.object.renderOrder = 7;
  }

  /** `at`: world position of the source; `rate` particles per second. */
  update(dt, at, rate) {
    this.time += dt;
    this.uniforms.uTime.value = this.time;
    this.due = Math.min(12, this.due + rate * dt);
    const { position, aColor, aBorn, aSeed } = this.object.geometry.attributes;
    if (this.due < 1) return;
    while (this.due >= 1) {
      this.due -= 1;
      const i = this.next;
      this.next = (i + 1) % this.count;
      const j = () => this.rng.range(-this.spread, this.spread);
      position.setXYZ(i, at.x + j(), at.y + j() * 0.5, at.z + j());
      aColor.setXYZ(i, ...this.rng.pick(this.colors));
      aBorn.setX(i, this.time);
      aSeed.setX(i, this.rng.next());
    }
    for (const a of [position, aColor, aBorn, aSeed]) a.needsUpdate = true;
  }

  dispose() {
    this.object.geometry.dispose();
    this.object.material.dispose();
  }
}
