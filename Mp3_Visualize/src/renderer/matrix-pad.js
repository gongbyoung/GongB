/**
 * src/renderer/matrix-pad.js
 * [32ch Neon Pad Matrix — 동일 무늬 통일 + 모양 전환 제어형 32채널 런치패드]
 * - 요청사항 반영: 한 번 출력될 때는 32개 패드 전체가 동일한 모양(통일 무늬)으로 출력되며,
 *   사용자가 고정 모양을 선택하거나(사각/원/육각/다이아/캡슐), 허용된 모양 조합 내에서
 *   비트/박자마다 다 같이 전환되도록 제어 가능
 */
import { BaseRenderer } from './base-renderer.js';

const SHAPE_SETS = {
  'auto-all': ['roundRect', 'circle', 'hexagon', 'diamond', 'pill'],
  'auto-geo': ['roundRect', 'circle', 'hexagon'],
  'auto-sharp': ['hexagon', 'diamond', 'pill'],
};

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
        label: '패드 모양 제어 (Shape Mode)',
        default: 'auto-all',
        options: [
          { value: 'auto-all', label: '비트 전환: 전체 모양 순환 (동일 통일)' },
          { value: 'auto-geo', label: '비트 전환: 사각·원·육각만 (동일 통일)' },
          { value: 'auto-sharp', label: '비트 전환: 육각·다이아·캡슐만 (동일 통일)' },
          { value: 'roundRect', label: '고정: 라운드 사각형 (Launchpad)' },
          { value: 'circle', label: '고정: 네온 원형 (Circle)' },
          { value: 'hexagon', label: '고정: 육각형 벌집 (Hexagon)' },
          { value: 'diamond', label: '고정: 다이아몬드 (Diamond)' },
          { value: 'pill', label: '고정: 캡슐형 (Capsule Pill)' },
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
      { key: 'switchBeats', type: 'range', label: '모양 전환 간격 (비트 수)', min: 1, max: 16, step: 1, default: 4 },
      { key: 'padGap', type: 'range', label: '패드 간격 (Gap)', min: 6, max: 32, step: 2, default: 16 },
      { key: 'glowPower', type: 'range', label: '네온 발광 강도', min: 0.4, max: 2.0, step: 0.1, default: 1.2 },
      { key: 'bgOpacity', type: 'range', label: '배경 이미지 투명도', min: 0.0, max: 0.8, step: 0.05, default: 0.25 },
    ];
  }

  init() {
    this.timeAcc = 0;
    this.padLevels = new Float32Array(32);
    this.beatCounter = 0;
    this.activeShapeIndex = 0;
    this.prevShape = null;
    this.lastShape = null;
    this.shapeBlend = 1.0;
    this.lastBeatCooldown = 0;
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
    this.lastBeatCooldown = Math.max(0, this.lastBeatCooldown - dt);

    const bass = audio?.bass || 0;
    const mid = audio?.mid || 0;
    const high = audio?.high || 0;
    const isBeat = audio?.isBeat || false;
    const freqData = audio?.frequencyData;

    // 비트 전환 모드일 때 지정된 비트 수마다 32개 패드 전체 모양을 부드럽게 크로스페이드 전환
    const shapeMode = params.padShape || 'auto-all';
    let currentUnifiedShape = shapeMode;
    if (SHAPE_SETS[shapeMode]) {
      const pool = SHAPE_SETS[shapeMode];
      if (isBeat && this.lastBeatCooldown <= 0) {
        this.beatCounter++;
        this.lastBeatCooldown = 0.22;
        if (this.beatCounter >= (params.switchBeats ?? 4)) {
          this.beatCounter = 0;
          this.activeShapeIndex = (this.activeShapeIndex + 1) % pool.length;
        }
      }
      currentUnifiedShape = pool[this.activeShapeIndex % pool.length];
    }

    if (this.lastShape && this.lastShape !== currentUnifiedShape) {
      this.prevShape = this.lastShape;
      this.shapeBlend = 0.0;
    }
    this.lastShape = currentUnifiedShape;
    if (this.shapeBlend < 1.0) {
      this.shapeBlend = Math.min(1.0, this.shapeBlend + dt / 0.55); // 0.55초 부드러운 전환
    }
    const smoothBlend = this.shapeBlend * this.shapeBlend * (3 - 2 * this.shapeBlend);

    // 1. 배경
    ctx.fillStyle = '#03060f';
    ctx.fillRect(0, 0, width, height);

    const seqImg = sequence?.img || sequence?.image;
    if (seqImg && (params.bgOpacity ?? 0.25) > 0.01) {
      ctx.save();
      ctx.globalAlpha = params.bgOpacity ?? 0.25;
      this.drawImageFitted(ctx, seqImg, width, height, 'cover', 1.02 + bass * 0.03);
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

    const colorMode = params.colorMode || 'rainbow';
    const glowPower = params.glowPower ?? 1.2;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        const cx = marginX + c * (padW + gap) + padW * 0.5;
        const cy = marginY + r * (padH + gap) + padH * 0.5;

        let bandEnergy = 0;
        if (freqData && freqData.length > 0) {
          const binIdx = Math.min(freqData.length - 1, Math.floor((idx / 32) * (freqData.length * 0.65)));
          bandEnergy = freqData[binIdx] / 255;
        }
        const rowGroup = Math.floor((r / rows) * 4);
        const macro = rowGroup === 3 ? bass : rowGroup === 2 ? (bass * 0.6 + mid * 0.5) : rowGroup === 1 ? mid : high;
        const target = Math.min(1, bandEnergy * 0.75 + macro * 0.85);

        this.padLevels[idx] += (target - this.padLevels[idx]) * (target > this.padLevels[idx] ? 0.45 : 0.14);
        const level = this.padLevels[idx];

        let hue = idx * 11 + this.timeAcc * 28;
        if (colorMode === 'cyber') hue = idx % 2 === 0 ? 195 + level * 20 : 318 - level * 15;
        else if (colorMode === 'gold') hue = 32 + (idx % 5) * 6;

        const scale = 0.92 + level * 0.12;

        const drawPadShape = (shapeName, alphaMult) => {
          if (alphaMult <= 0.01) return;
          ctx.save();
          ctx.globalAlpha = alphaMult;
          if (level > 0.08) {
            ctx.shadowColor = `hsl(${hue}, 100%, 60%)`;
            ctx.shadowBlur = level * 26 * glowPower;
          }

          this._drawShapePath(ctx, shapeName, cx, cy, padW * scale, padH * scale);
          ctx.fillStyle = `hsla(${hue}, 95%, ${18 + level * 42}%, ${0.14 + level * 0.72})`;
          ctx.fill();
          ctx.lineWidth = 1.5 + level * 3.2;
          ctx.strokeStyle = `hsla(${hue}, 100%, ${42 + level * 46}%, ${0.45 + level * 0.55})`;
          ctx.stroke();

          if (level > 0.25) {
            this._drawShapePath(ctx, shapeName, cx, cy, padW * scale * 0.52, padH * scale * 0.52);
            ctx.fillStyle = `hsla(${hue}, 100%, 82%, ${(level - 0.2) * 0.55})`;
            ctx.fill();
          }
          ctx.restore();
        };

        if (smoothBlend < 0.99 && this.prevShape) {
          drawPadShape(this.prevShape, 1 - smoothBlend);
        }
        drawPadShape(currentUnifiedShape, smoothBlend);
      }
    }
  }

  destroy() {
    this.padLevels.fill(0);
  }
}
