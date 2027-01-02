/**
 * src/renderer/cosmic-nebula.js
 * [Cosmic Nebula — 절제된 음악 동조형 3D 성운 입자]
 * - 요청사항 반영: 과도한 회전·난동을 배제하고, 고요한 심우주 은하 성운이
 *   음악의 저음(호흡 팽창)·중음(은하 팔 발광)·고음(별빛 반짝임)에 정확히 동조
 */
import { BaseRenderer } from './base-renderer.js';

const NEBULA_PALETTES = {
  deepBlue: {
    core: '#38bdf8',
    arm1: '#6366f1',
    arm2: '#a5f3fc',
    dust: '#e0f2fe',
  },
  goldenMist: {
    core: '#fbbf24',
    arm1: '#f97316',
    arm2: '#fde68a',
    dust: '#fffbeb',
  },
  violetDream: {
    core: '#e879f9',
    arm1: '#8b5cf6',
    arm2: '#67e8f9',
    dust: '#fae8ff',
  },
};

export class CosmicNebulaRenderer extends BaseRenderer {
  static meta = {
    id: 'cosmic-nebula',
    name: 'Cosmic Nebula',
    layer: 'base',
  };

  static getControlsSchema() {
    return [
      {
        key: 'palette',
        type: 'select',
        label: '성운 색상 (Nebula Theme)',
        default: 'deepBlue',
        options: [
          { value: 'deepBlue', label: '심우주 시안/블루 (Deep Space)' },
          { value: 'violetDream', label: '바이올렛 성운 (Violet Nebula)' },
          { value: 'goldenMist', label: '황금빛 은하 (Golden Dust)' },
        ],
      },
      { key: 'particleCount', type: 'range', label: '성운 입자 수', min: 400, max: 1600, step: 100, default: 1000 },
      { key: 'tiltRatio', type: 'range', label: '은하 3D 기울기 (Tilt)', min: 0.25, max: 1.0, step: 0.05, default: 0.48 },
      { key: 'rotSpeed', type: 'range', label: '자전 속도 (매우 느림 권장)', min: 0.0, max: 0.5, step: 0.02, default: 0.08 },
      { key: 'syncStrength', type: 'range', label: '음악 동조 폭 (Sync)', min: 0.2, max: 2.0, step: 0.1, default: 1.0 },
      { key: 'bgOpacity', type: 'range', label: '배경 이미지 투명도', min: 0.0, max: 0.85, step: 0.05, default: 0.3 },
    ];
  }

  init() {
    this.angleAcc = 0;
    this.smoothBass = 0;
    this.smoothMid = 0;
    this.smoothHigh = 0;
    this._buildParticles(1600);
  }

  _buildParticles(maxCount) {
    this.particles = [];
    const arms = 3;
    for (let i = 0; i < maxCount; i++) {
      const armIdx = i % arms;
      const distRatio = Math.pow(Math.random(), 0.78); // 중심부 밀도 높게
      const baseTheta = (armIdx / arms) * Math.PI * 2 + distRatio * 3.4 + (Math.random() - 0.5) * 0.85;
      this.particles.push({
        distRatio,
        baseTheta,
        zOffset: (Math.random() - 0.5) * 0.16,
        size: 0.8 + Math.random() * 2.2,
        band: i % 3, // 0: bass, 1: mid, 2: high
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  render(ctx, { width, height, dt, now, audio, sequence, params }) {
    const bass = audio?.bass || 0;
    const mid = audio?.mid || 0;
    const high = audio?.treble ?? audio?.high ?? 0;

    // 빠른 반응 + 부드러운 복귀 (음악에 정확히 맞물리는 정밀 스무딩)
    this.smoothBass += (bass - this.smoothBass) * 0.32;
    this.smoothMid += (mid - this.smoothMid) * 0.30;
    this.smoothHigh += (high - this.smoothHigh) * 0.34;

    // 회전은 일정하고 고요하게 유지 (음악에 따라 요동치지 않음)
    this.angleAcc += dt * (params.rotSpeed ?? 0.08);

    const pal = NEBULA_PALETTES[params.palette] || NEBULA_PALETTES.deepBlue;

    // 1. 깊은 우주 배경
    const bg = ctx.createRadialGradient(width * 0.5, height * 0.5, 10, width * 0.5, height * 0.5, Math.max(width, height) * 0.75);
    bg.addColorStop(0, '#070c1c');
    bg.addColorStop(1, '#02040a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    const seqImg = sequence?.img || sequence?.image;
    if (seqImg && (params.bgOpacity ?? 0.3) > 0.01) {
      ctx.save();
      ctx.globalAlpha = params.bgOpacity ?? 0.3;
      this.drawImageFitted(ctx, seqImg, width, height, 'cover', 1.01);
      ctx.restore();
    }

    const cx = width * 0.5;
    const cy = height * 0.5;
    const maxR = Math.min(width, height) * 0.46;
    const tilt = params.tiltRatio ?? 0.48;
    const sync = params.syncStrength ?? 1.0;

    // 2. 성운 가스 구름 코어 (저음에 맞춰 정직하게 호흡)
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const coreR = maxR * (0.42 + this.smoothBass * 0.16 * sync);
    const coreGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, coreR);
    coreGrad.addColorStop(0, this._hexAlpha('#ffffff', 0.35 + this.smoothBass * 0.35));
    coreGrad.addColorStop(0.25, this._hexAlpha(pal.core, 0.28 + this.smoothMid * 0.25));
    coreGrad.addColorStop(0.65, this._hexAlpha(pal.arm1, 0.12 + this.smoothBass * 0.12));
    coreGrad.addColorStop(1, 'rgba(0,0,0,0)');

    ctx.translate(cx, cy);
    ctx.scale(1.25, tilt * 1.15);
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(0, 0, coreR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 3. 성운 입자 (각 대역 에너지에 정밀 동조)
    const count = Math.min(this.particles.length, params.particleCount ?? 1000);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (let i = 0; i < count; i++) {
      const p = this.particles[i];
      const energy = p.band === 0 ? this.smoothBass : p.band === 1 ? this.smoothMid : this.smoothHigh;
      const radialBreath = 1.0 + energy * 0.18 * sync;
      const r = p.distRatio * maxR * radialBreath;
      const ang = p.baseTheta + this.angleAcc * (1.1 - p.distRatio * 0.45);

      const x = cx + Math.cos(ang) * r;
      const y = cy + Math.sin(ang) * r * tilt + p.zOffset * maxR * 0.4;

      const twinkle = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(now * 1.6 + p.phase));
      const alpha = Math.min(1, (0.28 + energy * 0.72 * sync) * twinkle);
      const radius = p.size * (0.85 + energy * 0.85 * sync);

      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.distRatio < 0.25 ? pal.dust : p.band === 0 ? pal.core : p.band === 1 ? pal.arm1 : pal.arm2;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  _hexAlpha(hex, alpha) {
    const n = parseInt(hex.slice(1), 16);
    const r = (n >> 16) & 255;
    const g = (n >> 8) & 255;
    const b = n & 255;
    return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
  }

  destroy() {
    this.particles = [];
  }
}
