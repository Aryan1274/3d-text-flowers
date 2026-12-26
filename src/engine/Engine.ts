import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { buildFlowerGeometry, buildStemGeometry, buildStrips, FlowerKind, STRIP_LEN, StripData, FLOWER_LIST } from "./petals";
import {
  createGlowMaterial,
  createGlowPoints,
  createParticles,
  createPetalMaterial,
  createSparklePoints,
  createStemMaterial,
  createStripGeometry,
  createStripMaterial,
} from "./materials";
import { buildWorld, World } from "./world";
import { GlyphAtlas } from "./atlas";
import { LANGS } from "./translate";
import { lensFrag, lensVert } from "./shaders";
import {
  clamp,
  easeInOutCubic,
  easeInOutQuart,
  easeInOutSine,
  easeOutCubic,
  lerp,
  quadBezier,
  shared,
  smooth,
  wrapAngle,
} from "./util";

export type Mode = "world" | "studio";

export interface EngineState {
  mode: Mode;
  flower: FlowerKind;
  typo: boolean;
  lens: boolean;
  cinematic: boolean;
  phase: string;
  busy: boolean;
}

export interface EngineTick {
  dist: number;
  strips: number;
  lensActive: boolean;
}

interface StudioFlower {
  kind: FlowerKind;
  solid: THREE.InstancedMesh;
  stem: THREE.Mesh;
  glow: THREE.Points;
  strips?: THREE.Mesh;
  data?: StripData;
}

interface Transition {
  t: number;
  out: number;
  inn: number;
  swap: () => void;
  swapped: boolean;
  dive: boolean;
  cam?: { p0: THREE.Vector3; p1: THREE.Vector3; t0: THREE.Vector3; t1: THREE.Vector3 };
  done?: () => void;
}

interface Cinematic {
  t: number;
  phase: "grow" | "spin" | "closeup" | "return";
  theta0: number;
  delta: number;
  r0: number;
  y0: number;
  startTarget: THREE.Vector3;
  hero: { pos: THREE.Vector3; normal: THREE.Vector3; up: THREE.Vector3 };
  spinEnd: THREE.Vector3;
  closeupPos: THREE.Vector3;
  lastTarget: THREE.Vector3;
  releasing: boolean;
  releaseT: number;
  relFrom: THREE.Vector3;
  relTo: THREE.Vector3;
  upFrom: THREE.Vector3;
}

const GROW_TIME = 5.2;
const SPIN_TIME = 5.0;
const CLOSEUP_TIME = 4.2;
const RETURN_TIME = 2.0;
const CENTER = new THREE.Vector3(0, -0.1, 0);
const STUDIO_CAM = new THREE.Vector3(2.6, 1.05, 3.1);
const WORLD_CAM = new THREE.Vector3(0, 2.0, 6.5);
const WORLD_TARGET = new THREE.Vector3(0, 0.8, -3);

export class Engine {
  mode: Mode = "studio";
  flower: FlowerKind = "rose";
  typo = true;
  lensEnabled = true;

  private container: HTMLElement;
  private fadeEl: HTMLElement;
  private onState: (s: EngineState) => void;
  private onTick: (t: EngineTick) => void;

  private renderer: THREE.WebGLRenderer;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private composer: EffectComposer;
  private renderPass: RenderPass;
  private bloom: UnrealBloomPass;
  private clock = new THREE.Clock();
  private raf = 0;
  private w = 1;
  private h = 1;
  private pr = 1;
  private isMobile = false;

  private world: World;
  private studio = new THREE.Scene();
  private scene: THREE.Scene;
  private flowers = new Map<FlowerKind, StudioFlower>();
  private petalMat = createPetalMaterial({ sway: 0 });
  private stemMat = createStemMaterial();
  private sparkles: { points: THREE.Points; mat: THREE.ShaderMaterial };
  private atlas: GlyphAtlas;
  private stripMat: THREE.ShaderMaterial;
  private typoMix = 1;

  private trans: Transition | null = null;
  private cine: Cinematic | null = null;
  private pendingCine = false;
  private worldCam = { pos: WORLD_CAM.clone(), target: WORLD_TARGET.clone() };

  private keys = new Set<string>();
  private vel = new THREE.Vector3();
  private lastInteract = performance.now();
  private tickAcc = 0;
  private lastLabel = "";

  private pointer = { x: 0, y: 0, inside: false, down: false };
  private lensR = 120;
  private lensRT!: THREE.WebGLRenderTarget;
  private lensMat: THREE.ShaderMaterial;
  private lensScene = new THREE.Scene();
  private lensOrtho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private lensCam = new THREE.PerspectiveCamera();
  private lensAlpha = 0;
  private lensActive = false;
  private raycaster = new THREE.Raycaster();
  private sphere = new THREE.Sphere(CENTER.clone(), 1.5);
  private tmpV = new THREE.Vector3();
  private tmpV2 = new THREE.Vector3();
  private tmpV3 = new THREE.Vector3();
  private disposers: (() => void)[] = [];

  constructor(
    container: HTMLElement,
    fadeEl: HTMLElement,
    onState: (s: EngineState) => void,
    onTick: (t: EngineTick) => void,
  ) {
    this.container = container;
    this.fadeEl = fadeEl;
    this.onState = onState;
    this.onTick = onTick;

    this.isMobile = /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || window.innerWidth < 768;
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
    this.pr = Math.min(window.devicePixelRatio || 1, this.isMobile ? 1.35 : 1.5);
    this.renderer.setPixelRatio(this.pr);
    this.renderer.domElement.style.display = "block";
    this.renderer.domElement.style.touchAction = "none";
    container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(50, 1, 0.05, 3000);
    this.camera.position.copy(STUDIO_CAM);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.rotateSpeed = 0.6;
    this.controls.panSpeed = 0.8;
    this.controls.zoomSpeed = 1.1;
    this.controls.zoomToCursor = true;
    this.controls.screenSpacePanning = true;
    this.controls.autoRotateSpeed = 0.25;
    this.controls.target.copy(CENTER);

    this.world = buildWorld(this.isMobile);
    this.scene = this.studio;
    this.studio.background = new THREE.Color(0x000000);
    this.studio.add(
      createParticles({ count: this.isMobile ? 650 : 1100, box: [16, 16, 16], size: 0.03, fall: 0.015, floor: -1e5, maxPx: 42, seed: 31 }),
      createParticles({ count: this.isMobile ? 1100 : 2200, box: [20, 20, 20], size: 0.008, fall: 0.01, floor: -1e5, maxPx: 7, seed: 32 }),
      createParticles({ count: this.isMobile ? 160 : 240, box: [14, 14, 14], size: 0.07, fall: 0.025, floor: -1e5, maxPx: 48, seed: 33 }),
    );
    this.sparkles = createSparklePoints(this.isMobile ? 180 : 320);
    this.studio.add(this.sparkles.points);

    this.atlas = new GlyphAtlas(this.renderer.capabilities.getMaxAnisotropy());
    this.stripMat = createStripMaterial(this.atlas.texture, this.atlas.rows);

    this.renderPass = new RenderPass(this.scene, this.camera);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.35, 0.6, 0.85);
    const rt = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 0 });
    this.composer = new EffectComposer(this.renderer, rt);
    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    this.lensMat = new THREE.ShaderMaterial({
      vertexShader: lensVert,
      fragmentShader: lensFrag,
      uniforms: {
        uTex: { value: null },
        uCenter: { value: new THREE.Vector2() },
        uRadius: { value: 100 },
        uTime: shared.uTime,
        uAlpha: { value: 1 },
      },
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.lensMat);
    quad.frustumCulled = false;
    this.lensScene.add(quad);

    this.bindEvents();
    this.resize();
    this.configureStudio();
    this.ensureStrips(this.flower);
    this.syncStudioVisibility();
    this.emit();
    this.clock.start();
    this.frame();
  }

  private bindEvents() {
    const el = this.renderer.domElement;
    const ro = new ResizeObserver(() => this.resize());
    ro.observe(this.container);
    this.disposers.push(() => ro.disconnect());

    const on = <K extends keyof HTMLElementEventMap>(t: K, f: (e: HTMLElementEventMap[K]) => void) => {
      el.addEventListener(t, f as EventListener, { passive: true });
      this.disposers.push(() => el.removeEventListener(t, f as EventListener));
    };
    on("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      this.pointer.x = e.clientX - r.left;
      this.pointer.y = e.clientY - r.top;
      this.pointer.inside = true;
    });
    on("pointerleave", () => {
      this.pointer.inside = false;
      this.pointer.down = false;
    });
    on("pointerdown", () => {
      this.pointer.down = true;
      this.interact();
    });
    on("pointerup", () => (this.pointer.down = false));
    on("pointercancel", () => (this.pointer.down = false));
    on("wheel", () => this.interact());

    const typing = (e: KeyboardEvent) => e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
    const kd = (e: KeyboardEvent) => {
      if (typing(e)) return;
      this.keys.add(e.code);
      if (this.mode === "world") this.interact();
    };
    const ku = (e: KeyboardEvent) => this.keys.delete(e.code);
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);
    window.addEventListener("blur", () => this.keys.clear());
    this.disposers.push(() => {
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
    });
    this.controls.addEventListener("start", () => this.interact());
  }

  private interact() {
    this.lastInteract = performance.now();
    if (this.cine && !this.cine.releasing) this.stopCinematic();
  }

  private resize() {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.w = w;
    this.h = h;
    this.renderer.setSize(w, h);
    this.composer.setPixelRatio(this.pr);
    this.composer.setSize(w, h);
    this.bloom.setSize(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5)));
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.lensR = Math.round(clamp(Math.min(w, h) * 0.2, 80, 135));
    const px = Math.round(this.lensR * 2 * this.pr);
    if (!this.lensRT || this.lensRT.width !== px) {
      this.lensRT?.dispose();
      this.lensRT = new THREE.WebGLRenderTarget(px, px, { type: THREE.HalfFloatType, samples: this.isMobile ? 0 : 2 });
      this.lensMat.uniforms.uTex.value = this.lensRT.texture;
    }
  }

  private emit() {
    this.onState({
      mode: this.mode,
      flower: this.flower,
      typo: this.typo,
      lens: this.lensEnabled,
      cinematic: !!this.cine,
      phase: this.phaseLabel(),
      busy: !!this.trans,
    });
  }

  private phaseLabel() {
    if (!this.cine) return "";
    if (this.cine.releasing) return "Releasing";
    if (this.cine.phase === "grow") return "Growing bloom";
    if (this.cine.phase === "spin") return "3D Spin";
    if (this.cine.phase === "closeup") return this.typo ? "Locked on English" : "Petal closeup";
    return "Returning";
  }

  private configureWorld() {
    this.camera.near = 0.05;
    this.camera.far = 3000;
    this.camera.updateProjectionMatrix();
    this.controls.minDistance = 0.8;
    this.controls.maxDistance = 70;
    this.controls.maxPolarAngle = Math.PI * 0.6;
    this.controls.autoRotate = false;
    this.bloom.strength = 0.34;
    this.bloom.radius = 0.65;
    this.bloom.threshold = 0.88;
    shared.uDof.value = 0;
  }

  private configureStudio() {
    this.camera.near = 0.004;
    this.camera.far = 150;
    this.camera.updateProjectionMatrix();
    this.controls.minDistance = 0.05;
    this.controls.maxDistance = 14;
    this.controls.maxPolarAngle = Math.PI;
    this.controls.autoRotate = false;
    this.bloom.strength = 0.38;
    this.bloom.radius = 0.55;
    this.bloom.threshold = 0.82;
  }

  private setScene(scene: THREE.Scene) {
    this.scene = scene;
    this.renderPass.scene = scene;
  }

  private getFlower(kind: FlowerKind) {
    let f = this.flowers.get(kind);
    if (f) return f;
    const geo = buildFlowerGeometry(kind);
    const idx = FLOWER_LIST.findIndex((x) => x.id === kind);
    geo.setAttribute("aInst", new THREE.InstancedBufferAttribute(new Float32Array([idx * 0.17, 0, 1.0, 0]), 4));
    const solid = new THREE.InstancedMesh(geo, this.petalMat, 1);
    solid.setMatrixAt(0, new THREE.Matrix4());
    solid.frustumCulled = false;
    const stemGeo = buildStemGeometry(kind);
    const stem = new THREE.Mesh(stemGeo, this.stemMat);
    stem.frustumCulled = false;
    stem.renderOrder = 2;
    const glow = createGlowPoints([0, 0.24, 0], [0.85], createGlowMaterial({ size: 0.75, intensity: 0.18 }));
    solid.visible = false;
    stem.visible = false;
    glow.visible = false;
    this.studio.add(solid, stem, glow);
    f = { kind, solid, stem, glow };
    this.flowers.set(kind, f);
    return f;
  }

  private ensureStrips(kind: FlowerKind) {
    const f = this.getFlower(kind);
    if (!f.strips) {
      f.data = buildStrips(kind, LANGS.length);
      const mesh = new THREE.Mesh(createStripGeometry(f.data), this.stripMat);
      mesh.frustumCulled = false;
      mesh.renderOrder = 4;
      mesh.visible = false;
      this.studio.add(mesh);
      f.strips = mesh;
    }
    return f;
  }

  private syncStudioVisibility() {
    this.flowers.forEach((f, k) => {
      const on = k === this.flower;
      f.solid.visible = on;
      f.stem.visible = on;
      f.glow.visible = on;
      if (f.strips) f.strips.visible = on && this.typoMix > 0.01;
    });
  }

  private beginTransition(t: Omit<Transition, "t" | "swapped">) {
    this.trans = { ...t, t: 0, swapped: false };
    this.controls.enabled = false;
    this.controls.autoRotate = false;
    this.emit();
  }

  private updateTransition(dt: number) {
    const tr = this.trans;
    if (!tr) return;
    tr.t += dt;
    let fade = 0;
    if (tr.t < tr.out) {
      fade = easeInOutSine(tr.t / tr.out);
      if (tr.dive) {
        this.camera.getWorldDirection(this.tmpV);
        this.camera.position.addScaledVector(this.tmpV, dt * 4 * fade);
        this.controls.target.addScaledVector(this.tmpV, dt * 4 * fade);
      }
    } else {
      if (!tr.swapped) {
        tr.swap();
        tr.swapped = true;
      }
      const p = clamp((tr.t - tr.out) / tr.inn, 0, 1);
      fade = 1 - smooth(0, 0.45, p);
      if (tr.cam) {
        const e = easeInOutCubic(p);
        this.camera.position.lerpVectors(tr.cam.p0, tr.cam.p1, e);
        this.controls.target.lerpVectors(tr.cam.t0, tr.cam.t1, e);
      }
      if (p >= 1) {
        this.trans = null;
        this.controls.enabled = true;
        this.controls.update();
        fade = 0;
        tr.done?.();
        this.emit();
      }
    }
    this.fadeEl.style.opacity = String(fade);
  }

  enterStudio(kind: FlowerKind, opts: { typo?: boolean; cinematic?: boolean } = {}) {
    if (this.trans) return;
    this.stopCinematicNow();
    const fromWorld = this.mode === "world";
    if (fromWorld) this.worldCam = { pos: this.camera.position.clone(), target: this.controls.target.clone() };
    this.flower = kind;
    if (opts.typo !== undefined) this.typo = opts.typo;
    this.beginTransition({
      out: fromWorld ? 1.0 : 0.3,
      inn: fromWorld ? 2.4 : 0.5,
      dive: fromWorld,
      swap: () => {
        if (fromWorld) {
          this.mode = "studio";
          this.setScene(this.studio);
          this.configureStudio();
        }
        this.getFlower(kind);
        if (this.typo) this.ensureStrips(kind);
        this.syncStudioVisibility();
        if (fromWorld) {
          this.camera.position.set(7, 3.4, 8);
          this.controls.target.copy(CENTER);
        }
        this.emit();
      },
      cam: fromWorld
        ? { p0: new THREE.Vector3(7, 3.4, 8), p1: STUDIO_CAM.clone(), t0: CENTER.clone(), t1: CENTER.clone() }
        : undefined,
      done: () => {
        if (opts.cinematic) this.startCinematicNow();
      },
    });
  }

  selectFlower(kind: FlowerKind) {
    if (this.mode === "world") return this.enterStudio(kind);
    if (kind === this.flower || this.trans) return;
    this.enterStudio(kind);
  }

  cycleFlower(dir: number) {
    const i = FLOWER_LIST.findIndex((f) => f.id === this.flower);
    const n = FLOWER_LIST[(i + dir + FLOWER_LIST.length) % FLOWER_LIST.length].id;
    this.selectFlower(n);
  }

  exitToWorld() {
    if (this.trans || this.mode === "world") return;
    this.stopCinematicNow();
    this.beginTransition({
      out: 0.7,
      inn: 2.0,
      dive: false,
      swap: () => {
        this.mode = "world";
        this.setScene(this.world.scene);
        this.configureWorld();
        this.camera.up.set(0, 1, 0);
        this.camera.position.copy(this.worldCam.pos).add(new THREE.Vector3(0, 2.5, 4));
        this.controls.target.copy(this.worldCam.target);
        this.emit();
      },
      cam: { p0: this.worldCam.pos.clone().add(new THREE.Vector3(0, 2.5, 4)), p1: this.worldCam.pos.clone(), t0: this.worldCam.target.clone(), t1: this.worldCam.target.clone() },
    });
  }

  setTypo(on: boolean) {
    this.typo = on;
    if (on && this.mode === "studio") this.ensureStrips(this.flower);
    this.emit();
  }

  setLens(on: boolean) {
    this.lensEnabled = on;
    this.emit();
  }

  setTexts(texts: string[]) {
    this.atlas.update(texts);
  }

  resetView() {
    if (this.trans || this.cine) return;
    if (this.mode === "studio") {
      this.camera.position.copy(STUDIO_CAM);
      this.controls.target.copy(CENTER);
    } else {
      this.camera.position.copy(WORLD_CAM);
      this.controls.target.copy(WORLD_TARGET);
    }
    this.controls.update();
  }

  getDistance() {
    return this.camera.position.distanceTo(this.controls.target);
  }

  setDistance(d: number) {
    if (this.trans || this.cine) return;
    const dir = this.tmpV.copy(this.camera.position).sub(this.controls.target);
    dir.setLength(clamp(d, this.controls.minDistance, this.controls.maxDistance));
    this.camera.position.copy(this.controls.target).add(dir);
  }

  get zoomRange() {
    return { min: this.controls.minDistance, max: this.controls.maxDistance };
  }

  startCinematic() {
    if (this.cine) return;
    if (this.mode === "world") {
      this.enterStudio("rose", { typo: true, cinematic: true });
      return;
    }
    if (this.trans) {
      this.pendingCine = true;
      return;
    }
    this.startCinematicNow();
  }

  private setGrow(g: number) {
    this.petalMat.uniforms.uGrow.value = g;
    this.stemMat.uniforms.uGrow.value = g;
    this.stripMat.uniforms.uGrow.value = g;
    this.sparkles.mat.uniforms.uGrow.value = g;
  }

  private startCinematicNow() {
    if (this.cine || this.mode !== "studio") return;
    const f = this.typo ? this.ensureStrips(this.flower) : this.getFlower(this.flower);
    this.syncStudioVisibility();
    const hero = f.data?.hero ?? {
      pos: new THREE.Vector3(0.32, 0.35, 0.45),
      normal: new THREE.Vector3(0.45, 0.55, 0.7).normalize(),
      up: new THREE.Vector3(0, 1, 0),
    };
    const off = this.tmpV.copy(this.camera.position).sub(CENTER);
    const theta0 = Math.atan2(off.z, off.x);
    const thetaH = Math.atan2(hero.normal.z, hero.normal.x);
    const delta = wrapAngle(thetaH - theta0) + Math.PI * 2;
    this.cine = {
      t: 0,
      phase: "grow",
      theta0,
      delta,
      r0: Math.hypot(off.x, off.z),
      y0: this.camera.position.y,
      startTarget: this.controls.target.clone(),
      hero: { pos: hero.pos.clone(), normal: hero.normal.clone(), up: hero.up.clone() },
      spinEnd: new THREE.Vector3(CENTER.x + Math.cos(thetaH) * 2.6, 0.85, CENTER.z + Math.sin(thetaH) * 2.6),
      closeupPos: new THREE.Vector3(),
      lastTarget: this.controls.target.clone(),
      releasing: false,
      releaseT: 0,
      relFrom: new THREE.Vector3(),
      relTo: new THREE.Vector3(),
      upFrom: new THREE.Vector3(0, 1, 0),
    };
    this.setGrow(0);
    this.controls.enabled = false;
    this.emit();
  }

  stopCinematic() {
    const c = this.cine;
    if (!c || c.releasing) return;
    c.releasing = true;
    c.releaseT = 0;
    c.relFrom.copy(this.camera.position);
    c.upFrom.copy(this.camera.up);
    c.relTo.copy(STUDIO_CAM);
    this.setGrow(1);
    this.emit();
  }

  private stopCinematicNow() {
    if (!this.cine) return;
    this.finishCinematic();
  }

  private finishCinematic() {
    const c = this.cine;
    if (!c) return;
    this.setGrow(1);
    this.camera.up.set(0, 1, 0);
    this.controls.target.copy(CENTER);
    this.camera.lookAt(CENTER);
    this.cine = null;
    shared.uDof.value = 0;
    this.stripMat.uniforms.uHeroGlow.value = 0;
    this.controls.enabled = !this.trans;
    this.controls.update();
    this.emit();
  }

  toggleCinematic() {
    if (this.cine && !this.cine.releasing) this.stopCinematic();
    else this.startCinematic();
  }

  private updateCinematic(dt: number) {
    const c = this.cine!;
    const cam = this.camera;
    const hero = c.hero;
    const heroGlow = this.stripMat.uniforms.uHeroGlow;

    if (c.releasing) {
      c.releaseT += dt;
      const p = clamp(c.releaseT / 0.9, 0, 1);
      const e = easeInOutCubic(p);
      cam.position.lerpVectors(c.relFrom, c.relTo, e);
      cam.up.lerpVectors(c.upFrom, this.tmpV3.set(0, 1, 0), e).normalize();
      c.lastTarget.lerp(CENTER, e);
      cam.lookAt(c.lastTarget);
      shared.uDof.value *= 1 - clamp(dt * 4, 0, 1);
      heroGlow.value *= 1 - clamp(dt * 4, 0, 1);
      if (p >= 1) this.finishCinematic();
      return;
    }

    c.t += dt;

    // 1. Stem-to-flower growth with rising sparkle dust
    if (c.t < GROW_TIME) {
      const p = c.t / GROW_TIME;
      const g = easeInOutSine(p);
      this.setGrow(g);
      const th = c.theta0 + p * Math.PI * 0.65;
      const r = lerp(2.2, 2.75, easeInOutSine(p));
      const y = lerp(-1.25, 0.95, easeInOutCubic(p));
      cam.position.set(Math.cos(th) * r, y, Math.sin(th) * r);
      const lookY = lerp(-1.25, CENTER.y + 0.15, smooth(0.05, 0.95, p));
      c.lastTarget.set(0, lookY, 0);
      cam.up.set(0, 1, 0);
      cam.lookAt(c.lastTarget);
      c.phase = "grow";
      shared.uDof.value = 0;
      heroGlow.value = 0;
      return;
    }

    this.setGrow(1);

    // 2. Smooth 360° 3D spin around the formed flower + stem
    const st = c.t - GROW_TIME;
    if (st < SPIN_TIME) {
      const p = st / SPIN_TIME;
      const startTh = c.theta0 + Math.PI * 0.65;
      const spinDelta = wrapAngle(Math.atan2(c.spinEnd.z, c.spinEnd.x) - startTh) + Math.PI * 2;
      const th = startTh + spinDelta * easeInOutSine(p);
      const r = lerp(2.75, 2.6, smooth(0.6, 1, p));
      const y = 0.85 + Math.sin(p * Math.PI * 2) * 0.25;
      cam.position.set(CENTER.x + Math.cos(th) * r, y, CENTER.z + Math.sin(th) * r);
      c.lastTarget.lerp(CENTER, clamp(dt * 4, 0, 1));
      cam.up.set(0, 1, 0);
      cam.lookAt(c.lastTarget);
      c.phase = "spin";
      shared.uDof.value = 0;
      heroGlow.value = 0;
      return;
    }

    // 3. Petal closeup (or English hero sentence in Text-to-Flower mode)
    const ct = st - SPIN_TIME;
    if (ct < CLOSEUP_TIME) {
      const g = clamp(ct / (CLOSEUP_TIME * 0.6), 0, 1);
      const e = easeInOutQuart(g);
      if (this.typo) {
        const dest = this.tmpV2.copy(hero.pos).addScaledVector(hero.normal, 0.17);
        const ctrl = this.tmpV3.copy(c.spinEnd).lerp(dest, 0.5).addScaledVector(hero.normal, 0.45);
        ctrl.y += 0.2;
        quadBezier(c.spinEnd, ctrl, dest, e, cam.position);
        c.lastTarget.lerpVectors(CENTER, hero.pos, easeOutCubic(g));
        cam.up.set(0, 1, 0).lerp(hero.up, smooth(0.4, 1, g)).normalize();
        shared.uFocus.value = cam.position.distanceTo(hero.pos);
        shared.uDof.value = 4.2 * smooth(0.2, 1, g);
        heroGlow.value = 0.65 * smooth(0.3, 1, g);
      } else {
        const thH = Math.atan2(c.spinEnd.z, c.spinEnd.x) + (ct / CLOSEUP_TIME) * 0.45;
        const r = lerp(2.6, 1.15, e);
        const y = lerp(0.85, 0.78, e);
        cam.position.set(Math.cos(thH) * r, y, Math.sin(thH) * r);
        c.lastTarget.lerpVectors(CENTER, new THREE.Vector3(0, 0.28, 0), easeOutCubic(g));
        cam.up.set(0, 1, 0);
        shared.uDof.value = 0;
        heroGlow.value = 0;
      }
      c.closeupPos.copy(cam.position);
      cam.lookAt(c.lastTarget);
      c.phase = "closeup";
      return;
    }

    // 4. Smoothly return to normal 3D view and end animation
    const rt = ct - CLOSEUP_TIME;
    const rp = clamp(rt / RETURN_TIME, 0, 1);
    const re = easeInOutCubic(rp);
    cam.position.lerpVectors(c.closeupPos, STUDIO_CAM, re);
    c.lastTarget.lerp(CENTER, re);
    cam.up.lerp(this.tmpV3.set(0, 1, 0), re).normalize();
    cam.lookAt(c.lastTarget);
    shared.uDof.value = shared.uDof.value * (1 - re);
    heroGlow.value = heroGlow.value * (1 - re);
    c.phase = "return";
    if (rp >= 1) this.finishCinematic();
  }

  private fly(dt: number) {
    const k = this.keys;
    const fwd = (k.has("KeyW") || k.has("ArrowUp") ? 1 : 0) - (k.has("KeyS") || k.has("ArrowDown") ? 1 : 0);
    const side = (k.has("KeyD") || k.has("ArrowRight") ? 1 : 0) - (k.has("KeyA") || k.has("ArrowLeft") ? 1 : 0);
    const vert = (k.has("KeyE") || k.has("Space") ? 1 : 0) - (k.has("KeyQ") || k.has("KeyC") ? 1 : 0);
    const speed = k.has("ShiftLeft") || k.has("ShiftRight") ? 22 : 7;
    const dir = this.tmpV.set(0, 0, 0);
    if (fwd || side || vert) {
      const f = this.tmpV2;
      this.camera.getWorldDirection(f);
      const r = this.tmpV3.crossVectors(f, this.camera.up).normalize();
      dir.addScaledVector(f, fwd).addScaledVector(r, side);
      dir.y += vert;
      if (dir.lengthSq() > 0) dir.normalize().multiplyScalar(speed);
    }
    this.vel.lerp(dir, 1 - Math.exp(-dt * 5));
    if (this.vel.lengthSq() > 1e-5) {
      this.camera.position.addScaledVector(this.vel, dt);
      this.controls.target.addScaledVector(this.vel, dt);
    }
  }

  private clampWorld() {
    const p = this.camera.position;
    const t = this.controls.target;
    if (p.y < 0.35) p.y = 0.35;
    if (t.y < 0.05) t.y = 0.05;
  }

  private renderLens(dt: number) {
    const can =
      this.lensEnabled &&
      this.mode === "studio" &&
      this.typoMix > 0.6 &&
      !this.cine &&
      !this.trans &&
      this.pointer.inside &&
      !this.pointer.down;
    let target = 0;
    let zoom = 6;
    if (can) {
      this.raycaster.setFromCamera(
        new THREE.Vector2((this.pointer.x / this.w) * 2 - 1, -(this.pointer.y / this.h) * 2 + 1),
        this.camera,
      );
      const hit = this.raycaster.ray.intersectSphere(this.sphere, this.tmpV);
      if (hit) {
        const d = Math.max(0.05, this.camera.position.distanceTo(hit));
        const stripPx = (STRIP_LEN / (2 * d * Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2))) * this.h;
        zoom = clamp(300 / stripPx, 2, 14);
        target = 1 - smooth(240, 420, stripPx);
      }
    }
    this.lensAlpha += (target - this.lensAlpha) * Math.min(1, dt * 14);
    this.lensActive = this.lensAlpha > 0.02;
    if (!this.lensActive) return;

    const R = this.lensR;
    const lc = this.lensCam;
    lc.position.copy(this.camera.position);
    lc.quaternion.copy(this.camera.quaternion);
    lc.up.copy(this.camera.up);
    lc.fov = this.camera.fov;
    lc.near = this.camera.near;
    lc.far = this.camera.far;
    lc.aspect = this.camera.aspect;
    lc.updateMatrixWorld();
    lc.setViewOffset(this.w * zoom, this.h * zoom, this.pointer.x * zoom - R, this.pointer.y * zoom - R, R * 2, R * 2);

    shared.uViewH.value = this.lensRT.height;
    this.renderer.setRenderTarget(this.lensRT);
    this.renderer.render(this.scene, lc);
    this.renderer.setRenderTarget(null);
    shared.uViewH.value = this.h * this.pr;

    const u = this.lensMat.uniforms;
    u.uCenter.value.set(this.pointer.x * this.pr, (this.h - this.pointer.y) * this.pr);
    u.uRadius.value = R * this.pr;
    u.uAlpha.value = this.lensAlpha;
    this.renderer.setViewport(0, 0, this.w, this.h);
    this.renderer.autoClear = false;
    this.renderer.render(this.lensScene, this.lensOrtho);
    this.renderer.autoClear = true;
  }

  private frame = () => {
    this.raf = requestAnimationFrame(this.frame);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    shared.uTime.value += dt;
    shared.uViewH.value = this.h * this.pr;

    this.updateTransition(dt);

    if (this.cine) {
      this.updateCinematic(dt);
    } else {
      if (this.mode === "world" && !this.trans) {
        this.fly(dt);
        this.controls.autoRotate = performance.now() - this.lastInteract > 9000;
      }
      this.controls.update();
      if (this.mode === "world") this.clampWorld();
    }

    const label = this.phaseLabel();
    if (label !== this.lastLabel) {
      this.lastLabel = label;
      this.emit();
    }

    if (this.mode === "studio" && !this.cine) {
      shared.uDof.value = 0;
      shared.uFocus.value = this.getDistance();
    }

    const targetMix = this.mode === "studio" && this.typo ? 1 : 0;
    this.typoMix += (targetMix - this.typoMix) * Math.min(1, dt * 2.2);
    if (Math.abs(targetMix - this.typoMix) < 0.002) this.typoMix = targetMix;
    this.stripMat.uniforms.uTypo.value = easeInOutCubic(this.typoMix);
    this.petalMat.uniforms.uSolid.value = 1 - 0.9 * easeInOutCubic(this.typoMix);
    if (this.mode === "studio") this.syncStudioVisibility();

    this.world.update(this.camera);
    this.composer.render(dt);
    this.renderLens(dt);

    if (this.pendingCine && !this.trans) {
      this.pendingCine = false;
      this.startCinematicNow();
    }

    this.tickAcc += dt;
    if (this.tickAcc > 0.15) {
      this.tickAcc = 0;
      const f = this.flowers.get(this.flower);
      this.onTick({ dist: this.getDistance(), strips: f?.data?.count ?? 0, lensActive: this.lensActive });
    }
  };

  dispose() {
    cancelAnimationFrame(this.raf);
    this.disposers.forEach((d) => d());
    this.controls.dispose();
    this.composer.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
