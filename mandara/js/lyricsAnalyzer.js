/**
 * [모듈 2] js/lyricsAnalyzer.js
 * 역할: 시간 태그 가사([mm:ss.xx]) 및 일반 가사를 파싱하고,
 *       현재 재생 시점의 가사 문장에서 감정/자연/색채 키워드를 추출해 만다라 테마(파스텔/수묵/대칭수)를 도출합니다.
 */
window.MandalaApp = window.MandalaApp || {};

class LyricsAnalyzer {
  constructor() {
    this.entries = []; // { time: number, text: string, mood: object }

    // 한국어/영어 감정 및 시각 키워드 사전
    this.moodLexicon = [
      {
        id: 'sumi_moon',
        label: '수묵 & 달빛 (고요)',
        keywords: ['달', '밤', '수묵', '먹', '고요', '그림자', '안개', '새벽', '흑백', '침묵', 'moon', 'night', 'ink', 'shadow'],
        style: 'sumi',
        symmetry: 8,
        palette: ['#1e293b', '#475569', '#94a3b8', '#e2e8f0', '#f8fafc'],
        bg: '#f4f1ea' // 한지 질감 아이보리
      },
      {
        id: 'pastel_spring',
        label: '봄꽃 & 설렘 (파스텔)',
        keywords: ['봄', '꽃', '사랑', '바람', '설렘', '벚꽃', '햇살', '미소', '포근', '나비', 'spring', 'flower', 'love', 'bloom'],
        style: 'pastel',
        symmetry: 12,
        palette: ['#fbcfe8', '#f9a8d4', '#ddd6fe', '#bae6fd', '#fde68a'],
        bg: '#1c1926'
      },
      {
        id: 'passion_fire',
        label: '열정 & 불꽃 (강렬)',
        keywords: ['불', '심장', '뜨겁', '열정', '태양', '붉은', '질주', '폭발', '빛', '타오르', 'fire', 'heart', 'burn', 'sun'],
        style: 'neon_zen',
        symmetry: 16,
        palette: ['#fda4af', '#fb7185', '#fdba74', '#fde047', '#f43f5e'],
        bg: '#180d14'
      },
      {
        id: 'rain_melancholy',
        label: '비 & 그리움 (서정)',
        keywords: ['비', '눈물', '그리움', '바다', '파도', '물결', '이별', '기억', '하늘', '구름', 'rain', 'tear', 'ocean', 'blue'],
        style: 'pastel',
        symmetry: 10,
        palette: ['#bae6fd', '#7dd3fc', '#a5b4fc', '#c7d2fe', '#e0f2fe'],
        bg: '#0f172a'
      },
      {
        id: 'mystic_cosmos',
        label: '우주 & 신비 (몽환)',
        keywords: ['별', '우주', '은하', '꿈', '영원', '환상', '마법', '보라', '신비', 'star', 'cosmos', 'dream', 'galaxy'],
        style: 'neon_zen',
        symmetry: 18,
        palette: ['#c4b5fd', '#a78bfa', '#f0abfc', '#67e8f9', '#fef08a'],
        bg: '#0c0a1d'
      }
    ];

    this.defaultMood = {
      id: 'default_calm',
      label: '조화 (기본 파스텔)',
      matchedKeywords: [],
      style: 'pastel',
      symmetry: 12,
      palette: ['#c7d2fe', '#fbcfe8', '#bae6fd', '#fde68a', '#ddd6fe'],
      bg: '#131620'
    };
  }

  /**
   * LRC 시간 태그 또는 일반 텍스트 가사를 파싱
   */
  parseLyrics(rawText, totalDuration = 30) {
    this.entries = [];
    if (!rawText || !rawText.trim()) return;

    const lines = rawText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const lrcRegex = /^\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.*)$/;

    const hasTimeTags = lines.some(line => lrcRegex.test(line));

    if (hasTimeTags) {
      lines.forEach(line => {
        const match = line.match(lrcRegex);
        if (match) {
          const min = parseInt(match[1], 10);
          const sec = parseInt(match[2], 10);
          const ms = match[3] ? parseInt(match[3].padEnd(3, '0'), 10) / 1000 : 0;
          const time = min * 60 + sec + ms;
          const text = match[4].trim();
          if (text) {
            this.entries.push({ time, text, mood: this.analyzeLineMood(text) });
          }
        }
      });
      this.entries.sort((a, b) => a.time - b.time);
    } else {
      // 시간 태그가 없으면 전체 재생 길이에 맞춰 균등 배분
      const dur = totalDuration > 0 ? totalDuration : lines.length * 4;
      const interval = dur / lines.length;
      lines.forEach((text, idx) => {
        this.entries.push({
          time: idx * interval,
          text,
          mood: this.analyzeLineMood(text)
        });
      });
    }
  }

  /**
   * 한 줄의 가사에서 감정 키워드를 분석하여 시각 팔레트와 대칭 수 결정
   */
  analyzeLineMood(text) {
    const lower = text.toLowerCase();
    let bestMatch = null;
    let maxHits = 0;
    let matchedWords = [];

    for (const item of this.moodLexicon) {
      const hits = item.keywords.filter(kw => lower.includes(kw));
      if (hits.length > maxHits) {
        maxHits = hits.length;
        bestMatch = item;
        matchedWords = hits;
      }
    }

    if (bestMatch) {
      return {
        ...bestMatch,
        matchedKeywords: matchedWords
      };
    }

    return { ...this.defaultMood };
  }

  /**
   * 현재 재생 시간에 해당하는 가사 및 감정 데이터 반환
   */
  getCurrentState(currentTime) {
    if (this.entries.length === 0) {
      return {
        text: '',
        progress: 0,
        mood: this.defaultMood
      };
    }

    let currentIdx = -1;
    for (let i = 0; i < this.entries.length; i++) {
      if (currentTime >= this.entries[i].time) {
        currentIdx = i;
      } else {
        break;
      }
    }

    if (currentIdx === -1) {
      return {
        text: this.entries[0].text,
        progress: 0,
        mood: this.entries[0].mood
      };
    }

    const currentEntry = this.entries[currentIdx];
    const nextTime = this.entries[currentIdx + 1]
      ? this.entries[currentIdx + 1].time
      : currentEntry.time + 5;
    const progress = Math.min(1, Math.max(0, (currentTime - currentEntry.time) / Math.max(0.5, nextTime - currentEntry.time)));

    return {
      text: currentEntry.text,
      progress,
      mood: currentEntry.mood
    };
  }
}

window.MandalaApp.LyricsAnalyzer = LyricsAnalyzer;
