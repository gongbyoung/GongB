/**
 * src/renderer/rhythm-highway.js
 * [Lookahead Beat-Synced Rhythm Highway]
 * - audio.js가 미리 추출한 beatEvents(Onset 타임라인)를 선행 조회(Lookahead)하여
 *   노트가 하단 판정선(hitY)에 닿는 순간 = 실제 음악 비트가 터지는 순간이 0.00초 오차로 동조됨
 */
import { BaseRenderer } from './base-renderer.js';

export class RhythmHighwayRenderer extends BaseRenderer {
  static meta = {
    id: 'rhythm-highway',
    name: 'Rhythm Highway (Synced)',
    layer: 'base',
  };

  static getControlsSchema() {
    return [
      { key: 'travelTime', type: 'range', label: '낙하 시간 (초, Lookahead)', min: 0.6, max: 2.8, step: 0.1, default: 1.4 },
      { key: 'trackTopWidth', type: 'range', label: '상단 원근 폭', min: 0.08, max: 0.45, step: 0.02, default: 0.22 },
      { key: 'noteScale', type: 'range', label: '노트 크기', min: 0.5, max: 2.0, step: 0.1, default: 1.0 },
      { key: 'bgOpacity', type: 'range', label: '배경 이미지 투명도', min: 0, max: 0.85, step: 0.05, default: 0.45 },
    ];
  }

  init() {
    this.laneCount = 12;
    this.triggeredSet = new Set();
    this.laneFlash = new Float32Array(12);
    this.hitEffects = [];
    this.particles = [];
    this.lastSeekTime = 0;
  }

  render(ctx, { width, height, dt, audio, sequence, storeState, params }) {
    const curTime = audio.currentTime;
    const travelTime = params.travelTime ?? 1.4;
    const topRatio = params.trackTopWidth ?? 0.22;
    const scaleFactor = params.noteScale ?? 1.0;

    // 사용자가 타임라인을 뒤로 시크(Seek)했을 때 트리거 기록 리셋
    if (Math.abs(curTime - this.lastSeekTime) > 0.35) {
      this.triggeredSet.clear();
    }
    this.lastSeekTime = curTime;

    // 1) 배경 & 시퀀스 이미지
    ctx.fillStyle = storeState.bgColor || '#04060c';
    ctx.fillRect(0, 0, width, height);

    if (sequence && sequence.img && (params.bgOpacity ?? 0.45) > 0) {
      ctx.save();
      ctx.globalAlpha = params.bgOpacity ?? 0.45;
      this.drawImageFitted(ctx, sequence.img, width, height, 'cover', 1.02 + audio.bass * 0.04);
      ctx.restore();
    }

    // 비네팅
    const vig = ctx.createRadialGradient(width / 2, height / 2, width * 0.15, width / 2, height / 2, width * 0.72);
    vig.addColorStop(0, 'rgba(0,0,0,0.15)');
    vig.addColorStop(1, 'rgba(2,3,8,0.88)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);

    const centerX = width / 2;
    const vanishY = height * 0.14;
    const hitY = height * 0.86;
    const topTrackW = width * topRatio;
    const bottomTrackW = width * 0.84;

    // 2) 3D 원근 트랙 가이드선
    ctx.save();
    for (let i = 0; i <= this.laneCount; i++) {
      const norm = i / this.laneCount;
      const topX = centerX - topTrackW * 0.5 + norm * topTrackW;
      const botX = centerX - bottomTrackW * 0.5 + norm * bottomTrackW;
      const isBorder = i % 3 === 0;
      ctx.strokeStyle = isBorder ? 'rgba(255,255,255,0.32)' : 'rgba(255,255,255,0.08)';
      ctx.lineWidth = isBorder ? 1.8 : 0.8;
      ctx.beginPath();
      ctx.moveTo(topX, vanishY);
      ctx.lineTo(botX, height);
      ctx.stroke();
    }

    // 수평 비트 그리드 (현재 음악 시간 기준)
    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.lineWidth = 1;
    for (let g = 0; g < 8; g++) {
      const p = (curTime * 1.2 + g / 8) % 1.0;
      const gy = vanishY + p * (height - vanishY);
      const gw = topTrackW + p * (bottomTrackW - topTrackW);
      ctx.beginPath();
      ctx.moveTo(centerX - gw * 0.5, gy);
      ctx.lineTo(centerX + gw * 0.5, gy);
      ctx.stroke();
    }

    // 3) 하단 판정선 (Hit Line)
    const hitTrackW = topTrackW + 1.0 * (bottomTrackW - topTrackW) * ((hitY - vanishY) / (height - vanishY));
    const hitStartX = centerX - hitTrackW * 0.5;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.shadowColor = 'rgba(56, 189, 248, 0.9)';
    ctx.shadowBlur = 16;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(hitStartX, hitY);
    ctx.lineTo(centerX + hitTrackW * 0.5, hitY);
    ctx.stroke();
    ctx.restore();

    const colors = ['244, 63, 94', '56, 189, 248', '250, 204, 21', '168, 85, 247'];
    const hitLaneW = hitTrackW / this.laneCount;

    for (let l = 0; l < this.laneCount; l++) {
      this.laneFlash[l] = Math.max(0, this.laneFlash[l] - dt * 4.5);
      const bx = hitStartX + (l + 0.5) * hitLaneW;
      const bw = hitLaneW * 0.78 * scaleFactor;
      const col = colors[Math.floor(l / 3)];
      const flash = this.laneFlash[l];
      ctx.fillStyle = `rgba(${col}, ${0.18 + flash * 0.82})`;
      ctx.fillRect(bx - bw / 2, hitY - 4, bw, 8);
    }

    // 4) [핵심] Lookahead Beat Events 렌더링 (정확히 판정선 도착 = 음악 비트 시점!)
    const beatEvents = storeState.beatEvents || [];
    ctx.globalCompositeOperation = 'lighter';

    for (let i = 0; i < beatEvents.length; i++) {
      const ev = beatEvents[i];
      const timeDiff = ev.time - curTime; // 남은 시간 (0이면 지금 정타!)

      if (timeDiff > travelTime) break; // 시간순 정렬되어 있으므로 이후는 아직 화면 밖
      if (timeDiff < -0.06) continue;   // 이미 지나간 노트

      const p = Math.max(0, Math.min(1, 1.0 - timeDiff / travelTime));
      // 원근감 보정(가까워질수록 빨라지는 3D 가속감)
      const perspP = Math.pow(p, 1.55);

      const cy = vanishY + perspP * (hitY - vanishY);
      const curW = topTrackW + perspP * (hitTrackW - topTrackW);
      const curLaneW = curW / this.laneCount;
      const nx = centerX - curW * 0.5 + (ev.lane + 0.5) * curLaneW;
      const nw = curLaneW * 0.8 * scaleFactor;
      const nh = (5 + perspP * 14) * scaleFactor;
      const col = colors[ev.group];

      ctx.save();
      ctx.shadowColor = `rgb(${col})`;
      ctx.shadowBlur = 12 * perspP;
      ctx.fillStyle = `rgba(${col}, ${Math.min(1, 0.25 + perspP * 0.85)})`;
      ctx.beginPath();
      ctx.roundRect(nx - nw / 2, cy - nh / 2, nw, nh, Math.min(nw, nh) * 0.4);
      ctx.fill();
      ctx.restore();

      // 정확히 판정선 도달 시(timeDiff <= 0.025) 1회 타격 이펙트 발동
      if (timeDiff <= 0.025 && !this.triggeredSet.has(i)) {
        this.triggeredSet.add(i);
        this.laneFlash[ev.lane] = 1.0;
        const hitX = hitStartX + (ev.lane + 0.5) * hitLaneW;
        this.hitEffects.push({ x: hitX, y: hitY, r: 8, alpha: 0.95, col });

        for (let k = 0; k < 6; k++) {
          const a = -Math.PI + Math.random() * Math.PI; // 위쪽 반원으로 튀는 스파크
          const sp = 2 + Math.random() * 5;
          this.particles.push({
            x: hitX,
            y: hitY,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp,
            size: 2.5 + Math.random() * 3.5,
            life: 1.0,
            col,
          });
        }
      }
    }

    // 5) 타격 충격파 & 스파크 파티클
    for (let i = this.hitEffects.length - 1; i >= 0; i--) {
      const fx = this.hitEffects[i];
      fx.r += 160 * dt;
      fx.alpha -= 2.8 * dt;
      if (fx.alpha <= 0) {
        this.hitEffects.splice(i, 1);
        continue;
      }
      ctx.strokeStyle = `rgba(${fx.col}, ${fx.alpha})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, fx.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * (dt * 60);
      pt.y += pt.vy * (dt * 60);
      pt.life -= 2.4 * dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      ctx.fillStyle = `rgba(${pt.col}, ${pt.life})`;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * pt.life, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}
