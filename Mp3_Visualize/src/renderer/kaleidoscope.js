/**
 * src/renderer/kaleidoscope.js
 * [026호 만화경 이관]
 * - 8~16분할 거울 대칭 만화경 + 드럼(기하학 충격파), 베이스(방사 빔), 보컬(나선 파동)
 */
import { BaseRenderer } from './base-renderer.js';
import { hexToRgbString } from '../core/utils.js';

export class KaleidoscopeRenderer extends BaseRenderer {
  static meta = {
    id: 'kaleidoscope',
    name: 'Kaleidoscope',
    layer: 'base',
  };

  static getControlsSchema() {
    return [
      { key: 'segments', type: 'range', label: '대칭 분할 수 (Segments)', min: 6, max: 16, step: 2, default: 10 },
      { key: 'drumColor', type: 'color', label: '드럼/도형 색상', default: '#00f0ff' },
      { key: 'vocalColor', type: 'color', label: '보컬/나선 색상', default: '#ff2a85' },
      { key: 'scaleFactor', type: 'range', label: '패턴 크기 (Scale)', min: 0.5, max: 2.0, step: 0.1, default: 1.0 },
    ];
  }

  init() {
    this.time = 0;
    this.elements = Array.from({ length: 24 }, (_, i) => ({
      isBeam: i % 2 === 0,
      shapeType: i % 3,
      radialProgress: (i * 0.17) % 1.0,
      speed: 0.12 + (i % 5) * 0.06,
      angleSector: ((i * 23) % 100) / 100 * Math.PI,
      baseSize: 28 + (i % 4) * 18,
    }));
  }

  _drawPoly(ctx, x, y, r, sides, rot) {
    ctx.beginPath();
    for (let i = 0; i < sides; i++) {
      const a = rot + (i / sides) * Math.PI * 2;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  render(ctx, { width, height, dt, audio, sequence, storeState, params }) {
    this.time += dt;
    const segments = params.segments || 10;
    const scaleFactor = params.scaleFactor || 1.0;
    const cDrum = hexToRgbString(params.drumColor || '#00f0ff');
    const cVocal = hexToRgbString(params.vocalColor || '#ff2a85');

    ctx.fillStyle = storeState.bgColor || '#05070c';
    ctx.fillRect(0, 0, width, height);

    if (sequence && sequence.img) {
      ctx.save();
      ctx.globalAlpha = 0.28;
      this.drawImageFitted(ctx, sequence.img, width, height, 'cover', 1.02 + audio.bass * 0.04);
      ctx.restore();
    }

    const cx = width / 2;
    const cy = height / 2;
    const maxR = Math.hypot(width, height) * 0.52;
    const sectorAngle = (Math.PI * 2) / segments;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.time * 0.12);
    ctx.globalCompositeOperation = 'lighter';

    for (let s = 0; s < segments; s++) {
      ctx.save();
      ctx.rotate(s * sectorAngle);
      if (s % 2 === 1) ctx.scale(1, -1);

      // 1) 드럼 도형 & 베이스 빔
      this.elements.forEach((el) => {
        const curR = (el.radialProgress + this.time * el.speed) % 1.0;
        const dist = maxR * curR;
        const fade = Math.sin(curR * Math.PI);

        if (el.isBeam) {
          const len = maxR * 0.16 * (1 + audio.bass * 1.4);
          const w = 10 * scaleFactor * (1 + audio.bass * 1.8);
          const x1 = Math.cos(el.angleSector) * dist;
          const y1 = Math.sin(el.angleSector) * dist;
          const x2 = Math.cos(el.angleSector) * (dist + len);
          const y2 = Math.sin(el.angleSector) * (dist + len);
          ctx.strokeStyle = `rgba(${cDrum}, ${(0.35 * fade).toFixed(2)})`;
          ctx.lineWidth = w;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        } else {
          const sz = el.baseSize * scaleFactor * (0.4 + curR) * (1 + audio.bass * 1.1);
          const px = Math.cos(el.angleSector) * dist;
          const py = Math.sin(el.angleSector) * dist;
          ctx.fillStyle = `rgba(${cDrum}, ${(0.35 * fade).toFixed(2)})`;
          if (el.shapeType === 0) {
            ctx.beginPath();
            ctx.arc(px, py, sz, 0, Math.PI * 2);
            ctx.fill();
          } else {
            this._drawPoly(ctx, px, py, sz, el.shapeType === 1 ? 3 : 4, el.angleSector + this.time);
            ctx.fill();
          }
        }
      });

      // 2) 보컬/중음 나선 파동
      if (audio.mid > 0.08) {
        ctx.fillStyle = `rgba(${cVocal}, ${Math.min(0.65, audio.mid * 0.7)})`;
        for (let p = 0; p < 30; p += 2) {
          const ratio = p / 30;
          const wave = Math.sin(ratio * 18 - this.time * 6) * (audio.mid * 35 * scaleFactor);
          const r = ratio * maxR * 0.75 + wave;
          const a = ratio * Math.PI * 2.4;
          ctx.beginPath();
          ctx.arc(Math.cos(a) * r, Math.sin(a) * r, (6 + audio.mid * 18) * scaleFactor, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    }

    ctx.restore();
  }
}
