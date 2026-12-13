/**
 * src/renderer/atmosphere-overlay.js
 * [Cinematic Atmosphere — 1억 뷰 MV용 전경(Foreground) 깊이감 오버레이]
 * - 어떤 베이스 모드 위에도 켜고 끌 수 있는 아웃포커싱 보케, 부유 먼지 입자, 필름 빛샘(Light Leak) 제공
 * - 근경/원경 패럴랙스로 평면적인 2D 화면에 입체적인 공기감과 렌즈 깊이감을 부여
 */
import { BaseRenderer } from './base-renderer.js';

export class AtmosphereOverlayRenderer extends BaseRenderer {
  static meta = {
    id: 'atmosphere-overlay',
    name: 'Cinematic Atmosphere',
    layer: 'overlay',
  };

  static getControlsSchema() {
    return [
      { key: 'bokehCount', type: 'range', label: '보케/빛먼지 밀도', min: 10, max: 80, step: 5, default: 36 },
      { key: 'lightLeak', type: 'range', label: '필름 빛샘 (Light Leak)', min: 0.0, max: 1.0, step: 0.05, default: 0.45 },
      {
        key: 'moodColor',
        type: 'select',
        label: '분위기 톤 (Atmosphere)',
        default: 'warmGold',
        options: [
          { value: 'warmGold', label: '시네마틱 골드/앰버' },
          { value: 'coolCyan', label: '몽환 시안/블루' },
          { value: 'roseDream', label: '감성 로즈/바이올렛' },
        ],
      },
    ];
  }

  init() {
    this.particles = Array.from({ length: 80 }, (_, idx) => {
      const depth = 0.25 + (idx / 80) * 0.95; // 0.25(원경) ~ 1.2(근경 아웃포커싱)
      return {
        x: Math.random(),
        y: Math.random(),
        depth,
        r: depth > 0.92 ? (18 + Math.random() * 28) : (1.5 + depth * 4.5),
        vx: (Math.random() - 0.5) * 0.015 * depth,
        vy: (-0.008 - Math.random() * 0.022) * depth,
        phase: Math.random() * Math.PI * 2,
        isBokeh: depth > 0.85,
      };
    });
  }

  render(ctx, { width, height, dt, now, audio, params }) {
    const bass = audio?.bass || 0;
    const mid = audio?.mid || 0;
    const treble = audio?.treble ?? audio?.high ?? 0;

    const mood = params.moodColor || 'warmGold';
    const c1 = mood === 'coolCyan' ? '56, 189, 248' : mood === 'roseDream' ? '244, 114, 182' : '251, 191, 36';
    const c2 = mood === 'coolCyan' ? '168, 85, 247' : mood === 'roseDream' ? '139, 92, 246' : '249, 115, 22';

    // 1. 모서리 필름 빛샘 (Light Leak)
    const leakPower = params.lightLeak ?? 0.45;
    if (leakPower > 0.02) {
      const pulse = 0.45 + bass * 0.55 + Math.sin(now * 0.8) * 0.15;
      const alpha = Math.min(0.45, leakPower * 0.28 * pulse);

      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const lg1 = ctx.createRadialGradient(0, 0, 10, 0, 0, Math.max(width, height) * 0.65);
      lg1.addColorStop(0, `rgba(${c2}, ${alpha.toFixed(3)})`);
      lg1.addColorStop(0.45, `rgba(${c1}, ${(alpha * 0.4).toFixed(3)})`);
      lg1.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = lg1;
      ctx.fillRect(0, 0, width, height);

      const lg2 = ctx.createRadialGradient(width, height * 0.9, 10, width, height * 0.9, Math.max(width, height) * 0.5);
      lg2.addColorStop(0, `rgba(${c1}, ${(alpha * 0.75).toFixed(3)})`);
      lg2.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = lg2;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    // 2. 전경 아웃포커싱 보케 & 부유 먼지 입자
    const count = Math.min(this.particles.length, params.bokehCount ?? 36);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (let i = 0; i < count; i++) {
      const p = this.particles[i];
      p.x += p.vx * dt * (1 + mid * 1.4);
      p.y += p.vy * dt * (1 + bass * 1.6);

      if (p.y < -0.08) p.y = 1.08;
      if (p.x < -0.08) p.x = 1.08;
      if (p.x > 1.08) p.x = -0.08;

      const px = p.x * width;
      const py = p.y * height;
      const twinkle = 0.55 + 0.45 * Math.sin(now * 2.2 + p.phase);

      if (p.isBokeh) {
        const rr = p.r * (1 + bass * 0.18);
        const alpha = (0.06 + treble * 0.08) * twinkle;
        const grad = ctx.createRadialGradient(px, py, rr * 0.1, px, py, rr);
        grad.addColorStop(0, `rgba(${c1}, ${(alpha * 0.55).toFixed(3)})`);
        grad.addColorStop(0.75, `rgba(${c1}, ${alpha.toFixed(3)})`);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, rr, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.globalAlpha = (0.28 + treble * 0.45) * twinkle;
        ctx.fillStyle = `rgb(${c1})`;
        ctx.beginPath();
        ctx.arc(px, py, p.r * (0.9 + treble * 0.4), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  destroy() {}
}
