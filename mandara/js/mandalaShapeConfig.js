/**
 * [모듈 5] js/mandalaShapeConfig.js
 * 역할: FHD 고정 해상도(1920x1080 / 1080x1920), 아티스트 자모 벡터 스타일 및
 *       공간 배치 파라미터, 그라디언트/노이즈/여백 설정을 관리합니다.
 */
window.MandalaApp = window.MandalaApp || {};

class MandalaShapeConfig {
  constructor() {
    this.storageKey = 'mandala_studio_v3_fhd_preset';
    this.resetToDefaults();
    this.loadFromLocalStorage();
  }

  resetToDefaults() {
    this.aspectRatio = '16:9'; // '16:9' (1920x1080) | '9:16' (1080x1920)

    // 1. Shape & 패턴
    this.shapeSelection = 'auto';
    this.shapeWeight = 0.65;
    this.patternSelection = 'auto';
    this.patternOpacity = 0.28;
    this.patternScale = 1.0;

    // 2. 아티스트 자음·모음 벡터 조형 & 공간 배치 (중심 탈피)
    this.jamoArtStyle = 'arch_monoline'; // 'arch_monoline' | 'hanok_lattice' | 'calligraphy_taper' | 'constellation_node' | 'deconstructed_shard'
    this.jamoWeight = 0.65;
    this.jamoScale = 1.0;
    this.jamoStrokeWidth = 1.8;
    this.jamoDoubleOffset = 4;

    this.jamoLayout = 'golden_spiral'; // 'golden_spiral' | 'asymmetric_drift' | 'orbit_constellation' | 'axis_split' | 'radial_ring'
    this.jamoRotationMode = 'upright_art'; // 'upright_art' | 'tangential' | 'organic_tilt' | 'counter_spin'
    this.jamoJitter = 0.35;
    this.jamoInnerHollow = 0.28;
    this.jamoCount = 10;
    this.jamoRandomSeed = 17;

    // 3. 기하학 골격 & 여백
    this.symmetry = 12;
    this.layers = 5;
    this.petalCurvature = 0.60;
    this.safeMarginZone = 'bottom';
    this.safeMarginRatio = 0.24;
    this.showSafeZoneGuide = true;

    // 4. 전개 모드
    this.flowModePolicy = 'auto';
    this.flowSpeed = 1.0;
    this.spawnInterval = 0.65;
    this.spiralTwist = 0.35;

    // 5. 예술 채색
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

    // 6. 자막 연출 (FHD 기준 스케일)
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

  // FHD 고정 해상도 반환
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
