/**
 * [모듈 2] js/lyricsAnalyzer.js
 * 역할: SRT/LRC/순수 글 파싱, 초성·중성·종성 분해 및 현재 재생 중인 자막/음절의 실제 자음·모음 시퀀스 제공
 */
window.MandalaApp = window.MandalaApp || {};

class LyricsAnalyzer {
  constructor() {
    this.scenes = [];
    this.inputMode = 'auto';
    this.detectedFormat = 'srt';

    this.CHOSEONG = ['ㄱ','ㄲ','ㄴ','ㄷ','ㄸ','ㄹ','ㅁ','ㅂ','ㅃ','ㅅ','ㅆ','ㅇ','ㅈ','ㅉ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
    this.JUNGSEONG = ['ㅏ','ㅐ','ㅑ','ㅒ','ㅓ','ㅔ','ㅕ','ㅖ','ㅗ','ㅘ','ㅙ','ㅚ','ㅛ','ㅜ','ㅝ','ㅞ','ㅟ','ㅠ','ㅡ','ㅢ','ㅣ'];
    this.JONGSEONG = ['','ㄱ','ㄲ','ㄳ','ㄴ','ㄵ','ㄶ','ㄷ','ㄹ','ㄺ','ㄻ','ㄼ','ㄽ','ㄾ','ㄿ','ㅀ','ㅁ','ㅂ','ㅄ','ㅅ','ㅆ','ㅇ','ㅈ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];

    // 겹받침/쌍자음을 기본 조형 자음으로 매핑
    this.BASE_CONSONANT_MAP = {
      'ㄲ': 'ㄱ', 'ㄳ': 'ㄱ',
      'ㄵ': 'ㄴ', 'ㄶ': 'ㄴ',
      'ㄸ': 'ㄷ',
      'ㄺ': 'ㄹ', 'ㄻ': 'ㄹ', 'ㄼ': 'ㄹ', 'ㄽ': 'ㄹ', 'ㄾ': 'ㄹ', 'ㄿ': 'ㄹ', 'ㅀ': 'ㄹ',
      'ㅃ': 'ㅂ', 'ㅄ': 'ㅂ',
      'ㅆ': 'ㅅ',
      'ㅉ': 'ㅈ'
    };

    this.VERTICAL_VOWELS = new Set(['ㅣ', 'ㅏ', 'ㅓ', 'ㅑ', 'ㅕ']);
    this.HORIZONTAL_VOWELS = new Set(['ㅡ', 'ㅗ', 'ㅜ', 'ㅛ', 'ㅠ']);

    this.RIGHT_ANGLE_CONSONANTS = new Set(['ㄱ', 'ㄲ', 'ㄷ', 'ㄸ', 'ㅌ', 'ㅋ', 'ㅂ', 'ㅃ', 'ㅍ']);
    this.CIRCLE_CONSONANTS = new Set(['ㅇ', 'ㅎ']);
  }

  normalizeConsonant(c) {
    if (!c) return '';
    return this.BASE_CONSONANT_MAP[c] || c;
  }

  decomposeHangulChar(ch) {
    const code = ch.charCodeAt(0) - 0xAC00;
    if (code < 0 || code > 11171) {
      return { char: ch, isHangul: false, cho: '', jung: '', jong: '', jamoList: [] };
    }
    const choIdx = Math.floor(code / 588);
    const jungIdx = Math.floor((code % 588) / 28);
    const jongIdx = code % 28;

    const cho = this.CHOSEONG[choIdx];
    const jung = this.JUNGSEONG[jungIdx];
    const jong = this.JONGSEONG[jongIdx];

    const jamoList = [this.normalizeConsonant(cho), jung];
    if (jong) jamoList.push(this.normalizeConsonant(jong));

    return {
      char: ch,
      isHangul: true,
      cho: this.normalizeConsonant(cho),
      jung,
      jong: this.normalizeConsonant(jong),
      jamoList
    };
  }

  analyzeJamoProfile(text) {
    const consonantCount = {};
    const vowelCount = {};
    const orderedConsonants = [];
    const orderedAllJamo = [];

    let vertScore = 0, horizScore = 0, diagScore = 0;
    let rightAngleScore = 0, circleScore = 0, flowScore = 0;
    let batchimCount = 0;

    const syllables = [];

    for (const ch of text) {
      const info = this.decomposeHangulChar(ch);
      syllables.push(info);
      if (!info.isHangul) continue;

      orderedConsonants.push(info.cho);
      orderedAllJamo.push(info.cho, info.jung);

      consonantCount[info.cho] = (consonantCount[info.cho] || 0) + 1;
      vowelCount[info.jung] = (vowelCount[info.jung] || 0) + 1;

      if (info.jong) {
        batchimCount++;
        orderedConsonants.push(info.jong);
        orderedAllJamo.push(info.jong);
        consonantCount[info.jong] = (consonantCount[info.jong] || 0) + 1;
      }

      if (this.VERTICAL_VOWELS.has(info.jung)) vertScore++;
      else if (this.HORIZONTAL_VOWELS.has(info.jung)) horizScore++;
      else diagScore++;

      if (this.RIGHT_ANGLE_CONSONANTS.has(info.cho)) rightAngleScore++;
      else if (this.CIRCLE_CONSONANTS.has(info.cho)) circleScore++;
      else flowScore++;
    }

    const dominantConsonants = Object.entries(consonantCount)
      .sort((a, b) => b[1] - a[1])
      .map(e => e[0]);

    const dominantVowels = Object.entries(vowelCount)
      .sort((a, b) => b[1] - a[1])
      .map(e => e[0]);

    let axisDirection = 'horizontal_calm';
    let axisLabel = '수평 확장축 (ㅡ/ㅗ/ㅜ)';
    if (vertScore > horizScore && vertScore >= diagScore) {
      axisDirection = 'vertical_drop';
      axisLabel = '수직 낙하축 (ㅣ/ㅏ/ㅓ)';
    } else if (diagScore > vertScore && diagScore > horizScore) {
      axisDirection = 'diagonal_prism';
      axisLabel = '교차·사선축 (이중모음)';
    }

    let strokeGeometry = 'flow_cross';
    let strokeLabel = '흐름·교차획 (ㄴ/ㄹ/ㅅ/ㅈ)';
    if (circleScore >= rightAngleScore && circleScore >= flowScore) {
      strokeGeometry = 'circle_embrace';
      strokeLabel = '원형·포용획 (ㅇ/ㅎ)';
    } else if (rightAngleScore > circleScore && rightAngleScore >= flowScore) {
      strokeGeometry = 'right_angle_cut';
      strokeLabel = '직각·분할획 (ㄱ/ㄷ/ㅂ/ㅍ)';
    }

    return {
      syllables,
      orderedConsonants,
      orderedAllJamo,
      dominantConsonants,
      dominantVowels,
      axisDirection,
      axisLabel,
      strokeGeometry,
      strokeLabel,
      densityRatio: syllables.length ? batchimCount / syllables.length : 0
    };
  }

  _parseSrtTimeToSeconds(timeStr) {
    const match = timeStr.trim().match(/^(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})$/);
    if (!match) return 0;
    const h = parseInt(match[1], 10);
    const m = parseInt(match[2], 10);
    const s = parseInt(match[3], 10);
    const ms = parseInt(match[4].padEnd(3, '0'), 10) / 1000;
    return h * 3600 + m * 60 + s + ms;
  }

  _parseSrtBlocks(rawText) {
    const normalized = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
    const blocks = normalized.split(/\n\s*\n+/);
    const entries = [];
    const timeRangeRegex = /^(\d{1,2}:\d{2}:\d{2}[,.]\d{1,3})\s*-->\s*(\d{1,2}:\d{2}:\d{2}[,.]\d{1,3})/;

    for (const block of blocks) {
      const lines = block.split('\n').map(l => l.trim()).filter(Boolean);
      if (lines.length < 2) continue;

      let timeLineIdx = -1;
      let startTime = 0;
      let endTime = 0;

      for (let i = 0; i < lines.length; i++) {
        const m = lines[i].match(timeRangeRegex);
        if (m) {
          timeLineIdx = i;
          startTime = this._parseSrtTimeToSeconds(m[1]);
          endTime = this._parseSrtTimeToSeconds(m[2]);
          break;
        }
      }

      if (timeLineIdx !== -1) {
        const textLines = lines.slice(timeLineIdx + 1).map(l => l.replace(/<[^>]+>/g, '').trim()).filter(Boolean);
        const text = textLines.join(' ');
        if (text) {
          entries.push({ startTime, endTime: Math.max(startTime + 0.5, endTime), text });
        }
      }
    }

    return entries;
  }

  parseLyricsToScenes(rawText, totalDuration = 30) {
    this.scenes = [];
    if (!rawText || !rawText.trim()) return [];

    const srtArrowPattern = /\d{1,2}:\d{2}:\d{2}[,.]\d{1,3}\s*-->\s*\d{1,2}:\d{2}:\d{2}[,.]\d{1,3}/;
    const lrcRegex = /^\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.*)$/;
    const lines = rawText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);

    let effectiveFormat = this.inputMode;
    if (effectiveFormat === 'auto') {
      if (srtArrowPattern.test(rawText)) effectiveFormat = 'srt';
      else if (lines.some(l => lrcRegex.test(l))) effectiveFormat = 'lrc';
      else effectiveFormat = 'plain';
    }
    this.detectedFormat = effectiveFormat;

    let rawEntries = [];

    if (effectiveFormat === 'srt') {
      rawEntries = this._parseSrtBlocks(rawText);
    } else if (effectiveFormat === 'lrc') {
      const temp = [];
      lines.forEach(line => {
        const match = line.match(lrcRegex);
        if (match) {
          const min = parseInt(match[1], 10);
          const sec = parseInt(match[2], 10);
          const ms = match[3] ? parseInt(match[3].padEnd(3, '0'), 10) / 1000 : 0;
          const startTime = min * 60 + sec + ms;
          const text = match[4].trim();
          if (text) temp.push({ startTime, text });
        }
      });
      temp.sort((a, b) => a.startTime - b.startTime);
      rawEntries = temp.map((item, idx) => ({
        startTime: item.startTime,
        endTime: temp[idx + 1] ? temp[idx + 1].startTime : Math.max(item.startTime + 4.5, totalDuration),
        text: item.text
      }));
    } else {
      const dur = totalDuration > 0 ? totalDuration : lines.length * 4;
      const interval = dur / lines.length;
      rawEntries = lines.map((text, idx) => ({
        startTime: idx * interval,
        endTime: (idx + 1) * interval,
        text
      }));
    }

    this.scenes = rawEntries.map((entry, idx) => {
      const jamoProfile = this.analyzeJamoProfile(entry.text);
      const charTimings = this._buildCharTimings(entry.text, entry.startTime, entry.endTime);

      return {
        sceneId: `scene_${String(idx + 1).padStart(3, '0')}`,
        index: idx,
        startTime: entry.startTime,
        endTime: entry.endTime,
        lyricText: entry.text,
        jamoProfile,
        charTimings,
        manualOverride: null
      };
    });

    return this.scenes;
  }

  _buildCharTimings(text, startTime, endTime) {
    const chars = Array.from(text);
    const totalSpan = Math.max(0.3, endTime - startTime);
    const activeSpan = totalSpan * 0.90;
    const offsetStart = startTime + totalSpan * 0.03;
    const step = activeSpan / Math.max(1, chars.length);

    return chars.map((char, i) => ({
      char,
      index: i,
      decomposed: this.decomposeHangulChar(char),
      start: Number((offsetStart + i * step).toFixed(3)),
      end: Number((offsetStart + (i + 1) * step).toFixed(3))
    }));
  }

  getSceneAtTime(currentTime) {
    if (!this.scenes.length) return null;

    let active = null;
    for (let i = 0; i < this.scenes.length; i++) {
      const sc = this.scenes[i];
      if (currentTime >= sc.startTime && currentTime <= sc.endTime) {
        active = sc;
        break;
      }
    }

    if (!active) {
      let fallbackScene = this.scenes[0];
      for (let i = 0; i < this.scenes.length; i++) {
        if (currentTime >= this.scenes[i].startTime) {
          fallbackScene = this.scenes[i];
        }
      }
      return {
        scene: fallbackScene,
        isSilentGap: true,
        activeCharIndex: 0,
        activeCharObj: fallbackScene.charTimings[0] || null
      };
    }

    let activeCharIndex = 0;
    for (let i = 0; i < active.charTimings.length; i++) {
      if (currentTime >= active.charTimings[i].start) {
        activeCharIndex = i;
      }
    }

    return {
      scene: active,
      isSilentGap: false,
      activeCharIndex,
      activeCharObj: active.charTimings[activeCharIndex] || null
    };
  }
}

window.MandalaApp.LyricsAnalyzer = LyricsAnalyzer;
