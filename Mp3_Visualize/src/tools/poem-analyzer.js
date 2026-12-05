/**
 * src/tools/poem-analyzer.js
 * [Analize_Poem 통합 모듈]
 * - 가사/시 텍스트의 감정, 계절/자연 이미지, 템포를 분석해
 *   어울리는 비주얼 모드·네온 컬러·자막 폰트를 자동 추천/적용함
 */

const MOOD_RULES = [
  {
    mood: '서정적 / 그리움 (Ballad)',
    keywords: ['눈물', '이별', '기억', '밤', '달', '그리움', '시간', '아무 말', '혼자'],
    recommendedMode: 'paint-wipe',
    fontFamily: "'Nanum Brush Script', cursive",
    kineticPreset: 'ballad-wave',
    accentColor: '#93c5fd',
    secondaryColor: '#f472b6',
  },
  {
    mood: '강렬한 / 록·에너지 (Rock / EDM)',
    keywords: ['불', '질주', '폭풍', '외쳐', '심장', '번개', '빛', '깨져', '달려'],
    recommendedMode: 'polar-reactor',
    fontFamily: "'Black Han Sans', sans-serif",
    kineticPreset: 'rock-shake',
    accentColor: '#00f0ff',
    secondaryColor: '#ff2a85',
  },
  {
    mood: '전통 / 고전 서예 (Traditional)',
    keywords: ['바람', '산', '강', '꽃', '구름', '하늘', '님', '시', '먹', '달빛'],
    recommendedMode: 'reactive',
    fontFamily: "'East Sea Dokdo', cursive",
    kineticPreset: 'vertical-seal',
    accentColor: '#fde68a',
    secondaryColor: '#e11d48',
  },
  {
    mood: '경쾌한 / 리듬·댄스 (Kinetic Pop)',
    keywords: ['춤', '노래', '리듬', '오늘', '함께', '웃음', '별', '반짝'],
    recommendedMode: 'spectrum',
    fontFamily: "'Do Hyeon', sans-serif",
    kineticPreset: 'kinetic-pop',
    accentColor: '#38bdf8',
    secondaryColor: '#a855f7',
  },
];

export function analyzePoemText(text) {
  if (!text || !text.trim()) {
    return {
      mood: '기본 감성 (Default)',
      matchedKeywords: [],
      recommendedMode: 'polar-reactor',
      fontFamily: "'Nanum Brush Script', cursive",
      kineticPreset: 'brush-write',
      accentColor: '#00f0ff',
      secondaryColor: '#ff2a85',
    };
  }

  let bestRule = MOOD_RULES[0];
  let bestScore = -1;
  let bestMatches = [];

  MOOD_RULES.forEach((rule) => {
    const matches = rule.keywords.filter((kw) => text.includes(kw));
    if (matches.length > bestScore) {
      bestScore = matches.length;
      bestRule = rule;
      bestMatches = matches;
    }
  });

  return {
    mood: bestRule.mood,
    matchedKeywords: bestMatches,
    recommendedMode: bestRule.recommendedMode,
    fontFamily: bestRule.fontFamily,
    kineticPreset: bestRule.kineticPreset,
    accentColor: bestRule.accentColor,
    secondaryColor: bestRule.secondaryColor,
  };
}
