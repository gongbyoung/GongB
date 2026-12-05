/**
 * src/renderer/reactive.js
 * [모드 2] Flow-Field Reactive Paint (누적 버퍼 분리로 Whiteout 완전 차단)
 * - 이미지의 Sobel Gradient(윤곽선 결/방향)를 계산해 오디오 비트에 맞춰
 *   피사체의 결을 따라 유화/수묵/네온 붓터치가 오프스크린 버퍼에 안전하게 쌓임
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
      { key: 'density', type: 'range', label: '붓터치 밀도', min: 20, max: 250, step: 10, default: 120 },
      { key: 'strokeLen', type: 'range', label: '붓결 길이 (Length)', min: 15, max: 140, step: 5, default: 55 },
      { key: 'bgReveal', type: 'range', label: '원본 밑바탕 비침', min: 0, max: 0.5, step: 0.02, default: 0.14 },
      { key: 'trailFade', type: 'range', label: '잔상 페이드', min: 0.01, max: 0.15, step: 0.01, default: 0.03 },
    ];
  }

  init() {
    // 1) 이미지 분석 버퍼
    this.sampleCanvas = document.createElement('canvas');
    this.sampleCtx = this.sampleCanvas.getContext('2d', { willReadFrequently: true });

    // 2) 붓터치 누적 전용 오프스크린 버퍼 (PostFX 블룸 피드백 루프 방지!)
    this.accumCanvas = document.createElement('canvas');
    this.accumCtx = this.accumCanvas.getContext('2d');

    this.cachedKey = null;
    this.pixels = null;
    this.flowAngles = null;
    this.edgeStrengths = null;
  }

  _ensureAccumSize(width, height, bgColor) {
    if (this.accumCanvas.width !== width || this.accumCanvas.height !== height) {
      this.accumCanvas.width = width;
      this.accumCanvas.height = height;
      this.accumCtx.fillStyle = bgColor || '#05070c';
      this.accumCtx.fillRect(0, 0, width, height);
    }
  }

  _analyzeImageFlow(seq, width, height) {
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
        this.flowAngles[idx] = Math.atan2(gy, gx) + Math.PI / 2;
        this.edgeStrengths[idx] = Math.min(1, Math.hypot(gx, gy) / 255);
      }
    }

    this.cachedKey = `${seq.id}_${width}x${height}`;
  }

  render(ctx, { width, height, audio, sequence, storeState, params }) {
    const bgColor = storeState.bgColor || '#05070c';
    this._ensureAccumSize(width, height, bgColor);

    if (!sequence || !sequence.img) {
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, width, height);
      return;
    }

    const key = `${sequence.id}_${width}x${height}`;
    if (this.cachedKey !== key) {
      this._analyzeImageFlow(sequence, width, height);
      // 시퀀스 전환 시 누적 버퍼에 밑바탕 깔기
      this.accumCtx.fillStyle = bgColor;
      this.accumCtx.fillRect(0, 0, width, height);
    }

    const aCtx = this.accumCtx;

    // 1) 누적 버퍼 잔상 페이드
    aCtx.save();
    aCtx.globalAlpha = params.trailFade ?? 0.03;
    aCtx.fillStyle = bgColor;
    aCtx.fillRect(0, 0, width, height);
    aCtx.restore();

    // 2) 은은한 원본 밑바탕 유지
    if ((params.bgReveal ?? 0.14) > 0) {
      aCtx.save();
      aCtx.globalAlpha = (params.bgReveal ?? 0.14) * 0.08;
      this.drawImageFitted(aCtx, sequence.img, width, height, 'cover', sequence.scale || 1.0);
      aCtx.restore();
    }

    // 3) 오디오 진폭 연동 Flow-Field 붓터치 누적
    const style = params.artStyle || 'flow-oil';
    const density = params.density || 120;
    const strokeLen = params.strokeLen || 55;
    const count = Math.floor(density * (0.35 + audio.volume * 2.2));
    const sw = this.sw;
    const sh = this.sh;

    for (let i = 0; i < count; i++) {
      const sx = Math.floor(Math.random() * (sw - 2)) + 1;
      const sy = Math.floor(Math.random() * (sh - 2)) + 1;
      const pIdx = sy * sw + sx;
      const edge = this.edgeStrengths[pIdx];

      if (style === 'neon-edge' && edge < 0.16 && Math.random() > 0.08) continue;

      const cIdx = pIdx * 4;
      const r = this.pixels[cIdx];
      const g = this.pixels[cIdx + 1];
      const b = this.pixels[cIdx + 2];
      const angle = this.flowAngles[pIdx];

      const x = sx * 2;
      const y = sy * 2;
      const len = strokeLen * (0.45 + audio.bass * 1.45 + edge * 0.7);

      aCtx.save();
      aCtx.translate(x, y);
      aCtx.rotate(angle);

      if (style === 'flow-oil') {
        aCtx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${0.55 + audio.mid * 0.4})`;
        aCtx.lineWidth = 3 + audio.bass * 11;
        aCtx.lineCap = 'round';
        aCtx.beginPath();
        aCtx.moveTo(-len * 0.5, 0);
        aCtx.quadraticCurveTo(0, (Math.random() - 0.5) * 14, len * 0.5, 0);
        aCtx.stroke();
      } else if (style === 'ink-splash') {
        aCtx.globalAlpha = 0.2 + audio.volume * 0.25;
        aCtx.fillStyle = `rgb(${r}, ${g}, ${b})`;
        aCtx.beginPath();
        aCtx.ellipse(0, 0, len * 0.48, 4 + audio.bass * 16, 0, 0, Math.PI * 2);
        aCtx.fill();
      } else if (style === 'neon-edge') {
        aCtx.globalCompositeOperation = 'lighter';
        aCtx.strokeStyle = `rgba(${Math.min(255, r + 40)}, ${Math.min(255, g + 40)}, ${Math.min(255, b + 60)}, ${0.35 + audio.treble * 0.55})`;
        aCtx.lineWidth = 1.5 + audio.bass * 3.5;
        aCtx.beginPath();
        aCtx.moveTo(-len * 0.6, 0);
        aCtx.lineTo(len * 0.6, 0);
        aCtx.stroke();
      } else {
        aCtx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.72)`;
        aCtx.fillRect(-len * 0.4, -3, len * 0.8, 5 + audio.mid * 8);
      }

      aCtx.restore();
    }

    // 4) 최종 프레임을 메인 캔버스로 안전하게 복사 (PostFX는 이 출력본에만 적용됨)
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(this.accumCanvas, 0, 0);
  }
}
