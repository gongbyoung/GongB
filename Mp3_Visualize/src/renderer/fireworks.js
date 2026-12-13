/**
 * src/renderer/fireworks.js
 * [Beat Fireworks — beatEvents 0.00초 Lookahead 동기화 6종 불꽃놀이]
 * - Rhythm Highway와 동일하게 사전 분석된 beatEvents 타임라인을 사용하여
 *   로켓을 flightTime(0.62초) 전에 미리 발사, 정확히 비트(beat.time) 순간에 정점 폭발!
 * - 6가지 불꽃 모양(국화·수양버들·하트·별/이중링·나선은하·연쇄크래클링) 지원
 */
import { BaseRenderer } from './base-renderer.js';

const FIREWORK_SHAPES = [
  'chrysanthemum',
  'willow',
  'heart',
  'starburst',
  'spiral',
  'crackling',
];

export class FireworksRenderer extends BaseRenderer {
  static meta = {
    id: 'fireworks',
    name: 'Beat Fireworks',
    layer: 'base',
  };

  static getControlsSchema() {
    return [
      {
        key: 'shapeMode',
        type: 'select',
        label: '불꽃 모양 (Firework Shape)',
        default: 'cycle',
        options: [
          { value: 'cycle', label: '6종 순환 다양하게 (All 6 Shapes)' },
          { value: 'chrysanthemum', label: '1. 국화형 (Chrysanthemum)' },
          { value: 'willow', label: '2. 수양버들형 (Willow)' },
          { value: 'heart', label: '3. 하트형 (Heart)' },
          { value: 'starburst', label: '4. 별·이중링형 (Star & Ring)' },
          { value: 'spiral', label: '5. 나선 은하형 (Spiral)' },
          { value: 'crackling', label: '6. 2차 연쇄 스파크 (Crackling)' },
        ],
      },
      { key: 'minInterval', type: 'range', label: '최소 발사 간격 (초)', min: 0.15, max: 0.80, step: 0.05, default: 0.28 },
      { key: 'burstScale', type: 'range', label: '불꽃 폭발 크기', min: 0.6, max: 1.8, step: 0.1, default: 1.1 },
      { key: 'trailAlpha', type: 'range', label: '잔상 길이 (Trail)', min: 0.08, max: 0.35, step: 0.02, default: 0.16 },
      { key: 'bgOpacity', type: 'range', label: '배경 이미지 투명도', min: 0.0, max: 0.85, step: 0.05, default: 0.35 },
    ];
  }

  init() {
    this.rockets = [];
    this.particles = [];
    this.scheduledBeatTimes = new Set();
    this.lastAudioTime = 0;
    this.lastScheduledTime = -10;
    this.shapeCursor = 0;
    this.trailCanvas = document.createElement('canvas');
    this.trailCtx = this.trailCanvas.getContext('2d');
  }

  _ensureSize(width, height) {
    if (this.trailCanvas.width !== width || this.trailCanvas.height !== height) {
      this.trailCanvas.width = width;
      this.trailCanvas.height = height;
    }
  }

  _pickShape(mode) {
    if (mode !== 'cycle') return mode;
    const s = FIREWORK_SHAPES[this.shapeCursor % FIREWORK_SHAPES.length];
    this.shapeCursor++;
    return s;
  }

  _explode(cx, cy, shape, hue, scale, strength) {
    const baseSpeed = 240 * scale * (0.8 + strength * 0.45);
    const pCount = shape === 'heart' ? 88 : shape === 'starburst' ? 110 : 96;

    if (shape === 'heart') {
      for (let i = 0; i < pCount; i++) {
        const t = (i / pCount) * Math.PI * 2;
        const hx = 16 * Math.pow(Math.sin(t), 3);
        const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
        const spd = baseSpeed * 0.068;
        this.particles.push({
          x: cx, y: cy,
          vx: hx * spd,
          vy: hy * spd,
          prevX: cx, prevY: cy,
          alpha: 1,
          decay: 0.65 + Math.random() * 0.2,
          gravity: 65,
          drag: 0.96,
          size: 2.6,
          hue: (hue + (i % 2) * 20) % 360,
          sat: 95,
          light: 68,
          spin: 0,
          canCrack: false,
        });
      }
      return;
    }

    if (shape === 'starburst') {
      // 외곽 6각 별 + 내부 링
      const points = 6;
      for (let i = 0; i < 84; i++) {
        const ang = (i / 84) * Math.PI * 2;
        const starFactor = 0.55 + 0.45 * Math.pow(Math.abs(Math.cos(ang * points * 0.5)), 2.2);
        const spd = baseSpeed * 1.15 * starFactor;
        this.particles.push({
          x: cx, y: cy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          prevX: cx, prevY: cy,
          alpha: 1,
          decay: 0.72,
          gravity: 110,
          drag: 0.955,
          size: 2.5,
          hue,
          sat: 100,
          light: 68,
          spin: 0,
          canCrack: false,
        });
      }
      // 내부 코어 링 (보색)
      for (let i = 0; i < 32; i++) {
        const ang = (i / 32) * Math.PI * 2;
        const spd = baseSpeed * 0.48;
        this.particles.push({
          x: cx, y: cy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          prevX: cx, prevY: cy,
          alpha: 1,
          decay: 0.85,
          gravity: 90,
          drag: 0.95,
          size: 2.2,
          hue: (hue + 140) % 360,
          sat: 100,
          light: 76,
          spin: 0,
          canCrack: false,
        });
      }
      return;
    }

    if (shape === 'willow') {
      for (let i = 0; i < 90; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = baseSpeed * (0.45 + Math.random() * 0.65);
        this.particles.push({
          x: cx, y: cy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 40,
          prevX: cx, prevY: cy,
          alpha: 1,
          decay: 0.42 + Math.random() * 0.15,
          gravity: 220, // 무겁게 길게 늘어짐
          drag: 0.965,
          size: 2.2,
          hue: 42 + Math.random() * 16, // 황금 수양버들
          sat: 90,
          light: 74,
          spin: 0,
          canCrack: false,
        });
      }
      return;
    }

    if (shape === 'spiral') {
      const arms = 5;
      for (let i = 0; i < 95; i++) {
        const arm = i % arms;
        const t = Math.floor(i / arms) / (95 / arms);
        const ang = (arm / arms) * Math.PI * 2 + t * 2.4;
        const spd = baseSpeed * (0.35 + t * 0.85);
        this.particles.push({
          x: cx, y: cy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          prevX: cx, prevY: cy,
          alpha: 1,
          decay: 0.65,
          gravity: 80,
          drag: 0.96,
          size: 2.4,
          hue: (hue + t * 65) % 360,
          sat: 100,
          light: 66,
          spin: 1.6, // 회전하면서 퍼짐
          canCrack: false,
        });
      }
      return;
    }

    // chrysanthemum & crackling
    const isCrack = shape === 'crackling';
    for (let i = 0; i < pCount; i++) {
      const ang = (i / pCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.12;
      const spd = baseSpeed * (0.65 + Math.random() * 0.48);
      this.particles.push({
        x: cx, y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        prevX: cx, prevY: cy,
        alpha: 1,
        decay: isCrack ? 0.85 : 0.58 + Math.random() * 0.18,
        gravity: 135,
        drag: 0.955,
        size: isCrack ? 2.5 : 2.8,
        hue: (hue + Math.random() * 35) % 360,
        sat: 100,
        light: 68,
        spin: 0,
        canCrack: isCrack && i % 4 === 0,
      });
    }
  }

  render(ctx, { width, height, dt, audio, sequence, storeState, params }) {
    this._ensureSize(width, height);
    const audioTime = audio?.currentTime ?? 0;
    const isPlaying = Boolean(storeState?.isPlaying);

    // 되감기/탐색 시 예약 초기화
    if (audioTime + 0.25 < this.lastAudioTime) {
      this.scheduledBeatTimes.clear();
      this.rockets = [];
      this.lastScheduledTime = audioTime - 1;
    }
    this.lastAudioTime = audioTime;

    const flightTime = 0.62;
    const minInterval = params.minInterval ?? 0.28;
    const beatEvents = storeState?.beatEvents || [];
    const shapeMode = params.shapeMode || 'cycle';
    const burstScale = params.burstScale ?? 1.1;

    // 1. beatEvents Lookahead 스케줄링 (정확히 beat.time에 터지도록 flightTime 전에 발사)
    if (isPlaying && beatEvents.length > 0) {
      for (let i = 0; i < beatEvents.length; i++) {
        const b = beatEvents[i];
        if (b.time < audioTime - 0.05) continue;
        if (b.time > audioTime + flightTime + 0.05) break;

        if (!this.scheduledBeatTimes.has(b.time) && (b.time - this.lastScheduledTime) >= minInterval) {
          this.scheduledBeatTimes.add(b.time);
          this.lastScheduledTime = b.time;

          const tx = width * (0.16 + Math.random() * 0.68);
          const ty = height * (0.16 + Math.random() * 0.34);
          const sx = tx + (Math.random() - 0.5) * 140;
          const sy = height + 10;
          const remaining = Math.max(0.05, b.time - audioTime);

          this.rockets.push({
            sx, sy, tx, ty,
            x: sx, y: sy,
            prevX: sx, prevY: sy,
            launchTime: audioTime,
            explodeTime: b.time,
            duration: remaining,
            hue: ((b.lane || 0) * 45 + b.time * 40) % 360,
            shape: this._pickShape(shapeMode),
            strength: b.energy || 0.85,
          });
        }
      }
    } else if (isPlaying && (audio?.bass > 0.55 || audio?.volume > 0.45) && (audioTime - this.lastScheduledTime) >= minInterval) {
      // beatEvents 분석 전일 때 실시간 베이스/볼륨 폴백
      this.lastScheduledTime = audioTime;
      this._explode(
        width * (0.2 + Math.random() * 0.6),
        height * (0.18 + Math.random() * 0.32),
        this._pickShape(shapeMode),
        (audioTime * 90) % 360,
        burstScale,
        audio.bass || 0.85
      );
    }

    // 2. 잔상 캔버스 페이드
    const tCtx = this.trailCtx;
    tCtx.save();
    tCtx.globalCompositeOperation = 'destination-out';
    tCtx.fillStyle = `rgba(0, 0, 0, ${params.trailAlpha ?? 0.16})`;
    tCtx.fillRect(0, 0, width, height);
    tCtx.restore();

    // 3. 로켓 비행 및 정시 폭발
    tCtx.save();
    tCtx.globalCompositeOperation = 'lighter';
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.prevX = r.x;
      r.prevY = r.y;

      if (audioTime >= r.explodeTime) {
        this._explode(r.tx, r.ty, r.shape, r.hue, burstScale, r.strength);
        this.rockets.splice(i, 1);
        continue;
      }

      const prog = Math.max(0, Math.min(1, (audioTime - r.launchTime) / r.duration));
      // 감속 곡선 (위로 갈수록 살짝 느려지며 정점 도달)
      const ease = 1 - Math.pow(1 - prog, 1.8);
      r.x = r.sx + (r.tx - r.sx) * ease;
      r.y = r.sy + (r.ty - r.sy) * ease;

      tCtx.strokeStyle = `hsla(${r.hue}, 100%, 80%, 0.9)`;
      tCtx.lineWidth = 3;
      tCtx.lineCap = 'round';
      tCtx.beginPath();
      tCtx.moveTo(r.prevX, r.prevY);
      tCtx.lineTo(r.x, r.y);
      tCtx.stroke();
    }

    // 4. 불꽃 파티클 업데이트
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.prevX = p.x;
      p.prevY = p.y;

      if (p.spin !== 0) {
        const c = Math.cos(p.spin * dt);
        const s = Math.sin(p.spin * dt);
        const nvx = p.vx * c - p.vy * s;
        const nvy = p.vx * s + p.vy * c;
        p.vx = nvx;
        p.vy = nvy;
      }

      const dragPow = Math.pow(p.drag, dt * 60);
      p.vx *= dragPow;
      p.vy = p.vy * dragPow + p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.alpha -= p.decay * dt;

      if (p.alpha <= 0.02) {
        if (p.canCrack) {
          // 2차 연쇄 스파크
          for (let k = 0; k < 5; k++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 45 + Math.random() * 65;
            this.particles.push({
              x: p.x, y: p.y,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd,
              prevX: p.x, prevY: p.y,
              alpha: 0.9,
              decay: 1.8,
              gravity: 110,
              drag: 0.94,
              size: 1.8,
              hue: (p.hue + 40) % 360,
              sat: 100,
              light: 82,
              spin: 0,
              canCrack: false,
            });
          }
        }
        this.particles.splice(i, 1);
        continue;
      }

      tCtx.strokeStyle = `hsla(${p.hue}, ${p.sat}%, ${p.light}%, ${p.alpha})`;
      tCtx.lineWidth = p.size;
      tCtx.lineCap = 'round';
      tCtx.beginPath();
      tCtx.moveTo(p.prevX, p.prevY);
      tCtx.lineTo(p.x, p.y);
      tCtx.stroke();
    }
    tCtx.restore();

    // 5. 밤하늘 배경 + 시퀀스 이미지 + 불꽃 잔상 합성
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, '#02040d');
    sky.addColorStop(1, '#091124');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    const seqImg = sequence?.img || sequence?.image;
    if (seqImg && (params.bgOpacity ?? 0.35) > 0.01) {
      ctx.save();
      ctx.globalAlpha = params.bgOpacity ?? 0.35;
      this.drawImageFitted(ctx, seqImg, width, height, 'cover', 1.02 + (audio?.bass || 0) * 0.02);
      ctx.restore();
    }

    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.drawImage(this.trailCanvas, 0, 0);
    ctx.restore();
  }

  destroy() {
    this.rockets = [];
    this.particles = [];
    this.scheduledBeatTimes.clear();
  }
}
