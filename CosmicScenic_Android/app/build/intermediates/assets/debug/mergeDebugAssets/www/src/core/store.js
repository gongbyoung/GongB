/**
 * src/core/store.js
 * 중앙 상태 저장소 (Single Source of Truth)
 * - 전역 window.* 오염 없이 모든 모듈이 안전하게 상태를 읽고 구독함
 */
import { eventBus } from './event-bus.js';

const initialState = {
  // 현재 활성화된 베이스 렌더러 ID & 켜진 오버레이 ID 목록
  activeBaseMode: 'narrative-sky',
  activeOverlays: ['atmosphere-overlay', 'lyric-overlay'],

  // 글로벌 출력 & 오디오 설정 (모바일 기본 9:16 세로)
  aspectRatio: '9:16', // '16:9' (1920x1080) | '9:16' (1080x1920)
  exportFps: 24, // 12 ~ 30 fps
  audioGain: 1.5,
  bgColor: '#05070c',

  // 시네마틱 PostFX Pro 전역 설정 (1억 뷰 MV 퀄리티)
  postFX: {
    lut: 'teal-orange',
    bloom: 0.55,
    cameraMotion: 0.65,
    rgbSplit: 0.45,
    filmGrain: 0.22,
    letterbox: 'off',
  },

  // 오디오 재생 상태 & 플레이리스트
  audioLoaded: false,
  audioName: '',
  isPlaying: false,
  currentTime: 0,
  duration: 0,
  waveformPeaks: null,
  beatEvents: [], // [{ time, group (0:Low/Drum, 1:Bass, 2:Mid/Vocal, 3:High), lane, energy }]
  songProfile: null, // { sampleRateHz, duration, energyCurve, brightnessCurve, beatDensityCurve }
  isAnalyzingAudio: false,
  playlist: [], // [{ id, name, baseName, file }]
  currentTrackIndex: -1,
  srtMap: {}, // { [normalizedBaseName]: parsedSubtitles }

  // 에셋 (커스텀 브러시, 커스텀 폰트, 자막)
  customBrushImg: null,
  customFontFamily: "'Nanum Brush Script', cursive",
  subtitles: [], // [{ id, start (sec), end (sec), text }]

  // 이미지 시퀀스 목록
  sequences: [], // [{ id, name, img, start, end, scale, x, y, style }]
  selectedSeqId: null,

  // 모드별 파라미터 저장소: { [modeId]: { [key]: value } }
  modeParams: {},

  // 녹화 상태
  isRecording: false,
};

class Store {
  constructor(init) {
    this.state = { ...init };
  }

  getState() {
    return this.state;
  }

  setState(partial, eventName = 'store:changed') {
    this.state = { ...this.state, ...partial };
    eventBus.emit(eventName, this.state);
  }

  setModeParam(modeId, key, value) {
    const prevMode = this.state.modeParams[modeId] || {};
    this.state.modeParams = {
      ...this.state.modeParams,
      [modeId]: { ...prevMode, [key]: value },
    };
    eventBus.emit('param:changed', { modeId, key, value, state: this.state });
  }

  getModeParams(modeId) {
    return this.state.modeParams[modeId] || {};
  }
}

export const store = new Store(initialState);
