/**
 * [모듈 3] js/formAndColorPlanner.js
 * 역할: 1) GitHub 에셋 로드 및 로마자·한글 키워드 매칭,
 *       2) 가사 한 줄마다 완전히 다른 한 점의 만다라 작품이 되도록 고유 구조 지문(sceneDNA:
 *          대칭각·층수·링 조합·곡률·자모 배치/연결/오목볼록 모드·고유 조색 팔레트)을 생성합니다.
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

    this.wordHueLexicon = [
      { words: ['불', '붉은', '뜨겁', '심장', '열정', '태양', '노을', '단풍'], hue: 12, sat: 78, light: 54 },
      { words: ['금', '황금', '햇살', '빛', '찬란', '별', '왕관'], hue: 42, sat: 82, light: 58 },
      { words: ['봄', '잎', '나무', '숲', '풀', '초록', '새싹', '자연'], hue: 138, sat: 58, light: 48 },
      { words: ['바다', '파도', '물결', '비', '눈물', '하늘', '푸른', '강'], hue: 205, sat: 72, light: 52 },
      { words: ['밤', '달', '새벽', '고요', '어둠', '그림자', '수묵', '먹'], hue: 232, sat: 56, light: 42 },
      { words: ['꿈', '신비', '은하', '우주', '보라', '안개', '영혼'], hue: 274, sat: 66, light: 54 },
      { words: ['꽃', '사랑', '설렘', '미소', '연꽃', '분홍', '그리움', '님'], hue: 334, sat: 70, light: 58 },
      { words: ['하얀', '눈', '겨울', '서리', '순수', '바람', '구름'], hue: 195, sat: 28, light: 72 }
    ];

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

  _hashText(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  _seededRng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  _hslToHex(h, s, l) {
    h = ((h % 360) + 360) % 360;
    s = Math.max(0, Math.min(100, s)) / 100;
    l = Math.max(0, Math.min(100, l)) / 100;
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l - c / 2;
    let r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; b = 0; }
    else if (h < 120) { r = x; g = c; b = 0; }
    else if (h < 180) { r = 0; g = c; b = x; }
    else if (h < 240) { r = 0; g = x; b = c; }
    else if (h < 300) { r = x; g = 0; b = c; }
    else { r = c; g = 0; b = x; }
    const toHex = (v) => Math.round((v + m) * 255).toString(16).padStart(2, '0');
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
  }

  generateLyricArtworkDNA(scene, globalConfig) {
    const text = scene.lyricText || '';
    const jamo = scene.jamoProfile || {};
    const seed = this._hashText(`${text}_${scene.index}`);
    const rng = this._seededRng(seed);

    let baseHue = (seed % 360);
    let baseSat = 64;
    let baseLight = 50;
    let matchedHits = 0;

    for (const entry of this.wordHueLexicon) {
      for (const w of entry.words) {
        if (text.includes(w)) {
          if (matchedHits === 0) {
            baseHue = entry.hue + ((seed % 28) - 14);
            baseSat = entry.sat;
            baseLight = entry.light;
          } else {
            baseHue = (baseHue * 0.65 + entry.hue * 0.35 + 360) % 360;
          }
          matchedHits++;
        }
      }
    }

    const density = jamo.densityRatio || 0.3;
    const harmonyShift = [35, 145, 210, 290][seed % 4];
    const accentHue = (baseHue + harmonyShift) % 360;
    const subHue = (baseHue + (rng() > 0.5 ? 55 : -55) + 360) % 360;

    const mandalaFillColors = [
      this._hslToHex(baseHue, baseSat * 0.85, Math.max(20, baseLight - 22 - density * 10)),
      this._hslToHex(subHue, baseSat, baseLight),
      this._hslToHex(accentHue, Math.min(92, baseSat + 12), Math.min(72, baseLight + 8)),
      this._hslToHex((accentHue + 25) % 360, Math.min(95, baseSat + 15), Math.min(86, baseLight + 24))
    ];

    const mandalaStrokeColor = this._hslToHex((accentHue + 15) % 360, Math.min(95, baseSat + 18), 84);

    const bgStops = [
      { pos: 0.00, color: this._hslToHex((baseHue + 180) % 360, 42, 8) },
      { pos: 0.38, color: this._hslToHex(baseHue, 48, 16 + Math.round(rng() * 8)) },
      { pos: 0.74, color: this._hslToHex(subHue, 45, 24 + Math.round(rng() * 12)) },
      { pos: 1.00, color: this._hslToHex((baseHue + 20) % 360, 35, 11) }
    ];

    const symPool = jamo.strokeGeometry === 'circle_embrace'
      ? [8, 12, 16, 20]
      : (jamo.strokeGeometry === 'right_angle_cut' ? [6, 8, 10, 12] : [10, 12, 14, 18]);
    const dynamicSymmetry = symPool[seed % symPool.length];
    const dynamicLayers = 4 + (seed % 5);
    const dynamicCurvature = Number((0.35 + rng() * 0.75).toFixed(2));

    const allRingTypes = ['lotus_petal', 'diamond_mandala', 'gate_3d', 'beads_3d', 'scallop_3d', 'flame_3d', 'arch_polygon'];
    const ringOrder = [];
    for (let i = 0; i < dynamicLayers; i++) {
      const pickIdx = Math.floor(rng() * allRingTypes.length);
      ringOrder.push(allRingTypes[pickIdx]);
    }
    if (jamo.axisDirection === 'vertical_drop') ringOrder[0] = 'flame_3d';
    else if (jamo.strokeGeometry === 'right_angle_cut') ringOrder[Math.min(1, ringOrder.length - 1)] = 'gate_3d';
    else if (jamo.strokeGeometry === 'circle_embrace') ringOrder[0] = 'lotus_petal';

    const morphModes = ['faceted_star', 'spiral_warp', 'organic_bloom', 'harmonic_wave'];
    const connectModes = ['sequential_ring', 'star_skip', 'center_spoke'];
    const frameModes = ['mixed_wave', 'concave_pinch', 'convex_bulge'];
    const reconnectModes = ['vertices_loop', 'midpoints_web', 'both'];
    const jamoStyles = ['seal_abstract', 'arch_monoline', 'calligraphy_taper', 'hanok_lattice', 'constellation_node', 'deconstructed_shard'];
    const jamoLayouts = ['orbit_constellation', 'golden_spiral', 'asymmetric_drift', 'axis_split', 'radial_ring'];

    return {
      seed,
      dynamicSymmetry,
      dynamicLayers,
      dynamicCurvature,
      ringOrder,
      shapeMorphMode: morphModes[seed % morphModes.length],
      waveFreq: 2 + (seed % 7),
      twistSkew: Number((0.1 + rng() * 0.55).toFixed(2)),
      jamoConnectMode: connectModes[(seed >> 2) % connectModes.length],
      jamoConnectCurve: (seed % 2 === 0) ? 'smooth' : 'straight',
      jamoRadialRepeat: [4, 6, 8, 10, 12][(seed >> 3) % 5],
      frameDeformMode: frameModes[(seed >> 4) % frameModes.length],
      frameReconnectMode: reconnectModes[(seed >> 5) % reconnectModes.length],
      frameConcaveConvex: Number((0.25 + rng() * 0.70).toFixed(2)),
      jamoArtStyle: jamoStyles[(seed >> 6) % jamoStyles.length],
      jamoLayout: jamoLayouts[(seed >> 7) % jamoLayouts.length],
      mandalaFillColors,
      mandalaStrokeColor,
      bgStops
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
      version: '15.0',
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
    const sceneDNA = this.generateLyricArtworkDNA(scene, globalConfig);

    let selectedShape = this.manifest.shapes[0] || null;
    if (globalConfig.shapeSelection && globalConfig.shapeSelection !== 'auto') {
      selectedShape = this.manifest.shapes.find(s => s.id === globalConfig.shapeSelection) || selectedShape;
    } else if (this.manifest.shapes.length > 0) {
      let bestScore = -1;
      for (let i = 0; i < this.manifest.shapes.length; i++) {
        const s = this.manifest.shapes[i];
        let score = 0;
        for (const tag of (s.moodTags || [])) {
          if (text.includes(tag)) score += 6;
        }
        if ((sceneDNA.seed + i) % this.manifest.shapes.length === 0) {
          score += 2.0;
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
      let bestPat = this.manifest.patterns[(sceneDNA.seed) % this.manifest.patterns.length];
      let bestPatScore = 0;
      for (const p of this.manifest.patterns) {
        let sc = 0;
        for (const tag of (p.moodTags || [])) {
          if (text.includes(tag)) sc += 5;
        }
        if (sc > bestPatScore) {
          bestPatScore = sc;
          bestPat = p;
        }
      }
      selectedPattern = bestPat;
    }

    let colorPresetKey = globalConfig.colorThemePreset;
    let activeColorPreset = null;
    if (colorPresetKey === 'auto') {
      activeColorPreset = {
        name: `가사 고유 조색 (${scene.sceneId})`,
        type: 'radial',
        curve: 'smooth',
        stops: sceneDNA.bgStops
      };
    } else {
      activeColorPreset = this.colorPresets[colorPresetKey] || this.colorPresets.sumi_gold;
    }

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
      shapeMorphology,
      sceneDNA
    };
  }
}

window.MandalaApp.FormAndColorPlanner = FormAndColorPlanner;
