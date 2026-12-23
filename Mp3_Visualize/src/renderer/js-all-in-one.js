/**
 * src/renderer/js-all-in-one.js
 * [JS All-In-One Studio] 기존 Mp3_Visualize 내 모든 JS 비주얼 엔진을
 * 콤보박스로 자유롭게 선택·합성·가사연동(poem-analyzer)하여 경험하는 통합 스케치
 */
import { BaseRenderer } from './base-renderer.js';
import { PolarReactorRenderer } from './polar-reactor.js';
import { SpectrumRenderer } from './spectrum.js';
import { PaintWipeRenderer } from './paint-wipe.js';
import { ReactiveRenderer } from './reactive.js';
import { RhythmHighwayRenderer } from './rhythm-highway.js';
import { SkyCloudRenderer } from './sky-cloud.js';
import { KeyboardLyricRenderer } from './keyboard-lyric.js';
import { MeteorShowerRenderer } from './meteor-shower.js';
import { AuroraCurtainRenderer } from './aurora-curtain.js';
import { FluidInkRenderer } from './fluid-ink.js';
import { MatrixPadRenderer } from './matrix-pad.js';
import { OceanWaveRenderer } from './ocean-wave.js';
import { CosmicNebulaRenderer } from './cosmic-nebula.js';
import { FireworksRenderer } from './fireworks.js';
import { OrganicFlowerRenderer } from './organic-flower.js';
import { analyzePoemText } from '../tools/poem-analyzer.js';

const ENGINE_MAP = {
  'polar-reactor': PolarReactorRenderer,
  'spectrum': SpectrumRenderer,
  'cosmic-nebula': CosmicNebulaRenderer,
  'aurora-curtain': AuroraCurtainRenderer,
  'ocean-wave': OceanWaveRenderer,
  'fluid-ink': FluidInkRenderer,
  'organic-flower': OrganicFlowerRenderer,
  'rhythm-highway': RhythmHighwayRenderer,
  'matrix-pad': MatrixPadRenderer,
  'sky-cloud': SkyCloudRenderer,
  'meteor-shower': MeteorShowerRenderer,
  'fireworks': FireworksRenderer,
  'reactive': ReactiveRenderer,
  'paint-wipe': PaintWipeRenderer,
  'keyboard-lyric': KeyboardLyricRenderer,
};

const ENGINE_OPTIONS = [
  { value: 'polar-reactor', label: 'Polar Reactor (극좌표 리액터)' },
  { value: 'spectrum', label: 'Spectrum (주파수 스펙트럼)' },
  { value: 'cosmic-nebula', label: 'Cosmic Nebula (우주 성운)' },
  { value: 'aurora-curtain', label: 'Aurora Curtain (오로라 커튼)' },
  { value: 'ocean-wave', label: 'Ocean Wave (오션 웨이브)' },
  { value: 'fluid-ink', label: 'Fluid Ink (유체 수묵화)' },
  { value: 'organic-flower', label: 'Organic Flower (유기적 꽃)' },
  { value: 'rhythm-highway', label: 'Rhythm Highway (리듬 하이웨이)' },
  { value: 'matrix-pad', label: 'Matrix Pad (매트릭스 패드)' },
  { value: 'sky-cloud', label: 'Sky Cloud (하늘 구름)' },
  { value: 'meteor-shower', label: 'Meteor Shower (유성우)' },
  { value: 'fireworks', label: 'Fireworks (불꽃놀이)' },
  { value: 'reactive', label: 'Reactive Pulse (리액티브 펄스)' },
  { value: 'paint-wipe', label: 'Paint Wipe (페인트 와이프)' },
  { value: 'keyboard-lyric', label: 'Keyboard Lyric (키보드 타이포)' },
];

const PRESET_COMBOS = {
  'cosmic-ocean': { primary: 'cosmic-nebula', secondary: 'ocean-wave', blend: 'screen', opacity: 0.72 },
  'ink-flower': { primary: 'fluid-ink', secondary: 'organic-flower', blend: 'screen', opacity: 0.8 },
  'cyber-rhythm': { primary: 'rhythm-highway', secondary: 'matrix-pad', blend: 'lighter', opacity: 0.65 },
  'celestial-fireworks': { primary: 'polar-reactor', secondary: 'fireworks', blend: 'screen', opacity: 0.85 },
};

export class JsAllInOneRenderer extends BaseRenderer {
  static meta = {
    id: 'js-all-in-one',
    name: '⚡ JS All-In-One Studio',
    layer: 'base',
  };

  static getControlsSchema() {
    return [
      {
        key: 'preset',
        label: '1. 마스터 콤보 프리셋',
        type: 'select',
        default: 'custom',
        options: [
          { value: 'custom', label: '커스텀 (아래 콤보박스 직접 선택)' },
          { value: 'cosmic-ocean', label: '우주 성운 + 오션 웨이브' },
          { value: 'ink-flower', label: '유체 수묵화 + 유기적 꽃' },
          { value: 'cyber-rhythm', label: '리듬 하이웨이 + 매트릭스 패드' },
          { value: 'celestial-fireworks', label: '극좌표 리액터 + 불꽃놀이' },
        ],
      },
      {
        key: 'primaryEngine',
        label: '2. 메인 비주얼 엔진',
        type: 'select',
        default: 'cosmic-nebula',
        options: ENGINE_OPTIONS,
      },
      {
        key: 'secondaryEngine',
        label: '3. 서브 레이어 엔진 (겹쳐쓰기)',
        type: 'select',
        default: 'aurora-curtain',
        options: [{ value: 'none', label: '사용 안 함 (단독 렌더)' }, ...ENGINE_OPTIONS],
      },
      {
        key: 'blendMode',
        label: '4. 레이어 합성 블렌드 모드',
        type: 'select',
        default: 'screen',
        options: [
          { value: 'screen', label: 'Screen (빛 가산 합성)' },
          { value: 'lighter', label: 'Lighter (네온 발광 합성)' },
          { value: 'overlay', label: 'Overlay (강렬한 대비)' },
          { value: 'multiply', label: 'Multiply (수묵/회화 겹침)' },
          { value: 'source-over', label: 'Normal (일반 투명 겹침)' },
        ],
      },
      {
        key: 'subOpacity',
        label: '5. 서브 레이어 투명도',
        type: 'range',
        min: 0.1,
        max: 1.0,
        step: 0.05,
        default: 0.7,
      },
      {
        key: 'audioFocus',
        label: '6. 오디오 주파수 반응 타겟',
        type: 'select',
        default: 'all',
        options: [
          { value: 'all', label: '전체 대역 균형 (All Bands)' },
          { value: 'bass', label: '저음/킥 펀치 강조 (Bass Focus)' },
          { value: 'mid', label: '보컬/멜로디 강조 (Mid Focus)' },
          { value: 'high', label: '고음/반짝임 강조 (High Focus)' },
        ],
      },
      {
        key: 'energyBoost',
        label: '7. 오디오 반응 증폭 (Boost)',
        type: 'range',
        min: 0.5,
        max: 2.5,
        step: 0.1,
        default: 1.2,
      },
      {
        key: 'lyricMoodSync',
        label: '8. 가사 감정 분석 자동 연동 (Poem AI)',
        type: 'select',
        default: 'on',
        options: [
          { value: 'on', label: 'ON (가사 분위기에 맞춰 색상/엔진 반응)' },
          { value: 'off', label: 'OFF (고정 콤보박스만 사용)' },
        ],
      },
    ];
  }

  init(ctx, store) {
    this.store = store;
    this.primaryId = null;
    this.primaryInst = null;
    this.secondaryId = null;
    this.secondaryInst = null;

    this.subCanvas = document.createElement('canvas');
    this.subCanvas.width = ctx.canvas.width || 1920;
    this.subCanvas.height = ctx.canvas.height || 1080;
    this.subCtx = this.subCanvas.getContext('2d');

    this._lastSubtitleText = '';
    this._cachedMood = null;
  }

  onResize(width, height) {
    if (this.subCanvas) {
      this.subCanvas.width = width;
      this.subCanvas.height = height;
    }
    this.primaryInst?.onResize?.(width, height);
    this.secondaryInst?.onResize?.(width, height);
  }

  _extractDefaults(Cls) {
    const schema = Cls.getControlsSchema ? Cls.getControlsSchema() : [];
    const out = {};
    schema.forEach((c) => { out[c.key] = c.default; });
    return out;
  }

  _syncEngine(slot, targetId, ctx) {
    const idKey = slot === 'primary' ? 'primaryId' : 'secondaryId';
    const instKey = slot === 'primary' ? 'primaryInst' : 'secondaryInst';

    if (this[idKey] === targetId) return;
    this[instKey]?.destroy?.();
    this[instKey] = null;
    this[idKey] = targetId;

    if (!targetId || targetId === 'none') return;
    const Cls = ENGINE_MAP[targetId];
    if (!Cls) return;

    const inst = new Cls();
    inst.init?.(ctx, this.store);
    inst.onResize?.(ctx.canvas.width, ctx.canvas.height);
    this[instKey] = inst;
  }

  _boostAudio(audio, focus, boost) {
    if (!audio) return audio;
    const b = focus === 'bass' ? 1.45 : 1.0;
    const m = focus === 'mid' ? 1.45 : 1.0;
    const h = focus === 'high' ? 1.45 : 1.0;
    return {
      ...audio,
      bass: Math.min(1.5, (audio.bass || 0) * b * boost),
      mid: Math.min(1.5, (audio.mid || 0) * m * boost),
      high: Math.min(1.5, (audio.high || 0) * h * boost),
      energy: Math.min(1.5, (audio.energy || 0) * boost),
    };
  }

  render(ctx, state) {
    const params = state.params || {};
    const preset = PRESET_COMBOS[params.preset];

    let primaryId = preset ? preset.primary : (params.primaryEngine || 'cosmic-nebula');
    let secondaryId = preset ? preset.secondary : (params.secondaryEngine || 'aurora-curtain');
    const blendMode = preset ? preset.blend : (params.blendMode || 'screen');
    const subOpacity = preset ? preset.opacity : (params.subOpacity ?? 0.7);
    const boost = params.energyBoost ?? 1.2;
    const focus = params.audioFocus || 'all';

    // 가사 감정 분석 연동 (poem-analyzer.js 활용)
    if (params.lyricMoodSync === 'on' && state.subtitle?.text) {
      if (this._lastSubtitleText !== state.subtitle.text) {
        this._lastSubtitleText = state.subtitle.text;
        this._cachedMood = analyzePoemText(state.subtitle.text);
      }
    }

    this._syncEngine('primary', primaryId, ctx);
    this._syncEngine('secondary', secondaryId, this.subCtx);

    const boostedAudio = this._boostAudio(state.audio, focus, boost);

    // 1) 메인 엔진 렌더링
    if (this.primaryInst) {
      const pDefaults = this._extractDefaults(this.primaryInst.constructor);
      if (this._cachedMood && params.lyricMoodSync === 'on') {
        pDefaults.accentColor = this._cachedMood.accentColor;
        pDefaults.primaryColor = this._cachedMood.accentColor;
        pDefaults.secondaryColor = this._cachedMood.secondaryColor;
      }
      this.primaryInst.render(ctx, { ...state, audio: boostedAudio, params: pDefaults });
    } else {
      ctx.fillStyle = state.storeState?.bgColor || '#05070c';
      ctx.fillRect(0, 0, state.width, state.height);
    }

    // 2) 서브 레이어 엔진 렌더링 및 블렌드 합성
    if (this.secondaryInst && this.subCtx) {
      this.subCtx.clearRect(0, 0, state.width, state.height);
      const sDefaults = this._extractDefaults(this.secondaryInst.constructor);
      if (this._cachedMood && params.lyricMoodSync === 'on') {
        sDefaults.accentColor = this._cachedMood.secondaryColor;
        sDefaults.primaryColor = this._cachedMood.secondaryColor;
      }
      this.secondaryInst.render(this.subCtx, { ...state, audio: boostedAudio, params: sDefaults });

      ctx.save();
      ctx.globalAlpha = Math.max(0.05, Math.min(1, subOpacity));
      ctx.globalCompositeOperation = blendMode;
      ctx.drawImage(this.subCanvas, 0, 0, state.width, state.height);
      ctx.restore();
    }
  }

  destroy() {
    this.primaryInst?.destroy?.();
    this.secondaryInst?.destroy?.();
    this.primaryInst = null;
    this.secondaryInst = null;
  }
}
