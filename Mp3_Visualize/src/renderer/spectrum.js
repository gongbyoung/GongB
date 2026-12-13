/**
 * src/renderer/spectrum.js
 * [모드 4] Cinematic Spectrum (프로덕션 업그레이드)
 * - 중앙 대칭 듀얼 미러 오디오 웨이브 + 다층 글로우 리본 + 빛의 아크(Light Arc)
 * - 베이스 타격 시 카메라 펄스 & 코어 에너지 플레어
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
      { key: 'accentColor', type: 'color', label: '메인 네온 색상', default: '#38bdf8' },
      { key: 'secondaryColor', type: 'color', label: '보조 오라 색상', default: '#f472b6' },
      { key: 'waveHeight', type: 'range', label: '파형 반응 강도', min: 0.4, max: 3.0, step: 0.1, default: 1.5 },
      { key: 'bokehCount', type: 'range', label: '빛 입자(Bokeh) 수', min: 10, max: 120, step: 5, default: 60 },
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
      depth: 0.2 + Math.random() * 0.8,
      vx: (Math.random() - 0.5) * 0.0005,
      vy: -(0.0006 + Math.random() * 0.0016),
      size: 4 + Math.random() * 24,
      phase: Math.random() * Math.PI * 2,
      useSecondary: Math.random() > 0.5,
    };
  }

  render(ctx, { width, height, audio, sequence, storeState, params, now }) {
    const primaryRgb = hexToRgbString(params.accentColor || '#38bdf8');
    const secondaryRgb = hexToRgbString(params.secondaryColor || '#f472b6');
    const waveForce = params.waveHeight ?? 1.5;
    const shakeForce = params.cameraShake ?? 1.0;

    this.smoothBass += (audio.bass - this.smoothBass) * 0.25;
    this.smoothMid += (audio.mid - this.smoothMid) * 0.2;

    ctx.fillStyle = storeState.bgColor || '#05070c';
    ctx.fillRect(0, 0, width, height);

    // 1) 배경 이미지 + 비트 연동 줌 & 미세 셰이크
    if (sequence && sequence.img) {
      const pulseScale = 1.03 + this.smoothBass * 0.055 * shakeForce;
      const shakeX = (Math.random() - 0.5) * this.smoothBass * 12 * shakeForce;
      const shakeY = (Math.random() - 0.5) * this.smoothBass * 12 * shakeForce;

      ctx.save();
      ctx.translate(shakeX, shakeY);
      ctx.globalAlpha = 0.72;
      this.drawImageFitted(ctx, sequence.img, width, height, 'cover', pulseScale);
      ctx.restore();
    }

    // 2) 시네마틱 비네팅 & 코어 오라
    const vig = ctx.createRadialGradient(width / 2, height / 2, width * 0.14, width / 2, height / 2, width * 0.72);
    vig.addColorStop(0, `rgba(${primaryRgb}, ${0.06 + this.smoothBass * 0.16})`);
    vig.addColorStop(1, 'rgba(2, 4, 10, 0.88)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);

    const raw = audio.raw;
    const gain = storeState.audioGain || 1.5;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // 3) 보케 빛 입자
    const activeCount = Math.min(this.particles.length, params.bokehCount || 60);
    for (let i = 0; i < activeCount; i++) {
      const p = this.particles[i];
      const speedBoost = 1 + this.smoothBass * 3.8 * p.depth;
      p.nx += p.vx + Math.sin(now * 0.9 + p.phase) * 0.0004;
      p.ny += p.vy * speedBoost;

      if (p.ny < -0.08 || p.nx < -0.05 || p.nx > 1.05) {
        Object.assign(p, this._createParticle(false));
      }

      const px = p.nx * width;
      const py = p.ny * height;
      const r = p.size * p.depth * (1 + this.smoothMid * 0.7);
      const rgb = p.useSecondary ? secondaryRgb : primaryRgb;
      const alpha = (0.12 + audio.treble * 0.28) * p.depth;

      const grad = ctx.createRadialGradient(px, py, 0, px, py, r);
      grad.addColorStop(0, `rgba(255, 255, 255, ${Math.min(0.65, alpha * 1.7)})`);
      grad.addColorStop(0.35, `rgba(${rgb}, ${alpha})`);
      grad.addColorStop(1, `rgba(${rgb}, 0)`);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4) 중앙 듀얼 미러 오디오 스펙트럼 & 글로우 웨이브폼
    const centerY = height * 0.56;
    const barCount = 100;
    const marginX = width * 0.06;
    const usableW = width - marginX * 2;
    const halfCount = barCount / 2;
    const stepX = usableW / barCount;

    // 정지 상태에서도 감성적인 호흡 파형이 보이도록 idle wave 추가
    const getAmpAt = (symIdx) => {
      if (raw && raw.length > 0 && storeState.isPlaying) {
        const bin = Math.min(raw.length - 1, Math.floor(Math.pow(symIdx / halfCount, 1.35) * 260));
        return (raw[bin] / 255) * gain;
      }
      return 0.06 + Math.sin(now * 2.2 + symIdx * 0.22) * 0.035;
    };

    // 다층 글로우 리본 2줄 (위/아래 미러 아크)
    this._drawMirrorRibbon(ctx, halfCount, marginX, usableW, centerY, -1, waveForce, primaryRgb, getAmpAt, 0.85, 3, 22);
    this._drawMirrorRibbon(ctx, halfCount, marginX, usableW, centerY, 1, waveForce * 0.85, secondaryRgb, getAmpAt, 0.7, 2.5, 18);

    // 초슬림 100채널 대칭 수직 글로우 바
    ctx.lineCap = 'round';
    for (let i = 0; i < barCount; i++) {
      const symIdx = i < halfCount ? halfCount - 1 - i : i - halfCount;
      const amp = getAmpAt(symIdx);
      const h = Math.max(4, amp * height * 0.22 * waveForce);
      const x = marginX + i * stepX + stepX / 2;

      const grad = ctx.createLinearGradient(x, centerY - h, x, centerY + h * 0.75);
      grad.addColorStop(0, `rgba(${primaryRgb}, 0.9)`);
      grad.addColorStop(0.5, `rgba(255, 255, 255, ${0.4 + amp * 0.5})`);
      grad.addColorStop(1, `rgba(${secondaryRgb}, 0.85)`);

      ctx.strokeStyle = grad;
      ctx.lineWidth = Math.max(2, stepX * 0.32);
      ctx.beginPath();
      ctx.moveTo(x, centerY - h);
      ctx.lineTo(x, centerY + h * 0.75);
      ctx.stroke();
    }

    ctx.restore();
  }

  _drawMirrorRibbon(ctx, halfCount, marginX, usableW, centerY, dir, force, rgb, getAmpAt, alpha, lineWidth, blur) {
    const totalPts = halfCount * 2;
    const stepX = usableW / (totalPts - 1);

    ctx.save();
    ctx.strokeStyle = `rgba(${rgb}, ${alpha})`;
    ctx.lineWidth = lineWidth;
    ctx.shadowBlur = blur;
    ctx.shadowColor = `rgba(${rgb}, 1)`;
    ctx.beginPath();

    let prevX = marginX;
    let prevY = centerY + dir * (getAmpAt(halfCount - 1) * 190 * force);
    ctx.moveTo(prevX, prevY);

    for (let i = 1; i < totalPts; i++) {
      const symIdx = i < halfCount ? halfCount - 1 - i : i - halfCount;
      const amp = getAmpAt(symIdx);
      const x = marginX + i * stepX;
      const y = centerY + dir * (amp * 190 * force);
      const midX = (prevX + x) * 0.5;
      const midY = (prevY + y) * 0.5;
      ctx.quadraticCurveTo(prevX, prevY, midX, midY);
      prevX = x;
      prevY = y;
    }
    ctx.lineTo(prevX, prevY);
    ctx.stroke();

    // 리본 내부 시네마틱 글로우 채우기
    ctx.lineTo(marginX + usableW, centerY);
    ctx.lineTo(marginX, centerY);
    ctx.closePath();
    const fillG = ctx.createLinearGradient(0, centerY, 0, centerY + dir * 190 * force);
    fillG.addColorStop(0, `rgba(${rgb}, ${(alpha * 0.22).toFixed(3)})`);
    fillG.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.shadowBlur = 0;
    ctx.fillStyle = fillG;
    ctx.fill();
    ctx.restore();
  }
}
