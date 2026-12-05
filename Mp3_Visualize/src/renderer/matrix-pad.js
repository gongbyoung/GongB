/**
 * src/renderer/matrix-pad.js
 * [32ch Neon Pad Matrix — 다양한 도형 32채널 런치패드]
 * - 기존 021_matrix_press.js를 고도화하여 사각형·원형·육각형·다이아몬드·캡슐·혼합 모양 지원
 * - 4행(초저음/드럼/보컬/고음) 8열 = 32채널 패드가 오디오 에너지에 반응해 점등·확장·네온 발광
 */
import { BaseRenderer } from './base-renderer.js';

export class MatrixPadRenderer extends BaseRenderer {
  static meta = {
    id: 'matrix-pad',
    name: '32ch Neon Pad',
    layer: 'base',
  };

  static getControlsSchema() {
    return [
      {
        key: 'padShape',
        type: 'select',
        label: '패드 모양 (Pad Shape)',
        default: 'mixed',
        options: [
          { value: 'mixed', label: '다양한 혼합 모양 (Mixed)' },
          { value: 'roundRect', label: '라운드 사각형 (Launchpad)' },
          { value: 'circle', label: '네온 원형 (Circle)' },
          { value: 'hexagon', label: '육각형 벌집 (Hexagon)' },
          { value: 'diamond', label: '다이아몬드 (Diamond)' },
          { value: 'pill', label: '캡슐형 (Capsule Pill)' },
        ],
      },
      {
        key: 'colorMode',
        type: 'select',
        label: '컬러 테마 (Color)',
        default: 'rainbow',
        options: [
          { value: 'rainbow', label: '레인보우 네온 (Rainbow)' },
          { value: 'cyber', label: '사이버 블루/핑크 (Cyber)' },
          { value: 'gold', label: '골드 앰버 (Studio Gold)' },
        ],
      },
      { key: 'padGap', type: 'range', label: '패드 간격 (Gap)', min: 6, max: 32, step: 2, default: 16 },
      { key: 'glowPower', type: 'range', label: '네온 발광 강도', min: 0.4, max: 2.0, step: 0.1, default: 1.2 },
      { key: 'bgOpacity', type: 'range', label: '배경 이미지 투명도', min: 0.0, max: 0.8, step: 0.05, default: 0.25 },
    ];
  }

  init() {
    this.timeAcc = 0;
    this.padLevels = new Float32Array(32);
    this.mixedShapes = Array.from({ length: 32 }, (_, idx) => {
      const pool = ['roundRect', 'circle', 'hexagon', 'diamond', 'pill'];
      return pool[(idx * 7 + Math.floor(idx / 8) * 3) % pool.length];
    });
  }

  _drawShapePath(ctx, shape, cx, cy, w, h) {
    const hw = w * 0.5;
    const hh = h * 0.5;
    const minSide = Math.min(w, h);

    ctx.beginPath();
    if (shape === 'circle') {
      ctx.arc(cx, cy, minSide * 0.48, 0, Math.PI * 2);
    } else if (shape === 'hexagon') {
      const r = minSide * 0.5;
      for (let i = 0; i < 6; i++) {
        const ang = (Math.PI / 3) * i - Math.PI / 6;
        const px = cx + Math.cos(ang) * r;
        const py = cy + Math.sin(ang) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    } else if (shape === 'diamond') {
      ctx.moveTo(cx, cy - hh * 0.94);
      ctx.lineTo(cx + hw * 0.94, cy);
      ctx.lineTo(cx, cy + hh * 0.94);
      ctx.lineTo(cx - hw * 0.94, cy);
      ctx.closePath();
    } else if (shape === 'pill') {
      const r = Math.min(hw, hh);
      this._roundRectPath(ctx, cx - hw, cy - hh * 0.72, w, h * 0.72, r);
    } else {
      this._roundRectPath(ctx, cx - hw, cy - hh, w, h, Math.min(18, minSide * 0.18));
    }
  }

  _roundRectPath(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  render(ctx, { width, height, dt, audio, sequence, params }) {
    this.timeAcc += dt;
    const bass = audio?.bass || 0;
    const mid = audio?.mid || 0;
    const high = audio?.high || 0;
    const freqData = audio?.frequencyData;

    // 1. 배경
    ctx.fillStyle = '#03060f';
    ctx.fillRect(0, 0, width, height);

    if (sequence?.image && (params.bgOpacity ?? 0.25) > 0.01) {
      ctx.save();
      ctx.globalAlpha = params.bgOpacity ?? 0.25;
      this.drawImageFitted(ctx, sequence.image, width, height, 'cover', 1.02 + bass * 0.03);
      ctx.restore();
    }

    const isPortrait = height > width;
    const cols = isPortrait ? 4 : 8;
    const rows = isPortrait ? 8 : 4;
    const gap = params.padGap ?? 16;
    const marginX = width * 0.07;
    const marginY = height * 0.1;
    const gridW = width - marginX * 2;
    const gridH = height - marginY * 2;
    const padW = (gridW - gap * (cols - 1)) / cols;
    const padH = (gridH - gap * (rows - 1)) / rows;

    const shapeMode = params.padShape || 'mixed';
    const colorMode = params.colorMode || 'rainbow';
    const glowPower = params.glowPower ?? 1.2;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        const cx = marginX + c * (padW + gap) + padW * 0.5;
        const cy = marginY + r * (padH + gap) + padH * 0.5;

        // 32채널 스펙트럼 + 4대역 가중치 혼합
        let bandEnergy = 0;
        if (freqData && freqData.length > 0) {
          const binIdx = Math.min(freqData.length - 1, Math.floor((idx / 32) * (freqData.length * 0.65)));
          bandEnergy = freqData[binIdx] / 255;
        }
        const rowGroup = Math.floor((r / rows) * 4);
        const macro = rowGroup === 3 ? bass : rowGroup === 2 ? (bass * 0.6 + mid * 0.5) : rowGroup === 1 ? mid : high;
        const target = Math.min(1, bandEnergy * 0.75 + macro * 0.85);

        // 부드러운 어택/릴리즈 감쇠
        this.padLevels[idx] += (target - this.padLevels[idx]) * (target > this.padLevels[idx] ? 0.45 : 0.14);
        const level = this.padLevels[idx];

        let hue = idx * 11 + this.timeAcc * 28;
        if (colorMode === 'cyber') hue = idx % 2 === 0 ? 195 + level * 20 : 318 - level * 15;
        else if (colorMode === 'gold') hue = 32 + (idx % 5) * 6;

        const shape = shapeMode === 'mixed' ? this.mixedShapes[idx % 32] : shapeMode;
        const scale = 0.92 + level * 0.12;

        ctx.save();
        if (level > 0.08) {
          ctx.shadowColor = `hsl(${hue}, 100%, 60%)`;
          ctx.shadowBlur = level * 26 * glowPower;
        }

        // 외곽 글로우 테두리
        this._drawShapePath(ctx, shape, cx, cy, padW * scale, padH * scale);
        ctx.fillStyle = `hsla(${hue}, 95%, ${18 + level * 42}%, ${0.14 + level * 0.72})`;
        ctx.fill();
        ctx.lineWidth = 1.5 + level * 3.2;
        ctx.strokeStyle = `hsla(${hue}, 100%, ${42 + level * 46}%, ${0.45 + level * 0.55})`;
        ctx.stroke();

        // 내부 코어 하이라이트
        if (level > 0.25) {
          this._drawShapePath(ctx, shape, cx, cy, padW * scale * 0.52, padH * scale * 0.52);
          ctx.fillStyle = `hsla(${hue}, 100%, 82%, ${(level - 0.2) * 0.55})`;
          ctx.fill();
        }
        ctx.restore();
      }
    }
  }

  destroy() {
    this.padLevels.fill(0);
  }
}
