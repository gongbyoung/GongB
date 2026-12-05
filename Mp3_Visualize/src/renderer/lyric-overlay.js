/**
 * src/renderer/lyric-overlay.js
 * [오버레이 레이어] 뮤직비디오급 키네틱 캘리그라피 + 모티프 파티클
 * - 단순 네모 잘라내기 대신 한 글자씩(Character-by-Character) 탄성 스케일 + 블러→선명 모션
 * - 글자 등장 궤적을 따라 금빛/먹물 빛 입자가 흩어지며, 오디오 비트에 반응하는 글로우 적용
 */
import { BaseRenderer } from './base-renderer.js';
import { easeOutCubic, hexToRgbString } from '../core/utils.js';

const MOTIF_KEYWORDS = [
  { words: ['꽃', '봄', '피어'], color: '#ff6f91' },
  { words: ['별', '밤', '우주', '은하'], color: '#facc15' },
  { words: ['바다', '강', '물', '눈물', '비'], color: '#38bdf8' },
  { words: ['해', '빛', '노을', '불', '시간'], color: '#fb923c' },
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
          { value: "'Do Hyeon', sans-serif", label: '도현체 (모던 고딕)' },
          { value: "'Noto Sans KR', sans-serif", label: 'Noto Sans KR' },
        ],
      },
      { key: 'fontSize', type: 'range', label: '자막 크기 (Size)', min: 40, max: 150, step: 4, default: 92 },
      { key: 'yPosRatio', type: 'range', label: '세로 위치 (Y %)', min: 0.15, max: 0.92, step: 0.02, default: 0.80 },
      { key: 'textColor', type: 'color', label: '자막 색상', default: '#ffffff' },
    ];
  }

  init() {
    this.sparks = [];
    this.lastSubId = null;
    this.lastCharIdx = -1;
  }

  _spawnCharSparks(x, y, color, count = 8) {
    for (let i = 0; i < count; i++) {
      this.sparks.push({
        x: x + (Math.random() - 0.5) * 24,
        y: y + (Math.random() - 0.5) * 24,
        vx: (Math.random() - 0.3) * 2.2,
        vy: -0.8 - Math.random() * 2.0,
        r: 2 + Math.random() * 4.5,
        alpha: 0.95,
        color,
      });
    }
  }

  render(ctx, { width, height, audio, subtitle, storeState, params }) {
    // 스파크 파티클 업데이트 & 그리기
    if (this.sparks.length > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = this.sparks.length - 1; i >= 0; i--) {
        const s = this.sparks[i];
        s.x += s.vx;
        s.y += s.vy - audio.mid * 1.2;
        s.alpha -= 0.022;
        if (s.alpha <= 0) {
          this.sparks.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = s.alpha;
        ctx.fillStyle = s.color;
        ctx.shadowBlur = 12;
        ctx.shadowColor = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (!subtitle || !subtitle.text) return;

    const text = subtitle.text;
    const chars = Array.from(text);
    const subDur = Math.max(0.25, subtitle.end - subtitle.start);
    const elapsed = Math.max(0, audio.currentTime - subtitle.start);

    // 자막 바뀜 감지
    if (this.lastSubId !== subtitle.id) {
      this.lastSubId = subtitle.id;
      this.lastCharIdx = -1;
    }

    const matchedMotif = MOTIF_KEYWORDS.find((m) => m.words.some((w) => text.includes(w)));
    const sparkColor = matchedMotif ? matchedMotif.color : '#fde68a';

    const fontSize = params.fontSize || 92;
    const fontFamily = storeState.customFontLoadedFamily || params.fontFamily || "'Nanum Brush Script', cursive";
    const color = params.textColor || '#ffffff';
    const rgb = hexToRgbString(color);

    ctx.save();
    ctx.font = `bold ${fontSize}px ${fontFamily}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';

    // 각 글자의 너비를 측정해 중앙 정렬 시작점 계산
    const charWidths = chars.map((ch) => ctx.measureText(ch).width);
    const totalW = charWidths.reduce((a, b) => a + b, 0);
    let cursorX = (width - totalW) / 2;
    const baseY = height * (params.yPosRatio ?? 0.80);

    // 자막 뒤 시네마틱 가독성 소프트 배너
    const bannerGrad = ctx.createLinearGradient(0, baseY - fontSize * 0.9, 0, baseY + fontSize * 0.9);
    bannerGrad.addColorStop(0, 'rgba(0,0,0,0)');
    bannerGrad.addColorStop(0.5, 'rgba(0,0,0,0.42)');
    bannerGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = bannerGrad;
    ctx.fillRect(0, baseY - fontSize * 0.9, width, fontSize * 1.8);

    // 전체 등장 시간 (문장 길이의 45% 또는 최대 1.6초)
    const writeTotal = Math.min(1.6, subDur * 0.48);
    const perCharWindow = writeTotal / Math.max(1, chars.length);

    // 종료 직전 부드러운 페이드 아웃 (마지막 0.25초)
    const timeLeft = subtitle.end - audio.currentTime;
    const exitAlpha = timeLeft < 0.25 ? Math.max(0, timeLeft / 0.25) : 1;

    chars.forEach((ch, idx) => {
      const charStart = idx * perCharWindow * 0.72;
      const localProg = Math.max(0, Math.min(1, (elapsed - charStart) / Math.max(0.18, perCharWindow * 1.6)));
      const cw = charWidths[idx];

      if (localProg > 0) {
        const eased = easeOutCubic(localProg);
        // 새로 써지기 시작하는 글자 위치에서 빛 입자 방출
        if (idx > this.lastCharIdx && localProg > 0.05 && ch.trim() !== '') {
          this.lastCharIdx = idx;
          this._spawnCharSparks(cursorX + cw / 2, baseY, sparkColor, 7);
        }

        const scale = 1.38 - 0.38 * eased;
        const offsetY = (1 - eased) * 14;
        const alpha = eased * exitAlpha;

        ctx.save();
        ctx.translate(cursorX + cw / 2, baseY + offsetY);
        ctx.scale(scale, scale);
        ctx.globalAlpha = alpha;

        // 오디오 반응형 은은한 빛 번짐 + 선명한 다크 섀도우
        ctx.shadowColor = `rgba(0, 0, 0, 0.92)`;
        ctx.shadowBlur = 14 + (1 - eased) * 16;
        ctx.shadowOffsetX = 3;
        ctx.shadowOffsetY = 4;

        ctx.fillStyle = `rgba(${rgb}, 1)`;
        ctx.fillText(ch, -cw / 2, 0);

        // 비트가 강할 때 살짝 글로우 하이라이트 덧입힘
        if (audio.bass > 0.45) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = alpha * (audio.bass - 0.45) * 0.6;
          ctx.shadowColor = sparkColor;
          ctx.shadowBlur = 22;
          ctx.fillText(ch, -cw / 2, 0);
        }
        ctx.restore();
      }

      cursorX += cw;
    });

    ctx.restore();
  }
}
