/**
 * [모듈 5] js/mandalaShapeConfig.js
 * 역할: PARAM_SCHEMA 및 레이어 포함/제외(Include/Exclude) 토글, 자모 점 연결(Node Connect),
 *       자음 사각형 틀 오목·볼록(Concave/Convex) 변형 및 재연결 설정을 관리합니다.
 */
window.MandalaApp = window.MandalaApp || {};

window.MandalaApp.PARAM_SCHEMA = [
  // 전환 설정
  { key: 'transitionOverlapSec', el: 'transitionOverlapRange', valEl: 'transitionOverlapVal', type: 'float', default: 1.8 },
  { key: 'flowSpeed', el: 'flowSpeedRange', valEl: 'flowSpeedVal', type: 'float', default: 1.0 },
  { key: 'spawnInterval', el: 'spawnIntervalRange', valEl: 'spawnIntervalVal', type: 'float', default: 0.65 },
  { key: 'spiralTwist', el: 'spiralTwistRange', valEl: 'spiralTwistVal', type: 'float', default: 0.35 },

  // Shape 4축 심층 적용
  { key: 'shapeSymmetrySync', el: 'shapeSymmetrySyncRange', valEl: 'shapeSymmetrySyncVal', type: 'percent', default: 0.70 },
  { key: 'shapeMotifWeight', el: 'shapeMotifWeightRange', valEl: 'shapeMotifWeightVal', type: 'percent', default: 0.75 },
  { key: 'shapeRadialModulation', el: 'shapeRadialModRange', valEl: 'shapeRadialModVal', type: 'percent', default: 0.45 },
  { key: 'shapeStampRepeat', el: 'shapeStampRepeatRange', valEl: 'shapeStampRepeatVal', type: 'percent', default: 0.40 },
  { key: 'shapeWeight', el: 'shapeWeightRange', valEl: 'shapeWeightVal', type: 'percent', default: 0.55 },
  { key: 'shapeScale', el: 'shapeScaleRange', valEl: 'shapeScaleVal', type: 'float', default: 1.0 },
  { key: 'shapeGamma', el: 'shapeGammaRange', valEl: 'shapeGammaVal', type: 'float', default: 1.35 },
  { key: 'shapeContrast', el: 'shapeContrastRange', valEl: 'shapeContrastVal', type: 'percent', default: 1.15 },

  // 패턴
  { key: 'patternOpacity', el: 'patternOpacityRange', valEl: 'patternOpacityVal', type: 'percent', default: 0.24 },
  { key: 'patternGamma', el: 'patternGammaRange', valEl: 'patternGammaVal', type: 'float', default: 1.55 },
  { key: 'patternScale', el: 'patternScaleRange', valEl: 'patternScaleVal', type: 'float', default: 1.0 },

  // 3D 셰이딩 & 골격
  { key: 'depth3D', el: 'depth3DRange', valEl: 'depth3DVal', type: 'percentFloat', default: 0.85 },
  { key: 'tilt3D', el: 'tilt3DRange', valEl: 'tilt3DVal', type: 'percentFloat', default: 0.35 },
  { key: 'skeletonOpacity', el: 'skeletonOpacityRange', valEl: 'skeletonOpacityVal', type: 'percent', default: 0.90 },
  { key: 'symmetry', el: 'symmetryRange', valEl: 'symmetryVal', type: 'int', default: 12 },
  { key: 'layers', el: 'layersRange', valEl: 'layersVal', type: 'int', default: 6 },
  { key: 'petalCurvature', el: 'petalCurveRange', valEl: 'petalCurveVal', type: 'float', default: 0.68 },
  { key: 'safeMarginRatio', el: 'safeMarginRatioRange', valEl: 'safeMarginRatioVal', type: 'percent', default: 0.24 },

  // 아티스트 자모 & 점 연결 & 오목/볼록 사각형 틀 변형
  { key: 'jamoDeformAmount', el: 'jamoDeformRange', valEl: 'jamoDeformVal', type: 'percent', default: 0.50 },
  { key: 'jamoWeight', el: 'jamoWeightRange', valEl: 'jamoWeightVal', type: 'percent', default: 0.42 },
  { key: 'jamoSelfSpinSpeed', el: 'jamoSelfSpinRange', valEl: 'jamoSelfSpinVal', type: 'float', default: 0.70 },
  { key: 'jamoShadowBlur', el: 'jamoShadowBlurRange', valEl: 'jamoShadowBlurVal', type: 'int', default: 12 },
  { key: 'jamoStrokeWidth', el: 'jamoStrokeRange', valEl: 'jamoStrokeVal', type: 'float', default: 1.4 },
  { key: 'jamoDoubleOffset', el: 'jamoDoubleOffsetRange', valEl: 'jamoDoubleOffsetVal', type: 'int', default: 4 },
  { key: 'jamoScale', el: 'jamoScaleRange', valEl: 'jamoScaleVal', type: 'float', default: 0.72 },
  { key: 'jamoCount', el: 'jamoCountRange', valEl: 'jamoCountVal', type: 'int', default: 8 },
  { key: 'jamoJitter', el: 'jamoJitterRange', valEl: 'jamoJitterVal', type: 'percent', default: 0.20 },
  { key: 'jamoInnerHollow', el: 'jamoInnerHollowRange', valEl: 'jamoInnerHollowVal', type: 'percent', default: 0.36 },

  // 자모 점 연결 & 오목/볼록 틀 변형 수치
  { key: 'jamoConnectAlpha', el: 'jamoConnectAlphaRange', valEl: 'jamoConnectAlphaVal', type: 'percent', default: 0.65 },
  { key: 'jamoConnectStep', el: 'jamoConnectStepRange', valEl: 'jamoConnectStepVal', type: 'int', default: 1 },
  { key: 'jamoRadialRepeat', el: 'jamoRadialRepeatRange', valEl: 'jamoRadialRepeatVal', type: 'int', default: 6 },
  { key: 'frameConcaveConvex', el: 'frameConcaveConvexRange', valEl: 'frameConcaveConvexVal', type: 'float', default: 0.55 },
  { key: 'frameReconnectAlpha', el: 'frameReconnectAlphaRange', valEl: 'frameReconnectAlphaVal', type: 'percent', default: 0.60 },

  // 채색 & 자막
  { key: 'inkTrailAlpha', el: 'inkTrailRange', valEl: 'inkTrailVal', type: 'percent', default: 0.24 },
  { key: 'audioColorShift', el: 'audioColorShiftRange', valEl: 'audioColorShiftVal', type: 'percent', default: 0.15 },
  { key: 'subtitleSize', el: 'subtitleSizeRange', valEl: 'subtitleSizeVal', type: 'int', default: 48 }
];

class MandalaShapeConfig {
  constructor() {
    this.storageKey = 'mandala_studio_v9_3d_preset';
    this.resetToDefaults();
    this.loadFromLocalStorage();
  }

  resetToDefaults() {
    this.aspectRatio = '16:9';

    for (const item of window.MandalaApp.PARAM_SCHEMA) {
      this[item.key] = item.default;
    }

    // [넣을 것 / 뺄 것 선택 스위치] - 3D 스튜디오에서 각 요소를 켜고 끌 수 있음
    this.includeLayers = {
      temple3D: true,        // 3D 성전 만다라 링 골격
      githubShape: true,     // GitHub Shape 이미지 레이어
      patternLayer: true,    // 배경/문양 패턴 레이어
      jamoGlyphs: true,      // 아티스트 자모 벡터 글리프
      jamoPointWeb: true,    // 자모 점끼리 연결 + 중심 원형 회전 루프
      concaveFrame: true,    // 자음 사각형 틀 오목·볼록 변형 및 재연결
      noiseTexture: true     // 다중 노이즈 질감
    };

    // 자모 점 연결 & 오목·볼록 사각형 틀 옵션
    this.jamoConnectMode = 'sequential_ring'; // 'sequential_ring' | 'star_skip' | 'center_spoke'
    this.jamoConnectCurve = 'smooth';         // 'smooth' | 'straight' | 'zig_zag'
    this.frameDeformMode = 'mixed_wave';      // 'mixed_wave' | 'concave_pinch' | 'convex_bulge'
    this.frameReconnectMode = 'vertices_loop'; // 'vertices_loop' | 'midpoints_web' | 'both'

    this.shapeSelection = 'auto';
    this.shapeBlendMode = 'screen';
    this.patternSelection = 'auto';
    this.patternTileMode = 'auto';

    this.jamoSyncTarget = 'active_char_first';
    this.jamoArtStyle = 'seal_abstract';
    this.jamoLayout = 'orbit_constellation';
    this.jamoRotationMode = 'tangential';
    this.jamoRandomSeed = 17;

    this.skeletonStyle = 'sacred_3d_temple';
    this.safeMarginZone = 'bottom';
    this.showSafeZoneGuide = true;

    this.flowModePolicy = 'auto';
    this.transitionMode = 'dual_wave';

    this.colorThemePreset = 'auto';
    this.gradientGraph = {
      type: 'radial',
      curve: 'smooth',
      stops: [
        { pos: 0.00, color: '#121620' },
        { pos: 0.38, color: '#2b3648' },
        { pos: 0.72, color: '#c86d51' },
        { pos: 1.00, color: '#f2ede4' }
      ]
    };

    this.noiseLayers = {
      filmGrain: 0.22,
      organicFlow: 0.28,
      paperFiber: 0.18,
      scale: 1.2,
      speed: 0.4
    };

    this.autoSubtitleContrast = true;
    this.showSubtitle = true;
    this.subtitleMode = 'single_char_cut';

    this.currentGradientStops = JSON.parse(JSON.stringify(this.gradientGraph.stops));
  }

  updateColorInterpolation(plan, dt = 0.016) {
    if (!plan) return;
    const targetStops = this.colorThemePreset === 'auto'
      ? plan.activeColorPreset.stops
      : this.gradientGraph.stops;

    const rate = Math.min(1, dt * 2.2);
    for (let i = 0; i < 4; i++) {
      const cur = this.currentGradientStops[i];
      const tgt = targetStops[i] || targetStops[targetStops.length - 1];
      cur.pos += (tgt.pos - cur.pos) * rate;
      cur.color = this._lerpHex(cur.color, tgt.color, rate);
    }
  }

  getCanvasDimensions() {
    return this.aspectRatio === '9:16'
      ? { width: 1080, height: 1920 }
      : { width: 1920, height: 1080 };
  }

  saveToLocalStorage() {
    try {
      const data = { ...this };
      delete data.storageKey;
      localStorage.setItem(this.storageKey, JSON.stringify(data));
      return true;
    } catch (e) {
      return false;
    }
  }

  loadFromLocalStorage() {
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (!raw) return false;
      const data = JSON.parse(raw);
      Object.assign(this, data);
      this.includeLayers = {
        temple3D: true,
        githubShape: true,
        patternLayer: true,
        jamoGlyphs: true,
        jamoPointWeb: true,
        concaveFrame: true,
        noiseTexture: true,
        ...(data.includeLayers || {})
      };
      if (data.gradientGraph && data.gradientGraph.stops) {
        this.currentGradientStops = JSON.parse(JSON.stringify(data.gradientGraph.stops));
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  _lerpHex(hexA, hexB, t) {
    const a = this._hexToRgb(hexA);
    const b = this._hexToRgb(hexB);
    const r = Math.round(a.r + (b.r - a.r) * t);
    const g = Math.round(a.g + (b.g - a.g) * t);
    const bl = Math.round(a.b + (b.b - a.b) * t);
    return `#${[r, g, bl].map(v => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('')}`;
  }

  _hexToRgb(hex) {
    const clean = (hex || '#000000').replace('#', '');
    const num = parseInt(clean, 16);
    return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
  }
}

window.MandalaApp.MandalaShapeConfig = MandalaShapeConfig;
