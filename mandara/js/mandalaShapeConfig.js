/**
 * [모듈 3] js/mandalaShapeConfig.js
 * 역할: 만다라의 기하학적 형태(대칭 수, 레이어 수, 꽃잎 곡률, 선 굵기, 화풍 테마, 화면 비율, 자막 설정)를
 *       관리하고, 감정 변화 시 파라미터가 뚝 끊기지 않고 부드럽게 보간(Lerp)되도록 처리합니다.
 */
window.MandalaApp = window.MandalaApp || {};

class MandalaShapeConfig {
  constructor() {
    // 사용자 설정값
    this.artStyleMode = 'auto'; // 'auto' | 'pastel' | 'sumi' | 'neon_zen'
    this.baseSymmetry = 12;
    this.autoSymmetry = true;
    this.layers = 5;
    this.petalCurve = 0.65;
    this.strokeWidth = 2.0;
    this.showParticles = true;

    // 자막 및 비율 설정
    this.aspectRatio = '16:9'; // '16:9' | '9:16'
    this.showSubtitle = true;
    this.subtitleSize = 30;

    // 실시간 보간(부드러운 전환) 상태값
    this.currentSymmetry = 12;
    this.currentBgRgb = { r: 19, g: 22, b: 32 };
    this.activeStyle = 'pastel';
    this.activePalette = ['#c7d2fe', '#fbcfe8', '#bae6fd', '#fde68a', '#ddd6fe'];
  }

  /**
   * 가사 감정 상태와 사용자 설정을 결합해 현재 프레임의 목표 형태를 부드럽게 업데이트
   */
  updateFromMood(mood, dt = 0.016) {
    const targetStyle = this.artStyleMode === 'auto' ? mood.style : this.artStyleMode;
    this.activeStyle = targetStyle;

    // 화풍별 팔레트 & 배경 결정
    if (this.artStyleMode === 'sumi') {
      this.activePalette = ['#1e293b', '#334155', '#64748b', '#94a3b8', '#cbd5e1'];
    } else if (this.artStyleMode === 'pastel') {
      this.activePalette = mood.style === 'pastel'
        ? mood.palette
        : ['#fbcfe8', '#ddd6fe', '#bae6fd', '#fde68a', '#bbf7d0'];
    } else if (this.artStyleMode === 'neon_zen') {
      this.activePalette = ['#f472b6', '#818cf8', '#38bdf8', '#fbbf24', '#34d399'];
    } else {
      this.activePalette = mood.palette;
    }

    // 대칭 수 목표치 보간
    const targetSym = (this.autoSymmetry && this.artStyleMode === 'auto')
      ? mood.symmetry
      : this.baseSymmetry;
    this.currentSymmetry += (targetSym - this.currentSymmetry) * Math.min(1, dt * 4);

    // 배경색 RGB 보간
    const targetBgHex = this.artStyleMode === 'sumi'
      ? '#f4f1ea'
      : (this.artStyleMode === 'auto' ? mood.bg : '#12151f');
    const targetRgb = this._hexToRgb(targetBgHex);

    const lerpRate = Math.min(1, dt * 3);
    this.currentBgRgb.r += (targetRgb.r - this.currentBgRgb.r) * lerpRate;
    this.currentBgRgb.g += (targetRgb.g - this.currentBgRgb.g) * lerpRate;
    this.currentBgRgb.b += (targetRgb.b - this.currentBgRgb.b) * lerpRate;
  }

  getBackgroundCss() {
    const r = Math.round(this.currentBgRgb.r);
    const g = Math.round(this.currentBgRgb.g);
    const b = Math.round(this.currentBgRgb.b);
    return `rgb(${r}, ${g}, ${b})`;
  }

  getCanvasDimensions() {
    if (this.aspectRatio === '9:16') {
      return { width: 720, height: 1280 };
    }
    return { width: 1280, height: 720 };
  }

  _hexToRgb(hex) {
    const clean = hex.replace('#', '');
    const num = parseInt(clean, 16);
    return {
      r: (num >> 16) & 255,
      g: (num >> 8) & 255,
      b: num & 255
    };
  }
}

window.MandalaApp.MandalaShapeConfig = MandalaShapeConfig;
