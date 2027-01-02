/**
 * 모바일 풍경 MV 전용 무드 프리셋 5종 (잔잔·화려·어둡·빠르·느림)
 */
import { store } from './store.js';
import { stageManager } from './stage.js';
import { showToast } from './utils.js';

const STORAGE_KEY = 'cosmic_scenic_mobile_presets_v1';

export const BUILTIN_PRESETS = [
  {
    id: 'builtin_calm',
    name: '1. 잔잔하게 (내러티브 구름)',
    baseMode: 'narrative-sky',
    overlays: ['atmosphere-overlay', 'lyric-overlay'],
    audioGain: 1.3,
    postFX: { lut: 'moody-film', bloom: 0.45, cameraMotion: 0.20, rgbSplit: 0.10, filmGrain: 0.22, letterbox: 'off' },
    modeParams: {
      'narrative-sky': { narrativeMode: 'autoCycle', cloudDistance: 1.25, godRayPower: 0.9, lightningPower: 0.0, narrativeSpeed: 0.7, bgBlend: 0.35 },
      'atmosphere-overlay': { bokehCount: 24, lightLeak: 0.35, moodColor: 'warmGold' },
      'lyric-overlay': { kineticPreset: 'ballad-wave', fontFamily: "'Nanum Brush Script', cursive", fontSize: 78, yPosRatio: 0.76, textColor: '#ffffff' },
    },
  },
  {
    id: 'builtin_flashy',
    name: '2. 화려하게 (북극 오로라)',
    baseMode: 'aurora-curtain',
    overlays: ['atmosphere-overlay', 'lyric-overlay'],
    audioGain: 1.6,
    postFX: { lut: 'cyber-neon', bloom: 0.78, cameraMotion: 0.65, rgbSplit: 0.55, filmGrain: 0.15, letterbox: 'off' },
    modeParams: {
      'aurora-curtain': { palette: 'auroraViolet', curtainCount: 3, size: 2.0, intensity: 1.3, bgOpacity: 0.35 },
      'atmosphere-overlay': { bokehCount: 45, lightLeak: 0.55, moodColor: 'coolCyan' },
      'lyric-overlay': { kineticPreset: 'kinetic-pop', fontFamily: "'Black Han Sans', sans-serif", fontSize: 82, yPosRatio: 0.78, textColor: '#ffffff' },
    },
  },
  {
    id: 'builtin_dark',
    name: '3. 어둡게 (달빛 수묵 산수화)',
    baseMode: 'scenic-landscape',
    overlays: ['atmosphere-overlay', 'lyric-overlay'],
    audioGain: 1.4,
    postFX: { lut: 'teal-orange', bloom: 0.35, cameraMotion: 0.25, rgbSplit: 0.20, filmGrain: 0.28, letterbox: 'off' },
    modeParams: {
      'scenic-landscape': { sceneTheme: 'moonlitLake', horizonRatio: 0.62, mistAmount: 1.0, wavePower: 0.9, bgOpacity: 0.25 },
      'atmosphere-overlay': { bokehCount: 20, lightLeak: 0.20, moodColor: 'coolCyan' },
      'lyric-overlay': { kineticPreset: 'brush-write', fontFamily: "'East Sea Dokdo', cursive", fontSize: 84, yPosRatio: 0.75, textColor: '#e2e8f0' },
    },
  },
  {
    id: 'builtin_fast',
    name: '4. 빠르게 (우주 성운 + 유성우)',
    baseMode: 'cosmic-nebula',
    overlays: ['atmosphere-overlay', 'lyric-overlay'],
    audioGain: 1.8,
    postFX: { lut: 'cyber-neon', bloom: 0.72, cameraMotion: 0.85, rgbSplit: 0.65, filmGrain: 0.14, letterbox: 'off' },
    modeParams: {
      'cosmic-nebula': { palette: 'violetDream', particleCount: 1100, tiltRatio: 0.55, rotSpeed: 0.16, syncStrength: 1.3, bgOpacity: 0.30 },
      'atmosphere-overlay': { bokehCount: 50, lightLeak: 0.45, moodColor: 'coolCyan' },
      'lyric-overlay': { kineticPreset: 'rock-shake', fontFamily: "'Do Hyeon', sans-serif", fontSize: 80, yPosRatio: 0.78, textColor: '#ffffff' },
    },
  },
  {
    id: 'builtin_slow',
    name: '5. 느리게 (노을 오션 웨이브)',
    baseMode: 'ocean-wave',
    overlays: ['atmosphere-overlay', 'lyric-overlay'],
    audioGain: 1.3,
    postFX: { lut: 'golden-hour', bloom: 0.48, cameraMotion: 0.15, rgbSplit: 0.10, filmGrain: 0.24, letterbox: 'off' },
    modeParams: {
      'ocean-wave': { palette: 'sunsetWave', waveHeight: 0.9, waveSpeed: 0.5, baseYRatio: 0.62, bgOpacity: 0.45 },
      'atmosphere-overlay': { bokehCount: 30, lightLeak: 0.48, moodColor: 'roseDream' },
      'lyric-overlay': { kineticPreset: 'vertical-seal', fontFamily: "'Nanum Brush Script', cursive", fontSize: 74, yPosRatio: 0.50, textColor: '#fef3c7' },
    },
  },
];

export function loadUserPresets() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

export function getAllPresets() {
  return [...BUILTIN_PRESETS, ...loadUserPresets()];
}

export function saveCurrentAsPreset(name) {
  const trimmed = (name || '').trim();
  if (!trimmed) return null;
  const st = store.getState();
  const newPreset = {
    id: `user_${Date.now()}`,
    name: `[내 프리셋] ${trimmed}`,
    isUser: true,
    baseMode: st.activeBaseMode === 'srt-maker' ? 'narrative-sky' : st.activeBaseMode,
    overlays: [...(st.activeOverlays || [])],
    audioGain: st.audioGain,
    postFX: { ...(st.postFX || {}) },
    modeParams: JSON.parse(JSON.stringify(st.modeParams || {})),
  };
  const list = loadUserPresets();
  list.push(newPreset);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch (_) {
    return null;
  }
  showToast(`프리셋 저장됨: ${trimmed}`);
  return newPreset;
}

export function deleteUserPreset(id) {
  const list = loadUserPresets().filter((p) => p.id !== id);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch (_) {}
  showToast('사용자 프리셋이 삭제되었습니다.');
}

export function applyPresetById(id) {
  const preset = getAllPresets().find((p) => p.id === id);
  if (!preset) return false;
  const curParams = { ...(store.getState().modeParams || {}) };
  if (preset.modeParams) {
    for (const [mId, kv] of Object.entries(preset.modeParams)) {
      curParams[mId] = { ...(curParams[mId] || {}), ...kv };
    }
  }
  store.setState(
    {
      activeOverlays: [...(preset.overlays || [])],
      audioGain: preset.audioGain ?? store.getState().audioGain,
      postFX: { ...(store.getState().postFX || {}), ...(preset.postFX || {}) },
      modeParams: curParams,
    },
    'preset:applied'
  );
  stageManager.syncOverlays(preset.overlays || []);
  if (preset.baseMode) stageManager.switchBaseMode(preset.baseMode);
  showToast(`프리셋 적용: ${preset.name}`);
  return true;
}
