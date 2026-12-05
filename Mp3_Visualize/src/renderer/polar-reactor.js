/**
 * src/renderer/polar-reactor.js
 * [AE/Envato 템플릿급 메인 모드] Polar Audio Reactor
 * - 3D Z축 원근 워프 스타필드(공간감)
 * - 중앙 원형 앨범아트 포털 + 회전 오라 링
 * - 360도 대칭 128채널 글로우 폴라 스펙트럼 + 부드러운 오디오 웨이브 링
 * - 베이스 킥(Onset) 감지 시 확장되는 충격파(Shockwave) 링
 */
import { BaseRenderer } from './base-renderer.js';
import { hexToRgbString } from '../core/utils.js';

export class PolarReactorRenderer extends BaseRenderer {
  static meta = {
    id: 'polar-reactor',
    name: 'Polar Reactor (Pro)',
    layer: 'base',
  };

  static getControlsSchema() {
    return [
      { key: 'primaryColor', type: 'color', label: '메인 네온 색상', default: '#00f0ff' },
      { key: 'secondaryColor', type: 'color', label: '서브 오라 색상', default: '#ff2a85' },
      { key: 'ringRadius', type: 'range', label: '중앙 포털 크기', min: 120, max: 320, step: 10, default: 210 },
      { key: 'spectrumForce', type: 'range', label: '스펙트럼 돌출 강도', min: 0.4, max: 2.5, step: 0.1, default: 1.3 },
      { key: 'warpSpeed', type: 'range', label: '3D 입자 속도', min: 0.2, max: 3.0, step: 0.1, default: 1.2 },
    ];
  }

  init() {
    this.stars = Array.from({ length: 240 }, () => this._spawnStar(true));
    this.shockwaves = [];
    this.smoothBass = 0;
    this.prevBass = 0;
    this.kickCooldown = 0;
    this.rotation = 0;
  }

  _spawnStar(randomZ = false) {
    const angle = Math.random() * Math.PI * 2;
    const dist = 0.05 + Math.random() * 0.95;
    return {
      x: Math.cos(angle) * dist,
      y: Math.sin(angle) * dist,
      z: randomZ ? Math.random() * 1.0 + 0.05 : 1.0,
      size: 0.8 + Math.random() * 2.2,
    };
  }

  render(ctx, { width, height, dt, audio, sequence, storeState, params, now }) {
    const cx = width / 2;
    const cy = height / 2;
    const primaryRgb = hexToRgbString(params.primaryColor || '#00f0ff');
    const secondaryRgb = hexToRgbString(params.secondaryColor || '#ff2a85');
    const baseR = (params.ringRadius || 210) * (width < height ? 0.72 : 1.0);
    const force = params.spectrumForce ?? 1.3;
    const warp = params.warpSpeed ?? 1.2;

    this.smoothBass += (audio.bass - this.smoothBass) * 0.28;
    const bassDelta = audio.bass - this.prevBass;
    this.prevBass = audio.bass;
    this.kickCooldown = Math.max(0, this.kickCooldown - dt);

    // 킥(Transient) 감지 -> 충격파 링 발사
    if (bassDelta > 0.09 && audio.bass > 0.45 && this.kickCooldown <= 0) {
      this.shockwaves.push({
        r: baseR * 1.05,
        alpha: 0.85,
        lineWidth: 4 + audio.bass * 6,
      });
      this.kickCooldown = 0.16;
    }

    // 1) 배경 (딥 스페이스 + 시퀀스 배경 이미지 은은한 펄스)
    ctx.fillStyle = storeState.bgColor || '#04060c';
    ctx.fillRect(0, 0, width, height);

    if (sequence && sequence.img) {
      ctx.save();
      ctx.globalAlpha = 0.35 + this.smoothBass * 0.15;
      this.drawImageFitted(ctx, sequence.img, width, height, 'cover', 1.04 + this.smoothBass * 0.06);
      ctx.restore();
    }

    // 방사형 다크 비네팅
    const bgGrad = ctx.createRadialGradient(cx, cy, baseR * 0.6, cx, cy, Math.max(width, height) * 0.68);
    bgGrad.addColorStop(0, `rgba(${primaryRgb}, ${0.08 + this.smoothBass * 0.14})`);
    bgGrad.addColorStop(0.55, 'rgba(4, 6, 14, 0.68)');
    bgGrad.addColorStop(1, 'rgba(2, 3, 8, 0.94)');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // 2) 3D Z축 워프 스타필드 (카메라를 향해 쏟아지는 입체 공간감)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const speed = (0.18 + this.smoothBass * 1.45) * warp * dt;

    for (let i = 0; i < this.stars.length; i++) {
      const s = this.stars[i];
      const prevZ = s.z;
      s.z -= speed;
      if (s.z <= 0.03) {
        Object.assign(s, this._spawnStar(false));
        continue;
      }

      const sx = cx + (s.x / s.z) * (width * 0.55);
      const sy = cy + (s.y / s.z) * (width * 0.55);
      const px = cx + (s.x / prevZ) * (width * 0.55);
      const py = cy + (s.y / prevZ) * (width * 0.55);

      const alpha = Math.min(0.95, (1 - s.z) * 1.1);
      ctx.strokeStyle = i % 3 === 0 ? `rgba(${secondaryRgb}, ${alpha})` : `rgba(${primaryRgb}, ${alpha})`;
      ctx.lineWidth = s.size * (1.5 - s.z);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(sx, sy);
      ctx.stroke();
    }

    // 3) 킥 충격파(Shockwave) 링 업데이트 & 렌더
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.r += (360 + this.smoothBass * 500) * dt;
      sw.alpha -= 1.35 * dt;
      if (sw.alpha <= 0) {
        this.shockwaves.splice(i, 1);
        continue;
      }
      ctx.strokeStyle = `rgba(${secondaryRgb}, ${sw.alpha})`;
      ctx.lineWidth = sw.lineWidth * sw.alpha;
      ctx.beginPath();
      ctx.arc(cx, cy, sw.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 4) 360도 양방향 대칭 폴라 스펙트럼 (128채널)
    const raw = audio.raw;
    const portalR = baseR * (1 + this.smoothBass * 0.14);
    const barCount = 128;
    const gain = storeState.audioGain || 1.3;

    if (raw && raw.length > 0) {
      // 외곽 부드러운 오디오 오라 폴리곤 (Glow Ring)
      ctx.save();
      ctx.beginPath();
      for (let i = 0; i <= barCount; i++) {
        const idx = i % barCount;
        // 좌우 대칭 매핑 (0~64 -> 64~0)
        const symIdx = idx < barCount / 2 ? idx : barCount - 1 - idx;
        const bin = Math.min(raw.length - 1, Math.floor((symIdx / (barCount / 2)) * 220));
        const val = (raw[bin] / 255) * gain;
        const r = portalR + 12 + val * 135 * force;
        const theta = (idx / barCount) * Math.PI * 2 - Math.PI / 2;
        const x = cx + Math.cos(theta) * r;
        const y = cy + Math.sin(theta) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.strokeStyle = `rgba(${primaryRgb}, 0.85)`;
      ctx.lineWidth = 3;
      ctx.shadowBlur = 20;
      ctx.shadowColor = `rgba(${primaryRgb}, 1)`;
      ctx.stroke();

      // 은은한 내부 채우기 오라
      ctx.fillStyle = `rgba(${primaryRgb}, 0.10)`;
      ctx.fill();
      ctx.restore();

      // 방사형 스펙트럼 바 (초슬림 네온)
      ctx.lineCap = 'round';
      for (let i = 0; i < barCount; i++) {
        const symIdx = i < barCount / 2 ? i : barCount - 1 - i;
        const bin = Math.min(raw.length - 1, Math.floor((symIdx / (barCount / 2)) * 220));
        const val = (raw[bin] / 255) * gain;
        const len = Math.max(4, val * 150 * force);
        const theta = (i / barCount) * Math.PI * 2 - Math.PI / 2;

        const x1 = cx + Math.cos(theta) * (portalR + 8);
        const y1 = cy + Math.sin(theta) * (portalR + 8);
        const x2 = cx + Math.cos(theta) * (portalR + 8 + len);
        const y2 = cy + Math.sin(theta) * (portalR + 8 + len);

        ctx.strokeStyle = i % 2 === 0 ? `rgba(${primaryRgb}, 0.85)` : `rgba(${secondaryRgb}, 0.75)`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
    }
    ctx.restore();

    // 5) 중앙 원형 포털 (시퀀스 이미지 클리핑 + 미세 회전 + 네온 테두리)
    this.rotation += (0.08 + audio.mid * 0.35) * dt;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, portalR, 0, Math.PI * 2);
    ctx.clip();

    if (sequence && sequence.img) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.sin(now * 0.4) * 0.04);
      const img = sequence.img;
      const sc = Math.max((portalR * 2) / img.width, (portalR * 2) / img.height) * (1 + this.smoothBass * 0.06);
      ctx.drawImage(img, (-img.width * sc) / 2, (-img.height * sc) / 2, img.width * sc, img.height * sc);
      ctx.restore();
    } else {
      const innerGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, portalR);
      innerGrad.addColorStop(0, `rgba(${secondaryRgb}, 0.45)`);
      innerGrad.addColorStop(1, '#060914');
      ctx.fillStyle = innerGrad;
      ctx.fillRect(cx - portalR, cy - portalR, portalR * 2, portalR * 2);
    }
    ctx.restore();

    // 중앙 포털 외곽 2중 네온 링
    ctx.save();
    ctx.strokeStyle = `rgba(${primaryRgb}, 0.95)`;
    ctx.lineWidth = 3.5;
    ctx.shadowBlur = 18;
    ctx.shadowColor = `rgba(${primaryRgb}, 1)`;
    ctx.beginPath();
    ctx.arc(cx, cy, portalR, 0, Math.PI * 2);
    ctx.stroke();

    // 회전하는 점선 아크 데코레이션
    ctx.strokeStyle = `rgba(${secondaryRgb}, 0.7)`;
    ctx.lineWidth = 2;
    ctx.setLineDash([18, 28]);
    ctx.beginPath();
    ctx.arc(cx, cy, portalR - 12, this.rotation, this.rotation + Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}
