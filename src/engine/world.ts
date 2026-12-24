import * as THREE from "three";
import { buildFlowerGeometry, FlowerKind } from "./petals";
import {
  createCrystalGeometry,
  createCrystalMaterial,
  createGlowMaterial,
  createGlowPoints,
  createParticles,
  createPetalMaterial,
  createSky,
  createWater,
} from "./materials";
import { mulberry32 } from "./util";

const WORLD_FOG = 0.011;
const WORLD_TILE = 200;

interface Placement {
  kind: FlowerKind;
  x: number;
  z: number;
  scale: number;
  rot: number;
  tint: number;
  phase: number;
  bright: number;
}

function pickKind(r: number): FlowerKind {
  if (r < 0.36) return "lotus";
  if (r < 0.54) return "rose";
  if (r < 0.72) return "lily";
  if (r < 0.88) return "peony";
  return "aster";
}

function scatter(): Placement[] {
  const rng = mulberry32(2024);
  const list: Placement[] = [
    { kind: "lotus", x: 0, z: -3, scale: 1.75, rot: 0.4, tint: 0.15, phase: 0, bright: 1.15 },
    { kind: "rose", x: -5.2, z: 0.4, scale: 1.05, rot: 1.2, tint: 0.7, phase: 1.3, bright: 1.1 },
    { kind: "peony", x: 5.4, z: -1.2, scale: 1.15, rot: 2.1, tint: 0.25, phase: 2.2, bright: 1.1 },
    { kind: "lily", x: 2.6, z: 3.6, scale: 0.95, rot: 0.8, tint: 0.15, phase: 3.1, bright: 1.1 },
    { kind: "aster", x: -3.0, z: -7.0, scale: 1.1, rot: 0.3, tint: 0.55, phase: 4.1, bright: 1.1 },
  ];
  let guard = 0;
  const half = WORLD_TILE * 0.48;
  while (list.length < 120 && guard++ < 6000) {
    const scale = 0.72 + rng() * 1.05;
    const x = (rng() - 0.5) * 2 * half;
    const z = (rng() - 0.5) * 2 * half;
    const ok = list.every((p) => Math.hypot(p.x - x, p.z - z) > (p.scale + scale) * 1.55);
    if (!ok) continue;
    list.push({
      kind: pickKind(rng()),
      x,
      z,
      scale,
      rot: rng() * Math.PI * 2,
      tint: rng() < 0.35 ? 0.55 + rng() * 0.4 : rng() * 0.3,
      phase: rng() * 6.28,
      bright: 0.95 + rng() * 0.25,
    });
  }
  return list;
}

export interface World {
  scene: THREE.Scene;
  update: (camera: THREE.Camera) => void;
}

export function buildWorld(isMobile = false): World {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x01030a);

  const sky = createSky(isMobile);
  const water = createWater(isMobile);
  scene.add(sky, water);

  const placements = scatter();
  const kinds: FlowerKind[] = ["lotus", "rose", "lily", "peony", "aster"];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const glowPos: number[] = [];
  const glowScale: number[] = [];

  kinds.forEach((kind) => {
    const items = placements.filter((p) => p.kind === kind);
    if (!items.length) return;
    const geo = buildFlowerGeometry(kind);
    const inst = new Float32Array(items.length * 4);
    const real = new THREE.InstancedMesh(geo, createPetalMaterial({ fogK: WORLD_FOG, tile: WORLD_TILE, gain: 1.55 }), items.length);
    const mirror = new THREE.InstancedMesh(geo, createPetalMaterial({ fogK: WORLD_FOG, tile: WORLD_TILE, gain: 1.35, mirror: true, mirrorGain: 2.2 }), items.length);
    items.forEach((p, i) => {
      e.set(0, p.rot, 0);
      q.setFromEuler(e);
      m.compose(new THREE.Vector3(p.x, 0, p.z), q, new THREE.Vector3(p.scale, p.scale, p.scale));
      real.setMatrixAt(i, m);
      mirror.setMatrixAt(i, m);
      inst.set([p.tint, p.phase, p.bright, 0], i * 4);
      glowPos.push(p.x, 0.26 * p.scale, p.z);
      glowScale.push(p.scale);
    });
    geo.setAttribute("aInst", new THREE.InstancedBufferAttribute(inst, 4));
    real.frustumCulled = false;
    mirror.frustumCulled = false;
    real.renderOrder = 3;
    mirror.renderOrder = 1;
    scene.add(real, mirror);
  });

  const glowReal = createGlowPoints(glowPos, glowScale, createGlowMaterial({ fogK: WORLD_FOG, tile: WORLD_TILE, size: 0.85, intensity: 0.34 }));
  const glowMirror = createGlowPoints(glowPos, glowScale, createGlowMaterial({ fogK: WORLD_FOG, tile: WORLD_TILE, size: 1.05, intensity: 0.6, mirror: true }));
  glowReal.renderOrder = 4;
  glowMirror.renderOrder = 1;
  scene.add(glowReal, glowMirror);

  const rng = mulberry32(7);
  const crystalGeo = createCrystalGeometry();
  const crystals: THREE.Matrix4[] = [];
  const cInst: number[] = [];
  const addCrystal = (x: number, z: number, h: number, r: number) => {
    const t = new THREE.Vector3(x, -0.04, z);
    e.set((rng() - 0.5) * 0.5, rng() * 6.28, (rng() - 0.5) * 0.5);
    q.setFromEuler(e);
    const mm = new THREE.Matrix4().compose(t, q, new THREE.Vector3(r, h, r));
    crystals.push(mm);
    cInst.push(rng(), 0, 0, 0);
  };
  placements.slice(0, 14).forEach((p) => {
    const n = 1 + Math.floor(rng() * 2);
    for (let i = 0; i < n; i++) {
      const a = rng() * 6.28;
      const d = p.scale * (1.8 + rng() * 1.8);
      addCrystal(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, 0.3 + rng() * 1.0, 0.045 + rng() * 0.08);
    }
  });
  for (let i = 0; i < 12; i++) {
    const x = (rng() - 0.5) * WORLD_TILE * 0.9;
    const z = (rng() - 0.5) * WORLD_TILE * 0.9;
    addCrystal(x, z, 0.8 + rng() * 2.0, 0.08 + rng() * 0.16);
  }
  const cReal = new THREE.InstancedMesh(crystalGeo, createCrystalMaterial({ fogK: WORLD_FOG, tile: WORLD_TILE }), crystals.length);
  const cMirror = new THREE.InstancedMesh(crystalGeo, createCrystalMaterial({ fogK: WORLD_FOG, tile: WORLD_TILE, mirror: true, mirrorGain: 2.0 }), crystals.length);
  crystals.forEach((mm, i) => {
    cReal.setMatrixAt(i, mm);
    cMirror.setMatrixAt(i, mm);
  });
  crystalGeo.setAttribute("aInst", new THREE.InstancedBufferAttribute(new Float32Array(cInst), 4));
  cReal.frustumCulled = false;
  cMirror.frustumCulled = false;
  cReal.renderOrder = 3;
  cMirror.renderOrder = 1;
  scene.add(cReal, cMirror);

  const snow = createParticles({ count: isMobile ? 900 : 1800, box: [80, 40, 80], size: 0.06, fall: 0.55, floor: 0, maxPx: 26, seed: 5 });
  scene.add(snow);

  return {
    scene,
    update(camera) {
      sky.position.copy(camera.position);
      water.position.set(camera.position.x, 0, camera.position.z);
    },
  };
}
