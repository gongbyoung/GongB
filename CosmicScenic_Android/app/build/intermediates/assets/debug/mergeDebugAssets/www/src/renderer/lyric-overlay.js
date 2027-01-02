/**
 * src/renderer/lyric-overlay.js
 * [오버레이 통합 레이어]
 * - caligraphy 폴더 통합: 세로쓰기 레이아웃, 붉은 낙관 도장(Seal), 붓털 흔들림
 * - font_visual 폴더 통합: 5대 장르별 키네틱 타이포 모션 프리셋 (캘리그라피/팝/발라드/록/서예)
 */
import { BaseRenderer } from './base-renderer.js';
import { easeOutCubic, hexToRgbString } from '../core/utils.js';
import { buildTypingSteps } from './keyboard-lyric.js';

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
        key: 'kineticPreset',
        type: 'select',
        label: '모션 프리셋 (Font Visual)',
        default: 'brush-write',
        options: [
          { value: 'brush-write', label: '캘리그라피 붓글씨 (Brush)' },
          { value: 'kinetic-pop', label: 'LED 키네틱 팝인 (Pop)' },
          { value: 'ballad-wave', label: '발라드 물결 페이드 (Wave)' },
          { value: 'rock-shake', label: '록 에너지 진동 (Rock)' },
          { value: 'vertical-seal', label: '고전 세로쓰기 + 낙관 (Seal)' },
          { value: 'keyboard-sync', label: '키보드 자모 타이핑 (Keyboard Sync)' },
        ],
      },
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

  /** caligraphy/js/engine_fluid.js의 전통 붉은 낙관 도장(Seal) 이관 */
  _drawSeal(ctx, x, y, size, label = '詩韻', alpha = 1.0) {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = alpha * 0.92;
    ctx.fillStyle = '#bb1b27';
    ctx.fillRect(x, y, size, size);
    ctx.strokeStyle = '#e2303c';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, size, size);

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `bold ${Math.round(size * 0.42)}px "Batang", serif`;
    ctx.fillText(label[0] || '詩', x + size / 2, y + size * 0.34);
    if (label[1]) {
      ctx.fillText(label[1], x + size / 2, y + size * 0.72);
    }
    ctx.restore();
  }

  render(ctx, { width, height, audio, subtitle, storeState, params, now }) {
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

    if (this.lastSubId !== subtitle.id) {
      this.lastSubId = subtitle.id;
      this.lastCharIdx = -1;
    }

    const matchedMotif = MOTIF_KEYWORDS.find((m) => m.words.some((w) => text.includes(w)));
    const sparkColor = matchedMotif ? matchedMotif.color : '#fde68a';

    const rawPreset = params.kineticPreset || 'brush-write';
    const isKeyboardMode = storeState.activeBaseMode === 'keyboard-lyric';
    const preset = rawPreset === 'keyboard-sync' || (isKeyboardMode && rawPreset === 'brush-write')
      ? 'keyboard-sync'
      : rawPreset;
    const fontSize = params.fontSize || 92;
    const fontFamily = storeState.customFontLoadedFamily || params.fontFamily || "'Nanum Brush Script', cursive";
    const color = params.textColor || '#ffffff';
    const rgb = hexToRgbString(color);

    const writeTotal = Math.min(1.6, subDur * 0.48);
    const perCharWindow = writeTotal / Math.max(1, chars.length);
    const fadeInDur = Math.min(0.35, subDur * 0.25);
    const fadeOutDur = Math.min(0.42, subDur * 0.30);
    const enterAlpha = Math.max(0, Math.min(1, elapsed / Math.max(0.08, fadeInDur)));
    const timeLeft = subtitle.end - audio.currentTime;
    const rawExit = timeLeft < fadeOutDur ? Math.max(0, timeLeft / Math.max(0.08, fadeOutDur)) : 1;
    const exitAlpha = rawExit * rawExit * (3 - 2 * rawExit);
    const lineFade = easeOutCubic(enterAlpha) * exitAlpha;

    ctx.save();
    ctx.font = `bold ${fontSize}px ${fontFamily}`;
    ctx.textBaseline = 'middle';

    // [모드 K] 키보드 자모 분해 타이핑 연동 (방안 B: FONT TTF·캘리그라피 폰트 그대로 한 타씩 조합)
    if (preset === 'keyboard-sync') {
      const kbParams = storeState.modeParams?.['keyboard-lyric'] || {};
      const typingEndRatio = kbParams.typingWindow ?? 0.72;
      const steps = this.cachedKbSubId === `${subtitle.start}_${text}`
        ? this.cachedKbSteps
        : (this.cachedKbSubId = `${subtitle.start}_${text}`, this.cachedKbSteps = buildTypingSteps(text));

      const progress = Math.min(1, Math.max(0, elapsed / (subDur * typingEndRatio)));
      let typedText = '';
      if (steps.length > 0) {
        const curIdx = Math.min(steps.length - 1, Math.floor(progress * steps.length));
        typedText = progress >= 1 ? text : steps[curIdx].displayStr;

        if (curIdx > (this.lastKbStepIdx ?? -1)) {
          this.lastKbStepIdx = curIdx;
          const tw = ctx.measureText(typedText).width;
          const baseYAuto = height * (isKeyboardMode && Math.abs((params.yPosRatio ?? 0.80) - 0.80) < 0.005 ? 0.28 : (params.yPosRatio ?? 0.80));
          this._spawnCharSparks(width * 0.5 + tw * 0.5, baseYAuto, sparkColor, 4);
        } else if (curIdx < (this.lastKbStepIdx ?? -1)) {
          this.lastKbStepIdx = curIdx;
        }
      }

      const baseY = height * (isKeyboardMode && Math.abs((params.yPosRatio ?? 0.80) - 0.80) < 0.005 ? 0.28 : (params.yPosRatio ?? 0.80));
      const cursorBlink = Math.floor(now * 2.8) % 2 === 0 ? '|' : '';
      const displayStr = `${typedText}${cursorBlink}`;

      ctx.textAlign = 'center';
      ctx.globalAlpha = lineFade;
      ctx.shadowColor = `rgba(${rgb}, 0.85)`;
      ctx.shadowBlur = 18 + audio.bass * 18;
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.78)';
      ctx.lineWidth = Math.max(3, fontSize * 0.08);
      ctx.lineJoin = 'round';
      ctx.strokeText(displayStr, width * 0.5, baseY, width * 0.9);
      ctx.fillStyle = `rgba(${rgb}, 1)`;
      ctx.fillText(displayStr, width * 0.5, baseY, width * 0.9);
      ctx.restore();
      return;
    }

    // [모드 A] 세로쓰기 서예 + 붉은 낙관 도장 (caligraphy 통합)
    if (preset === 'vertical-seal') {
      ctx.textAlign = 'center';
      const colX = width * 0.82;
      const lineH = fontSize * 1.08;
      const totalH = chars.length * lineH;
      const startY = Math.max(fontSize, (height - totalH) / 2);

      chars.forEach((ch, idx) => {
        const charStart = idx * perCharWindow * 0.7;
        const localProg = Math.max(0, Math.min(1, (elapsed - charStart) / Math.max(0.18, perCharWindow * 1.5)));
        if (localProg <= 0) return;

        const eased = easeOutCubic(localProg);
        const cy = startY + idx * lineH;
        const scale = 1.28 - 0.28 * eased;

        ctx.save();
        ctx.translate(colX, cy);
        ctx.scale(scale, scale);
        ctx.globalAlpha = eased * exitAlpha;
        ctx.shadowColor = 'rgba(0,0,0,0.9)';
        ctx.shadowBlur = 14;
        ctx.fillStyle = `rgba(${rgb}, 1)`;
        ctx.fillText(ch, 0, 0);
        ctx.restore();
      });

      // 우측 하단 붉은 낙관 도장 찍기
      const sealProg = Math.max(0, Math.min(1, (elapsed - writeTotal * 0.7) / 0.35));
      if (sealProg > 0) {
        this._drawSeal(ctx, colX - 28, Math.min(height - 90, startY + totalH + 16), 56, '詩韻', sealProg * exitAlpha);
      }
      ctx.restore();
      return;
    }

    // [모드 B] 가로쓰기 키네틱 타이포 (brush-write / kinetic-pop / ballad-wave / rock-shake)
    ctx.textAlign = 'left';
    const charWidths = chars.map((ch) => ctx.measureText(ch).width);
    const totalW = charWidths.reduce((a, b) => a + b, 0);
    let cursorX = (width - totalW) / 2;
    const baseY = height * (params.yPosRatio ?? 0.80);

    // 시네마틱 소프트 배너 (등장/퇴장 함께 부드럽게 페이드)
    ctx.save();
    ctx.globalAlpha = lineFade;
    const bannerGrad = ctx.createLinearGradient(0, baseY - fontSize * 0.9, 0, baseY + fontSize * 0.9);
    bannerGrad.addColorStop(0, 'rgba(0,0,0,0)');
    bannerGrad.addColorStop(0.5, 'rgba(0,0,0,0.42)');
    bannerGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = bannerGrad;
    ctx.fillRect(0, baseY - fontSize * 0.9, width, fontSize * 1.8);
    ctx.restore();

    chars.forEach((ch, idx) => {
      const charStart = idx * perCharWindow * 0.72;
      const localProg = Math.max(0, Math.min(1, (elapsed - charStart) / Math.max(0.18, perCharWindow * 1.6)));
      const cw = charWidths[idx];

      if (localProg > 0) {
        const eased = easeOutCubic(localProg);
        if (idx > this.lastCharIdx && localProg > 0.05 && ch.trim() !== '') {
          this.lastCharIdx = idx;
          this._spawnCharSparks(cursorX + cw / 2, baseY, sparkColor, 7);
        }

        let scale = 1.38 - 0.38 * eased;
        let offsetX = 0;
        let offsetY = (1 - eased) * 14;
        let rot = 0;

        if (preset === 'kinetic-pop') {
          // 탄성 팝인 + 비트 펌핑
          scale = (eased < 0.7 ? eased * 1.6 : 1.12 - (eased - 0.7) * 0.4) * (1 + audio.bass * 0.14);
          offsetY = 0;
        } else if (preset === 'ballad-wave') {
          // 부드러운 물결 부유
          scale = 1.0;
          offsetY = Math.sin(now * 2.6 + idx * 0.5) * 7 + (1 - eased) * 20;
        } else if (preset === 'rock-shake') {
          // 록 에너지 진동 + 회전 타격
          scale = 1 + audio.bass * 0.25;
          offsetX = (Math.random() - 0.5) * audio.bass * 16;
          offsetY = (Math.random() - 0.5) * audio.bass * 16;
          rot = (1 - eased) * 0.35;
        }

        const alpha = eased * exitAlpha;

        ctx.save();
        ctx.translate(cursorX + cw / 2 + offsetX, baseY + offsetY);
        ctx.rotate(rot);
        ctx.scale(scale, scale);
        ctx.globalAlpha = alpha;

        ctx.shadowColor = 'rgba(0, 0, 0, 0.92)';
        ctx.shadowBlur = 14 + (1 - eased) * 16;
        ctx.shadowOffsetX = 3;
        ctx.shadowOffsetY = 4;

        ctx.fillStyle = `rgba(${rgb}, 1)`;
        ctx.fillText(ch, -cw / 2, 0);

        if (audio.bass > 0.45) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = alpha * (audio.bass - 0.45) * 0.65;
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
