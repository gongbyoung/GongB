/**
 * src/renderer/keyboard-lyric.js
 * [Keyboard Typing SRT — 시네마틱 기계식 키보드 & 실시간 자모 분해 타이핑 MV 모드]
 * - SRT 자막 진행도에 맞춰 한글 자모(초성·중성·종성) 및 영문/기호를 실제 두벌식 QWERTY 키 배열에 매핑
 * - 타이핑 순간 해당 키캡이 물리적으로 눌리고(Key Travel) 네온 파동 및 백라이트가 점등
 * - 상단 글래스 디스플레이에 조합 중인 가사, 커서 블링크, 오디오 반응형 언더글로우 제공
 */
import { BaseRenderer } from './base-renderer.js';

// 한글 자모 분해 테이블 (유니코드 0xAC00 ~ 0xD7A3)
const CHOSEONG = [
  'ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ',
  'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ',
];
const JUNGSEONG = [
  'ㅏ', 'ㅐ', 'ㅑ', 'ㅒ', 'ㅓ', 'ㅔ', 'ㅕ', 'ㅖ', 'ㅗ', ['ㅗ', 'ㅏ'],
  ['ㅗ', 'ㅐ'], ['ㅗ', 'ㅣ'], 'ㅛ', 'ㅜ', ['ㅜ', 'ㅓ'], ['ㅜ', 'ㅔ'], ['ㅜ', 'ㅣ'], 'ㅠ', 'ㅡ', ['ㅡ', 'ㅣ'], 'ㅣ',
];
const JONGSEONG = [
  '', 'ㄱ', 'ㄲ', ['ㄱ', 'ㅅ'], 'ㄴ', ['ㄴ', 'ㅈ'], ['ㄴ', 'ㅎ'], 'ㄷ', 'ㄹ', ['ㄹ', 'ㄱ'],
  ['ㄹ', 'ㅁ'], ['ㄹ', 'ㅂ'], ['ㄹ', 'ㅅ'], ['ㄹ', 'ㅌ'], ['ㄹ', 'ㅍ'], ['ㄹ', 'ㅎ'], 'ㅁ', 'ㅂ', ['ㅂ', 'ㅅ'],
  'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ',
];

// 두벌식 자모/영문 -> QWERTY 키 ID 매핑
const JAMO_TO_KEY = {
  'ㅂ': 'Q', 'ㅃ': 'Q', 'ㅈ': 'W', 'ㅉ': 'W', 'ㄷ': 'E', 'ㄸ': 'E', 'ㄱ': 'R', 'ㄲ': 'R', 'ㅅ': 'T', 'ㅆ': 'T',
  'ㅛ': 'Y', 'ㅕ': 'U', 'ㅑ': 'I', 'ㅐ': 'O', 'ㅒ': 'O', 'ㅔ': 'P', 'ㅖ': 'P',
  'ㅁ': 'A', 'ㄴ': 'S', 'ㅇ': 'D', 'ㄹ': 'F', 'ㅎ': 'G', 'ㅗ': 'H', 'ㅓ': 'J', 'ㅏ': 'K', 'ㅣ': 'L',
  'ㅋ': 'Z', 'ㅌ': 'X', 'ㅊ': 'C', 'ㅍ': 'V', 'ㅠ': 'B', 'ㅜ': 'N', 'ㅡ': 'M',
};

// 한글 문자열을 타자 시퀀스 스텝으로 분해 (KeyboardLyricRenderer & LyricOverlayRenderer 공용)
export function buildTypingSteps(text) {
  const steps = [];
  let prefix = '';

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '\n') {
      prefix += '\n';
      steps.push({ keyId: 'ENT', displayStr: prefix });
      continue;
    }
    if (ch === ' ') {
      prefix += ' ';
      steps.push({ keyId: 'SPACE', displayStr: prefix });
      continue;
    }

    const code = ch.charCodeAt(0);
    if (code >= 0xac00 && code <= 0xd7a3) {
      const offset = code - 0xac00;
      const choIdx = Math.floor(offset / (21 * 28));
      const jungIdx = Math.floor((offset % (21 * 28)) / 28);
      const jongIdx = offset % 28;

      // 1) 초성
      const choChar = CHOSEONG[choIdx];
      steps.push({ keyId: JAMO_TO_KEY[choChar] || 'SPACE', displayStr: prefix + choChar });

      // 2) 중성 (복합 모음 첫 입력 시 단모음 조합 먼저 표시)
      const BASE_JUNG_INDEX = { 'ㅗ': 8, 'ㅜ': 13, 'ㅡ': 18 };
      const jungEntry = JUNGSEONG[jungIdx];
      const jungChars = Array.isArray(jungEntry) ? jungEntry : [jungEntry];
      jungChars.forEach((jc, idx) => {
        const curJungIdx = idx < jungChars.length - 1 ? (BASE_JUNG_INDEX[jc] ?? jungIdx) : jungIdx;
        const partialChar = String.fromCharCode(0xac00 + choIdx * 21 * 28 + curJungIdx * 28);
        steps.push({ keyId: JAMO_TO_KEY[jc] || 'SPACE', displayStr: prefix + partialChar });
      });

      // 3) 종성 (겹받침 지원)
      if (jongIdx > 0) {
        const jongEntry = JONGSEONG[jongIdx];
        const jongChars = Array.isArray(jongEntry) ? jongEntry : [jongEntry];
        jongChars.forEach((jc) => {
          steps.push({ keyId: JAMO_TO_KEY[jc] || 'SPACE', displayStr: prefix + ch });
        });
      }

      prefix += ch;
    } else {
      const upper = ch.toUpperCase();
      const keyId = JAMO_TO_KEY[ch] || (/^[A-Z0-9.,/]$/.test(upper) ? upper : 'SPACE');
      prefix += ch;
      steps.push({ keyId, displayStr: prefix });
    }
  }

  return steps;
}

// 5행 컴팩트 기계식 키보드 레이아웃 (75% / 65% 스타일)
const KEYBOARD_ROWS = [
  [
    { id: 'ESC', label: 'ESC', w: 1.0 }, { id: '1', label: '1', w: 1.0 }, { id: '2', label: '2', w: 1.0 },
    { id: '3', label: '3', w: 1.0 }, { id: '4', label: '4', w: 1.0 }, { id: '5', label: '5', w: 1.0 },
    { id: '6', label: '6', w: 1.0 }, { id: '7', label: '7', w: 1.0 }, { id: '8', label: '8', w: 1.0 },
    { id: '9', label: '9', w: 1.0 }, { id: '0', label: '0', w: 1.0 }, { id: 'BS', label: '⌫', w: 2.0 },
  ],
  [
    { id: 'TAB', label: 'TAB', w: 1.45 },
    { id: 'Q', label: 'Q', sub: 'ㅂ', w: 1.0 }, { id: 'W', label: 'W', sub: 'ㅈ', w: 1.0 },
    { id: 'E', label: 'E', sub: 'ㄷ', w: 1.0 }, { id: 'R', label: 'R', sub: 'ㄱ', w: 1.0 },
    { id: 'T', label: 'T', sub: 'ㅅ', w: 1.0 }, { id: 'Y', label: 'Y', sub: 'ㅛ', w: 1.0 },
    { id: 'U', label: 'U', sub: 'ㅕ', w: 1.0 }, { id: 'I', label: 'I', sub: 'ㅑ', w: 1.0 },
    { id: 'O', label: 'O', sub: 'ㅐ', w: 1.0 }, { id: 'P', label: 'P', sub: 'ㅔ', w: 1.0 },
    { id: 'SL', label: '/', w: 1.55 },
  ],
  [
    { id: 'CAPS', label: 'CAPS', w: 1.75 },
    { id: 'A', label: 'A', sub: 'ㅁ', w: 1.0 }, { id: 'S', label: 'S', sub: 'ㄴ', w: 1.0 },
    { id: 'D', label: 'D', sub: 'ㅇ', w: 1.0 }, { id: 'F', label: 'F', sub: 'ㄹ', w: 1.0 },
    { id: 'G', label: 'G', sub: 'ㅎ', w: 1.0 }, { id: 'H', label: 'H', sub: 'ㅗ', w: 1.0 },
    { id: 'J', label: 'J', sub: 'ㅓ', w: 1.0 }, { id: 'K', label: 'K', sub: 'ㅏ', w: 1.0 },
    { id: 'L', label: 'L', sub: 'ㅣ', w: 1.0 }, { id: 'ENT', label: 'ENTER', w: 2.25 },
  ],
  [
    { id: 'LSH', label: 'SHIFT', w: 2.25 },
    { id: 'Z', label: 'Z', sub: 'ㅋ', w: 1.0 }, { id: 'X', label: 'X', sub: 'ㅌ', w: 1.0 },
    { id: 'C', label: 'C', sub: 'ㅊ', w: 1.0 }, { id: 'V', label: 'V', sub: 'ㅍ', w: 1.0 },
    { id: 'B', label: 'B', sub: 'ㅠ', w: 1.0 }, { id: 'N', label: 'N', sub: 'ㅜ', w: 1.0 },
    { id: 'M', label: 'M', sub: 'ㅡ', w: 1.0 }, { id: ',', label: ',', w: 1.0 },
    { id: '.', label: '.', w: 1.0 }, { id: 'RSH', label: 'SHIFT', w: 1.75 },
  ],
  [
    { id: 'CTRL', label: 'CTRL', w: 1.4 }, { id: 'ALT', label: 'ALT', w: 1.4 },
    { id: 'SPACE', label: 'SPACE', w: 6.4 },
    { id: 'KOR', label: '한/영', w: 1.4 }, { id: 'FN', label: 'FN', w: 2.4 },
  ],
];

const THEMES = {
  cyber: {
    bgTop: '#050814',
    bgBot: '#0b1024',
    chassis: 'rgba(14, 19, 36, 0.88)',
    chassisBorder: 'rgba(56, 189, 248, 0.35)',
    keyFill: 'rgba(24, 32, 56, 0.92)',
    keyTop: 'rgba(34, 46, 78, 0.96)',
    keyText: '#cbd5e1',
    accent: '#38bdf8',
    accent2: '#f472b6',
    textMain: '#f8fafc',
  },
  amber: {
    bgTop: '#0d0907',
    bgBot: '#1c120b',
    chassis: 'rgba(28, 20, 14, 0.90)',
    chassisBorder: 'rgba(251, 191, 36, 0.38)',
    keyFill: 'rgba(38, 28, 22, 0.92)',
    keyTop: 'rgba(52, 39, 30, 0.96)',
    keyText: '#fde68a',
    accent: '#f59e0b',
    accent2: '#fb7185',
    textMain: '#fffbeb',
  },
  snow: {
    bgTop: '#0b1120',
    bgBot: '#1e293b',
    chassis: 'rgba(241, 245, 249, 0.16)',
    chassisBorder: 'rgba(255, 255, 255, 0.38)',
    keyFill: 'rgba(226, 232, 240, 0.18)',
    keyTop: 'rgba(255, 255, 255, 0.25)',
    keyText: '#f8fafc',
    accent: '#a5f3fc',
    accent2: '#e879f9',
    textMain: '#ffffff',
  },
};

export class KeyboardLyricRenderer extends BaseRenderer {
  static meta = {
    id: 'keyboard-lyric',
    name: 'Keyboard Typing SRT',
    layer: 'base',
  };

  static getControlsSchema() {
    return [
      {
        key: 'theme',
        label: '키보드 테마 (Style)',
        type: 'select',
        options: [
          { value: 'cyber', label: '사이버 네온 (Cyber Glass)' },
          { value: 'amber', label: '빈티지 앰버 (Warm Studio)' },
          { value: 'snow', label: '프로스트 글래스 (Frosted White)' },
        ],
        default: 'cyber',
      },
      {
        key: 'showDisplay',
        label: '상단 자막창 표시 (단일 가사=숨김)',
        type: 'select',
        options: [
          { value: 'hide', label: '숨김 (Lyric + Calligraphy 연동)' },
          { value: 'show', label: '자체 터미널 창 표시' },
        ],
        default: 'hide',
      },
      { key: 'typingWindow', label: '타이핑 완료 구간 (비율)', type: 'range', min: 0.35, max: 0.95, step: 0.05, default: 0.72 },
      { key: 'kbScale', label: '키보드 크기 (Scale)', type: 'range', min: 0.65, max: 1.25, step: 0.05, default: 1.0 },
      { key: 'kbY', label: '키보드 위치 (Y %)', type: 'range', min: 0.45, max: 0.85, step: 0.02, default: 0.68 },
      { key: 'bgOpacity', label: '배경 이미지 투명도', type: 'range', min: 0.0, max: 0.85, step: 0.05, default: 0.35 },
      { key: 'audioGlow', label: '오디오 RGB 백라이트', type: 'range', min: 0.0, max: 2.0, step: 0.1, default: 1.2 },
    ];
  }

  init() {
    this.keyStates = new Map(); // keyId -> { press: 0..1, glow: 0..1 }
    this.ripples = [];          // { x, y, r, maxR, alpha, color }
    this.lastSubId = null;
    this.lastStepIndex = -1;
    this.cachedSubText = '';
    this.cachedSteps = [];      // [{ keyId, displayStr }]
    this.smoothBass = 0;
  }

  // 한글 문자열을 타자 시퀀스 스텝으로 분해 (LyricOverlayRenderer와 공용)
  _buildTypingSteps(text) {
    return buildTypingSteps(text);
  }

  _triggerKey(keyId, x, y, accentColor) {
    const st = this.keyStates.get(keyId) || { press: 0, glow: 0 };
    st.press = 1.0;
    st.glow = 1.0;
    this.keyStates.set(keyId, st);

    if (x !== undefined && y !== undefined) {
      this.ripples.push({
        x,
        y,
        r: 8,
        maxR: 110,
        alpha: 0.85,
        color: accentColor,
      });
    }
  }

  render(ctx, state) {
    const { width, height, dt, now, audio, sequence, subtitle, params } = state;
    const theme = THEMES[params.theme] || THEMES.cyber;
    const bass = audio?.bass || 0;
    const mid = audio?.mid || 0;
    this.smoothBass += (bass - this.smoothBass) * 0.2;

    // 1. 스튜디오 배경 그라데이션 + 시퀀스 이미지
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, theme.bgTop);
    bgGrad.addColorStop(1, theme.bgBot);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    const seqImg = sequence?.img || sequence?.image;
    if (seqImg && (params.bgOpacity ?? 0.35) > 0.01) {
      ctx.save();
      ctx.globalAlpha = params.bgOpacity ?? 0.35;
      this.drawImageFitted(ctx, seqImg, width, height, 'cover', 1.02 + this.smoothBass * 0.03);
      ctx.restore();

      const vignette = ctx.createRadialGradient(width * 0.5, height * 0.5, width * 0.15, width * 0.5, height * 0.5, width * 0.8);
      vignette.addColorStop(0, 'rgba(0,0,0,0.2)');
      vignette.addColorStop(1, 'rgba(0,0,0,0.82)');
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, width, height);
    }

    // 2. SRT 가사 타이핑 상태 계산 (반드시 audio.currentTime 기준!)
    const audioTime = audio?.currentTime ?? 0;
    let typedText = '';

    if (subtitle && subtitle.text) {
      const subId = `${subtitle.start}_${subtitle.text}`;
      if (this.lastSubId !== subId) {
        this.lastSubId = subId;
        this.lastStepIndex = -1;
        this.cachedSubText = subtitle.text;
        this.cachedSteps = this._buildTypingSteps(subtitle.text);
      }

      const dur = Math.max(0.25, subtitle.end - subtitle.start);
      const typingEndRatio = params.typingWindow ?? 0.72;
      const elapsed = Math.max(0, audioTime - subtitle.start);
      const progress = Math.min(1, elapsed / (dur * typingEndRatio));
      const totalSteps = this.cachedSteps.length;

      if (totalSteps > 0) {
        const curIdx = Math.min(totalSteps - 1, Math.floor(progress * totalSteps));
        typedText = progress >= 1 ? subtitle.text : this.cachedSteps[curIdx].displayStr;

        if (curIdx > this.lastStepIndex) {
          this._pendingTriggerKeys = this._pendingTriggerKeys || [];
          // 탐색(Seek) 등으로 한 번에 3스텝 이상 점프한 경우는 마지막 키만 눌러 한꺼번에 눌리는 현상 방지
          const jumpCount = curIdx - this.lastStepIndex;
          if (jumpCount > 2) {
            this._pendingTriggerKeys.push(this.cachedSteps[curIdx].keyId);
          } else {
            for (let s = Math.max(0, this.lastStepIndex + 1); s <= curIdx; s++) {
              this._pendingTriggerKeys.push(this.cachedSteps[s].keyId);
            }
          }
          this.lastStepIndex = curIdx;
        } else if (curIdx < this.lastStepIndex) {
          // 사용자가 뒤로 되감기(Seek Back)한 경우 인덱스 동기화
          this.lastStepIndex = curIdx;
        }
      }
    } else {
      this.lastSubId = null;
      this.lastStepIndex = -1;
    }

    // 3. 키보드 기하학 좌표 계산 (16:9 / 9:16 자동 반응형)
    const scale = params.kbScale ?? 1.0;
    const isPortrait = height > width;
    const maxKbW = Math.min(width * (isPortrait ? 0.92 : 0.76), 1320) * scale;
    const unitW = maxKbW / 13.4; // 한 행 총 13유닛 + 간격
    const gap = unitW * 0.11;
    const keyH = unitW * 0.86;
    const rowCount = KEYBOARD_ROWS.length;
    const padX = unitW * 0.42;
    const padY = unitW * 0.40;
    const kbW = maxKbW + padX * 2;
    const kbH = rowCount * keyH + (rowCount - 1) * gap + padY * 2;

    const kbX = (width - kbW) * 0.5;
    const kbY = height * (params.kbY ?? 0.68) - kbH * 0.5;

    // 4. 키보드 하단 오디오 RGB 언더글로우
    const audioGlowAmt = (params.audioGlow ?? 1.2) * (0.25 + this.smoothBass * 0.85 + mid * 0.4);
    ctx.save();
    const underGlow = ctx.createRadialGradient(
      width * 0.5, kbY + kbH * 0.55, kbW * 0.08,
      width * 0.5, kbY + kbH * 0.55, kbW * 0.68
    );
    underGlow.addColorStop(0, this._withAlpha(theme.accent, Math.min(0.42, 0.16 * audioGlowAmt)));
    underGlow.addColorStop(0.55, this._withAlpha(theme.accent2, Math.min(0.24, 0.09 * audioGlowAmt)));
    underGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = underGlow;
    ctx.fillRect(kbX - kbW * 0.25, kbY - kbH * 0.35, kbW * 1.5, kbH * 1.7);
    ctx.restore();

    // 5. 상단 글래스 타이핑 디스플레이 (방안 B: showDisplay === 'show'일 때만 표시, 기본은 Lyric + Calligraphy 단일 출력)
    if (params.showDisplay === 'show') {
      const dispW = Math.min(kbW * 0.92, width * 0.9);
      const dispH = Math.max(96, unitW * 1.65);
      const dispX = (width - dispW) * 0.5;
      const dispY = Math.max(48, kbY - dispH - Math.max(24, height * 0.045));

      ctx.save();
      ctx.fillStyle = theme.chassis;
      ctx.strokeStyle = theme.chassisBorder;
      ctx.lineWidth = 1.5;
      this._roundRect(ctx, dispX, dispY, dispW, dispH, 16);
      ctx.fill();
      ctx.stroke();

      // 디스플레이 상단 미니 상태바 (터미널 감성 점 3개 + 오디오 레벨 바)
      const dotY = dispY + 18;
      ['#f43f5e', '#f59e0b', '#10b981'].forEach((c, idx) => {
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.arc(dispX + 20 + idx * 14, dotY, 4, 0, Math.PI * 2);
        ctx.fill();
      });

      // 타이핑 텍스트 + 블링크 커서
      const fontSize = Math.round(Math.min(isPortrait ? 34 : 46, dispH * 0.36));
      ctx.font = `700 ${fontSize}px "Noto Sans KR", "Malgun Gothic", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const cursorBlink = Math.floor(now * 2.6) % 2 === 0 ? '|' : ' ';
      const showText = typedText ? `${typedText}${cursorBlink}` : (subtitle ? '' : '♪ ...');

      ctx.shadowColor = theme.accent;
      ctx.shadowBlur = 12 + this.smoothBass * 18;
      ctx.fillStyle = theme.textMain;
      ctx.fillText(showText, width * 0.5, dispY + dispH * 0.56, dispW - 48);
      ctx.restore();
    }

    // 6. 키보드 하우징(프레임) 그리기
    ctx.save();
    ctx.fillStyle = theme.chassis;
    ctx.strokeStyle = theme.chassisBorder;
    ctx.lineWidth = 2;
    this._roundRect(ctx, kbX, kbY, kbW, kbH, 18);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 7. 키 상태 감쇠 및 위치별 키캡 렌더링
    for (const [k, st] of this.keyStates.entries()) {
      st.press = Math.max(0, st.press - dt * 7.5);
      st.glow = Math.max(0, st.glow - dt * 2.6);
      if (st.press <= 0.001 && st.glow <= 0.001) {
        this.keyStates.delete(k);
      }
    }

    const keyPositions = new Map();
    let curY = kbY + padY;

    for (let r = 0; r < KEYBOARD_ROWS.length; r++) {
      const row = KEYBOARD_ROWS[r];
      const totalUnits = row.reduce((acc, k) => acc + k.w, 0);
      const totalGaps = (row.length - 1) * gap;
      const rowInnerW = kbW - padX * 2;
      const unitScale = (rowInnerW - totalGaps) / totalUnits;
      let curX = kbX + padX;

      for (let c = 0; c < row.length; c++) {
        const keyDef = row[c];
        const kw = keyDef.w * unitScale;
        const kh = keyH;
        const cx = curX + kw * 0.5;
        const cy = curY + kh * 0.5;
        keyPositions.set(keyDef.id, { x: cx, y: cy });

        // 대기 중이던 트리거 처리
        if (this._pendingTriggerKeys && this._pendingTriggerKeys.includes(keyDef.id)) {
          this._triggerKey(keyDef.id, cx, cy, theme.accent);
        }

        const st = this.keyStates.get(keyDef.id);
        const press = st ? st.press : 0;
        const glow = st ? st.glow : 0;
        const pressOffset = press * Math.max(3, kh * 0.1);

        // 키캡 그림자/측면(3D 두께)
        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
        this._roundRect(ctx, curX, curY + 4, kw, kh, 7);
        ctx.fill();

        // 키캡 본체
        const ky = curY + pressOffset;
        ctx.fillStyle = glow > 0.05
          ? this._mixHexOrCss(theme.keyFill, theme.accent, glow * 0.55)
          : theme.keyFill;
        this._roundRect(ctx, curX, ky, kw, kh - 2, 7);
        ctx.fill();

        // 키캡 상단 면
        ctx.fillStyle = glow > 0.05
          ? this._mixHexOrCss(theme.keyTop, theme.accent2, glow * 0.38)
          : theme.keyTop;
        this._roundRect(ctx, curX + 3, ky + 2, kw - 6, kh - 9, 5);
        ctx.fill();

        // 눌림 테두리 발광
        if (glow > 0.05 || this.smoothBass > 0.35) {
          ctx.strokeStyle = this._withAlpha(theme.accent, Math.min(0.95, glow * 0.9 + this.smoothBass * 0.18));
          ctx.lineWidth = glow > 0.1 ? 2.0 : 1.0;
          this._roundRect(ctx, curX, ky, kw, kh - 2, 7);
          ctx.stroke();
        }

        // 영문/기능 각인
        const mainFont = Math.max(10, Math.round(kh * (keyDef.label.length > 2 ? 0.22 : 0.3)));
        ctx.font = `700 ${mainFont}px "Inter", sans-serif`;
        ctx.fillStyle = glow > 0.15 ? '#ffffff' : theme.keyText;
        ctx.textAlign = keyDef.sub ? 'left' : 'center';
        ctx.textBaseline = keyDef.sub ? 'top' : 'middle';
        if (keyDef.sub) {
          ctx.fillText(keyDef.label, curX + 7, ky + 6);
          ctx.font = `600 ${Math.max(9, Math.round(kh * 0.24))}px "Noto Sans KR", sans-serif`;
          ctx.fillStyle = glow > 0.15 ? '#ffffff' : this._withAlpha(theme.accent, 0.85);
          ctx.textAlign = 'right';
          ctx.textBaseline = 'bottom';
          ctx.fillText(keyDef.sub, curX + kw - 7, ky + kh - 8);
        } else {
          ctx.fillText(keyDef.label, curX + kw * 0.5, ky + (kh - 4) * 0.5);
        }
        ctx.restore();

        curX += kw + gap;
      }
      curY += keyH + gap;
    }
    this._pendingTriggerKeys = [];

    // 8. 키 입력 파동 (Shockwave Ripples) 렌더링
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const rp = this.ripples[i];
      rp.r += dt * 240;
      rp.alpha -= dt * 2.1;
      if (rp.alpha <= 0) {
        this.ripples.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.strokeStyle = this._withAlpha(rp.color, rp.alpha);
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  _roundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  _withAlpha(hex, alpha) {
    if (!hex.startsWith('#')) return hex;
    const n = parseInt(hex.slice(1), 16);
    const r = (n >> 16) & 255;
    const g = (n >> 8) & 255;
    const b = n & 255;
    return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
  }

  _mixHexOrCss(baseCss, accentHex, t) {
    if (!accentHex.startsWith('#')) return baseCss;
    const n = parseInt(accentHex.slice(1), 16);
    const r = (n >> 16) & 255;
    const g = (n >> 8) & 255;
    const b = n & 255;
    return `rgba(${r}, ${g}, ${b}, ${Math.min(0.85, 0.25 + t).toFixed(2)})`;
  }

  destroy() {
    this.keyStates.clear();
    this.ripples = [];
  }
}
