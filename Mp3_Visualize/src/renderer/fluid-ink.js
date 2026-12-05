/**
 * src/renderer/fluid-ink.js
 * [Fluid Ink Wash — 물에 번지는 수묵 유체 표현]
 * - 3D Perlin/FBM 노이즈로 유기적인 먹물 띠와 물속 먹물 번짐(Ink Plume)을 실시간 시뮬레이션
 * - 오디오 비트에 맞춰 화지/어둠 속으로 먹물 입자 및 유체 파동이 퍼져나가는 동양 수묵화 MV 모드
 */
import { BaseRenderer } from './base-renderer.js';

const PERM_BASE = [
  151,160,137,91,90,15,131,13,201,95,96,53,194,233,7,225,140,36,103,30,69,142,8,99,37,240,21,10,23,190,6,148,
  247,120,234,75,0,26,197,62,94,252,219,203,117,35,11,32,57,177,33,88,237,149,56,87,174,20,125,136,171,168,68,175,
  74,165,71,134,139,48,27,166,77,146,158,231,83,111,229,122,60,211,133,230,220,105,92,41,55,46,245,40,244,102,143,54,
  65,25,63,161,1,216,80,73,209,76,132,187,208,89,18,169,200,196,135,130,116,188,159,86,164,100,109,198,173,186,3,64,
  52,217,226,250,124,123,5,202,38,147,118,126,255,82,85,212,207,206,59,227,47,16,58,17,182,189,28,42,223,183,170,213,
  119,248,152,2,44,154,163,70,221,153,101,155,167,43,172,9,129,22,39,253,19,98,108,110,79,113,224,232,178,185,112,104,
  218,246,97,228,251,34,242,193,238,210,144,12,191,179,162,241,81,51,145,235,249,14,239,107,49,192,214,31,181,199,106,157,
  184,84,204,176,115,121,50,45,127,4,150,254,138,236,205,93,222,114,67,29,24,72,243,141,128,195,78,66,215,61,156,180,
];
const PERM = new Uint8Array(512);
for (let i = 0; i < 512; i++) PERM[i] = PERM_BASE[i & 255];

export class FluidInkRenderer extends BaseRenderer {
  static meta = {
    id: 'fluid-ink',
    name: 'Fluid Ink Wash',
    layer: 'base',
  };

  static getControlsSchema() {
    return [
      {
        key: 'paperTheme',
        type: 'select',
        label: '수묵 바탕 (Paper)',
        default: 'hanji',
        options: [
          { value: 'hanji', label: '따뜻한 한지 (전통 먹물)' },
          { value: 'sumiGold', label: '다크 먹빛 + 금박 (Dark Sumi)' },
          { value: 'blueInk', label: '청화백자 먹빛 (Cobalt Ink)' },
        ],
      },
      { key: 'flowSpeed', type: 'range', label: '물 번짐 속도 (Flow)', min: 0.2, max: 2.5, step: 0.1, default: 1.0 },
      { key: 'inkDensity', type: 'range', label: '먹물 농도 (Density)', min: 0.4, max: 2.0, step: 0.1, default: 1.1 },
      { key: 'bgOpacity', type: 'range', label: '배경 이미지 투명도', min: 0.0, max: 0.8, step: 0.05, default: 0.35 },
    ];
  }

  init() {
    this.timeAcc = 0;
    this.blooms = [];
    this.bands = Array.from({ length: 5 }, (_, idx) => ({
      yRatio: 0.22 + idx * 0.14,
      phase: idx * 1.7,
      amp: 60 + idx * 24,
      thickness: 34 + (idx % 3) * 22,
    }));
  }

  _fade(t) { return t * t * t * (t * (t * 6 - 15) + 10); }
  _lerp(t, a, b) { return a + t * (b - a); }
  _grad(hash, x, y, z) {
    const h = hash & 15;
    const u = h < 8 ? x : y;
    const v = h < 4 ? y : h === 12 || h === 14 ? x : z;
    return ((h & 1) === 0 ? u : -u) + ((h & 2) === 0 ? v : -v);
  }

  _noise3D(x, y, z) {
    const X = Math.floor(x) & 255;
    const Y = Math.floor(y) & 255;
    const Z = Math.floor(z) & 255;
    const xf = x - Math.floor(x);
    const yf = y - Math.floor(y);
    const zf = z - Math.floor(z);
    const u = this._fade(xf);
    const v = this._fade(yf);
    const w = this._fade(zf);
    const A = PERM[X] + Y, AA = PERM[A] + Z, AB = PERM[A + 1] + Z;
    const B = PERM[X + 1] + Y, BA = PERM[B] + Z, BB = PERM[B + 1] + Z;

    return this._lerp(w,
      this._lerp(v,
        this._lerp(u, this._grad(PERM[AA], xf, yf, zf), this._grad(PERM[BA], xf - 1, yf, zf)),
        this._lerp(u, this._grad(PERM[AB], xf, yf - 1, zf), this._grad(PERM[BB], xf - 1, yf - 1, zf))
      ),
      this._lerp(v,
        this._lerp(u, this._grad(PERM[AA + 1], xf, yf, zf - 1), this._grad(PERM[BA + 1], xf - 1, yf, zf - 1)),
        this._lerp(u, this._grad(PERM[AB + 1], xf, yf - 1, zf - 1), this._grad(PERM[BB + 1], xf - 1, yf - 1, zf - 1))
      )
    );
  }

  _fbm(x, y, z) {
    let total = 0, amp = 1.0, freq = 0.6, max = 0;
    for (let i = 0; i < 3; i++) {
      total += this._noise3D(x * freq, y * freq, z * freq) * amp;
      max += amp;
      amp *= 0.5;
      freq *= 2.0;
    }
    return total / max;
  }

  render(ctx, { width, height, dt, audio, sequence, params }) {
    const bass = audio?.bass || 0;
    const mid = audio?.mid || 0;
    const isBeat = audio?.isBeat || false;
    const flowSpeed = params.flowSpeed ?? 1.0;
    const density = params.inkDensity ?? 1.1;
    this.timeAcc += dt * (0.28 * flowSpeed + mid * 0.45);

    const theme = params.paperTheme || 'hanji';
    const isDark = theme === 'sumiGold';

    // 1. 한지/수묵 바탕
    if (theme === 'hanji') {
      ctx.fillStyle = '#efe8db';
      ctx.fillRect(0, 0, width, height);
    } else if (theme === 'blueInk') {
      ctx.fillStyle = '#e8eef5';
      ctx.fillRect(0, 0, width, height);
    } else {
      ctx.fillStyle = '#090b10';
      ctx.fillRect(0, 0, width, height);
    }

    if (sequence?.image && (params.bgOpacity ?? 0.35) > 0.01) {
      ctx.save();
      ctx.globalAlpha = params.bgOpacity ?? 0.35;
      this.drawImageFitted(ctx, sequence.image, width, height, 'cover', 1.02 + bass * 0.02);
      ctx.restore();
    }

    // 2. 물에 떨어지는 먹물 방울(Bloom) 비트 트리거
    if (isBeat || (bass > 0.55 && Math.random() < 0.25)) {
      this.blooms.push({
        x: width * (0.15 + Math.random() * 0.7),
        y: height * (0.2 + Math.random() * 0.6),
        r: 18 + bass * 45,
        maxR: 160 + bass * 240,
        alpha: 0.38 * density,
        seed: Math.random() * 10,
      });
    }

    const coreRgb = theme === 'blueInk' ? '18, 48, 96' : isDark ? '235, 225, 195' : '18, 18, 22';
    const softRgb = theme === 'blueInk' ? '56, 98, 152' : isDark ? '180, 155, 105' : '58, 62, 70';

    // 3. 물속 먹물 번짐(Blooms) 확장 렌더링
    ctx.save();
    for (let i = this.blooms.length - 1; i >= 0; i--) {
      const b = this.blooms[i];
      b.r += dt * (95 + bass * 130);
      b.alpha -= dt * 0.14;
      if (b.alpha <= 0 || b.r > b.maxR) {
        this.blooms.splice(i, 1);
        continue;
      }

      const grad = ctx.createRadialGradient(b.x, b.y, b.r * 0.1, b.x, b.y, b.r);
      grad.addColorStop(0, `rgba(${coreRgb}, ${Math.min(0.6, b.alpha * 0.85)})`);
      grad.addColorStop(0.55, `rgba(${softRgb}, ${Math.min(0.45, b.alpha * 0.5)})`);
      grad.addColorStop(0.88, `rgba(${coreRgb}, ${Math.min(0.3, b.alpha * 0.35)})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      const lobes = 24;
      for (let k = 0; k <= lobes; k++) {
        const ang = (k / lobes) * Math.PI * 2;
        const wobble = 1 + this._fbm(Math.cos(ang) * 1.4 + b.seed, Math.sin(ang) * 1.4, this.timeAcc) * 0.38;
        const px = b.x + Math.cos(ang) * b.r * wobble;
        const py = b.y + Math.sin(ang) * b.r * wobble;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 4. 유체 수묵 띠 (비대칭 농담 & 3D FBM 흐름)
    const steps = 64;
    ctx.save();
    for (const band of this.bands) {
      const baseY = height * band.yRatio;
      const topPts = [];
      const botPts = [];

      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = t * width;
        const nCenter = this._fbm(t * 2.6 + band.phase, this.timeAcc * 0.7, band.phase);
        const nThick = this._fbm(t * 4.2, this.timeAcc * 0.9, band.phase + 5.0);
        const cy = baseY + nCenter * (band.amp + bass * 85);
        const halfH = Math.max(4, (band.thickness + nThick * 48) * density * (0.75 + mid * 0.7));

        topPts.push({ x, y: cy - halfH });
        botPts.push({ x, y: cy + halfH * (0.85 + Math.abs(nCenter) * 0.5) });
      }

      // 외곽 담묵 번짐
      ctx.beginPath();
      topPts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      for (let i = botPts.length - 1; i >= 0; i--) ctx.lineTo(botPts[i].x, botPts[i].y);
      ctx.closePath();
      ctx.fillStyle = `rgba(${softRgb}, ${Math.min(0.45, 0.16 * density)})`;
      ctx.fill();

      // 중심 진한 농묵 코어
      ctx.beginPath();
      topPts.forEach((p, idx) => {
        const cy = (p.y + botPts[idx].y) * 0.5;
        const coreY = cy + (p.y - cy) * 0.38;
        if (idx === 0) ctx.moveTo(p.x, coreY);
        else ctx.lineTo(p.x, coreY);
      });
      for (let i = botPts.length - 1; i >= 0; i--) {
        const cy = (topPts[i].y + botPts[i].y) * 0.5;
        const coreY = cy + (botPts[i].y - cy) * 0.38;
        ctx.lineTo(botPts[i].x, coreY);
      }
      ctx.closePath();
      ctx.fillStyle = `rgba(${coreRgb}, ${Math.min(0.72, 0.28 * density + bass * 0.15)})`;
      ctx.fill();
    }
    ctx.restore();
  }

  destroy() {
    this.blooms = [];
  }
}
