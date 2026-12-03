/**
 * [모듈 5] js/mandalaShapeConfig.js
 */
window.MandalaApp = window.MandalaApp || {};

class MandalaShapeConfig {
  constructor() {
    this.storageKey = 'mandala_studio_v7_3d_modular_preset';
    this.resetToDefaults();
    this.loadFromLocalStorage();
  }

  resetToDefaults() {
    this.aspectRatio = '16:9';

    // Shape & 패턴 + 감마/대비 세선화 필터
    this.shapeSelection = 'auto';
    this.shapeWeight = 0.65;
    this.shapeScale = 1.0;
    this.shapeBlendMode = 'screen';
    this.shapeGamma = 1.35;
    this.shapeContrast = 1.15;

    this.patternSelection = 'auto';
    this.patternTileMode = 'auto';
    this.patternOpacity = 0.24;
    this.patternScale = 1.0;
    this.patternGamma = 1.55;

    // 아티스트 자모 (3D 만다라 구조와 어우러지는 보조·장식 레이어)
    this.jamoSyncTarget = 'active_char_first';
    this.jamoArtStyle = 'seal_abstract';
    this.jamoDeformAmount = 0.50;
    this.jamoShadowBlur = 12;
    this.jamoWeight = 0.35;
    this.jamoScale = 0.70;
    this.jamoStrokeWidth = 1.4;
    this.jamoDoubleOffset = 4;

    this.jamoLayout = 'orbit_constellation';
    this.jamoRotationMode = 'tangential';
    this.jamoSelfSpinSpeed = 0.70;
    this.jamoJitter = 0.20;
    this.jamoInnerHollow = 0.36;
    this.jamoCount = 8;
    this.jamoRandomSeed = 17;

    // 3D 입체 셰이딩 & 성전 만다라 링 설정 (v10 융합 핵심)
    this.skeletonStyle = 'sacred_3d_temple';
    this.depth3D = 0.80;
    this.tilt3D = 0.35;
    this.skeletonOpacity = 0.92;
    this.symmetry = 12;
    this.layers = 6;
    this.petalCurvature = 0.68;
    this.safeMarginZone = 'bottom';
    this.safeMarginRatio = 0.24;
    this.showSafeZoneGuide = true;

    // 전개 모드
    this.flowModePolicy = 'auto';
    this.flowSpeed = 1.0;
    this.spawnInterval = 0.65;
    this.spiralTwist = 0.35;

    // 예술 채색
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

    this.inkTrailAlpha = 0.24;
    this.audioColorShift = 0.15;
    this.autoSubtitleContrast = true;

    // 자막 연출
    this.showSubtitle = true;
    this.subtitleMode = 'single_char_cut';
    this.subtitleSize = 48;

    this.currentGradientStops = JSON.parse(JSON.stringify(this.gradientGraph.stops));
  }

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
