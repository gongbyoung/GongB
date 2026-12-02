/**
 * [모듈 2] js/lyricsAnalyzer.js
 * 역할: 가사를 장면(Scene) 단위로 분절하고, 한글 음절을 초성·중성·종성으로 분해하여
 *       자음·모음의 기하학적 성질(축 방향, 획 성질)과 글자 단위 타이밍을 산출합니다.
 */
window.MandalaApp = window.MandalaApp || {};

class LyricsAnalyzer {
  constructor() {
    this.scenes = [];

    this.CHOSEONG = ['ㄱ','ㄲ','ㄴ','ㄷ','ㄸ','ㄹ','ㅁ','ㅂ','ㅃ','ㅅ','ㅆ','ㅇ','ㅈ','ㅉ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
    this.JUNGSEONG = ['ㅏ','ㅐ','ㅑ','ㅒ','ㅓ','ㅔ','ㅕ','ㅖ','ㅗ','ㅘ','ㅙ','ㅚ','ㅛ','ㅜ','ㅝ','ㅞ','ㅟ','ㅠ','ㅡ','ㅢ','ㅣ'];
    this.JONGSEONG = ['','ㄱ','ㄲ','ㄳ','ㄴ','ㄵ','ㄶ','ㄷ','ㄹ','ㄺ','ㄻ','ㄼ','ㄽ','ㄾ','ㄿ','ㅀ','ㅁ','ㅂ','ㅄ','ㅅ','ㅆ','ㅇ','ㅈ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];

    this.VERTICAL_VOWELS = new Set(['ㅣ', 'ㅏ', 'ㅓ', 'ㅑ', 'ㅕ']);
    this.HORIZONTAL_VOWELS = new Set(['ㅡ', 'ㅗ', 'ㅜ', 'ㅛ', 'ㅠ']);

    this.RIGHT_ANGLE_CONSONANTS = new Set(['ㄱ', 'ㄲ', 'ㄷ', 'ㄸ', 'ㅌ', 'ㅋ', 'ㅂ', 'ㅃ', 'ㅍ']);
    this.CIRCLE_CONSONANTS = new Set(['ㅇ', 'ㅎ']);
  }

  /**
   * 한 글자(음절)에서 초성·중성·종성 추출
   */
  decomposeHangulChar(ch) {
    const code = ch.charCodeAt(0) - 0xAC00;
    if (code < 0 || code > 11171) {
      return { char: ch, isHangul: false, cho: '', jung: '', jong: '' };
    }
    const choIdx = Math.floor(code / 588);
    const jungIdx = Math.floor((code % 588) / 28);
    const jongIdx = code % 28;
    return {
      char: ch,
      isHangul: true,
      cho: this.CHOSEONG[choIdx],
      jung: this.JUNGSEONG[jungIdx],
      jong: this.JONGSEONG[jongIdx]
    };
  }

  /**
   * 문장 전체의 자음·모음 기하학 프로파일 분석
   */
  analyzeJamoProfile(text) {
    const consonantCount = {};
    const vowelCount = {};
    let vertScore = 0;
    let horizScore = 0;
    let diagScore = 0;

    let rightAngleScore = 0;
    let circleScore = 0;
    let flowScore = 0;
    let batchimCount = 0;

    const syllables = [];

    for (const ch of text) {
      const info = this.decomposeHangulChar(ch);
      syllables.push(info);
      if (!info.isHangul) continue;

      consonantCount[info.cho] = (consonantCount[info.cho] || 0) + 1;
      vowelCount[info.jung] = (vowelCount[info.jung] || 0) + 1;

      if (info.jong) {
        batchimCount++;
        consonantCount[info.jong] = (consonantCount[info.jong] || 0) + 0.5;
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
      .slice(0, 4)
      .map(e => e[0]);

    const dominantVowels = Object.entries(vowelCount)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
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
      dominantConsonants,
      dominantVowels,
      axisDirection,
      axisLabel,
      strokeGeometry,
      strokeLabel,
      densityRatio: syllables.length ? batchimCount / syllables.length : 0
    };
  }

  /**
   * LRC 시간 태그 또는 일반 가사를 장면(Scene) 배열로 파싱하고 글자 단위 타이밍 생성
   */
  parseLyricsToScenes(rawText, totalDuration = 30) {
    this.scenes = [];
    if (!rawText || !rawText.trim()) return [];

    const lines = rawText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const lrcRegex = /^\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.*)$/;
    const hasTimeTags = lines.some(line => lrcRegex.test(line));

    const rawEntries = [];
    if (hasTimeTags) {
      lines.forEach(line => {
        const match = line.match(lrcRegex);
        if (match) {
          const min = parseInt(match[1], 10);
          const sec = parseInt(match[2], 10);
          const ms = match[3] ? parseInt(match[3].padEnd(3, '0'), 10) / 1000 : 0;
          const time = min * 60 + sec + ms;
          const text = match[4].trim();
          if (text) rawEntries.push({ time, text });
        }
      });
      rawEntries.sort((a, b) => a.time - b.time);
    } else {
      const dur = totalDuration > 0 ? totalDuration : lines.length * 4;
      const interval = dur / lines.length;
      lines.forEach((text, idx) => {
        rawEntries.push({ time: idx * interval, text });
      });
    }

    this.scenes = rawEntries.map((entry, idx) => {
      const startTime = entry.time;
      const endTime = rawEntries[idx + 1]
        ? rawEntries[idx + 1].time
        : Math.max(startTime + 4.5, totalDuration);

      const jamoProfile = this.analyzeJamoProfile(entry.text);
      const charTimings = this._buildCharTimings(entry.text, startTime, endTime);

      return {
        sceneId: `scene_${String(idx + 1).padStart(3, '0')}`,
        index: idx,
        startTime,
        endTime,
        lyricText: entry.text,
        jamoProfile,
        charTimings,
        manualOverride: null // 컷 단위 수동 오버라이드 슬롯
      };
    });

    return this.scenes;
  }

  _buildCharTimings(text, startTime, endTime) {
    const chars = Array.from(text);
    const totalSpan = Math.max(0.4, endTime - startTime);
    // 실제 노래 호흡처럼 앞뒤 약간의 여백을 두고 글자별 타이밍 분배
    const activeSpan = totalSpan * 0.88;
    const offsetStart = startTime + totalSpan * 0.04;
    const step = activeSpan / Math.max(1, chars.length);

    return chars.map((char, i) => ({
      char,
      index: i,
      start: Number((offsetStart + i * step).toFixed(3)),
      end: Number((offsetStart + (i + 1) * step).toFixed(3))
    }));
  }

  getSceneAtTime(currentTime) {
    if (!this.scenes.length) return null;
    let active = this.scenes[0];
    for (let i = 0; i < this.scenes.length; i++) {
      if (currentTime >= this.scenes[i].startTime) {
        active = this.scenes[i];
      } else {
        break;
      }
    }

    // 현재 시점에 활성화된 글자 인덱스 계산
    let activeCharIndex = 0;
    for (let i = 0; i < active.charTimings.length; i++) {
      const ct = active.charTimings[i];
      if (currentTime >= ct.start) {
        activeCharIndex = i;
      }
    }

    return {
      scene: active,
      activeCharIndex,
      activeCharObj: active.charTimings[activeCharIndex] || null
    };
  }
}

window.MandalaApp.LyricsAnalyzer = LyricsAnalyzer;
