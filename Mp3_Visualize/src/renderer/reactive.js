/**
 * src/renderer/reactive.js
 * [모드 2] Flow-Field Reactive Paint (편집 프로그램으로 불가능한 제너레이티브 아트)
 * - 이미지의 Sobel Gradient(윤곽선 결/방향)를 실시간 계산해, 오디오 비트에 맞춰
 *   피사체의 결을 따라 살아 움직이는 유화 붓터치 & 빛 입자를 생성함
 */
import { BaseRenderer } from './base-renderer.js';

export class ReactiveRenderer extends BaseRenderer {
  static meta = {
    id: 'reactive',
    name: 'Flow Reactive',
    layer: 'base',
  };

  static getControlsSchema() {
    return [
      {
        key: 'artStyle',
        type: 'select',
        label: '페인팅 기법 (Flow Style)',
        default: 'flow-oil',
        options: [
          { value: 'flow-oil', label: '결 따라 유화 (Flow Oil)' },
          { value: 'ink-splash', label: '수묵/잉크 번짐 (Ink Wash)' },
          { value: 'neon-edge', label: '네온 윤곽선 파동 (Neon Edge)' },
          { value: 'impression', label: '인상파 빛터치 (Impression)' },
        ],
      },
      { key: 'density', type: 'range', label: '붓터치 밀도', min: 20, max: 250, step: 10, default: 110 },
      { key: 'strokeLen', type: 'range', label: '붓결 길이 (Length)', min: 10, max: 120, step: 5, default: 48 },
      { key: 'bgReveal', type: 'range', label: '원본 밑바탕 비침', min: 0, max: 0.5, step: 0.02, default: 0.12 },
      { key: 'trailFade', type: 'range', label: '잔상 페이드', min: 0.01, max: 0.15, step: 0.01, default: 0.03 },
    ];
  }

  init() {
    this.sampleCanvas = document.createElement('canvas');
    this.sampleCtx = this.sampleCanvas.getContext('2d', { willReadFrequently: true });
    this.cachedKey = null;
    this.pixels = null;
    this.flowAngles = null;
    this.edgeStrengths = null;
    this.initBg = false;
  }

  _analyzeImageFlow(seq, width, height) {
    // 성능을 위해 분석 버퍼는 1/2 해상도로 계산
    const sw = Math.floor(width / 2);
    const sh = Math.floor(height / 2);
    this.sw = sw;
    this.sh = sh;
    this.sampleCanvas.width = sw;
    this.sampleCanvas.height = sh;
    this.sampleCtx.clearRect(0, 0, sw, sh);
    this.drawImageFitted(this.sampleCtx, seq.img, sw, sh, 'cover', seq.scale || 1.0);

    const data = this.sampleCtx.getImageData(0, 0, sw, sh).data;
    this.pixels = data;
    this.flowAngles = new Float32Array(sw * sh);
    this.edgeStrengths = new Float32Array(sw * sh);

    const lum = (x, y) => {
      const idx = (y * sw + x) * 4;
      return 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
    };

    // Sobel 에지 방향 및 강도 계산 (피사체 윤곽선 결 추출)
    for (let y = 1; y < sh - 1; y++) {
      for (let x = 1; x < sw - 1; x++) {
        const gx =
          -lum(x - 1, y - 1) + lum(x + 1, y - 1) -
          2 * lum(x - 1, y) + 2 * lum(x + 1, y) -
          lum(x - 1, y + 1) + lum(x + 1, y + 1);
        const gy =
          -lum(x - 1, y - 1) - 2 * lum(x, y - 1) - lum(x + 1, y - 1) +
          lum(x - 1, y + 1) + 2 * lum(x, y + 1) + lum(x + 1, y + 1);

        const idx = y * sw + x;
        // 윤곽선에 수직(접선 방향)으로 붓이 흐르도록 +90도 회전
        this.flowAngles[idx] = Math.atan2(gy, gx) + Math.PI / 2;
        this.edgeStrengths[idx] = Math.min(1, Math.hypot(gx, gy) / 255);
      }
    }

    this.cachedKey = `${seq.id}_${width}x${height}`;
  }

  render(ctx, { width, height, audio, sequence, storeState, params, now }) {
    if (!this.initBg) {
      ctx.fillStyle = storeState.bgColor || '#05070c';
      ctx.fillRect(0, 0, width, height);
      this.initBg = true;
    }

    if (!sequence || !sequence.img) {
      ctx.fillStyle = storeState.bgColor || '#05070c';
      ctx.fillRect(0, 0, width, height);
      return;
    }

    const key = `${sequence.id}_${width}x${height}`;
    if (this.cachedKey !== key) {
      this._analyzeImageFlow(sequence, width, height);
    }

    // 잔상 페이드 + 원본 은은한 비침
    ctx.save();
    ctx.globalAlpha = params.trailFade ?? 0.03;
    ctx.fillStyle = storeState.bgColor || '#05070c';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();

    if ((params.bgReveal ?? 0.12) > 0) {
      ctx.save();
      ctx.globalAlpha = (params.bgReveal ?? 0.12) * 0.12;
      this.drawImageFitted(ctx, sequence.img, width, height, 'cover', seqScaleSafe(sequence));
      ctx.restore();
    }

    const style = params.artStyle || 'flow-oil';
    const density = params.density || 110;
    const strokeLen = params.strokeLen || 48;
    const count = Math.floor(density * (0.35 + audio.volume * 2.2));
    const sw = this.sw;
    const sh = this.sh;

    for (let i = 0; i < count; i++) {
      const sx = Math.floor(Math.random() * (sw - 2)) + 1;
      const sy = Math.floor(Math.random() * (sh - 2)) + 1;
      const pIdx = sy * sw + sx;
      const edge = this.edgeStrengths[pIdx];

      // 네온 엣지 모드일 땐 윤곽선 위주로만 붓터치 생성
      if (style === 'neon-edge' && edge < 0.18 && Math.random() > 0.1) continue;

      const cIdx = pIdx * 4;
      const r = this.pixels[cIdx];
      const g = this.pixels[cIdx + 1];
      const b = this.pixels[cIdx + 2];
      const angle = this.flowAngles[pIdx];

      const x = sx * 2;
      const y = sy * 2;
      const len = strokeLen * (0.5 + audio.bass * 1.4 + edge * 0.6);

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);

      if (style === 'flow-oil') {
        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${0.55 + audio.mid * 0.4})`;
        ctx.lineWidth = 3 + audio.bass * 10;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-len * 0.5, 0);
        ctx.quadraticCurveTo(0, (Math.random() - 0.5) * 12, len * 0.5, 0);
        ctx.stroke();
      } else if (style === 'ink-splash') {
        ctx.globalAlpha = 0.18 + audio.volume * 0.25;
        ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, len * 0.45, 4 + audio.bass * 18, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (style === 'neon-edge') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = `rgba(${Math.min(255, r + 40)}, ${Math.min(255, g + 40)}, ${Math.min(255, b + 60)}, ${0.4 + audio.treble * 0.6})`;
        ctx.lineWidth = 1.5 + audio.bass * 4;
        ctx.shadowBlur = 12;
        ctx.shadowColor = `rgb(${r},${g},${b})`;
        ctx.beginPath();
        ctx.moveTo(-len * 0.6, 0);
        ctx.lineTo(len * 0.6, 0);
        ctx.stroke();
      } else {
        // impression
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.72)`;
        ctx.fillRect(-len * 0.4, -3, len * 0.8, 5 + audio.mid * 8);
      }

      ctx.restore();
    }
  }
}

function seqScaleSafe(seq) {
  return seq && seq.scale ? seq.scale : 1.0;
}
