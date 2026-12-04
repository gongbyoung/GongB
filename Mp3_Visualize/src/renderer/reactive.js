/**
 * src/renderer/reactive.js
 * [모드 2] Reactive Paint (SPECTRUM viz8 계승)
 * - 오디오 진폭(amp)과 대역 에너지에 맞춰 실시간으로 점묘/유화/수채 붓터치를 캔버스에 쌓는 모드
 */
import { BaseRenderer } from './base-renderer.js';

export class ReactiveRenderer extends BaseRenderer {
  static meta = {
    id: 'reactive',
    name: 'Reactive Paint',
    layer: 'base',
  };

  static getControlsSchema() {
    return [
      {
        key: 'artStyle',
        type: 'select',
        label: '화풍 (Brush Style)',
        default: 'oil',
        options: [
          { value: 'oil', label: '유채화 (Oil)' },
          { value: 'impression', label: '인상파 (Impression)' },
          { value: 'watercolor', label: '수채화 (Watercolor)' },
          { value: 'point', label: '점묘화 (Pointillism)' },
          { value: 'pastel', label: '파스텔 글로우 (Pastel)' },
          { value: 'pencil', label: '연필 드로잉 (Pencil)' },
        ],
      },
      { key: 'density', type: 'range', label: '터치 밀도 (Density)', min: 10, max: 200, step: 5, default: 75 },
      { key: 'paintScale', type: 'range', label: '붓 크기 (Scale)', min: 0.4, max: 2.5, step: 0.1, default: 1.1 },
      { key: 'trailFade', type: 'range', label: '잔상 페이드 (Trail)', min: 0, max: 0.25, step: 0.01, default: 0.04 },
    ];
  }

  init() {
    this.sampleCanvas = document.createElement('canvas');
    this.sampleCtx = this.sampleCanvas.getContext('2d', { willReadFrequently: true });
    this.tintCanvas = document.createElement('canvas');
    this.tintCtx = this.tintCanvas.getContext('2d');
    this.cachedSeqKey = null;
    this.sampleData = null;
    this.initializedBg = false;
  }

  _prepareSample(seq, width, height) {
    this.sampleCanvas.width = width;
    this.sampleCanvas.height = height;
    this.sampleCtx.clearRect(0, 0, width, height);
    this.drawImageFitted(this.sampleCtx, seq.img, width, height, 'contain', seq.scale || 1.0);
    this.sampleData = this.sampleCtx.getImageData(0, 0, width, height).data;
    this.cachedSeqKey = `${seq.id}_${width}x${height}`;
  }

  render(ctx, { width, height, audio, sequence, storeState, params, now }) {
    if (!this.initializedBg) {
      ctx.fillStyle = storeState.bgColor || '#05070c';
      ctx.fillRect(0, 0, width, height);
      this.initializedBg = true;
    }

    // 잔상 페이드
    const fade = params.trailFade ?? 0.04;
    if (fade > 0) {
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.fillStyle = storeState.bgColor || '#05070c';
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    if (sequence && sequence.img) {
      const key = `${sequence.id}_${width}x${height}`;
      if (this.cachedSeqKey !== key) {
        this._prepareSample(sequence, width, height);
      }
    } else {
      this.sampleData = null;
    }

    const amp = audio.volume;
    const count = Math.floor((params.density || 75) * (0.25 + amp * 1.8));
    const scale = params.paintScale || 1.1;
    const style = params.artStyle || 'oil';
    const customBrush = storeState.customBrushImg;

    for (let i = 0; i < count; i++) {
      const x = Math.floor(Math.random() * width);
      const y = Math.floor(Math.random() * height);

      let r = 0, g = 255, b = 204;
      if (this.sampleData) {
        const idx = (y * width + x) * 4;
        if (this.sampleData[idx + 3] < 20) continue;
        r = this.sampleData[idx];
        g = this.sampleData[idx + 1];
        b = this.sampleData[idx + 2];
      } else {
        // 이미지가 없을 때는 음악 주파수 기반 감성 네온 팔레트 생성
        const hue = (now * 30 + (x / width) * 120 + audio.mid * 90) % 360;
        ctx.fillStyle = `hsla(${hue}, 85%, 60%, 0.75)`;
        ctx.beginPath();
        ctx.arc(x, y, (3 + amp * 26) * scale, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }

      ctx.save();
      ctx.translate(x, y);

      if (customBrush && style === 'point') {
        const sz = (14 + amp * 70) * scale;
        this.tintCanvas.width = customBrush.width;
        this.tintCanvas.height = customBrush.height;
        this.tintCtx.globalCompositeOperation = 'source-over';
        this.tintCtx.clearRect(0, 0, customBrush.width, customBrush.height);
        this.tintCtx.drawImage(customBrush, 0, 0);
        this.tintCtx.globalCompositeOperation = 'source-in';
        this.tintCtx.fillStyle = `rgb(${r},${g},${b})`;
        this.tintCtx.fillRect(0, 0, customBrush.width, customBrush.height);
        ctx.drawImage(this.tintCanvas, -sz / 2, -sz / 2, sz, sz);
      } else {
        switch (style) {
          case 'point':
            ctx.fillStyle = `rgba(${r},${g},${b},0.85)`;
            ctx.beginPath();
            ctx.arc(0, 0, (2 + amp * 24) * scale, 0, Math.PI * 2);
            ctx.fill();
            break;
          case 'impression':
            ctx.fillStyle = `rgba(${r},${g},${b},0.72)`;
            ctx.rotate(Math.random() * Math.PI);
            ctx.fillRect(-8 * scale, -2 * scale, (14 + amp * 75) * scale, 4 * scale);
            break;
          case 'watercolor':
            ctx.globalAlpha = 0.14;
            ctx.fillStyle = `rgb(${r},${g},${b})`;
            ctx.beginPath();
            ctx.arc((Math.random() - 0.5) * 14, 0, (12 + amp * 65) * scale, 0, Math.PI * 2);
            ctx.fill();
            break;
          case 'pastel':
            ctx.shadowBlur = (8 + amp * 24) * scale;
            ctx.shadowColor = `rgb(${r},${g},${b})`;
            ctx.fillStyle = `rgba(${r},${g},${b},0.48)`;
            ctx.beginPath();
            ctx.arc(0, 0, (3 + amp * 16) * scale, 0, Math.PI * 2);
            ctx.fill();
            break;
          case 'pencil':
            ctx.strokeStyle = `rgba(${r},${g},${b},0.35)`;
            ctx.lineWidth = Math.max(1, 1.2 * scale);
            ctx.rotate((Math.random() - 0.5) * 0.4);
            ctx.beginPath();
            ctx.moveTo(-22 * scale, 0);
            ctx.lineTo(22 * scale, 0);
            ctx.stroke();
            break;
          case 'oil':
          default:
            ctx.strokeStyle = `rgba(${r},${g},${b},0.9)`;
            ctx.lineWidth = (4 + amp * 20) * scale;
            ctx.lineCap = 'round';
            ctx.rotate((Math.random() - 0.5) * 0.8);
            ctx.beginPath();
            ctx.moveTo(-8 * scale, 0);
            ctx.lineTo((10 + amp * 42) * scale, 0);
            ctx.stroke();
            break;
        }
      }

      ctx.restore();
    }
  }
}
