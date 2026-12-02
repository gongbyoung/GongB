/**
 * [모듈 3] js/formAndColorPlanner.js
 * 역할: 가사·자음모음·노래 분위기를 종합하여 Shape, 패턴, 예술 채색, 전개 모드(단일/확산/소멸)를 결정합니다.
 */
window.MandalaApp = window.MandalaApp || {};

class FormAndColorPlanner {
  constructor() {
    this.manifest = { shapes: [], patterns: [] };
    this.loadedImages = new Map();

    this.colorPresets = {
      sumi_gold: {
        name: '수묵 & 금박 포인트',
        type: 'radial',
        curve: 'smooth',
        stops: [
          { pos: 0.0, color: '#14171f' },
          { pos: 0.42, color: '#2e3646' },
          { pos: 0.76, color: '#b5945b' },
          { pos: 1.0, color: '#f3efe6' }
        ],
        moodKeywords: ['달', '밤', '수묵', '먹', '고요', '새벽', '그림자']
      },
      pastel_mist: {
        name: '파스텔 수채 안개',
        type: 'radial',
        curve: 'smooth',
        stops: [
          { pos: 0.0, color: '#231e33' },
          { pos: 0.38, color: '#6b5b95' },
          { pos: 0.72, color: '#e8b4bc' },
          { pos: 1.0, color: '#f7e8e3' }
        ],
        moodKeywords: ['봄', '꽃', '사랑', '바람', '미소', '햇살', '설렘', '나무']
      },
      cinnabar_ink: {
        name: '먹빛 & 주홍(Cinnabar)',
        type: 'radial',
        curve: 'vivid',
        stops: [
          { pos: 0.0, color: '#160d12' },
          { pos: 0.40, color: '#3b1c26' },
          { pos: 0.74, color: '#c84b31' },
          { pos: 1.0, color: '#f5ebe0' }
        ],
        moodKeywords: ['불', '심장', '뜨겁', '열정', '붉은', '태양', '타오르']
      },
      midnight_brass: {
        name: '심야 인디고 & 황동',
        type: 'linear',
        curve: 'smooth',
        stops: [
          { pos: 0.0, color: '#0c1322' },
          { pos: 0.45, color: '#1e3a5f' },
          { pos: 0.78, color: '#7ea8be' },
          { pos: 1.0, color: '#e6f0f5' }
        ],
        moodKeywords: ['비', '눈물', '그리움', '바다', '별', '은하', '하늘', '하얀']
      }
    };
  }

  async loadManifest(manifestUrl = 'img/shape_manifest.json') {
    try {
      const res = await fetch(manifestUrl);
      if (res.ok) {
        this.manifest = await res.json();
        await this._preloadAssets();
      }
    } catch (e) {
      this.manifest = {
        shapes: [
          { id: 'shape_circle_zen', name: '동심원 균형 링', file: 'img/shape_circle_zen.svg', geometryType: 'circle_embrace', moodTags: ['고요', '달', '밤'], promptHint: 'concentric minimalist rings' },
          { id: 'shape_vertical_drop', name: '수직 낙하선 & 물방울', file: 'img/shape_vertical_drop.svg', geometryType: 'vertical_drop', moodTags: ['비', '눈물', '그리움'], promptHint: 'slender vertical lines with minimal teardrop' },
          { id: 'shape_prism_burst', name: '방사형 프리즘 각', file: 'img/shape_prism_burst.svg', geometryType: 'diagonal_prism', moodTags: ['불', '빛', '열정', '별'], promptHint: 'sharp angular geometric shards' },
          { id: 'shape_arch_frame', name: '비대칭 아치 & 분할면', file: 'img/shape_arch_frame.svg', geometryType: 'right_angle_cut', moodTags: ['봄', '꽃', '사랑', '바람', '나무'], promptHint: 'minimalist architectural arch' }
        ],
        patterns: [
          { id: 'pat_hanji_grid', name: '미세 창살 격자', file: 'img/patterns/pat_hanji_grid.svg', tileMode: 'repeat', promptHint: 'subtle hairline grid' },
          { id: 'pat_wave_lines', name: '동심 물결 파동선', file: 'img/patterns/pat_wave_lines.svg', tileMode: 'radial', promptHint: 'fine concentric wave lines' },
          { id: 'pat_dot_matrix', name: '미니멀 점묘 매트릭스', file: 'img/patterns/pat_dot_matrix.svg', tileMode: 'repeat', promptHint: 'sparse geometric dot matrix' }
        ]
      };
      await this._preloadAssets();
    }
    return this.manifest;
  }

  async _preloadAssets() {
    const allItems = [...(this.manifest.shapes || []), ...(this.manifest.patterns || [])];
    for (const item of allItems) {
      await this.registerImageAsset(item.id, item.file);
    }
  }

  registerImageAsset(id, src) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        this.loadedImages.set(id, img);
        resolve(img);
      };
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  addCustomAsset(category, name, dataUrl) {
    const id = `custom_${category}_${Date.now()}`;
    const item = {
      id,
      name,
      file: dataUrl,
      geometryType: 'custom',
      moodTags: [],
      tileMode: 'repeat',
      promptHint: `custom geometric ${category} reference (${name})`
    };
    if (category === 'shape') this.manifest.shapes.push(item);
    else this.manifest.patterns.push(item);
    this.registerImageAsset(id, dataUrl);
    return item;
  }

  planScene(scene, audioMetrics, globalConfig) {
    if (!scene) return null;

    const text = scene.lyricText;
    const jamo = scene.jamoProfile;

    let selectedShape = this.manifest.shapes[0] || null;
    if (globalConfig.shapeSelection && globalConfig.shapeSelection !== 'auto') {
      selectedShape = this.manifest.shapes.find(s => s.id === globalConfig.shapeSelection) || selectedShape;
    } else if (this.manifest.shapes.length > 0) {
      let bestScore = -1;
      for (const s of this.manifest.shapes) {
        let score = 0;
        for (const tag of (s.moodTags || [])) {
          if (text.includes(tag)) score += 3;
        }
        if (s.geometryType === jamo.axisDirection || s.geometryType === jamo.strokeGeometry) score += 2;
        if (scene.index > 0 && (scene.index % this.manifest.shapes.length) === this.manifest.shapes.indexOf(s)) score += 0.5;
        if (score > bestScore) {
          bestScore = score;
          selectedShape = s;
        }
      }
    }

    let selectedPattern = null;
    if (globalConfig.patternSelection === 'none') {
      selectedPattern = null;
    } else if (globalConfig.patternSelection && globalConfig.patternSelection !== 'auto') {
      selectedPattern = this.manifest.patterns.find(p => p.id === globalConfig.patternSelection) || null;
    } else if (this.manifest.patterns.length > 0) {
      selectedPattern = this.manifest.patterns[scene.index % this.manifest.patterns.length];
    }

    let colorPresetKey = globalConfig.colorThemePreset;
    if (colorPresetKey === 'auto') {
      colorPresetKey = 'sumi_gold';
      let maxHits = 0;
      for (const [key, preset] of Object.entries(this.colorPresets)) {
        const hits = preset.moodKeywords.filter(kw => text.includes(kw)).length;
        if (hits > maxHits) {
          maxHits = hits;
          colorPresetKey = key;
        }
      }
    }
    const activeColorPreset = this.colorPresets[colorPresetKey] || this.colorPresets.sumi_gold;

    let autoSuggestedMode = 'single';
    if (text.includes('사라') || text.includes('멀어') || text.includes('밤') || text.includes('기억') || audioMetrics.moodVibe === 'fading') {
      autoSuggestedMode = 'vanish';
    } else if (text.includes('퍼지') || text.includes('피어') || text.includes('불꽃') || text.includes('빛') || audioMetrics.moodVibe === 'energetic') {
      autoSuggestedMode = 'expand';
    }

    let effectiveMode = autoSuggestedMode;
    if (scene.manualOverride && scene.manualOverride.flowMode) {
      effectiveMode = scene.manualOverride.flowMode;
    } else if (globalConfig.flowModePolicy !== 'auto') {
      effectiveMode = globalConfig.flowModePolicy;
    }

    return {
      sceneId: scene.sceneId,
      selectedShape,
      selectedPattern,
      colorPresetKey,
      activeColorPreset,
      autoSuggestedMode,
      effectiveMode,
      jamoProfile: jamo
    };
  }
}

window.MandalaApp.FormAndColorPlanner = FormAndColorPlanner;
