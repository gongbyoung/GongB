/**
 * src/renderer/ocean-wave.js
 * [Ocean Wave — 011_p5_ocean_wave.js 입체 다중 파도 & 물보라 포말]
 * - 6겹의 주파수 대역별 파도 실루엣 + 시네마틱 반사광 + 물보라 파티클
 * - 시퀀스 이미지 위에 바다 파도가 일렁이며 감성 발라드·시티팝 MV에 적합
 */
import { BaseRenderer } from './base-renderer.js';

const WAVE_PALETTES = {
  deepSea: ['#0284c7', '#0ea5e9', '#38bdf8', '#7dd3fc', '#bae6fd', '#e0f2fe'],
  sunsetWave: ['#9d174d', '#db2777', '#f43f5e', '#fb7185', '#fdba74', '#fef08a'],
  neonAqua: ['#4338ca', '#6366f1', '#06b6d4', '#22d3ee', '#34d399', '#a7f3d0'],
};

export class OceanWaveRenderer extends BaseRenderer {
  static meta = {
    id: 'ocean-wave',
    name: 'Ocean Wave',
    layer: 'base',
  };

  static getControlsSchema() {
    return [
      {
        key: 'palette',
        type: 'select',
        label: '파도 색상 (Wave Theme)',
        default: 'deepSea',
        options: [
          { value: 'deepSea', label: '깊은 바다 (Deep Ocean)' },
          { value: 'sunsetWave', label: '석양빛 물결 (Sunset Wave)' },
          { value: 'neonAqua', label: '네온 아쿠아 (Neon Aqua)' },
        ],
      },
      { key: 'waveHeight', type: 'range', label: '파도 높이 (Amplitude)', min: 0.4, max: 2.2, step: 0.1, default: 1.1 },
      { key: 'waveSpeed', type: 'range', label: '파도 속도 (Speed)', min: 0.3, max: 2.5, step: 0.1, default: 1.0 },
      { key: 'baseYRatio', type: 'range', label: '수평선 위치 (Y %)', min: 0.35, max: 0.85, step: 0.02, default: 0.62 },
      { key: 'bgOpacity', type: 'range', label: '배경 이미지 투명도', min: 0.0, max: 0.9, step: 0.05, default: 0.55 },
    ];
  }

  init() {
    this.timeAcc = 0;
    this.bandSmooth = new Float32Array(6);
    this.spray = [];
  }

  render(ctx, { width, height, dt, audio, sequence, params }) {
    const bass = audio?.bass || 0;
    const mid = audio?.mid || 0;
    const high = audio?.high || 0;
    const freqData = audio?.frequencyData;

    this.timeAcc += dt * (params.waveSpeed ?? 1.0);

    // 1. 밤바다/하늘 배경 + 시퀀스 이미지
    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, '#030816');
    bg.addColorStop(0.6, '#081b33');
    bg.addColorStop(1, '#02060f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    const seqImg = sequence?.img || sequence?.image;
    if (seqImg && (params.bgOpacity ?? 0.55) > 0.01) {
      ctx.save();
      ctx.globalAlpha = params.bgOpacity ?? 0.55;
      this.drawImageFitted(ctx, seqImg, width, height, 'cover', 1.02 + bass * 0.02);
      ctx.restore();
    }

    const colors = WAVE_PALETTES[params.palette] || WAVE_PALETTES.deepSea;
    const baseLineY = height * (params.baseYRatio ?? 0.62);
    const ampScale = params.waveHeight ?? 1.1;

    // 달빛/태양 수면 반사 기둥 (시네마틱 윤슬)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const refW = width * (0.14 + bass * 0.08);
    const refGrad = ctx.createLinearGradient(0, baseLineY - 20, 0, height);
    refGrad.addColorStop(0, this._hexAlpha(colors[4], 0.22 + high * 0.24));
    refGrad.addColorStop(0.6, this._hexAlpha(colors[2], 0.08));
    refGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = refGrad;
    for (let s = 0; s < 14; s++) {
      const sy = baseLineY + (s / 14) * (height - baseLineY);
      const sw = refW * (0.35 + (s / 14) * 0.9) * (0.7 + 0.3 * Math.sin(this.timeAcc * 3.2 + s * 1.4));
      const sx = width * 0.5 + Math.sin(this.timeAcc * 2.1 + s * 0.9) * 18 - sw * 0.5;
      ctx.fillRect(sx, sy, sw, 3 + high * 3);
    }
    ctx.restore();

    // 6개 대역 에너지 스무딩
    for (let b = 0; b < 6; b++) {
      let target = (b < 2 ? bass : b < 4 ? mid : high);
      if (freqData && freqData.length > 0) {
        const idx = Math.min(freqData.length - 1, b * 14 + 2);
        target = target * 0.55 + (freqData[idx] / 255) * 0.65;
      }
      this.bandSmooth[b] += (target - this.bandSmooth[b]) * 0.18;
    }

    // 2. 뒤쪽 레이어부터 앞쪽 레이어까지 6겹 입체 파도 렌더링
    const segments = 72;
    for (let layer = 0; layer < 6; layer++) {
      const depthFrac = layer / 5;
      const layerY = baseLineY + (layer - 1) * (height * 0.055);
      const energy = this.bandSmooth[layer];
      const waveAmp = (22 + energy * 105) * ampScale * (0.65 + depthFrac * 0.55);
      const col = colors[layer];

      ctx.save();
      ctx.beginPath();
      let peakX = 0, peakY = height;

      for (let i = 0; i <= segments; i++) {
        const t = i / segments;
        const x = t * width;
        const freq1 = 2.4 + layer * 0.55;
        const freq2 = 5.1 + layer * 0.8;
        const dir = layer % 2 === 0 ? 1 : -1;
        const y =
          layerY +
          Math.sin(t * Math.PI * freq1 + this.timeAcc * (1.2 + layer * 0.25) * dir + layer) * waveAmp * 0.65 +
          Math.cos(t * Math.PI * freq2 - this.timeAcc * (1.7 + energy * 1.4) + layer * 2) * waveAmp * 0.35;

        if (y < peakY) {
          peakY = y;
          peakX = x;
        }
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }

      // 물결 상단 폼/하이라이트 라인
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.2 + energy * 2.5;
      ctx.shadowColor = col;
      ctx.shadowBlur = 12 + energy * 18;
      ctx.stroke();

      // 파도 아래 채우기 그라데이션
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();

      const wGrad = ctx.createLinearGradient(0, layerY - waveAmp, 0, height);
      wGrad.addColorStop(0, this._hexAlpha(col, 0.38 + energy * 0.28));
      wGrad.addColorStop(0.5, this._hexAlpha(col, 0.16));
      wGrad.addColorStop(1, 'rgba(2, 6, 18, 0.85)');
      ctx.shadowBlur = 0;
      ctx.fillStyle = wGrad;
      ctx.fill();
      ctx.restore();

      // 파도 정점에서 물보라 포말 파티클 생성
      if (energy > 0.38 && Math.random() < 0.35) {
        this.spray.push({
          x: peakX + (Math.random() - 0.5) * 90,
          y: peakY,
          vx: (Math.random() - 0.5) * 80,
          vy: -40 - Math.random() * 110 * energy,
          r: 1.5 + Math.random() * 3.0,
          alpha: 0.85,
          color: col,
        });
      }
    }

    // 3. 물보라 포말 파티클 업데이트
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = this.spray.length - 1; i >= 0; i--) {
      const p = this.spray[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 180 * dt; // 중력
      p.alpha -= dt * 1.1;
      if (p.alpha <= 0) {
        this.spray.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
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
    this.spray = [];
  }
}
