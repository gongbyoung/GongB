/**
 * src/renderer/rhythm-highway.js
 * [028호 펌프 리듬 하이웨이 이관]
 * - 12레인 3D 원근 트랙 (DRUM / BASS / VOCAL / OTHER)
 * - 그룹별 Winner-Take-All 독립 노트 생성 + 6종 쉐이프 + 판정선 스파크 충격파
 */
import { BaseRenderer } from './base-renderer.js';

export class RhythmHighwayRenderer extends BaseRenderer {
  static meta = {
    id: 'rhythm-highway',
    name: 'Rhythm Highway',
    layer: 'base',
  };

  static getControlsSchema() {
    return [
      { key: 'noteSpeed', type: 'range', label: '노트 낙하 속도', min: 0.008, max: 0.035, step: 0.002, default: 0.018 },
      { key: 'trackTopWidth', type: 'range', label: '상단 원근 폭 (Gauge)', min: 0.08, max: 0.45, step: 0.02, default: 0.24 },
      { key: 'noteScale', type: 'range', label: '노트 크기 (Scale)', min: 0.5, max: 2.0, step: 0.1, default: 1.0 },
      { key: 'shapeSeed', type: 'range', label: '노트 모양 시드 (Seed)', min: 1, max: 100, step: 1, default: 42 },
      { key: 'bgOpacity', type: 'range', label: '배경 이미지 투명도', min: 0, max: 0.8, step: 0.05, default: 0.35 },
    ];
  }

  init() {
    this.laneCount = 12;
    this.notes = [];
    this.particles = [];
    this.hitEffects = [];
    this.laneCooldowns = new Array(12).fill(0);
    this.time = 0;
  }

  _getBandAvg(raw, startBin, endBin) {
    if (!raw || raw.length === 0) return 0;
    let sum = 0;
    let count = 0;
    const max = Math.min(raw.length - 1, endBin);
    for (let i = startBin; i <= max; i++) {
      sum += raw[i] / 255;
      count++;
    }
    return count > 0 ? sum / count : 0;
  }

  _getShapeForLane(lane, seed) {
    const pseudo = Math.abs(Math.sin(seed * 12.9898 + lane * 78.233) * 43758.5453);
    return Math.floor(pseudo) % 6;
  }

  _drawNoteShape(ctx, shapeType, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    switch (shapeType) {
      case 1:
        ctx.roundRect(x - w / 2, y - h / 2, w, h, Math.min(w, h) * 0.3);
        ctx.fill();
        break;
      case 2:
        ctx.arc(x, y, Math.min(w, h) * 0.5, 0, Math.PI * 2);
        ctx.fill();
        break;
      case 3:
        ctx.moveTo(x, y - h / 2);
        ctx.lineTo(x + w / 2, y);
        ctx.lineTo(x, y + h / 2);
        ctx.lineTo(x - w / 2, y);
        ctx.closePath();
        ctx.fill();
        break;
      case 4: {
        const r = Math.min(w, h) * 0.55;
        const ir = r * 0.45;
        for (let i = 0; i < 10; i++) {
          const cr = i % 2 === 0 ? r : ir;
          const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
          const px = x + Math.cos(a) * cr;
          const py = y + Math.sin(a) * cr;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 5:
        ctx.moveTo(x, y - h / 2);
        ctx.lineTo(x + w / 2, y + h / 2);
        ctx.lineTo(x - w / 2, y + h / 2);
        ctx.closePath();
        ctx.fill();
        break;
      default:
        ctx.fillRect(x - w / 2, y - h / 2, w, h);
        break;
    }
  }

  render(ctx, { width, height, dt, audio, sequence, storeState, params }) {
    this.time += dt;
    const gain = storeState.audioGain || 1.3;
    const noteSpeed = params.noteSpeed ?? 0.018;
    const topRatio = params.trackTopWidth ?? 0.24;
    const scaleFactor = params.noteScale ?? 1.0;
    const seedVal = params.shapeSeed ?? 42;

    // 1) 배경 & 시퀀스 이미지
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, '#0f172a');
    bgGrad.addColorStop(0.55, '#050712');
    bgGrad.addColorStop(1, '#020308');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    if (sequence && sequence.img && (params.bgOpacity ?? 0.35) > 0) {
      ctx.save();
      ctx.globalAlpha = params.bgOpacity ?? 0.35;
      this.drawImageFitted(ctx, sequence.img, width, height, 'cover', 1.02 + audio.bass * 0.04);
      ctx.restore();
    }

    const centerX = width / 2;
    const vanishY = height * 0.14;
    const hitY = height * 0.85;
    const topTrackW = width * topRatio;
    const bottomTrackW = width * 0.86;

    // 2) 스템/대역별 에너지 산출 & Winner-Take-All 노트 생성
    const raw = audio.raw;
    const laneEnergies = new Float32Array(12);
    laneEnergies[0] = Math.max(audio.bass * 1.2, this._getBandAvg(raw, 0, 4) * gain);
    laneEnergies[1] = this._getBandAvg(raw, 5, 10) * gain;
    laneEnergies[2] = this._getBandAvg(raw, 11, 18) * gain;
    laneEnergies[3] = Math.max(audio.subBass * 1.3, this._getBandAvg(raw, 0, 6) * gain);
    laneEnergies[4] = this._getBandAvg(raw, 7, 14) * gain;
    laneEnergies[5] = this._getBandAvg(raw, 15, 24) * gain;
    laneEnergies[6] = Math.max(audio.mid * 1.1, this._getBandAvg(raw, 20, 34) * gain);
    laneEnergies[7] = this._getBandAvg(raw, 35, 55) * gain;
    laneEnergies[8] = this._getBandAvg(raw, 56, 80) * gain;
    laneEnergies[9] = Math.max(audio.treble * 1.2, this._getBandAvg(raw, 80, 120) * gain);
    laneEnergies[10] = this._getBandAvg(raw, 121, 180) * gain;
    laneEnergies[11] = this._getBandAvg(raw, 181, 250) * gain;

    for (let l = 0; l < this.laneCount; l++) {
      if (this.laneCooldowns[l] > 0) this.laneCooldowns[l]--;
    }

    if (storeState.isPlaying) {
      [[0, 1, 2], [3, 4, 5], [6, 7, 8], [9, 10, 11]].forEach((group) => {
        let maxE = 0;
        let winner = -1;
        group.forEach((l) => {
          if (laneEnergies[l] > maxE) {
            maxE = laneEnergies[l];
            winner = l;
          }
        });
        if (winner !== -1 && maxE > 0.24 && this.laneCooldowns[winner] <= 0) {
          this.notes.push({
            lane: winner,
            progress: 0.0,
            shapeType: this._getShapeForLane(winner, seedVal),
          });
          this.laneCooldowns[winner] = 9 + Math.floor(Math.random() * 5);
        }
      });
    }

    // 3) 3D 원근 트랙 가이드선
    for (let i = 0; i <= this.laneCount; i++) {
      const norm = i / this.laneCount;
      const topX = centerX - topTrackW * 0.5 + norm * topTrackW;
      const botX = centerX - bottomTrackW * 0.5 + norm * bottomTrackW;
      const isBorder = i % 3 === 0;
      ctx.strokeStyle = isBorder ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.12)';
      ctx.lineWidth = isBorder ? 2.2 : 1;
      ctx.beginPath();
      ctx.moveTo(topX, vanishY);
      ctx.lineTo(botX, height);
      ctx.stroke();
    }

    // 수평 마디선
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1;
    for (let g = 0; g < 8; g++) {
      const p = (this.time * 1.4 + g / 8) % 1.0;
      const gy = vanishY + p * (height - vanishY);
      const gw = topTrackW + p * (bottomTrackW - topTrackW);
      ctx.beginPath();
      ctx.moveTo(centerX - gw * 0.5, gy);
      ctx.lineTo(centerX + gw * 0.5, gy);
      ctx.stroke();
    }

    const colors = ['255, 60, 80', '0, 230, 255', '255, 215, 0', '190, 80, 255'];
    const labels = [
      { text: 'DRUM', color: colors[0], idx: 1 },
      { text: 'BASS', color: colors[1], idx: 4 },
      { text: 'VOCAL', color: colors[2], idx: 7 },
      { text: 'OTHER', color: colors[3], idx: 10 },
    ];

    ctx.font = `900 ${Math.max(10, Math.min(18, topTrackW / 18))}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    labels.forEach((lb) => {
      const lx = centerX - topTrackW * 0.5 + ((lb.idx + 0.5) / this.laneCount) * topTrackW;
      ctx.fillStyle = `rgba(${lb.color}, 0.9)`;
      ctx.fillText(lb.text, lx, vanishY - 8);
    });

    // 4) 판정선 & 페달
    const hitTrackW = topTrackW + 0.85 * (bottomTrackW - topTrackW);
    const hitStartX = centerX - hitTrackW * 0.5;
    ctx.save();
    ctx.shadowColor = 'rgb(0, 230, 255)';
    ctx.shadowBlur = 12;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(hitStartX, hitY);
    ctx.lineTo(centerX + hitTrackW * 0.5, hitY);
    ctx.stroke();
    ctx.restore();

    const hitLaneW = hitTrackW / this.laneCount;
    for (let l = 0; l < this.laneCount; l++) {
      const bx = hitStartX + (l + 0.5) * hitLaneW;
      const bw = hitLaneW * 0.78 * scaleFactor;
      const col = colors[Math.floor(l / 3)];
      ctx.fillStyle = this.laneCooldowns[l] > 0 ? `rgba(${col}, 0.92)` : `rgba(${col}, 0.25)`;
      ctx.fillRect(bx - bw / 2, hitY - 5, bw, 10);
    }

    // 5) 낙하 노트 & 타격 이펙트
    for (let i = this.notes.length - 1; i >= 0; i--) {
      const n = this.notes[i];
      n.progress += noteSpeed * (dt * 60);
      const p = n.progress;
      const cy = vanishY + p * (hitY - vanishY);
      const curW = topTrackW + p * (bottomTrackW - topTrackW);
      const curLaneW = curW / this.laneCount;
      const nx = centerX - curW * 0.5 + (n.lane + 0.5) * curLaneW;
      const nw = curLaneW * 0.82 * scaleFactor;
      const nh = (10 + p * 18) * scaleFactor;
      const col = colors[Math.floor(n.lane / 3)];

      ctx.save();
      ctx.shadowColor = `rgb(${col})`;
      ctx.shadowBlur = 10 * p;
      this._drawNoteShape(ctx, n.shapeType, nx, cy, nw, nh, `rgba(${col}, ${Math.min(1, p * 2)})`);
      ctx.restore();

      if (p >= 1.0) {
        this.hitEffects.push({ x: nx, y: hitY, r: 10, alpha: 1.0, col });
        for (let k = 0; k < 8; k++) {
          const a = Math.random() * Math.PI * 2;
          const sp = 2 + Math.random() * 6;
          this.particles.push({ x: nx, y: hitY, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 2, size: 3 + Math.random() * 4, life: 1.0, col });
        }
        this.notes.splice(i, 1);
      }
    }

    // 충격파 & 파티클
    for (let i = this.hitEffects.length - 1; i >= 0; i--) {
      const fx = this.hitEffects[i];
      fx.r += 3.2;
      fx.alpha -= 0.06;
      if (fx.alpha <= 0) {
        this.hitEffects.splice(i, 1);
        continue;
      }
      ctx.strokeStyle = `rgba(${fx.col}, ${fx.alpha})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, fx.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.life -= 0.045;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      ctx.fillStyle = `rgba(${pt.col}, ${pt.life})`;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * pt.life, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
