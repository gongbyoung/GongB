/**
 * src/renderer/spectrum.js
 * [모드 3] Instrument Spectrum (viz10 + 028/030 계승)
 * - assets/models/의 악기 PNG 자산을 주파수 대역별 파티클로 구동
 * - 24채널 대칭 스펙트럼 바 + Plexus(파티클 간 연결선) + 배경 줌 펄스
 */
import { BaseRenderer } from './base-renderer.js';

const ASSET_PATHS = [
  'assets/models/DRUM_001.png',
  'assets/models/GUITAR002.png',
  'assets/models/PIANO001.png',
  'assets/models/VIOLIN001.png',
  'assets/models/SEXPHONE001.png',
];

export class SpectrumRenderer extends BaseRenderer {
  static meta = {
    id: 'spectrum',
    name: 'Spectrum',
    layer: 'base',
  };

  static getControlsSchema() {
    return [
      { key: 'reactForce', type: 'range', label: '반응 강도 (Force)', min: 0.3, max: 3.0, step: 0.1, default: 1.4 },
      { key: 'assetScale', type: 'range', label: '악기 크기 (Scale)', min: 0.3, max: 2.0, step: 0.1, default: 0.9 },
      { key: 'plexusDist', type: 'range', label: '네트워크 선 거리', min: 0, max: 450, step: 25, default: 260 },
      { key: 'barColor', type: 'color', label: '스펙트럼 포인트 색', default: '#00ffcc' },
    ];
  }

  init() {
    this.instrumentImgs = [];
    ASSET_PATHS.forEach((src, i) => {
      const img = new Image();
      img.onload = () => {
        this.instrumentImgs[i] = img;
      };
      img.src = src;
    });

    this.particles = Array.from({ length: 24 }, (_, i) => ({
      id: i,
      group: i % ASSET_PATHS.length,
      angle: (Math.PI * 2 * i) / 24,
      nx: 0.15 + ((i * 37) % 70) / 100,
      ny: 0.18 + ((i * 53) % 58) / 100,
      x: 0,
      y: 0,
      scale: 0.75 + (i % 4) * 0.18,
    }));
  }

  render(ctx, { width, height, audio, sequence, storeState, params, now }) {
    ctx.fillStyle = storeState.bgColor || '#05070c';
    ctx.fillRect(0, 0, width, height);

    // 1) 배경 이미지 (시퀀스 이미지가 있으면 베이스 비트에 맞춰 미세 줌)
    if (sequence && sequence.img) {
      ctx.save();
      ctx.globalAlpha = 0.38;
      this.drawImageFitted(ctx, sequence.img, width, height, 'cover', 1.0 + audio.bass * 0.04);
      ctx.restore();
    }

    const force = params.reactForce ?? 1.4;
    const assetScale = params.assetScale ?? 0.9;
    const plexusDist = params.plexusDist ?? 260;
    const barColor = params.barColor || '#00ffcc';

    // 2) 파티클 위치 업데이트
    this.particles.forEach((p, idx) => {
      const energy = audio.bands24[idx] || 0;
      const shift = energy * 160 * force;
      p.angle += 0.008 + energy * 0.06;
      p.x = p.nx * width + Math.cos(p.angle) * shift;
      p.y = p.ny * height + Math.sin(p.angle) * shift;
      p.energy = energy;
    });

    // 3) Plexus(파티클 네트워크 연결선)
    if (plexusDist > 0) {
      ctx.save();
      for (let i = 0; i < this.particles.length; i++) {
        for (let j = i + 1; j < this.particles.length; j++) {
          const a = this.particles[i];
          const b = this.particles[j];
          const dist = Math.hypot(a.x - b.x, a.y - b.y);
          if (dist < plexusDist) {
            const alpha = (1 - dist / plexusDist) * 0.5;
            ctx.strokeStyle = `rgba(0, 255, 204, ${alpha.toFixed(2)})`;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }
      ctx.restore();
    }

    // 4) 악기 PNG 파티클 렌더링
    this.particles.forEach((p) => {
      const img = this.instrumentImgs[p.group];
      const sz = 110 * p.scale * assetScale * (1 + p.energy * 0.85);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.sin(now + p.id) * 0.18);
      if (p.energy > 0.25) {
        ctx.shadowBlur = 24 * p.energy;
        ctx.shadowColor = barColor;
      }
      if (img && img.complete && img.naturalWidth > 0) {
        const aspect = img.width / img.height;
        ctx.globalAlpha = 0.72 + p.energy * 0.28;
        ctx.drawImage(img, (-sz * aspect) / 2, -sz / 2, sz * aspect, sz);
      } else {
        ctx.fillStyle = barColor;
        ctx.globalAlpha = 0.45 + p.energy * 0.5;
        ctx.beginPath();
        ctx.arc(0, 0, sz * 0.22, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });

    // 5) 하단 대칭 24밴드 스펙트럼 EQ 바
    const barCount = 24;
    const totalW = width * 0.72;
    const startX = (width - totalW) / 2;
    const barW = (totalW / barCount) * 0.65;
    const gap = totalW / barCount;
    const baseY = height * 0.92;

    ctx.save();
    ctx.fillStyle = barColor;
    ctx.shadowBlur = 12;
    ctx.shadowColor = barColor;
    for (let i = 0; i < barCount; i++) {
      const e = audio.bands24[i] || 0;
      const h = Math.max(6, e * height * 0.24);
      ctx.fillRect(startX + i * gap, baseY - h, barW, h);
    }
    ctx.restore();
  }
}
