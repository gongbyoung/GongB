/**
 * src/renderer/spectrum.js
 * [모드 3] Cinematic Spectrum (뮤직비디오 프로덕션급)
 * - 촌스러운 클립아트와 두꺼운 막대기 제거
 * - 베이스 타격 연동 시네마틱 줌/셰이크 + 깊이감 있는 보케(Bokeh) 파티클
 * - 128채널 초슬림 글로우 스펙트럼 + 다층 베지어 웨이브폼 리본 (lighter 블렌딩)
 */
import { BaseRenderer } from './base-renderer.js';
import { hexToRgbString } from '../core/utils.js';

export class SpectrumRenderer extends BaseRenderer {
  static meta = {
    id: 'spectrum',
    name: 'Cinematic Spectrum',
    layer: 'base',
  };

  static getControlsSchema() {
    return [
      { key: 'accentColor', type: 'color', label: '빛/스펙트럼 색상', default: '#38bdf8' },
      { key: 'secondaryColor', type: 'color', label: '보조 오라 색상', default: '#f472b6' },
      { key: 'waveHeight', type: 'range', label: '파형 반응 강도', min: 0.3, max: 2.5, step: 0.1, default: 1.3 },
      { key: 'bokehCount', type: 'range', label: '빛 입자(Bokeh) 수', min: 10, max: 120, step: 5, default: 55 },
      { key: 'cameraShake', type: 'range', label: '비트 카메라 펄스', min: 0, max: 2.0, step: 0.1, default: 1.0 },
    ];
  }

  init() {
    this.particles = Array.from({ length: 120 }, () => this._createParticle(true));
    this.smoothBass = 0;
    this.smoothMid = 0;
  }

  _createParticle(randomY = false) {
    return {
      nx: Math.random(),
      ny: randomY ? Math.random() : 1.08,
      depth: 0.2 + Math.random() * 0.8, // 원근 깊이
      vx: (Math.random() - 0.5) * 0.0004,
      vy: -(0.0005 + Math.random() * 0.0014),
      size: 4 + Math.random() * 26,
      phase: Math.random() * Math.PI * 2,
      useSecondary: Math.random() > 0.55,
    };
  }

  render(ctx, { width, height, audio, sequence, storeState, params, now }) {
    const primaryRgb = hexToRgbString(params.accentColor || '#38bdf8');
    const secondaryRgb = hexToRgbString(params.secondaryColor || '#f472b6');
    const waveForce = params.waveHeight ?? 1.3;
    const shakeForce = params.cameraShake ?? 1.0;

    // 부드러운 엔벨로프 팔로잉 (튀는 현상 방지)
    this.smoothBass += (audio.bass - this.smoothBass) * 0.22;
    this.smoothMid += (audio.mid - this.smoothMid) * 0.18;

    ctx.fillStyle = storeState.bgColor || '#05070c';
    ctx.fillRect(0, 0, width, height);

    // 1) 배경 이미지 + 비트 연동 시네마틱 줌 & 미세 셰이크
    if (sequence && sequence.img) {
      const pulseScale = 1.02 + this.smoothBass * 0.045 * shakeForce;
      const shakeX = (Math.random() - 0.5) * this.smoothBass * 10 * shakeForce;
      const shakeY = (Math.random() - 0.5) * this.smoothBass * 10 * shakeForce;

      ctx.save();
      ctx.translate(shakeX, shakeY);
      ctx.globalAlpha = 0.78;
      this.drawImageFitted(ctx, sequence.img, width, height, 'cover', pulseScale);
      ctx.restore();
    }

    // 2) 시네마틱 비네팅 & 분위기 그라데이션
    const vig = ctx.createRadialGradient(width / 2, height / 2, width * 0.18, width / 2, height / 2, width * 0.72);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0.05)');
    vig.addColorStop(1, 'rgba(2, 4, 10, 0.85)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);

    // 3) 아웃포커싱 보케(Bokeh) & 빛 입자 (Additive Blending)
    const activeCount = Math.min(this.particles.length, params.bokehCount || 55);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (let i = 0; i < activeCount; i++) {
      const p = this.particles[i];
      const speedBoost = 1 + this.smoothBass * 3.5 * p.depth;
      p.nx += p.vx + Math.sin(now * 0.8 + p.phase) * 0.0003;
      p.ny += p.vy * speedBoost;

      if (p.ny < -0.08 || p.nx < -0.05 || p.nx > 1.05) {
        Object.assign(p, this._createParticle(false));
      }

      const px = p.nx * width;
      const py = p.ny * height;
      const r = p.size * p.depth * (1 + this.smoothMid * 0.6);
      const rgb = p.useSecondary ? secondaryRgb : primaryRgb;
      const alpha = (0.12 + audio.treble * 0.25) * p.depth;

      const grad = ctx.createRadialGradient(px, py, 0, px, py, r);
      grad.addColorStop(0, `rgba(255, 255, 255, ${Math.min(0.6, alpha * 1.6)})`);
      grad.addColorStop(0.35, `rgba(${rgb}, ${alpha})`);
      grad.addColorStop(1, `rgba(${rgb}, 0)`);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4) 다층 글로우 베지어 웨이브폼 리본 (하단)
    const raw = audio.raw;
    if (raw && raw.length > 0) {
      const baseLineY = height * 0.88;
      this._drawGlowRibbon(ctx, raw, width, baseLineY, 80, waveForce, primaryRgb, 0.75, 2.5, 18);
      this._drawGlowRibbon(ctx, raw, width, baseLineY, 45, waveForce * 0.7, secondaryRgb, 0.45, 1.5, 10);

      // 5) 초슬림 96채널 하모닉 미러 스펙트럼 라인
      const barCount = 96;
      const marginX = width * 0.08;
      const usableW = width - marginX * 2;
      const stepX = usableW / barCount;

      ctx.lineCap = 'round';
      for (let i = 0; i < barCount; i++) {
        // 로그 스케일에 가깝게 저~고역 고르게 샘플링
        const binIdx = Math.min(raw.length - 1, Math.floor(Math.pow(i / barCount, 1.45) * 320));
        const amp = (raw[binIdx] / 255) * (storeState.audioGain || 1.2);
        const h = Math.max(2, amp * height * 0.14 * waveForce);
        const x = marginX + i * stepX;

        ctx.strokeStyle = `rgba(${primaryRgb}, ${Math.min(0.85, 0.2 + amp * 0.75)})`;
        ctx.lineWidth = Math.max(1.5, stepX * 0.28);
        ctx.beginPath();
        ctx.moveTo(x, baseLineY - h);
        ctx.lineTo(x, baseLineY + h * 0.28);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  _drawGlowRibbon(ctx, raw, width, baseY, ampScale, force, rgb, alpha, lineWidth, blur) {
    const pts = 64;
    const stepX = width / (pts - 1);

    ctx.save();
    ctx.strokeStyle = `rgba(${rgb}, ${alpha})`;
    ctx.lineWidth = lineWidth;
    ctx.shadowBlur = blur;
    ctx.shadowColor = `rgba(${rgb}, 0.9)`;
    ctx.beginPath();

    for (let i = 0; i < pts; i++) {
      const bin = Math.min(raw.length - 1, i * 4);
      const val = (raw[bin] / 255) * ampScale * force;
      const x = i * stepX;
      const y = baseY - val * (i % 2 === 0 ? 1 : -0.45);
      if (i === 0) {
        ctx.moveTo(x, y);
      } else {
        const prevX = (i - 1) * stepX;
        const midX = (prevX + x) / 2;
        ctx.quadraticCurveTo(prevX, y, midX, y);
      }
    }
    ctx.stroke();
    ctx.restore();
  }
}
