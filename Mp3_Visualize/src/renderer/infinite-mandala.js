/**
 * src/renderer/infinite-mandala.js
 * [029호 무한 만다라 이관]
 * - 정중앙에서 연꽃잎·레이스·둥근꽃잎·다이아몬드 링이 무한히 피어나는 그라디언트 만다라
 * - 저음/중음/고음 주파수 대역에 맞춰 회전 및 팽창 속도 반응
 */
import { BaseRenderer } from './base-renderer.js';

export class InfiniteMandalaRenderer extends BaseRenderer {
  static meta = {
    id: 'infinite-mandala',
    name: 'Infinite Mandala',
    layer: 'base',
  };

  static getControlsSchema() {
    return [
      { key: 'primaryColor', type: 'color', label: '메인 꽃잎 색상', default: '#00f0ff' },
      { key: 'secondaryColor', type: 'color', label: '서브 꽃잎 색상', default: '#ff007f' },
      { key: 'ringSpacing', type: 'range', label: '링 생성 간격 (Density)', min: 25, max: 140, step: 5, default: 65 },
      { key: 'mandalaScale', type: 'range', label: '만다라 크기 (Scale)', min: 0.5, max: 2.0, step: 0.1, default: 1.1 },
      { key: 'expandSpeed', type: 'range', label: '팽창 속도 (Speed)', min: 0.5, max: 3.0, step: 0.1, default: 1.2 },
    ];
  }

  init() {
    this.rings = [];
    this.spawnIndex = 0;
  }

  _pseudoRand(seed, idx) {
    const x = Math.sin(seed * 12.9898 + idx * 78.233) * 43758.5453;
    return x - Math.floor(x);
  }

  _gradFill(ctx, color, yStart, yEnd) {
    const grad = ctx.createLinearGradient(0, yStart, 0, yEnd);
    grad.addColorStop(0, color);
    grad.addColorStop(0.95, 'rgba(0,0,0,0)');
    return grad;
  }

  _drawLotusPetal(ctx, color, thickness) {
    ctx.fillStyle = this._gradFill(ctx, color, 0, -65);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(16 * thickness, -22, 22 * thickness, -44, 0, -65);
    ctx.bezierCurveTo(-22 * thickness, -44, -16 * thickness, -22, 0, 0);
    ctx.fill();
  }

  _drawRoundPetal(ctx, color, thickness) {
    ctx.fillStyle = this._gradFill(ctx, color, 0, -52);
    ctx.beginPath();
    ctx.ellipse(0, -26, 18 * thickness, 26, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawDiamond(ctx, color, thickness) {
    ctx.fillStyle = this._gradFill(ctx, color, 0, -60);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(14 * thickness, -30);
    ctx.lineTo(0, -60);
    ctx.lineTo(-14 * thickness, -30);
    ctx.closePath();
    ctx.fill();
  }

  render(ctx, { width, height, dt, audio, sequence, storeState, params }) {
    const c1 = params.primaryColor || '#00f0ff';
    const c2 = params.secondaryColor || '#ff007f';
    const c3 = '#a855f7';
    const spacing = params.ringSpacing ?? 65;
    const globalScale = params.mandalaScale ?? 1.1;
    const spd = params.expandSpeed ?? 1.2;

    ctx.fillStyle = storeState.bgColor || '#050508';
    ctx.fillRect(0, 0, width, height);

    if (sequence && sequence.img) {
      ctx.save();
      ctx.globalAlpha = 0.3;
      this.drawImageFitted(ctx, sequence.img, width, height, 'cover', 1.02 + audio.bass * 0.04);
      ctx.restore();
    }

    const cx = width / 2;
    const cy = height / 2;
    const maxRadius = Math.hypot(width, height) * 0.56;

    if (this.rings.length === 0 || this.rings[this.rings.length - 1].radius > spacing) {
      this.spawnIndex++;
      const r1 = this._pseudoRand(42, this.spawnIndex);
      const r2 = this._pseudoRand(99, this.spawnIndex);
      this.rings.push({
        radius: 2,
        type: Math.floor(r1 * 3),
        symmetry: [8, 12, 16, 20][Math.floor(r2 * 4)],
        color: [c1, c2, c3][this.spawnIndex % 3],
        rotSpd: (r1 < 0.5 ? 1 : -1) * (0.15 + r2 * 0.35),
        angle: r1 * Math.PI,
        thickness: 0.7 + r2 * 0.5,
        band: this.spawnIndex % 3,
      });
    }

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      const bandVol = r.band === 0 ? audio.bass : r.band === 1 ? audio.mid : audio.treble;
      const reaction = bandVol * 2.5;

      r.radius += (65 * spd + reaction * 160) * dt;
      r.angle += r.rotSpd * (1 + reaction) * dt;

      if (r.radius * globalScale > maxRadius) {
        this.rings.splice(i, 1);
        continue;
      }

      let alpha = 0.85;
      if (r.radius < 40) alpha *= r.radius / 40;
      else if (r.radius * globalScale > maxRadius - 180) {
        alpha *= Math.max(0, (maxRadius - r.radius * globalScale) / 180);
      }

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(r.angle);
      ctx.globalAlpha = alpha;

      for (let s = 0; s < r.symmetry; s++) {
        ctx.save();
        ctx.rotate((s / r.symmetry) * Math.PI * 2);
        ctx.translate(0, -r.radius * globalScale);
        const sc = (r.radius / 110) * globalScale * (1 + reaction * 0.25);
        ctx.scale(sc, sc);

        if (r.type === 0) this._drawLotusPetal(ctx, r.color, r.thickness);
        else if (r.type === 1) this._drawRoundPetal(ctx, r.color, r.thickness);
        else this._drawDiamond(ctx, r.color, r.thickness);

        ctx.restore();
      }
      ctx.restore();
    }

    // 중앙 발광 코어
    const coreR = 70 + audio.bass * 90;
    const coreGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreR);
    coreGrad.addColorStop(0, '#ffffff');
    coreGrad.addColorStop(0.3, c1);
    coreGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = coreGrad;
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}
