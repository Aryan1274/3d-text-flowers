import * as THREE from "three";
import { mulberry32 } from "./util";

export type FlowerKind = "lotus" | "rose" | "lily" | "peony" | "aster";

export const FLOWER_LIST: { id: FlowerKind; name: string; blurb: string }[] = [
  { id: "rose", name: "Rose", blurb: "Spiral of glass velvet" },
  { id: "lotus", name: "Lotus", blurb: "Frozen sacred bloom" },
  { id: "lily", name: "Lily", blurb: "Recurved star trumpet" },
  { id: "peony", name: "Peony", blurb: "Ruffled crystal cloud" },
  { id: "aster", name: "Aster", blurb: "Radiant filament crown" },
];

export interface PetalSpec {
  az: number;
  r0: number;
  y0: number;
  phi0: number;
  phi1: number;
  curve: number;
  len: number;
  width: number;
  skew: number;
  sharp: number;
  cup: number;
  wrap: number;
  ruffle: number;
  freq: number;
  groove: number;
  layer: number;
  seed: number;
}

const base = (): PetalSpec => ({
  az: 0,
  r0: 0.08,
  y0: 0,
  phi0: 1,
  phi1: 0.5,
  curve: 1,
  len: 1,
  width: 0.2,
  skew: 1,
  sharp: 0.75,
  cup: 0.3,
  wrap: 0,
  ruffle: 0,
  freq: 4,
  groove: 0,
  layer: 0,
  seed: 0,
});

const TABLE = 48;

export class Petal {
  spec: PetalSpec;
  private r = new Float32Array(TABLE + 1);
  private y = new Float32Array(TABLE + 1);
  private phi = new Float32Array(TABLE + 1);

  constructor(spec: PetalSpec) {
    this.spec = spec;
    let r = spec.r0;
    let y = spec.y0;
    const ds = spec.len / TABLE;
    for (let i = 0; i <= TABLE; i++) {
      const s = i / TABLE;
      const p = spec.phi0 + (spec.phi1 - spec.phi0) * Math.pow(s, spec.curve);
      this.r[i] = r;
      this.y[i] = y;
      this.phi[i] = p;
      r += Math.sin(p) * ds;
      y += Math.cos(p) * ds;
    }
  }

  center(v: number) {
    const f = Math.min(Math.max(v, 0), 1) * TABLE;
    const i = Math.min(TABLE - 1, Math.floor(f));
    const t = f - i;
    return {
      r: this.r[i] + (this.r[i + 1] - this.r[i]) * t,
      y: this.y[i] + (this.y[i + 1] - this.y[i]) * t,
      phi: this.phi[i] + (this.phi[i + 1] - this.phi[i]) * t,
    };
  }

  halfWidth(v: number) {
    const s = this.spec;
    const x = Math.pow(Math.min(Math.max(v, 0), 1), s.skew);
    const w = Math.pow(Math.max(Math.sin(Math.PI * x), 0), s.sharp);
    return s.width * w * (0.06 + 0.94 * Math.min(1, v * 6));
  }

  point(u: number, v: number, out: THREE.Vector3) {
    const s = this.spec;
    const c = this.center(v);
    const hw = this.halfWidth(v);
    const nr = -Math.cos(c.phi);
    const ny = Math.sin(c.phi);
    let off = s.cup * u * u * hw;
    off += s.ruffle * Math.sin(s.freq * v * Math.PI * 2 + s.seed * 6.2831 + u * 2.0) * Math.pow(Math.abs(u), 1.6) * Math.min(1, v * 2.5);
    off -= s.groove * Math.exp(-u * u * 9) * hw * 0.6;
    const rr = Math.max(0.0001, c.r + nr * off);
    const yy = c.y + ny * off;
    const w = hw * u;
    let ang = s.az;
    let lateral = w;
    if (s.wrap > 0) {
      const a = Math.max(-1.25, Math.min(1.25, (s.wrap * w) / Math.max(rr, 0.1)));
      ang += a;
      lateral = w * (1 - s.wrap);
    }
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const tx = -Math.sin(s.az);
    const tz = Math.cos(s.az);
    return out.set(ca * rr + tx * lateral, yy, sa * rr + tz * lateral);
  }
}

function lotus(): PetalSpec[] {
  const rng = mulberry32(11);
  const layers = [
    { n: 8, r0: 0.1, y0: 0.0, phi0: 1.38, phi1: 0.98, len: 1.0, w: 0.2, cup: 0.4, c: 1.3 },
    { n: 8, r0: 0.08, y0: 0.03, phi0: 1.08, phi1: 0.62, len: 0.92, w: 0.2, cup: 0.5, c: 1.2 },
    { n: 7, r0: 0.06, y0: 0.06, phi0: 0.82, phi1: 0.4, len: 0.78, w: 0.19, cup: 0.55, c: 1.1 },
    { n: 6, r0: 0.05, y0: 0.08, phi0: 0.55, phi1: 0.14, len: 0.6, w: 0.17, cup: 0.6, c: 1.0 },
    { n: 5, r0: 0.03, y0: 0.1, phi0: 0.3, phi1: -0.06, len: 0.4, w: 0.14, cup: 0.55, c: 1.0 },
  ];
  const out: PetalSpec[] = [];
  layers.forEach((l, li) => {
    for (let i = 0; i < l.n; i++) {
      out.push({
        ...base(),
        az: (i / l.n) * Math.PI * 2 + (li % 2) * (Math.PI / l.n) + li * 0.21 + (rng() - 0.5) * 0.08,
        r0: l.r0,
        y0: l.y0,
        phi0: l.phi0 + (rng() - 0.5) * 0.06,
        phi1: l.phi1 + (rng() - 0.5) * 0.08,
        curve: l.c,
        len: l.len * (0.94 + rng() * 0.12),
        width: l.w,
        sharp: 0.78,
        skew: 1.05,
        cup: l.cup,
        layer: li / (layers.length - 1),
        seed: rng(),
        ruffle: 0.012,
        freq: 3,
      });
    }
  });
  return out;
}

function rose(): PetalSpec[] {
  const rng = mulberry32(23);
  const n = 32;
  const out: PetalSpec[] = [];
  for (let k = 0; k < n; k++) {
    const t = k / (n - 1);
    const phi0 = 1.1 - 1.0 * t;
    out.push({
      ...base(),
      az: k * 2.39996 + rng() * 0.1,
      r0: 0.04 + 0.08 * (1 - t),
      y0: 0.02 + 0.22 * t,
      phi0,
      phi1: phi0 + (1 - t) * 0.6 - t * 0.5,
      curve: 1.3,
      len: 0.98 - 0.68 * t,
      width: 0.36 - 0.14 * t,
      skew: 1.15,
      sharp: 0.55,
      cup: 0.45 + 0.55 * t,
      wrap: 0.25 + 0.75 * t,
      ruffle: 0.05 * (1 - t),
      freq: 5,
      layer: t,
      seed: rng(),
    });
  }
  return out;
}

function lily(): PetalSpec[] {
  const rng = mulberry32(37);
  const out: PetalSpec[] = [];
  for (let k = 0; k < 6; k++) {
    const outer = k % 2 === 0;
    out.push({
      ...base(),
      az: (k / 6) * Math.PI * 2,
      r0: 0.03,
      y0: 0,
      phi0: outer ? 0.5 : 0.62,
      phi1: outer ? 1.95 : 1.75,
      curve: 1.7,
      len: outer ? 1.2 : 1.1,
      width: outer ? 0.2 : 0.17,
      skew: 0.95,
      sharp: 0.95,
      cup: 0.28,
      groove: 0.35,
      ruffle: 0.035,
      freq: 7,
      layer: outer ? 0.05 : 0.2,
      seed: rng(),
    });
  }
  for (let k = 0; k < 6; k++) {
    const fil: PetalSpec = {
      ...base(),
      az: (k / 6) * Math.PI * 2 + 0.26,
      r0: 0.02,
      y0: 0.04,
      phi0: 0.18,
      phi1: 0.85,
      curve: 1.3,
      len: 0.85,
      width: 0.012,
      skew: 1,
      sharp: 0.4,
      cup: 0,
      layer: 1,
      seed: rng(),
    };
    out.push(fil);
    const end = new Petal(fil).center(1);
    out.push({
      ...base(),
      az: fil.az,
      r0: end.r,
      y0: end.y,
      phi0: 0.85,
      phi1: 1.15,
      len: 0.16,
      width: 0.032,
      skew: 1,
      sharp: 0.6,
      cup: 0.1,
      layer: 1,
      seed: rng(),
    });
  }
  return out;
}

function peony(): PetalSpec[] {
  const rng = mulberry32(41);
  const layers = [
    { n: 7, r0: 0.12, y0: 0.0, phi0: 1.18, phi1: 0.8, len: 0.95, w: 0.36, rf: 0.12, wrap: 0.2 },
    { n: 9, r0: 0.1, y0: 0.04, phi0: 0.98, phi1: 0.6, len: 0.85, w: 0.33, rf: 0.14, wrap: 0.3 },
    { n: 10, r0: 0.08, y0: 0.08, phi0: 0.78, phi1: 0.4, len: 0.72, w: 0.3, rf: 0.14, wrap: 0.45 },
    { n: 10, r0: 0.06, y0: 0.12, phi0: 0.56, phi1: 0.2, len: 0.58, w: 0.26, rf: 0.12, wrap: 0.6 },
    { n: 8, r0: 0.05, y0: 0.15, phi0: 0.36, phi1: 0.0, len: 0.44, w: 0.22, rf: 0.1, wrap: 0.75 },
    { n: 6, r0: 0.03, y0: 0.18, phi0: 0.16, phi1: -0.22, len: 0.3, w: 0.17, rf: 0.06, wrap: 0.9 },
  ];
  const out: PetalSpec[] = [];
  layers.forEach((l, li) => {
    for (let i = 0; i < l.n; i++) {
      out.push({
        ...base(),
        az: (i / l.n) * Math.PI * 2 + li * 0.7 + (rng() - 0.5) * 0.15,
        r0: l.r0,
        y0: l.y0,
        phi0: l.phi0,
        phi1: l.phi1 + (rng() - 0.5) * 0.1,
        curve: 1.2,
        len: l.len * (0.94 + rng() * 0.12),
        width: l.w,
        skew: 1.2,
        sharp: 0.5,
        cup: 0.6,
        wrap: l.wrap,
        ruffle: l.rf,
        freq: 5 + li,
        layer: li / (layers.length - 1),
        seed: rng(),
      });
    }
  });
  return out;
}

function aster(): PetalSpec[] {
  const rng = mulberry32(53);
  const layers = [
    { n: 24, phi0: 1.42, phi1: 1.28, len: 1.0, w: 0.075 },
    { n: 22, phi0: 1.18, phi1: 1.0, len: 0.88, w: 0.072 },
    { n: 20, phi0: 0.94, phi1: 0.78, len: 0.74, w: 0.068 },
    { n: 16, phi0: 0.66, phi1: 0.48, len: 0.55, w: 0.06 },
    { n: 28, phi0: 0.34, phi1: 0.2, len: 0.16, w: 0.03 },
  ];
  const out: PetalSpec[] = [];
  layers.forEach((l, li) => {
    for (let i = 0; i < l.n; i++) {
      out.push({
        ...base(),
        az: (i / l.n) * Math.PI * 2 + li * 0.13 + (rng() - 0.5) * 0.03,
        r0: 0.04 + (li === 4 ? 0.02 : 0),
        y0: 0.02 * li,
        phi0: l.phi0,
        phi1: l.phi1,
        curve: 1.2,
        len: l.len * (0.95 + rng() * 0.1),
        width: l.w,
        sharp: 0.7,
        cup: 0.35,
        layer: li / (layers.length - 1),
        seed: rng(),
      });
    }
  });
  return out;
}

const BUILDERS: Record<FlowerKind, () => PetalSpec[]> = { lotus, rose, lily, peony, aster };
const cache = new Map<FlowerKind, Petal[]>();

export function getPetals(kind: FlowerKind) {
  let p = cache.get(kind);
  if (!p) {
    p = BUILDERS[kind]().map((s) => new Petal(s));
    cache.set(kind, p);
  }
  return p;
}

export function buildFlowerGeometry(kind: FlowerKind, nu = 10, nv = 20) {
  const petals = getPetals(kind);
  const count = petals.length * (nu + 1) * (nv + 1);
  const pos = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);
  const layer = new Float32Array(count);
  const seed = new Float32Array(count);
  const index: number[] = [];
  const tmp = new THREE.Vector3();
  let vi = 0;
  petals.forEach((petal) => {
    const start = vi;
    for (let j = 0; j <= nv; j++) {
      const v = j / nv;
      for (let i = 0; i <= nu; i++) {
        const u = (i / nu) * 2 - 1;
        petal.point(u, v, tmp);
        pos.set([tmp.x, tmp.y, tmp.z], vi * 3);
        uv.set([i / nu, v], vi * 2);
        layer[vi] = petal.spec.layer;
        seed[vi] = petal.spec.seed;
        vi++;
      }
    }
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const a = start + j * (nu + 1) + i;
        const b = a + 1;
        const c = a + nu + 1;
        const d = c + 1;
        index.push(a, c, b, b, c, d);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setAttribute("aLayer", new THREE.BufferAttribute(layer, 1));
  g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
  g.setIndex(index);
  g.computeVertexNormals();
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.4, 0), 1.6);
  return g;
}

export interface StripData {
  count: number;
  pos: Float32Array;
  axU: Float32Array;
  axV: Float32Array;
  size: Float32Array;
  meta: Float32Array;
  extra: Float32Array;
  hero: { pos: THREE.Vector3; normal: THREE.Vector3; up: THREE.Vector3; index: number };
}

export const STRIP_LEN = 0.1;
export const ROW_H = 0.008;

export function buildStrips(kind: FlowerKind, langCount: number): StripData {
  const petals = getPetals(kind);
  const rng = mulberry32(977);
  const lists: number[][] = [];
  const P = new THREE.Vector3();
  const A = new THREE.Vector3();
  const B = new THREE.Vector3();
  const U = new THREE.Vector3();
  const V = new THREE.Vector3();
  const N = new THREE.Vector3();
  const e = 0.004;
  const view = new THREE.Vector3(0.3, 0.55, 0.78).normalize();
  let bestScore = -Infinity;
  let bestIdx = 0;
  const hero = { pos: new THREE.Vector3(), normal: new THREE.Vector3(), up: new THREE.Vector3(), index: 0 };
  let n = 0;

  petals.forEach((petal) => {
    const rows = Math.floor(petal.spec.len / ROW_H);
    for (let j = 0; j < rows; j++) {
      const v = (j + 0.5) / rows;
      const w2 = petal.halfWidth(v) * 2;
      if (w2 < 0.018) continue;
      const cnt = Math.max(1, Math.round(w2 / STRIP_LEN));
      const spacing = w2 / cnt;
      for (let i = 0; i < cnt; i++) {
        const u = -1 + ((i + 0.5) / cnt) * 2;
        petal.point(u, v, P);
        petal.point(Math.min(1, u + e * 8), v, A);
        petal.point(Math.max(-1, u - e * 8), v, B);
        U.subVectors(A, B).normalize();
        petal.point(u, Math.min(1, v + e), A);
        petal.point(u, Math.max(0, v - e), B);
        V.subVectors(A, B).normalize();
        V.addScaledVector(U, -V.dot(U)).normalize();
        N.crossVectors(U, V).normalize();
        const len = Math.min(spacing, STRIP_LEN * 1.3);
        const crop = Math.min(1, len / STRIP_LEN);
        const lang = rng() < 0.1 ? 0 : Math.floor(rng() * langCount);
        const row = [
          P.x, P.y, P.z, U.x, U.y, U.z, V.x, V.y, V.z, len, ROW_H * 1.04,
          lang, rng(), petal.spec.layer, crop, v, 0, (u + 1) / 2,
        ];
        lists.push(row);
        if (petal.spec.layer < 0.3 && v > 0.42 && v < 0.72 && Math.abs(u) < 0.35 && cnt >= 2) {
          const score = N.dot(view) * 2 + P.z * 0.6 + P.y * 0.4 - Math.abs(u);
          if (score > bestScore) {
            bestScore = score;
            bestIdx = n;
            hero.pos.copy(P);
            hero.normal.copy(N);
            hero.up.copy(V);
          }
        }
        n++;
      }
    }
  });

  if (bestScore === -Infinity) {
    bestIdx = 0;
    hero.pos.set(lists[0][0], lists[0][1], lists[0][2]);
    hero.normal.set(0, 1, 0);
    hero.up.set(0, 0, 1);
  }
  lists[bestIdx][11] = 0;
  lists[bestIdx][16] = 1;
  hero.index = bestIdx;

  const data: StripData = {
    count: n,
    pos: new Float32Array(n * 3),
    axU: new Float32Array(n * 3),
    axV: new Float32Array(n * 3),
    size: new Float32Array(n * 2),
    meta: new Float32Array(n * 4),
    extra: new Float32Array(n * 4),
    hero,
  };
  lists.forEach((r, i) => {
    data.pos.set(r.slice(0, 3), i * 3);
    data.axU.set(r.slice(3, 6), i * 3);
    data.axV.set(r.slice(6, 9), i * 3);
    data.size.set(r.slice(9, 11), i * 2);
    data.meta.set([r[11], r[12], r[13], r[14]], i * 4);
    data.extra.set([r[15], r[16], r[17], 0], i * 4);
  });
  return data;
}

/**
 * Builds a species-specific procedural stem (dandi) and 1-2 botanical leaves
 * with `aGrowRange` and `aPart` attributes for bottom-to-top growth animation.
 */
export function buildStemGeometry(kind: FlowerKind): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const growRange: number[] = [];
  const partAttr: number[] = [];
  const index: number[] = [];

  const addTube = (
    curve: THREE.Curve<THREE.Vector3>,
    segs: number,
    radSegs: number,
    rStart: number,
    rEnd: number,
    g0: number,
    g1: number,
    partVal: number,
  ) => {
    const startVi = pos.length / 3;
    const frames = curve.computeFrenetFrames(segs, false);
    const p = new THREE.Vector3();
    const n = new THREE.Vector3();
    for (let j = 0; j <= segs; j++) {
      const t = j / segs;
      curve.getPointAt(t, p);
      const r = rStart + (rEnd - rStart) * t;
      const N = frames.normals[j];
      const B = frames.binormals[j];
      const gs = g0 + (g1 - g0) * Math.max(0, t - 0.08);
      const ge = Math.min(1, gs + 0.12);
      for (let i = 0; i <= radSegs; i++) {
        const a = (i / radSegs) * Math.PI * 2;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        n.set(ca * N.x + sa * B.x, ca * N.y + sa * B.y, ca * N.z + sa * B.z);
        pos.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r);
        uv.push(i / radSegs, t);
        growRange.push(gs, ge);
        partAttr.push(partVal);
      }
    }
    for (let j = 0; j < segs; j++) {
      for (let i = 0; i < radSegs; i++) {
        const a = startVi + j * (radSegs + 1) + i;
        const b = a + 1;
        const c = a + radSegs + 1;
        const d = c + 1;
        index.push(a, c, b, b, c, d);
      }
    }
  };

  const addLeafBlade = (
    origin: THREE.Vector3,
    az: number,
    tilt: number,
    len: number,
    width: number,
    cup: number,
    sharp: number,
    roundPad: boolean,
    g0: number,
    g1: number,
  ) => {
    const nu = 10;
    const nv = 16;
    const startVi = pos.length / 3;
    const ca = Math.cos(az);
    const sa = Math.sin(az);
    for (let j = 0; j <= nv; j++) {
      const v = j / nv;
      for (let i = 0; i <= nu; i++) {
        const u = (i / nu) * 2 - 1;
        let lx = 0;
        let ly = 0;
        let lz = 0;
        if (roundPad) {
          // Lotus shield/pad leaf
          const ang = u * Math.PI * 0.92;
          const rad = v * width;
          lx = Math.sin(ang) * rad;
          lz = (Math.cos(ang) * rad * 0.85) + len * 0.38;
          ly = cup * (v * v) * 0.14 - Math.sin(v * Math.PI) * 0.03;
        } else {
          // Elongated botanical leaf with gentle arch
          const wProfile = Math.pow(Math.max(Math.sin(Math.PI * Math.pow(v, 0.8)), 0), sharp);
          lx = u * width * wProfile;
          const arch = Math.sin(v * Math.PI * 0.85) * 0.16 * len - v * v * 0.22 * len;
          const fwd = v * len;
          ly = Math.sin(tilt) * fwd + arch + cup * u * u * width * 0.35;
          lz = Math.cos(tilt) * fwd;
        }
        const wx = origin.x + ca * lz - sa * lx;
        const wy = origin.y + ly;
        const wz = origin.z + sa * lz + ca * lx;
        pos.push(wx, wy, wz);
        uv.push(i / nu, v);
        const gs = g0 + (g1 - g0) * v * 0.65;
        const ge = Math.min(1, gs + 0.18);
        growRange.push(gs, ge);
        partAttr.push(1.0);
      }
    }
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const a = startVi + j * (nu + 1) + i;
        const b = a + 1;
        const c = a + nu + 1;
        const d = c + 1;
        index.push(a, c, b, b, c, d);
      }
    }
  };

  const addThorn = (origin: THREE.Vector3, az: number, scale: number, g0: number) => {
    const startVi = pos.length / 3;
    const ca = Math.cos(az);
    const sa = Math.sin(az);
    const baseR = 0.014 * scale;
    const h = 0.055 * scale;
    const tip = [origin.x + ca * h, origin.y + 0.018 * scale, origin.z + sa * h];
    const ring = [
      [origin.x, origin.y + baseR, origin.z],
      [origin.x - sa * baseR, origin.y - baseR * 0.5, origin.z + ca * baseR],
      [origin.x + sa * baseR, origin.y - baseR * 0.5, origin.z - ca * baseR],
    ];
    [tip, ...ring].forEach((pt, idx) => {
      pos.push(pt[0], pt[1], pt[2]);
      uv.push(idx === 0 ? 0.5 : idx / 3, idx === 0 ? 1 : 0);
      growRange.push(g0, Math.min(1, g0 + 0.1));
      partAttr.push(2.0);
    });
    index.push(startVi, startVi + 1, startVi + 2, startVi, startVi + 2, startVi + 3, startVi, startVi + 3, startVi + 1);
  };

  // Species-specific stem curve & leaves
  if (kind === "lotus") {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.03, -1.65, -0.02),
      new THREE.Vector3(-0.04, -1.1, 0.03),
      new THREE.Vector3(0.03, -0.5, -0.02),
      new THREE.Vector3(0, 0.02, 0),
    ]);
    addTube(curve, 24, 10, 0.034, 0.024, 0.0, 0.36, 0);
    // Two iconic peltate lotus pads on slender petioles
    const p1 = curve.getPointAt(0.32);
    const pet1 = new THREE.CatmullRomCurve3([p1, new THREE.Vector3(-0.28, -0.95, 0.16), new THREE.Vector3(-0.48, -0.78, 0.28)]);
    addTube(pet1, 10, 7, 0.016, 0.011, 0.18, 0.34, 0);
    addLeafBlade(new THREE.Vector3(-0.48, -0.78, 0.28), 2.55, 0.15, 0.42, 0.36, 0.65, 0.6, true, 0.28, 0.48);

    const p2 = curve.getPointAt(0.55);
    const pet2 = new THREE.CatmullRomCurve3([p2, new THREE.Vector3(0.24, -0.58, -0.14), new THREE.Vector3(0.42, -0.45, -0.22)]);
    addTube(pet2, 10, 7, 0.014, 0.01, 0.26, 0.42, 0);
    addLeafBlade(new THREE.Vector3(0.42, -0.45, -0.22), -0.45, 0.12, 0.32, 0.26, 0.55, 0.6, true, 0.34, 0.54);
  } else if (kind === "rose") {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.02, -1.55, 0.02),
      new THREE.Vector3(0.03, -1.0, -0.02),
      new THREE.Vector3(-0.01, -0.45, 0.01),
      new THREE.Vector3(0, 0.03, 0),
    ]);
    addTube(curve, 24, 10, 0.032, 0.025, 0.0, 0.36, 0);
    // Thorns along rose stem
    [0.22, 0.4, 0.58, 0.76].forEach((t, idx) => {
      addThorn(curve.getPointAt(t), idx * 2.1 + 0.5, 1.0, t * 0.32);
    });
    // Two rose compound-style leaves
    const p1 = curve.getPointAt(0.42);
    addLeafBlade(p1, 0.6, 0.38, 0.46, 0.16, 0.35, 0.65, false, 0.22, 0.44);
    const p2 = curve.getPointAt(0.65);
    addLeafBlade(p2, 3.7, 0.42, 0.4, 0.14, 0.35, 0.65, false, 0.3, 0.5);
  } else if (kind === "lily") {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.04, -1.68, 0.03),
      new THREE.Vector3(-0.03, -1.12, -0.02),
      new THREE.Vector3(0.02, -0.55, 0.01),
      new THREE.Vector3(0, 0.01, 0),
    ]);
    addTube(curve, 24, 10, 0.028, 0.02, 0.0, 0.36, 0);
    // Long slender arching lily leaves
    const p1 = curve.getPointAt(0.38);
    addLeafBlade(p1, 1.1, 0.52, 0.72, 0.085, 0.45, 0.85, false, 0.2, 0.44);
    const p2 = curve.getPointAt(0.6);
    addLeafBlade(p2, 4.2, 0.48, 0.64, 0.075, 0.45, 0.85, false, 0.28, 0.5);
  } else if (kind === "peony") {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.03, -1.55, -0.02),
      new THREE.Vector3(0.02, -0.95, 0.02),
      new THREE.Vector3(-0.01, -0.4, -0.01),
      new THREE.Vector3(0, 0.04, 0),
    ]);
    addTube(curve, 22, 10, 0.036, 0.028, 0.0, 0.36, 0);
    // Broad lobed peony leaves (paired leaflets)
    const p1 = curve.getPointAt(0.45);
    addLeafBlade(p1, 0.2, 0.35, 0.48, 0.19, 0.3, 0.55, false, 0.22, 0.44);
    addLeafBlade(p1, 0.75, 0.3, 0.38, 0.14, 0.3, 0.55, false, 0.24, 0.46);
    const p2 = curve.getPointAt(0.68);
    addLeafBlade(p2, 3.3, 0.38, 0.44, 0.17, 0.3, 0.55, false, 0.3, 0.5);
  } else {
    // Aster: slender stem with two narrow pointed leaves
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.02, -1.6, 0.02),
      new THREE.Vector3(-0.02, -1.05, -0.01),
      new THREE.Vector3(0.01, -0.5, 0.01),
      new THREE.Vector3(0, 0.02, 0),
    ]);
    addTube(curve, 22, 9, 0.024, 0.018, 0.0, 0.36, 0);
    const p1 = curve.getPointAt(0.4);
    addLeafBlade(p1, 1.5, 0.45, 0.48, 0.068, 0.3, 0.85, false, 0.2, 0.42);
    const p2 = curve.getPointAt(0.62);
    addLeafBlade(p2, 4.6, 0.5, 0.42, 0.062, 0.3, 0.85, false, 0.28, 0.48);
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("aGrowRange", new THREE.Float32BufferAttribute(growRange, 2));
  g.setAttribute("aPart", new THREE.Float32BufferAttribute(partAttr, 1));
  g.setIndex(index);
  g.computeVertexNormals();
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -0.6, 0), 1.8);
  return g;
}
