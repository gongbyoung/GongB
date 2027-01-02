/**
 * src/renderer/meteor-shower.js
 * [Ink Meteor Shower — 산맥 없는 순수 밤하늘 수묵/네온 유성우]
 * - 요청사항 반영: 산맥·나무 실루엣을 완전히 제거하고, 순수 별밤/시퀀스 이미지 위로
 *   오디오 비트·고음에 반응하는 유성우와 붓결 꼬리(Ink/Glow Tail)만 떨어지도록 구성
 */
import { BaseRenderer } from './base-renderer.js';

const THEMES = {
  inkNight: {
    top: '#040814',
    bot: '#0d1b2a',
    meteorHead: '#fffbeb',
    meteorTail: '#7dd3fc',
    inkMist: 'rgba(148, 163, 184, 0.22)',
  },
  violetCosmos: {
    top: '#090314',
    bot: '#1e0b36',
    meteorHead: '#ffffff',
    meteorTail: '#f472b6',
    inkMist: 'rgba(192, 132, 252, 0.24)',
  },
  goldenShower: {
    top: '#05070e',
    bot: '#171526',
    meteorHead: '#fff7ed',
    meteorTail: '#fbbf24',
    inkMist: 'rgba(251, 146, 60, 0.22)',
  },
};

export class MeteorShowerRenderer extends BaseRenderer {
  static meta = {
    id: 'meteor-shower',
    name: 'Ink Meteor Shower',
    layer: 'base',
  };

  static getControlsSchema() {
    return [
      {
        key: 'theme',
        type: 'select',
        label: '밤하늘 테마 (Sky)',
        default: 'inkNight',
        options: [
          { value: 'inkNight', label: '수묵 청야 (Ink Night)' },
          { value: 'violetCosmos', label: '몽환 보라 (Violet Cosmos)' },
          { value: 'goldenShower', label: '황금 별똥별 (Golden Shower)' },
        ],
      },
      { key: 'meteorRate', type: 'range', label: '유성우 빈도 (Rate)', min: 0.3, max: 3.0, step: 0.1, default: 1.2 },
      { key: 'tailLength', type: 'range', label: '꼬리 길이 (Tail)', min: 0.5, max: 2.2, step: 0.1, default: 1.1 },
      { key: 'angleDeg', type: 'range', label: '낙하 각도 (Angle °)', min: 20, max: 75, step: 5, default: 38 },
      { key: 'bgOpacity', type: 'range', label: '배경 이미지 투명도', min: 0.0, max: 0.9, step: 0.05, default: 0.45 },
    ];
  }

  init() {
    this.stars = [];
    this.meteors = [];
    this.sparks = [];
    this.lastW = 0;
    this.lastH = 0;
    this.spawnTimer = 0;
  }

  _initStars(width, height) {
    this.stars = [];
    const count = 180;
    for (let i = 0; i < count; i++) {
      this.stars.push({
        x: Math.random() * width,
        y: Math.random() * height,
        r: 0.6 + Math.random() * 2.0,
        phase: Math.random() * Math.PI * 2,
        speed: 1.0 + Math.random() * 2.5,
      });
    }
    this.lastW = width;
    this.lastH = height;
  }

  _spawnMeteor(width, height, angleRad, audioBoost, isBig = false) {
    const speed = (isBig ? 950 : 620) + Math.random() * 520 + audioBoost * 420;
    const vx = Math.cos(angleRad) * speed;
    const vy = Math.sin(angleRad) * speed;
    // 화면 상단 및 좌측 밖에서 자연스럽게 진입
    const fromTop = Math.random() < 0.72;
    const x = fromTop ? (Math.random() * width * 1.1 - width * 0.2) : -80;
    const y = fromTop ? -60 : Math.random() * height * 0.55;

    this.meteors.push({
      x,
      y,
      vx,
      vy,
      len: (isBig ? 240 : 120) + Math.random() * 140 + audioBoost * 90,
      width: isBig ? 3.8 : 1.6 + Math.random() * 1.6,
      alpha: 0.85 + Math.random() * 0.15,
      life: 0,
      maxLife: 2.2,
      inkSpread: isBig ? 1.5 : 0.8 + Math.random() * 0.5,
    });
  }

  render(ctx, { width, height, dt, now, audio, sequence, params }) {
    if (this.lastW !== width || this.lastH !== height) {
      this._initStars(width, height);
    }

    const theme = THEMES[params.theme] || THEMES.inkNight;
    const bass = audio?.bass || 0;
    const high = audio?.high || 0;
    const isBeat = audio?.isBeat || false;

    // 1. 순수 밤하늘 그라데이션 (산맥/나무 없음)
    const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
    skyGrad.addColorStop(0, theme.top);
    skyGrad.addColorStop(1, theme.bot);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, height);

    const seqImg = sequence?.img || sequence?.image;
    if (seqImg && (params.bgOpacity ?? 0.45) > 0.01) {
      ctx.save();
      ctx.globalAlpha = params.bgOpacity ?? 0.45;
      this.drawImageFitted(ctx, seqImg, width, height, 'cover', 1.03 + bass * 0.02);
      ctx.restore();

      const darkMask = ctx.createLinearGradient(0, 0, 0, height);
      darkMask.addColorStop(0, 'rgba(3, 6, 16, 0.55)');
      darkMask.addColorStop(1, 'rgba(3, 6, 16, 0.35)');
      ctx.fillStyle = darkMask;
      ctx.fillRect(0, 0, width, height);
    }

    // 은은한 대각선 은하수 성운 띠 (공간 깊이감)
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const mw = ctx.createLinearGradient(0, height * 0.1, width, height * 0.85);
    mw.addColorStop(0, 'rgba(0,0,0,0)');
    mw.addColorStop(0.5, theme.inkMist);
    mw.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = mw;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();

    // 2. 오디오 고음 반응 반짝이는 별빛
    ctx.save();
    for (let i = 0; i < this.stars.length; i++) {
      const s = this.stars[i];
      const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(now * s.speed + s.phase));
      ctx.globalAlpha = Math.min(1, tw * (0.65 + high * 0.6));
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r * (1 + high * 0.35), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 3. 유성우 생성 (기본 유량 + 비트/고음 트리거)
    const angleRad = ((params.angleDeg ?? 38) * Math.PI) / 180;
    const rate = params.meteorRate ?? 1.2;
    this.spawnTimer += dt * rate * (1.2 + bass * 2.5 + high * 1.8);

    if (this.spawnTimer >= 0.22) {
      this.spawnTimer = 0;
      this._spawnMeteor(width, height, angleRad, bass + high, false);
    }
    if (isBeat && Math.random() < 0.7) {
      this._spawnMeteor(width, height, angleRad, bass, true);
      if (Math.random() < 0.5) {
        this._spawnMeteor(width, height, angleRad + (Math.random() - 0.5) * 0.08, high, false);
      }
    }

    // 4. 유성우 & 수묵 꼬리 번짐 렌더링
    const tailScale = params.tailLength ?? 1.1;
    ctx.save();
    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.life += dt;

      if (m.x > width + 300 || m.y > height + 300 || m.life > m.maxLife) {
        this.meteors.splice(i, 1);
        continue;
      }

      const speedMag = Math.hypot(m.vx, m.vy) || 1;
      const dx = (m.vx / speedMag) * m.len * tailScale;
      const dy = (m.vy / speedMag) * m.len * tailScale;
      const tx = m.x - dx;
      const ty = m.y - dy;

      // 수묵 번짐 외곽 꼬리
      const inkGrad = ctx.createLinearGradient(m.x, m.y, tx, ty);
      inkGrad.addColorStop(0, theme.inkMist);
      inkGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.strokeStyle = inkGrad;
      ctx.lineWidth = m.width * 5.2 * m.inkSpread;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(m.x, m.y);
      ctx.lineTo(tx, ty);
      ctx.stroke();

      // 선명한 빛 꼬리
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const tailGrad = ctx.createLinearGradient(m.x, m.y, tx, ty);
      tailGrad.addColorStop(0, m.alpha > 0.9 ? theme.meteorHead : theme.meteorTail);
      tailGrad.addColorStop(0.25, theme.meteorTail);
      tailGrad.addColorStop(1, 'rgba(0,0,0,0)');

      ctx.strokeStyle = tailGrad;
      ctx.lineWidth = m.width;
      ctx.beginPath();
      ctx.moveTo(m.x, m.y);
      ctx.lineTo(tx, ty);
      ctx.stroke();

      // 유성 머리 빛망울
      ctx.shadowColor = theme.meteorTail;
      ctx.shadowBlur = 16 + bass * 14;
      ctx.fillStyle = theme.meteorHead;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.width * 1.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 미세 별가루 파티클 드롭
      if (Math.random() < 0.45) {
        this.sparks.push({
          x: m.x - dx * 0.15 + (Math.random() - 0.5) * 8,
          y: m.y - dy * 0.15 + (Math.random() - 0.5) * 8,
          vx: (Math.random() - 0.5) * 28,
          vy: (Math.random() - 0.5) * 28,
          r: 0.8 + Math.random() * 1.6,
          alpha: 0.85,
        });
      }
    }
    ctx.restore();

    // 5. 잔상 별가루 감쇠
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.alpha -= dt * 1.6;
      if (sp.alpha <= 0) {
        this.sparks.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = sp.alpha;
      ctx.fillStyle = theme.meteorTail;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  destroy() {
    this.meteors = [];
    this.sparks = [];
  }
}
