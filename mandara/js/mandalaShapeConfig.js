/**
 * [모듈 5] js/mandalaShapeConfig.js
 * 역할: PARAM_SCHEMA(한글 라벨 포함) 및 배경 채색과 분리된 '만다라 전용 경계선 색·내부 채색(4색 팔레트/그라디언트)',
 *       레이어 토글, 3D 셰이딩, 자모 점 연결·오목볼록 변형, 전체 설정 직렬화/복원을 관리합니다.
 */
window.MandalaApp = window.MandalaApp || {};

window.MandalaApp.PARAM_SCHEMA = [
  // 전환 설정
  { key: 'transitionOverlapSec', label: '전환 겹침 시간', el: 'transitionOverlapRange', valEl: 'transitionOverlapVal', type: 'float', default: 1.6 },
  { key: 'flowSpeed', label: '전개 속도', el: 'flowSpeedRange', valEl: 'flowSpeedVal', type: 'float', default: 1.0 },
  { key: 'spawnInterval', label: '파동 방출 간격', el: 'spawnIntervalRange', valEl: 'spawnIntervalVal', type: 'float', default: 0.9 },
  { key: 'spiralTwist', label: '소용돌이 비틀림', el: 'spiralTwistRange', valEl: 'spiralTwistVal', type: 'float', default: 0.25 },

  // 만다라 전용 경계선 & 내부 채색 파라미터 (배경과 독립 제어)
  { key: 'mandalaFillOpacity', label: '만다라 내부 채색 불투명도', el: 'mandalaFillOpacityRange', valEl: 'mandalaFillOpacityVal', type: 'percent', default: 0.86 },
  { key: 'mandalaStrokeWidth', label: '만다라 경계선 굵기', el: 'mandalaStrokeWidthRange', valEl: 'mandalaStrokeWidthVal', type: 'float', default: 1.6 },
  { key: 'mandalaStrokeOpacity', label: '만다라 경계선 선명도', el: 'mandalaStrokeOpacityRange', valEl: 'mandalaStrokeOpacityVal', type: 'percent', default: 0.92 },
  { key: 'mandalaColorRichness', label: '만다라 내부 그라디언트 입체감', el: 'mandalaColorRichnessRange', valEl: 'mandalaColorRichnessVal', type: 'percent', default: 0.65 },

  // Shape 4축 + 변형 파라미터
  { key: 'shapeSymmetrySync', label: 'Shape 대칭각 연동', el: 'shapeSymmetrySyncRange', valEl: 'shapeSymmetrySyncVal', type: 'percent', default: 0.70 },
  { key: 'shapeMotifWeight', label: 'Shape 모티프 반영', el: 'shapeMotifWeightRange', valEl: 'shapeMotifWeightVal', type: 'percent', default: 0.75 },
  { key: 'shapeRadialModulation', label: 'Shape 방위각 변조', el: 'shapeRadialModRange', valEl: 'shapeRadialModVal', type: 'percent', default: 0.35 },
  { key: 'shapeStampRepeat', label: 'Shape 조각 스탬프', el: 'shapeStampRepeatRange', valEl: 'shapeStampRepeatVal', type: 'percent', default: 0.30 },
  { key: 'shapeWaveFreq', label: '파동 주파수', el: 'shapeWaveFreqRange', valEl: 'shapeWaveFreqVal', type: 'int', default: 3 },
  { key: 'shapeTwistSkew', label: '층별 나선 꼬임', el: 'shapeTwistSkewRange', valEl: 'shapeTwistSkewVal', type: 'float', default: 0.20 },
  { key: 'shapeLayerScaleMod', label: '층 스케일 리듬', el: 'shapeLayerScaleModRange', valEl: 'shapeLayerScaleModVal', type: 'percent', default: 0.15 },
  { key: 'shapeWeight', label: '중앙 Shape 알파', el: 'shapeWeightRange', valEl: 'shapeWeightVal', type: 'percent', default: 0.55 },
  { key: 'shapeScale', label: '중앙 Shape 배율', el: 'shapeScaleRange', valEl: 'shapeScaleVal', type: 'float', default: 1.0 },
  { key: 'shapeGamma', label: 'Shape 감마(세선화)', el: 'shapeGammaRange', valEl: 'shapeGammaVal', type: 'float', default: 1.35 },
  { key: 'shapeContrast', label: 'Shape 대비', el: 'shapeContrastRange', valEl: 'shapeContrastVal', type: 'percent', default: 1.15 },

  // 패턴
  { key: 'patternOpacity', label: '패턴 알파', el: 'patternOpacityRange', valEl: 'patternOpacityVal', type: 'percent', default: 0.22 },
  { key: 'patternGamma', label: '패턴 감마', el: 'patternGammaRange', valEl: 'patternGammaVal', type: 'float', default: 1.55 },
  { key: 'patternScale', label: '패턴 크기', el: 'patternScaleRange', valEl: 'patternScaleVal', type: 'float', default: 1.0 },

  // 3D 셰이딩 & 골격
  { key: 'depth3D', label: '3D 입체 깊이', el: 'depth3DRange', valEl: 'depth3DVal', type: 'percentFloat', default: 0.85 },
  { key: 'tilt3D', label: '3D 원근 틸트', el: 'tilt3DRange', valEl: 'tilt3DVal', type: 'percentFloat', default: 0.30 },
  { key: 'skeletonOpacity', label: '3D 만다라 전체 강도', el: 'skeletonOpacityRange', valEl: 'skeletonOpacityVal', type: 'percent', default: 0.92 },
  { key: 'symmetry', label: '기준 대칭 각수', el: 'symmetryRange', valEl: 'symmetryVal', type: 'int', default: 12 },
  { key: 'layers', label: '만다라 층수', el: 'layersRange', valEl: 'layersVal', type: 'int', default: 6 },
  { key: 'petalCurvature', label: '쉐이프 곡률', el: 'petalCurveRange', valEl: 'petalCurveVal', type: 'float', default: 0.65 },
  { key: 'safeMarginRatio', label: '안전 여백 비율', el: 'safeMarginRatioRange', valEl: 'safeMarginRatioVal', type: 'percent', default: 0.24 },

  // 아티스트 자모 & 점 연결 & 오목/볼록 틀 변형
  { key: 'jamoDeformAmount', label: '자모 예술 변형률', el: 'jamoDeformRange', valEl: 'jamoDeformVal', type: 'percent', default: 0.50 },
  { key: 'jamoWeight', label: '자모 글리프 비중', el: 'jamoWeightRange', valEl: 'jamoWeightVal', type: 'percent', default: 0.38 },
  { key: 'jamoSelfSpinSpeed', label: '자모 자체 회전', el: 'jamoSelfSpinRange', valEl: 'jamoSelfSpinVal', type: 'float', default: 0.55 },
  { key: 'jamoShadowBlur', label: '자모 그림자 깊이', el: 'jamoShadowBlurRange', valEl: 'jamoShadowBlurVal', type: 'int', default: 12 },
  { key: 'jamoStrokeWidth', label: '자모 획 굵기', el: 'jamoStrokeRange', valEl: 'jamoStrokeVal', type: 'float', default: 1.4 },
  { key: 'jamoDoubleOffset', label: '자모 이중선 오프셋', el: 'jamoDoubleOffsetRange', valEl: 'jamoDoubleOffsetVal', type: 'int', default: 4 },
  { key: 'jamoScale', label: '자모 크기 배율', el: 'jamoScaleRange', valEl: 'jamoScaleVal', type: 'float', default: 0.70 },
  { key: 'jamoCount', label: '자모 개수', el: 'jamoCountRange', valEl: 'jamoCountVal', type: 'int', default: 8 },
  { key: 'jamoJitter', label: '자모 흔들림', el: 'jamoJitterRange', valEl: 'jamoJitterVal', type: 'percent', default: 0.18 },
  { key: 'jamoInnerHollow', label: '자모 중심 비움', el: 'jamoInnerHollowRange', valEl: 'jamoInnerHollowVal', type: 'percent', default: 0.36 },

  { key: 'jamoConnectAlpha', label: '자모 점 연결 농도', el: 'jamoConnectAlphaRange', valEl: 'jamoConnectAlphaVal', type: 'percent', default: 0.55 },
  { key: 'jamoConnectStep', label: '점 건너뛰기 간격', el: 'jamoConnectStepRange', valEl: 'jamoConnectStepVal', type: 'int', default: 1 },
  { key: 'jamoRadialRepeat', label: '중심 원형 회전 복제', el: 'jamoRadialRepeatRange', valEl: 'jamoRadialRepeatVal', type: 'int', default: 6 },
  { key: 'frameConcaveConvex', label: '사각틀 오목·볼록', el: 'frameConcaveConvexRange', valEl: 'frameConcaveConvexVal', type: 'float', default: 0.55 },
  { key: 'frameReconnectAlpha', label: '틀 재연결 농도', el: 'frameReconnectAlphaRange', valEl: 'frameReconnectAlphaVal', type: 'percent', default: 0.50 },

  // 네온 발광
  { key: 'neonGlowStrength', label: '네온 글로우 강도', el: 'neonGlowRange', valEl: 'neonGlowVal', type: 'percent', default: 0.40 },
  { key: 'neonCoreBoost', label: '네온 코어 광량', el: 'neonCoreRange', valEl: 'neonCoreVal', type: 'percent', default: 0.45 },
  { key: 'neonPulseSpeed', label: '네온 펄스 속도', el: 'neonPulseRange', valEl: 'neonPulseVal', type: 'float', default: 1.2 },

  // 수채화 · 유화 · 점묘화
  { key: 'watercolorBlur', label: '수채화 흐림', el: 'watercolorBlurRange', valEl: 'watercolorBlurVal', type: 'percent', default: 0.22 },
  { key: 'watercolorBleed', label: '수채화 번짐', el: 'watercolorBleedRange', valEl: 'watercolorBleedVal', type: 'percent', default: 0.25 },
  { key: 'oilImpasto', label: '유화 임파스토', el: 'oilImpastoRange', valEl: 'oilImpastoVal', type: 'percent', default: 0.25 },
  { key: 'oilBrushSize', label: '유화 붓 크기', el: 'oilBrushSizeRange', valEl: 'oilBrushSizeVal', type: 'float', default: 1.0 },
  { key: 'pointillismDensity', label: '점묘화 밀도', el: 'pointillismRange', valEl: 'pointillismVal', type: 'percent', default: 0.18 },
  { key: 'pointillismDotSize', label: '점묘화 점 크기', el: 'pointillismDotRange', valEl: 'pointillismDotVal', type: 'float', default: 1.0 },

  // 채색 & 자막
  { key: 'inkTrailAlpha', label: '수묵 잔상 깊이', el: 'inkTrailRange', valEl: 'inkTrailVal', type: 'percent', default: 0.24 },
  { key: 'audioColorShift', label: '중음 색상 이동', el: 'audioColorShiftRange', valEl: 'audioColorShiftVal', type: 'percent', default: 0.15 },
  { key: 'subtitleSize', label: '자막 크기', el: 'subtitleSizeRange', valEl: 'subtitleSizeVal', type: 'int', default: 48 }
];

class MandalaShapeConfig {
  constructor() {
    this.storageKey = 'mandala_studio_v14_mandala_color_preset';
    this.resetToDefaults();
    this.loadFromLocalStorage();
  }

  resetToDefaults() {
    this.aspectRatio = '16:9';

    for (const item of window.MandalaApp.PARAM_SCHEMA) {
      this[item.key] = item.default;
    }

    // 만다라 전용 채색 설정 (경계선 색 + 내부 채색 4색 멀티 팔레트)
    this.mandalaColorMode = 'independent'; // 'independent' (만다라 독립 4색+경계선) | 'follow_bg' (배경 테마 연동) | 'complement_bg' (배경 보색 대비)
    this.mandalaFillStyle = 'radial_petal_grad'; // 'radial_petal_grad' | 'solid_faceted' | 'wire_only'
    this.mandalaStrokeColor = '#ffd98a';   // 만다라 경계선 색 (기본 금빛 림)
    this.mandalaFillColors = [
      '#1e3a5f', // 내부 채색 1 (코어·기저)
      '#2e6f95', // 내부 채색 2 (꽃잎 주조)
      '#d97742', // 내부 채색 3 (다이아·관문 포인트)
      '#f4d58d'  // 내부 채색 4 (구슬·하이라이트)
    ];

    this.includeLayers = {
      temple3D: true,
      githubShape: true,
      patternLayer: true,
      jamoGlyphs: true,
      jamoPointWeb: true,
      concaveFrame: true,
      noiseTexture: true
    };

    this.shapeMorphMode = 'faceted_star';
    this.neonColorMode = 'theme_sync';

    this.jamoConnectMode = 'sequential_ring';
    this.jamoConnectCurve = 'straight';
    this.frameDeformMode = 'mixed_wave';
    this.frameReconnectMode = 'vertices_loop';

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

    // 배경 그라디언트 설정
    this.colorThemePreset = 'auto';
    this.gradientGraph = {
      type: 'radial',
      curve: 'smooth',
      stops: [
        { pos: 0.00, color: '#0d111a' },
        { pos: 0.38, color: '#1b2436' },
        { pos: 0.72, color: '#4a354f' },
        { pos: 1.00, color: '#141824' }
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
    this.currentMandalaColors = [...this.mandalaFillColors];
    this.currentMandalaStroke = this.mandalaStrokeColor;
  }

  getModifiedSchemaItems() {
    const modified = [];
    for (const item of window.MandalaApp.PARAM_SCHEMA) {
      const cur = this[item.key];
      const def = item.default;
      if (Math.abs(cur - def) > 0.001) {
        modified.push({ ...item, current: cur });
      }
    }
    return modified;
  }

  resetSingleParam(key) {
    const item = window.MandalaApp.PARAM_SCHEMA.find(i => i.key === key);
    if (item) {
      this[item.key] = item.default;
    }
  }

  updateColorInterpolation(plan, dt = 0.016) {
    if (!plan) return;
    const rate = Math.min(1, dt * 2.5);

    // 1. 배경 그라디언트 보간
    const targetBgStops = this.colorThemePreset === 'auto'
      ? plan.activeColorPreset.stops
      : this.gradientGraph.stops;

    for (let i = 0; i < 4; i++) {
      const cur = this.currentGradientStops[i];
      const tgt = targetBgStops[i] || targetBgStops[targetBgStops.length - 1];
      cur.pos += (tgt.pos - cur.pos) * rate;
      cur.color = this._lerpHex(cur.color, tgt.color, rate);
    }

    // 2. 만다라 전용 내부 채색(4색) 및 경계선 색 보간
    let targetMandalaPalette = this.mandalaFillColors;
    let targetStroke = this.mandalaStrokeColor;

    if (this.mandalaColorMode === 'follow_bg') {
      targetMandalaPalette = targetBgStops.map(s => s.color);
      targetStroke = targetBgStops[3]?.color || '#ffffff';
    } else if (this.mandalaColorMode === 'complement_bg') {
      targetMandalaPalette = targetBgStops.map(s => this._invertWarmCoolHex(s.color));
      targetStroke = this._invertWarmCoolHex(targetBgStops[2]?.color || '#ffd98a');
    }

    for (let i = 0; i < 4; i++) {
      this.currentMandalaColors[i] = this._lerpHex(
        this.currentMandalaColors[i] || targetMandalaPalette[i],
        targetMandalaPalette[i] || '#ffffff',
        rate
      );
    }
    this.currentMandalaStroke = this._lerpHex(this.currentMandalaStroke, targetStroke, rate);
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
      if (Array.isArray(data.mandalaFillColors) && data.mandalaFillColors.length === 4) {
        this.currentMandalaColors = [...data.mandalaFillColors];
      }
      if (data.mandalaStrokeColor) {
        this.currentMandalaStroke = data.mandalaStrokeColor;
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  _invertWarmCoolHex(hex) {
    const { r, g, b } = this._hexToRgb(hex);
    const nr = Math.min(255, Math.max(35, 255 - r + 40));
    const ng = Math.min(255, Math.max(35, 255 - g + 35));
    const nb = Math.min(255, Math.max(35, 255 - b + 30));
    return `#${[nr, ng, nb].map(v => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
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
