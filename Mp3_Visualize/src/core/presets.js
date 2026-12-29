/**
 * src/core/presets.js
 * [MASTER PRESET — 프로 기본 5종(잔잔/화려/어둡/빠르/느림) + 사용자 커스텀 localStorage 저장/로드]
 */
import { store } from './store.js';
import { stageManager } from './stage.js';
import { showToast } from './utils.js';

const STORAGE_KEY = 'cosmic_studio_user_presets_v1';

export const BUILTIN_PRESETS = [
  {
    id: 'builtin_calm',
    name: '1. 잔잔하게 (Calm Ballad Sky)',
    baseMode: 'narrative-sky',
    overlays: ['atmosphere-overlay', 'lyric-overlay'],
    audioGain: 1.3,
    postFX: { lut: 'moody-film', bloom: 0.45, cameraMotion: 0.25, rgbSplit: 0.15, filmGrain: 0.25, letterbox: 'on' },
    modeParams: {
      'narrative-sky': { narrativeMode: 'autoCycle', cloudDistance: 1.35, godRayPower: 0.9, lightningPower: 0.0, narrativeSpeed: 0.65, bgBlend: 0.35 },
      'atmosphere-overlay': { bokehCount: 28, lightLeak: 0.40, moodColor: 'warmGold' },
      'lyric-overlay': { kineticPreset: 'ballad-wave', fontFamily: "'Nanum Brush Script', cursive", fontSize: 88, yPosRatio: 0.78, textColor: '#ffffff' },
    },
  },
  {
    id: 'builtin_flashy',
    name: '2. 화려하게 (Spectacular Climax)',
    baseMode: 'fireworks',
    overlays: ['atmosphere-overlay', 'lyric-overlay'],
    audioGain: 1.6,
    postFX: { lut: 'cyber-neon', bloom: 0.85, cameraMotion: 0.95, rgbSplit: 0.85, filmGrain: 0.15, letterbox: 'off' },
    modeParams: {
      'fireworks': { shapeMode: 'cycle', minInterval: 0.22, burstScale: 1.35, trailAlpha: 0.14, bgOpacity: 0.35 },
      'atmosphere-overlay': { bokehCount: 55, lightLeak: 0.65, moodColor: 'warmGold' },
      'lyric-overlay': { kineticPreset: 'kinetic-pop', fontFamily: "'Black Han Sans', sans-serif", fontSize: 96, yPosRatio: 0.80, textColor: '#ffffff' },
    },
  },
  {
    id: 'builtin_dark',
    name: '3. 어둡게 (Dark Moody Abyss)',
    baseMode: 'aurora-curtain',
    overlays: ['atmosphere-overlay', 'lyric-overlay'],
    audioGain: 1.4,
    postFX: { lut: 'teal-orange', bloom: 0.38, cameraMotion: 0.35, rgbSplit: 0.30, filmGrain: 0.34, letterbox: 'on' },
    modeParams: {
      'aurora-curtain': { palette: 'auroraViolet', curtainCount: 2, size: 1.9, intensity: 0.85, bgOpacity: 0.25 },
      'atmosphere-overlay': { bokehCount: 20, lightLeak: 0.20, moodColor: 'coolCyan' },
      'lyric-overlay': { kineticPreset: 'brush-write', fontFamily: "'East Sea Dokdo', cursive", fontSize: 98, yPosRatio: 0.78, textColor: '#cbd5e1' },
    },
  },
  {
    id: 'builtin_fast',
    name: '4. 빠르게 (Fast High-Energy)',
    baseMode: 'polar-reactor',
    overlays: ['atmosphere-overlay', 'lyric-overlay'],
    audioGain: 1.8,
    postFX: { lut: 'cyber-neon', bloom: 0.78, cameraMotion: 1.20, rgbSplit: 1.00, filmGrain: 0.16, letterbox: 'off' },
    modeParams: {
      'polar-reactor': { primaryColor: '#00f0ff', secondaryColor: '#ff2a85', ringRadius: 210, spectrumForce: 1.7, warpSpeed: 2.3 },
      'atmosphere-overlay': { bokehCount: 60, lightLeak: 0.50, moodColor: 'coolCyan' },
      'lyric-overlay': { kineticPreset: 'rock-shake', fontFamily: "'Do Hyeon', sans-serif", fontSize: 92, yPosRatio: 0.82, textColor: '#ffffff' },
    },
  },
  {
    id: 'builtin_slow',
    name: '5. 느리게 (Slow Dreamy Flow)',
    baseMode: 'ocean-wave',
    overlays: ['atmosphere-overlay', 'lyric-overlay'],
    audioGain: 1.3,
    postFX: { lut: 'golden-hour', bloom: 0.50, cameraMotion: 0.15, rgbSplit: 0.10, filmGrain: 0.26, letterbox: 'on' },
    modeParams: {
      'ocean-wave': { palette: 'deepSea', waveHeight: 0.85, waveSpeed: 0.45, baseYRatio: 0.64, bgOpacity: 0.50 },
      'atmosphere-overlay': { bokehCount: 32, lightLeak: 0.50, moodColor: 'roseDream' },
      'lyric-overlay': { kineticPreset: 'vertical-seal', fontFamily: "'Nanum Brush Script', cursive", fontSize: 84, yPosRatio: 0.50, textColor: '#fef3c7' },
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
    baseMode: st.activeBaseMode === 'srt-maker' ? 'polar-reactor' : st.activeBaseMode,
    overlays: [...(st.activeOverlays || [])],
    audioGain: st.audioGain,
    postFX: { ...(st.postFX || {}) },
    modeParams: JSON.parse(JSON.stringify(st.modeParams || {})),
  };

  const list = loadUserPresets();
  list.push(newPreset);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch (err) {
    showToast('브라우저 저장 공간 오류로 프리셋을 저장하지 못했습니다.');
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
  if (preset.baseMode) {
    stageManager.switchBaseMode(preset.baseMode);
  }
  showToast(`프리셋 적용: ${preset.name}`);
  return true;
}
