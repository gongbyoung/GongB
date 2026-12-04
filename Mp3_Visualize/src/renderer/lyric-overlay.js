/**
 * src/renderer/lyric-overlay.js
 * [오버레이 레이어] 캘리그라피 붓글씨 자막 + 가사 단어 모티프 이펙트
 * - 어떤 베이스 모드 위에서도 함께 켜서 자막을 합성할 수 있음
 */
import { BaseRenderer } from './base-renderer.js';
import { easeOutCubic } from '../core/utils.js';

const MOTIF_KEYWORDS = [
  { words: ['꽃', '봄', '피어'], color: '#ff6f91' },
  { words: ['별', '밤', '우주', '은하'], color: '#facc15' },
  { words: ['바다', '강', '물', '눈물', '비'], color: '#38bdf8' },
  { words: ['해', '빛', '노을', '불'], color: '#fb923c' },
  { words: ['구름', '하늘', '바람'], color: '#e2e8f0' },
];

export class LyricOverlayRenderer extends BaseRenderer {
  static meta = {
    id: 'lyric-overlay',
    name: 'Lyric + Calligraphy',
    layer: 'overlay',
  };

  static getControlsSchema() {
    return [
      {
        key: 'fontFamily',
        type: 'select',
        label: '자막 폰트 (Font)',
        default: "'Nanum Brush Script', cursive",
        options: [
          { value: "'Nanum Brush Script', cursive", label: '나눔 붓글씨 (캘리그라피)' },
          { value: "'East Sea Dokdo', cursive", label: '동해 독도체 (거친 붓)' },
          { value: "'Black Han Sans', sans-serif", label: 'Black Han Sans (타이포)' },
          { value: "'Do Hyeon', sans-serif", label: '도현체 (깔끔한 고딕)' },
          { value: "'Noto Sans KR', sans-serif", label: 'Noto Sans KR' },
        ],
      },
      { key: 'fontSize', type: 'range', label: '자막 크기 (Size)', min: 36, max: 140, step: 4, default: 84 },
      { key: 'yPosRatio', type: 'range', label: '세로 위치 (Y %)', min: 0.15, max: 0.92, step: 0.02, default: 0.82 },
      { key: 'textColor', type: 'color', label: '자막 색상', default: '#ffffff' },
    ];
  }

  init() {
    this.motifParticles = [];
    this.lastSubId = null;
  }

  _spawnMotifParticles(color, width, height) {
    this.motifParticles = Array.from({ length: 22 }, () => ({
      x: width * (0.2 + Math.random() * 0.6),
      y: height * (0.55 + Math.random() * 0.3),
      vx: (Math.random() - 0.5) * 1.2,
      vy: -0.6 - Math.random() * 1.4,
      r: 3 + Math.random() * 6,
      alpha: 0.8,
      color,
    }));
  }

  render(ctx, { width, height, audio, subtitle, storeState, params }) {
    if (!subtitle || !subtitle.text) return;

    // 자막이 바뀔 때 가사 단어 모티프 감지 -> 감성 파티클 방출
    if (this.lastSubId !== subtitle.id) {
      this.lastSubId = subtitle.id;
      const matched = MOTIF_KEYWORDS.find((m) => m.words.some((w) => subtitle.text.includes(w)));
      if (matched) {
        this._spawnMotifParticles(matched.color, width, height);
      } else {
        this.motifParticles = [];
      }
    }

    // 모티프 파티클 업데이트 & 그리기
    if (this.motifParticles.length > 0) {
      ctx.save();
      this.motifParticles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy - audio.mid * 1.5;
        p.alpha = Math.max(0, p.alpha - 0.008);
        if (p.alpha <= 0) return;
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.shadowBlur = 14;
        ctx.shadowColor = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (1 + audio.bass * 0.6), 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    }

    // 캘리그라피 붓글씨 스트로크 진행률 계산 (초반 45% 시간 동안 써지고 이후 멈춤 유지)
    const subDur = Math.max(0.2, subtitle.end - subtitle.start);
    const writeDur = Math.min(1.6, subDur * 0.48);
    const elapsed = Math.max(0, audio.currentTime - subtitle.start);
    const rawProg = Math.min(1, elapsed / writeDur);
    const prog = easeOutCubic(rawProg);

    const fontSize = params.fontSize || 84;
    const fontFamily = storeState.customFontLoadedFamily || params.fontFamily || "'Nanum Brush Script', cursive";
    const color = params.textColor || '#ffffff';
    const x = width / 2;
    const y = height * (params.yPosRatio ?? 0.82);

    ctx.save();
    ctx.font = `bold ${fontSize}px ${fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const textWidth = ctx.measureText(subtitle.text).width;
    const startX = x - textWidth / 2;

    // 가독성을 위한 은은한 그림자 & 외곽선
    ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetX = 3;
    ctx.shadowOffsetY = 4;

    if (prog >= 0.995) {
      ctx.fillStyle = color;
      ctx.fillText(subtitle.text, x, y);
    } else {
      ctx.save();
      const clipW = (textWidth + 80) * prog;
      const maskX = startX - 40;
      ctx.beginPath();
      ctx.rect(maskX, y - fontSize, clipW, fontSize * 2);
      ctx.clip();

      ctx.fillStyle = color;
      ctx.fillText(subtitle.text, x, y);

      // 붓끝 먹물 광채 포인트
      if (prog > 0.04) {
        const headX = maskX + clipW - 10;
        const headY = y + Math.sin(prog * Math.PI * 6) * 8;
        ctx.fillStyle = color;
        ctx.shadowBlur = 20;
        ctx.shadowColor = color;
        ctx.beginPath();
        ctx.arc(headX, headY, 8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.restore();
  }
}
