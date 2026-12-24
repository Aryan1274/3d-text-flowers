import * as THREE from "three";
import { LANGS } from "./translate";

export const CELL_W = 1000;
export const CELL_H = 80;

export class GlyphAtlas {
  canvas = document.createElement("canvas");
  ctx: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
  rows = LANGS.length;

  constructor(anisotropy: number) {
    this.canvas.width = CELL_W;
    this.canvas.height = CELL_H * this.rows;
    this.ctx = this.canvas.getContext("2d", { willReadFrequently: false })!;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.flipY = false;
    this.texture.generateMipmaps = true;
    this.texture.minFilter = THREE.LinearMipmapLinearFilter;
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.anisotropy = anisotropy;
    this.texture.colorSpace = THREE.NoColorSpace;
    this.update(LANGS.map(() => "I love you"));
  }

  update(texts: string[]) {
    const ctx = this.ctx;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, CELL_W, CELL_H * this.rows);
    ctx.fillStyle = "#fff";
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    const family = '"Segoe UI","Noto Sans","Noto Sans Devanagari","Noto Sans Arabic","Noto Sans CJK JP","Nirmala UI","Arial Unicode MS",system-ui,sans-serif';
    LANGS.forEach((lang, i) => {
      const text = (texts[i] ?? texts[0] ?? "").trim();
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, i * CELL_H, CELL_W, CELL_H);
      ctx.clip();
      ctx.direction = lang.rtl ? "rtl" : "ltr";
      let size = 58;
      ctx.font = `600 ${size}px ${family}`;
      let w = ctx.measureText(text).width;
      if (w > CELL_W - 60) {
        size = Math.max(14, Math.floor((size * (CELL_W - 60)) / w));
        ctx.font = `600 ${size}px ${family}`;
        w = ctx.measureText(text).width;
      }
      const gap = 56;
      const reps = Math.max(1, Math.floor((CELL_W - 20 + gap) / (w + gap)));
      const total = reps * w + (reps - 1) * gap;
      const x0 = (CELL_W - total) / 2;
      for (let r = 0; r < reps; r++) {
        const x = x0 + r * (w + gap);
        ctx.textAlign = "left";
        ctx.direction = lang.rtl ? "rtl" : "ltr";
        ctx.fillText(text, x, i * CELL_H + CELL_H / 2 + 2);
      }
      ctx.restore();
    });
    this.texture.needsUpdate = true;
  }
}
