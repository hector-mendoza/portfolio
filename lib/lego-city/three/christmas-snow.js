import * as THREE from "three";

const COMMON = /* glsl */ `
varying vec3 vSnowPos;
varying vec3 vSnowNormal;
varying float vSnowTall;
varying float vSnowDrop; // studs below the brick's own top
varying float vSnowHill; // 1 on the sides of the hills' wide round terraces, wherever they reach
varying float vSnowBrick; // 1 on the city's instanced bricks, 0 on anything that moves
`;

const VERTEX = /* glsl */ `
#include <worldpos_vertex>
vSnowTall = position.y;
vSnowDrop = 0.0;
vSnowHill = 0.0;
vSnowBrick = 0.0;
#ifdef USE_INSTANCING
  vSnowBrick = 1.0;
  vSnowHill = step(11.5, length(instanceMatrix[0].xyz)) * step(0.9, length(position.xz));
  vSnowDrop = (1.0 - position.y) * length(instanceMatrix[1].xyz);
  vSnowPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
  vSnowNormal = mat3(modelMatrix) * mat3(instanceMatrix) * (objectNormal / max(vec3(
    dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz),
    dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz),
    dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz)), 1e-6));
#else
  vSnowPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
  vSnowNormal = mat3(modelMatrix) * objectNormal;
#endif
`;

const FRAGMENT_COMMON = /* glsl */ `
uniform float uSnow;
uniform float uPlan;
uniform float uFront;
uniform vec3 uPaper;
uniform vec2 uFocus;
uniform vec4 uStreet;
uniform vec2 uTown;
float snowHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float snowNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(snowHash(i), snowHash(i + vec2(1.0, 0.0)), f.x), mix(snowHash(i + vec2(0.0, 1.0)), snowHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
`;

// Whatever faces up turns white. Roads keep slushy tracks, and the far hills hold snow on their flanks.
const SNOW = /* glsl */ `
#include <color_fragment>
float snowCover = 0.0;
if (vSnowBrick > 0.5) {
  float up = normalize(vSnowNormal).y;
  float nz = snowNoise(vSnowPos.xz * 0.42 + vSnowPos.y * 0.3) * 0.62 + snowNoise(vSnowPos.xz * 1.7) * 0.38;
  float radius = max(abs(vSnowPos.x), abs(vSnowPos.z));
  float side = 1.0 - step(0.5, up);
  float slope = side * step(0.99, vSnowHill);
  float far = max(smoothstep(uTown.x + 4.0, uTown.y, radius), slope);
  float hill = max(smoothstep(uTown.x + 0.5, uTown.x + 3.0, radius), slope);
  float top = smoothstep(0.3, 0.62, up + (nz - 0.5) * 0.35 + (vSnowTall - 0.5) * 0.25 * step(up, 0.9));
  vec2 face = vec2(vSnowPos.x * 0.7 + vSnowPos.z * 0.7, vSnowPos.y * 1.4);
  float drift = snowNoise(face * 0.14) * 0.6 + snowNoise(face * 0.5) * 0.4;
  float flank = far * side * smoothstep(0.5, 0.76, drift + vSnowPos.y * 0.0022);
  float along = vSnowPos.x + vSnowPos.z; // hung in tongues: long and short ones side by side
  float hang = 0.5 + 1.5 * snowNoise(vec2(along * 0.33, floor(vSnowPos.y * 0.16))) + 1.1 * snowNoise(vec2(along * 1.1, 7.0));
  float fringe = hill * side * (1.0 - smoothstep(hang - 0.12, hang + 0.12, vSnowDrop));
  float kerb = side * (1.0 - smoothstep(0.55, 0.95, vSnowPos.y)) * step(0.22, vSnowPos.y);
  float road = step(vSnowPos.y, 0.36) * step(radius, uTown.x);
  bool market = vSnowPos.x > uStreet.x && vSnowPos.x < uStreet.y && vSnowPos.z > uStreet.z && vSnowPos.z < uStreet.w;
  top *= mix(1.0, market ? 0.88 : smoothstep(0.36, 0.78, nz) * 0.85, road);
  snowCover = max(max(top, flank), max(kerb, fringe)) * smoothstep(nz * 0.75, nz * 0.75 + 0.25, uSnow);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.25, 0.31), 0.72 * max(far, hill * 0.6) * uSnow); // frosted rock and pines on the hills
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.87, 0.97) * (0.93 + 0.07 * nz), snowCover);
}
`;

// The opening plan: flat pale paper outside a front that spreads from the tree.
const PLAN = /* glsl */ `
#include <dithering_fragment>
if (uPlan > 0.0) {
  float reach = length(vSnowPos.xz - uFocus) + (snowNoise(vSnowPos.xz * 0.18) - 0.5) * 26.0;
  float plan = uPlan * smoothstep(uFront - 9.0, uFront + 9.0, reach);
  float up = normalize(vSnowNormal).y;
  vec3 paper = uPaper * (0.9 + 0.1 * smoothstep(-0.2, 0.9, up)) * (0.965 + 0.035 * step(0.35, vSnowPos.y));
  gl_FragColor = mix(gl_FragColor, vec4(paper, 1.0), plan);
  float rim = (reach - uFront) / 6.0;
  gl_FragColor.rgb += uPlan * exp(-rim * rim) * vec3(0.3, 0.2, 0.06) * step(1.0, uFront);
}
`;

/**
 * Snow and the opening plan as an extra layer on existing brick materials.
 * `apply` wraps each material's shader; `remove` hands back the original
 * hooks, so three.js reuses the untouched program it already compiled.
 */
export class SnowCoat {
  constructor({ focus, street, half, bounds }) {
    this.uniforms = {
      uSnow: { value: 0 },
      uPlan: { value: 0 },
      uFront: { value: 0 },
      uPaper: { value: new THREE.Color().setRGB(0.93, 0.945, 0.95, THREE.LinearSRGBColorSpace) },
      uFocus: { value: new THREE.Vector2(focus.x, focus.z) },
      uStreet: { value: new THREE.Vector4(street.x0, street.x1, street.z0, street.z1) },
      uTown: { value: new THREE.Vector2(half, bounds) },
    };
    this.saved = new Map();
  }

  apply(renderer, materials) {
    for (const mat of materials) {
      if (this.saved.has(mat)) continue;
      const own = { compile: Object.hasOwn(mat, "onBeforeCompile") ? mat.onBeforeCompile : null, key: Object.hasOwn(mat, "customProgramCacheKey") ? mat.customProgramCacheKey : null };
      this.saved.set(mat, own);
      const snowy = !!mat.userData.plastic;
      mat.onBeforeCompile = (shader, r) => {
        own.compile?.call(mat, shader, r);
        Object.assign(shader.uniforms, this.uniforms);
        shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\n${COMMON}`).replace("#include <worldpos_vertex>", VERTEX);
        shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\n${COMMON}\n${FRAGMENT_COMMON}`).replace("#include <dithering_fragment>", PLAN);
        if (snowy) {
          shader.fragmentShader = shader.fragmentShader
            .replace("#include <color_fragment>", SNOW)
            .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.94, snowCover);");
        }
      };
      mat.customProgramCacheKey = () => `${own.key ? own.key.call(mat) : ""}+christmas${snowy ? "-snow" : ""}`;
      // a program compiled on an earlier visit to this mode is reused as is, so its uniforms have to be there already
      const live = renderer.properties?.get(mat)?.uniforms;
      if (live) Object.assign(live, this.uniforms);
      mat.needsUpdate = true;
    }
  }

  remove() {
    for (const [mat, own] of this.saved) {
      if (own.compile) mat.onBeforeCompile = own.compile;
      else delete mat.onBeforeCompile;
      if (own.key) mat.customProgramCacheKey = own.key;
      else delete mat.customProgramCacheKey;
      mat.needsUpdate = true;
    }
    this.saved.clear();
  }
}
