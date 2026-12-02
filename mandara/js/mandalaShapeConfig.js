/**
 * [모듈 5] js/mandalaShapeConfig.js
 * 역할: 웹 UI에서 조절 가능한 모든 설정값(Shape/패턴 비중, 자음·모음 조형,
 *       3가지 전개 모드, 그라디언트 그래프 4스톱, 다중 노이즈, 안전 여백, 프리셋 localStorage 저장)을 관리합니다.
 */
window.MandalaApp = window.MandalaApp || {};

class MandalaShapeConfig {
  constructor() {
    this.storageKey = 'mandala_studio_v2_preset';
    this.resetToDefaults();
    this.loadFromLocalStorage();
  }

  resetToDefaults() {
    this.aspectRatio = '16:9';

    // 1. Shape & 패턴 & 자음모음 혼합 비율
    this.shapeSelection = 'auto';
    this.shapeWeight = 0.65;
    this.patternSelection = 'auto';
    this.patternOpacity = 0.28;
    this.patternScale = 1.0;

    this.jamoWeight = 0.55;
    this.jamoLayout = 'radial_ring'; // 'radial_ring' | 'axis_split' | 'orbit_constellation'
    this.jamoStrokeWidth = 2.0;

    // 2. 기하학 골격 & 여백
    this.symmetry = 12;
    this.layers = 5;
    this.petalCurvature = 0.60;
    this.safeMarginZone = 'bottom';
    this.safeMarginRatio = 0.24;

    // 3. 전개 모드 (하나 만들기 / 무한 생성 / 무한 소멸)
    this.flowModePolicy = 'auto'; // 'auto' | 'single' | 'expand' | 'vanish'
    this.flowSpeed = 1.0;
    this.spawnInterval = 0.65;
    this.spiralTwist = 0.35;

    // 4. 예술 채색: 그라디언트 그래프 & 다중 노이즈
    this.colorThemePreset = 'auto';
    this.gradientGraph = {
      type: 'radial', // 'radial' | 'linear'
      curve: 'smooth', // 'smooth' | 'linear' | 'vivid'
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

    this.inkTrailAlpha = 0.24;
    this.audioColorShift = 0.15;
    this.autoSubtitleContrast = true;

    // 5. 자막 연출
    this.showSubtitle = true;
    this.subtitleMode = 'single_char_cut'; // 'single_char_cut' | 'typewriter_line' | 'full_line'
    this.subtitleSize = 34;

    // 실시간 보간 상태
    this.currentGradientStops = JSON.parse(JSON.stringify(this.gradientGraph.stops));
  }

  /**
   * 그라디언트 그래프의 스톱 색상을 목표 프리셋으로 부드럽게 보간
   */
  updateColorInterpolation(plan, dt = 0.016) {
    if (!plan) return;
    const targetStops = this.colorThemePreset === 'auto'
      ? plan.activeColorPreset.stops
      : this.gradientGraph.stops;

    const rate = Math.min(1, dt * 3.5);
    for (let i = 0; i < 4; i++) {
      const cur = this.currentGradientStops[i];
      const tgt = targetStops[i] || targetStops[targetStops.length - 1];
      cur.pos += (tgt.pos - cur.pos) * rate;
      cur.color = this._lerpHex(cur.color, tgt.color, rate);
    }
  }

  getCanvasDimensions() {
    return this.aspectRatio === '9:16'
      ? { width: 720, height: 1280 }
      : { width: 1280, height: 720 };
  }

  saveToLocalStorage() {
    try {
      const payload = {
        aspectRatio: this.aspectRatio,
        shapeSelection: this.shapeSelection,
        shapeWeight: this.shapeWeight,
        patternSelection: this.patternSelection,
        patternOpacity: this.patternOpacity,
        patternScale: this.patternScale,
        jamoWeight: this.jamoWeight,
        jamoLayout: this.jamoLayout,
        jamoStrokeWidth: this.jamoStrokeWidth,
        symmetry: this.symmetry,
        layers: this.layers,
        petalCurvature: this.petalCurvature,
        safeMarginZone: this.safeMarginZone,
        safeMarginRatio: this.safeMarginRatio,
        flowModePolicy: this.flowModePolicy,
        flowSpeed: this.flowSpeed,
        spawnInterval: this.spawnInterval,
        spiralTwist: this.spiralTwist,
        colorThemePreset: this.colorThemePreset,
        gradientGraph: this.gradientGraph,
        noiseLayers: this.noiseLayers,
        inkTrailAlpha: this.inkTrailAlpha,
        audioColorShift: this.audioColorShift,
        autoSubtitleContrast: this.autoSubtitleContrast,
        showSubtitle: this.showSubtitle,
        subtitleMode: this.subtitleMode,
        subtitleSize: this.subtitleSize
      };
      localStorage.setItem(this.storageKey, JSON.stringify(payload));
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
