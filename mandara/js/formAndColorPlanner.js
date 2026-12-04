/**
 * [모듈 3] js/formAndColorPlanner.js
 * 역할: GitHub 저장소 에셋(shape_manifest.json) 로드, 로마자·한글 키워드 매칭,
 *       그리고 선택된 Shape의 기하학적 성격에 맞춰 만다라 대칭 각수(suggestedSymmetry)와
 *       링 모티프 순서(ringRecipe)를 설계합니다.
 */
window.MandalaApp = window.MandalaApp || {};

class FormAndColorPlanner {
  constructor() {
    this.manifest = { shapes: [], patterns: [] };
    this.loadedImages = new Map();
    this.registeredPaths = new Set();

    this.romanizedKeywordMap = {
      bada: ['바다', '파도', '물결'],
      sea: ['바다', '파도', '물결'],
      bam: ['밤', '달', '별', '고요'],
      night: ['밤', '달', '별'],
      byeol: ['별', '빛', '밤', '하늘'],
      star: ['별', '빛', '하늘'],
      baram: ['바람', '흐름', '봄'],
      wind: ['바람', '흐름'],
      bom: ['봄', '꽃', '잎', '사랑'],
      spring: ['봄', '꽃'],
      gaseum: ['가슴', '마음', '사랑', '심장'],
      gil: ['길', '여정', '걸음'],
      haneul: ['하늘', '별', '구름', '빛'],
      sky: ['하늘', '구름'],
      kkot: ['꽃', '봄', '사랑'],
      flower: ['꽃', '봄'],
      kkum: ['꿈', '밤', '별'],
      maeum: ['마음', '가슴', '고요', '내면'],
      nim: ['님', '그리움', '사랑', '달'],
      dal: ['달', '밤', '님'],
      segye: ['세계', '세상', '우주'],
      mul: ['물', '물결', '바다', '비'],
      water: ['물', '물결', '바다'],
      nunmul: ['눈물', '비', '그리움', '슬픔'],
      sarang: ['사랑', '마음', '님', '꽃']
    };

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
        moodKeywords: ['달', '밤', '수묵', '먹', '고요', '새벽', '그림자', '님']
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
        moodKeywords: ['불', '심장', '뜨겁', '열정', '붉은', '태양', '타오르', '가슴']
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
        moodKeywords: ['비', '눈물', '그리움', '바다', '별', '은하', '하늘', '물']
      }
    };
  }

  extractTagsFromFilename(filename) {
    const baseName = filename.replace(/\.[^/.]+$/, '').toLowerCase();
    const tokens = baseName.split(/[\s_\-\.]+/).filter(Boolean);
    const tags = new Set();

    for (const tok of tokens) {
      if (/[가-힣]/.test(tok)) tags.add(tok);
      for (const [key, korWords] of Object.entries(this.romanizedKeywordMap)) {
        if (tok === key || tok.includes(key)) {
          korWords.forEach(w => tags.add(w));
        }
      }
    }
    return Array.from(tags);
  }

  async loadManifest(manifestUrl = 'img/shape_manifest.json') {
    try {
      const res = await fetch(`${manifestUrl}?t=${Date.now()}`);
      if (res.ok) {
        const data = await res.json();
        for (const s of (data.shapes || [])) {
          const mergedTags = Array.from(new Set([...(s.moodTags || []), ...this.extractTagsFromFilename(s.file || s.name || '')]));
          await this._registerItem('shape', { ...s, moodTags: mergedTags });
        }
        for (const p of (data.patterns || [])) {
          const mergedTags = Array.from(new Set([...(p.moodTags || []), ...this.extractTagsFromFilename(p.file || p.name || '')]));
          await this._registerItem('pattern', { ...p, moodTags: mergedTags });
        }
      }
    } catch (e) {
      console.warn('shape_manifest.json fetch fallback:', e);
    }
    return this.manifest;
  }

  async importFolderFiles(fileList) {
    const validExts = /\.(png|jpe?g|webp|svg|gif)$/i;
    let addedShapes = 0, addedPatterns = 0;
    const files = Array.from(fileList).filter(f => validExts.test(f.name));
    files.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));

    for (const file of files) {
      const relPath = (file.webkitRelativePath || file.name).replace(/\\/g, '/');
      const isPattern = relPath.toLowerCase().includes('/patterns/') || /^pat[_\-]|^pattern[_\-]/i.test(file.name);
      const category = isPattern ? 'pattern' : 'shape';
      const dataUrl = await this._readFileAsDataURL(file);
      const img = await this._tryLoadImage(dataUrl);
      if (!img) continue;

      const cleanName = file.name.replace(/\.[^/.]+$/, '');
      await this._registerItem(category, {
        id: `folder_${category}_${cleanName}_${Math.floor(Math.random() * 1000)}`,
        name: file.name,
        file: relPath,
        geometryType: 'folder_asset',
        tileMode: 'repeat',
        moodTags: this.extractTagsFromFilename(file.name),
        promptHint: `geometric ${category} reference (${cleanName})`
      }, img);

      if (category === 'pattern') addedPatterns++;
      else addedShapes++;
    }
    return { addedShapes, addedPatterns };
  }

  addCustomAsset(category, name, dataUrl) {
    const id = `custom_${category}_${Date.now()}_${Math.floor(Math.random() * 100)}`;
    const item = {
      id,
      name,
      file: dataUrl,
      geometryType: 'custom',
      moodTags: this.extractTagsFromFilename(name),
      tileMode: 'repeat',
      promptHint: `custom geometric ${category} reference (${name})`
    };
    this._registerItem(category, item);
    return item;
  }

  exportManifestJson() {
    const cleanList = (arr) => arr.map(item => ({
      id: item.id,
      name: item.name,
      file: item.file.startsWith('data:') ? `img/${item.name}` : item.file,
      geometryType: item.geometryType || 'github_asset',
      tileMode: item.tileMode || 'repeat',
      moodTags: item.moodTags || [],
      promptHint: item.promptHint || ''
    }));
    return {
      version: '8.0',
      shapes: cleanList(this.manifest.shapes),
      patterns: cleanList(this.manifest.patterns)
    };
  }

  async _registerItem(category, item, preloadedImg = null) {
    const targetList = category === 'pattern' ? this.manifest.patterns : this.manifest.shapes;
    if (this.registeredPaths.has(item.file)) return;
    const img = preloadedImg || await this._tryLoadImage(item.file);
    if (!img) return;
    this.registeredPaths.add(item.file);
    this.loadedImages.set(item.id, img);
    targetList.push(item);
  }

  _tryLoadImage(src) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  _readFileAsDataURL(file) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.readAsDataURL(file);
    });
  }

  /**
   * 선택된 Shape의 이름·성격에 따라 만다라의 대칭 각수(N)와 링 모티프 배합을 도출
   */
  deriveShapeMorphology(shapeAsset) {
    const name = ((shapeAsset && (shapeAsset.id || shapeAsset.name)) || '').toLowerCase();

    if (name.includes('star') || name.includes('byeol') || name.includes('burst') || name.includes('prism')) {
      return {
        suggestedSymmetry: 16,
        ringRecipe: ['flame_3d', 'diamond_mandala', 'beads_3d', 'lotus_petal', 'gate_3d', 'scallop_3d']
      };
    }
    if (name.includes('circle') || name.includes('ring') || name.includes('bada') || name.includes('dal') || name.includes('halo')) {
      return {
        suggestedSymmetry: 12,
        ringRecipe: ['scallop_3d', 'beads_3d', 'lotus_petal', 'concentric_rings', 'gate_3d', 'diamond_mandala']
      };
    }
    if (name.includes('frame') || name.includes('arch') || name.includes('gil') || name.includes('path')) {
      return {
        suggestedSymmetry: 8,
        ringRecipe: ['gate_3d', 'arch_polygon', 'diamond_mandala', 'beads_3d', 'lotus_petal', 'scallop_3d']
      };
    }
    if (name.includes('flower') || name.includes('kkot') || name.includes('bom') || name.includes('leaf')) {
      return {
        suggestedSymmetry: 14,
        ringRecipe: ['lotus_petal', 'scallop_3d', 'beads_3d', 'lotus_petal', 'diamond_mandala', 'flame_3d']
      };
    }
    return {
      suggestedSymmetry: 12,
      ringRecipe: ['lotus_petal', 'gate_3d', 'beads_3d', 'diamond_mandala', 'scallop_3d', 'flame_3d']
    };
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
      for (let i = 0; i < this.manifest.shapes.length; i++) {
        const s = this.manifest.shapes[i];
        let score = 0;
        for (const tag of (s.moodTags || [])) {
          if (text.includes(tag)) score += 5;
        }
        if ((scene.index % this.manifest.shapes.length) === i) {
          score += 1.2;
        }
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
      let bestPat = this.manifest.patterns[scene.index % this.manifest.patterns.length];
      let bestPatScore = 0;
      for (const p of this.manifest.patterns) {
        let sc = 0;
        for (const tag of (p.moodTags || [])) {
          if (text.includes(tag)) sc += 4;
        }
        if (sc > bestPatScore) {
          bestPatScore = sc;
          bestPat = p;
        }
      }
      selectedPattern = bestPat;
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

    let autoSuggestedMode = 'expand';
    if (text.includes('사라') || text.includes('멀어') || text.includes('밤') || text.includes('기억') || audioMetrics.moodVibe === 'fading') {
      autoSuggestedMode = 'vanish';
    } else if (text.includes('고요') || text.includes('머물')) {
      autoSuggestedMode = 'single';
    }

    let effectiveMode = autoSuggestedMode;
    if (scene.manualOverride && scene.manualOverride.flowMode) {
      effectiveMode = scene.manualOverride.flowMode;
    } else if (globalConfig.flowModePolicy !== 'auto') {
      effectiveMode = globalConfig.flowModePolicy;
    }

    const shapeMorphology = this.deriveShapeMorphology(selectedShape);

    return {
      sceneId: scene.sceneId,
      selectedShape,
      selectedPattern,
      colorPresetKey,
      activeColorPreset,
      autoSuggestedMode,
      effectiveMode,
      jamoProfile: jamo,
      shapeMorphology
    };
  }
}

window.MandalaApp.FormAndColorPlanner = FormAndColorPlanner;
