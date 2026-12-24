import * as THREE from "three";
import {
  crystalFrag,
  crystalVert,
  glowFrag,
  glowVert,
  particleFrag,
  particleVert,
  petalFrag,
  petalVert,
  skyFrag,
  skyVert,
  sparkleFrag,
  sparkleVert,
  stemFrag,
  stemVert,
  stripFrag,
  stripVert,
  waterFrag,
  waterVert,
} from "./shaders";
import { mulberry32, shared } from "./util";

export function createPetalMaterial(o: { mirror?: boolean; fogK?: number; sway?: number; mirrorGain?: number; tile?: number; gain?: number } = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: petalVert,
    fragmentShader: petalFrag,
    uniforms: {
      uTime: shared.uTime,
      uMirror: { value: o.mirror ? 1 : 0 },
      uSway: { value: o.sway ?? 1 },
      uSolid: { value: 1 },
      uGrow: { value: 1 },
      uTile: { value: o.tile ?? 0 },
      uGain: { value: o.gain ?? 1 },
      uFogK: { value: o.fogK ?? 0 },
      uMirrorGain: { value: o.mirrorGain ?? 3 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

export function createCrystalMaterial(o: { mirror?: boolean; fogK?: number; mirrorGain?: number; tile?: number } = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: crystalVert,
    fragmentShader: crystalFrag,
    uniforms: {
      uTime: shared.uTime,
      uMirror: { value: o.mirror ? 1 : 0 },
      uTile: { value: o.tile ?? 0 },
      uFogK: { value: o.fogK ?? 0 },
      uMirrorGain: { value: o.mirrorGain ?? 3 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

export function createGlowMaterial(o: { mirror?: boolean; fogK?: number; size?: number; intensity?: number; tile?: number } = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: glowVert,
    fragmentShader: glowFrag,
    uniforms: {
      uTime: shared.uTime,
      uViewH: shared.uViewH,
      uMirror: { value: o.mirror ? 1 : 0 },
      uTile: { value: o.tile ?? 0 },
      uFogK: { value: o.fogK ?? 0 },
      uSize: { value: o.size ?? 1.1 },
      uIntensity: { value: o.intensity ?? 0.8 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

export function createGlowPoints(positions: number[], scales: number[], mat: THREE.ShaderMaterial) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute("aScale", new THREE.Float32BufferAttribute(scales, 1));
  const p = new THREE.Points(g, mat);
  p.frustumCulled = false;
  return p;
}

export function createSky(isMobile = false) {
  const mat = new THREE.ShaderMaterial({
    vertexShader: skyVert,
    fragmentShader: skyFrag,
    uniforms: { uTime: shared.uTime },
    defines: isMobile
      ? { AURORA_STEPS: 13, AURORA_STRIDE: "1.65" }
      : { AURORA_STEPS: 18, AURORA_STRIDE: "1.2" },
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1000, 28, 14), mat);
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return mesh;
}

export function createWater(isMobile = false) {
  const mat = new THREE.ShaderMaterial({
    vertexShader: waterVert,
    fragmentShader: waterFrag,
    uniforms: { uTime: shared.uTime },
    defines: isMobile
      ? { AURORA_STEPS: 7, AURORA_STRIDE: "3.0" }
      : { AURORA_STEPS: 10, AURORA_STRIDE: "2.1" },
    transparent: true,
    depthWrite: false,
  });
  const geo = new THREE.PlaneGeometry(1600, 1600);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  return mesh;
}

export interface ParticleOpts {
  count: number;
  box: [number, number, number];
  size: number;
  fall: number;
  floor: number;
  maxPx: number;
  seed: number;
}

export function createParticles(o: ParticleOpts) {
  const rng = mulberry32(o.seed);
  const pos = new Float32Array(o.count * 3);
  const data = new Float32Array(o.count * 4);
  for (let i = 0; i < o.count; i++) {
    pos[i * 3] = (rng() - 0.5) * o.box[0];
    pos[i * 3 + 1] = (rng() - 0.5) * o.box[1];
    pos[i * 3 + 2] = (rng() - 0.5) * o.box[2];
    data[i * 4] = rng();
    data[i * 4 + 1] = 0.4 + rng() * 0.9;
    data[i * 4 + 2] = 0.35 + rng() * rng() * 1.6;
    data[i * 4 + 3] = rng();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aData", new THREE.BufferAttribute(data, 4));
  const mat = new THREE.ShaderMaterial({
    vertexShader: particleVert,
    fragmentShader: particleFrag,
    uniforms: {
      uTime: shared.uTime,
      uViewH: shared.uViewH,
      uFocus: shared.uFocus,
      uDof: shared.uDof,
      uBox: { value: new THREE.Vector3(...o.box) },
      uSize: { value: o.size },
      uFall: { value: o.fall },
      uFloor: { value: o.floor },
      uMaxPx: { value: o.maxPx },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 5;
  return pts;
}

export function createStripMaterial(atlas: THREE.Texture, rows: number) {
  return new THREE.ShaderMaterial({
    vertexShader: stripVert,
    fragmentShader: stripFrag,
    uniforms: {
      uAtlas: { value: atlas },
      uTime: shared.uTime,
      uRows: { value: rows },
      uTypo: { value: 0 },
      uGrow: { value: 1 },
      uHeroGlow: { value: 0 },
      uFocus: shared.uFocus,
      uDof: shared.uDof,
    },
    transparent: true,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

export function createStemMaterial() {
  return new THREE.ShaderMaterial({
    vertexShader: stemVert,
    fragmentShader: stemFrag,
    uniforms: {
      uTime: shared.uTime,
      uGrow: { value: 1 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

export function createSparklePoints(count = 320) {
  const rng = mulberry32(99);
  const pos = new Float32Array(count * 3);
  const spark = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    spark[i * 4] = i / count; // phase along stem->flower
    spark[i * 4 + 1] = rng();
    spark[i * 4 + 2] = 0.5 + rng() * 1.1;
    spark[i * 4 + 3] = rng();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aSpark", new THREE.BufferAttribute(spark, 4));
  const mat = new THREE.ShaderMaterial({
    vertexShader: sparkleVert,
    fragmentShader: sparkleFrag,
    uniforms: {
      uTime: shared.uTime,
      uViewH: shared.uViewH,
      uGrow: { value: 1 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 6;
  return { points: pts, mat };
}

export function createCrystalGeometry() {
  const sides = 6;
  const body = 0.72;
  const pts: number[] = [];
  const ring = (i: number, y: number, r: number) => {
    const a = (i / sides) * Math.PI * 2;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  };
  for (let i = 0; i < sides; i++) {
    const a0 = ring(i, 0, 1);
    const a1 = ring(i + 1, 0, 1);
    const b0 = ring(i, body, 0.92);
    const b1 = ring(i + 1, body, 0.92);
    pts.push(...a0, ...a1, ...b1, ...a0, ...b1, ...b0);
    pts.push(...b0, ...b1, 0.08, 1, 0.05);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
  g.computeVertexNormals();
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 2.5);
  return g;
}

export function createStripGeometry(data: {
  count: number;
  pos: Float32Array;
  axU: Float32Array;
  axV: Float32Array;
  size: Float32Array;
  meta: Float32Array;
  extra: Float32Array;
}) {
  const quad = new THREE.PlaneGeometry(1, 1);
  const g = new THREE.InstancedBufferGeometry();
  g.index = quad.index;
  g.setAttribute("position", quad.getAttribute("position"));
  g.setAttribute("uv", quad.getAttribute("uv"));
  g.setAttribute("aPos", new THREE.InstancedBufferAttribute(data.pos, 3));
  g.setAttribute("aU", new THREE.InstancedBufferAttribute(data.axU, 3));
  g.setAttribute("aV", new THREE.InstancedBufferAttribute(data.axV, 3));
  g.setAttribute("aSize", new THREE.InstancedBufferAttribute(data.size, 2));
  g.setAttribute("aMeta", new THREE.InstancedBufferAttribute(data.meta, 4));
  g.setAttribute("aExtra", new THREE.InstancedBufferAttribute(data.extra, 4));
  g.instanceCount = data.count;
  return g;
}
