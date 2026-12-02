/**
 * [모듈 3] js/formAndColorPlanner.js
 * 역할: 1) img/shape_manifest.json 로드,
 *       2) 방법 B: img/shape_01~25 및 img/patterns/pat_01~25 번호 기반 자동 탐색,
 *       3) 방법 A: 사용자가 선택한 img 폴더 전체 파일 자동 스캔·분류 및 파일명 키워드 추출,
 *       4) 가사 키워드 + 자음·모음 + 노래 분위기를 결합한 최적 Shape·패턴·채색·모드 결정.
 */
window.MandalaApp = window.MandalaApp || {};

class FormAndColorPlanner {
  constructor() {
    this.manifest = { shapes: [], patterns: [] };
    this.loadedImages = new Map();
    this.registeredPaths = new Set();

    this.filenameKeywordLexicon = {
      rain: ['비', '눈물', '물방울', '흐름'],
      drop: ['비', '눈물', '물방울'],
      water: ['물', '바다', '파도', '물결'],
      wave: ['물결', '파도', '바람', '소리'],
      moon: ['달', '밤', '고요', '새벽'],
      night: ['밤', '달', '어둠', '별'],
      star: ['별', '은하', '하늘', '빛'],
      sun: ['태양', '빛', '햇살', '불'],
      fire: ['불', '불꽃', '열정', '뜨겁', '심장'],
      flower: ['꽃', '봄', '피어', '사랑'],
      spring: ['봄', '꽃', '바람', '설렘'],
      tree: ['나무', '숲', '바람', '가지'],
      arch: ['문', '아치', '하늘', '경계'],
      circle: ['달', '순환', '고요', '내면'],
      ring: ['달', '울림', '순환'],
      grid: ['창', '격자', '집', '기억'],
      prism: ['빛', '별', '열정', '각']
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

  extractTagsFromFilename(filename) {
    const baseName = filename.replace(/\.[^/.]+$/, '');
    const tokens = baseName.split(/[\s_\-\.]+/).filter(Boolean);
    const tags = new Set();

    for (const tok of tokens) {
      const lower = tok.toLowerCase();
      if (/[가-힣]/.test(tok)) {
        tags.add(tok);
      }
      for (const [engKey, korList] of Object.entries(this.filenameKeywordLexicon)) {
        if (lower.includes(engKey)) {
          korList.forEach(k => tags.add(k));
        }
      }
    }
    return Array.from(tags);
  }

  async loadManifest(manifestUrl = 'img/shape_manifest.json') {
    try {
      const res = await fetch(manifestUrl);
      if (res.ok) {
        const data = await res.json();
        for (const s of (data.shapes || [])) {
          await this._registerItem('shape', s);
        }
        for (const p of (data.patterns || [])) {
          await this._registerItem('pattern', p);
        }
      }
    } catch (e) {
      const fallbackShapes = [
        { id: 'shape_circle_zen', name: '동심원 균형 링', file: 'img/shape_circle_zen.svg', geometryType: 'circle_embrace', moodTags: ['고요', '달', '밤'], promptHint: 'concentric minimalist rings' },
        { id: 'shape_vertical_drop', name: '수직 낙하선 & 물방울', file: 'img/shape_vertical_drop.svg', geometryType: 'vertical_drop', moodTags: ['비', '눈물', '그리움'], promptHint: 'slender vertical lines with minimal teardrop' },
        { id: 'shape_prism_burst', name: '방사형 프리즘 각', file: 'img/shape_prism_burst.svg', geometryType: 'diagonal_prism', moodTags: ['불', '빛', '열정', '별'], promptHint: 'sharp angular geometric shards' },
        { id: 'shape_arch_frame', name: '비대칭 아치 & 분할면', file: 'img/shape_arch_frame.svg', geometryType: 'right_angle_cut', moodTags: ['봄', '꽃', '사랑', '바람', '나무'], promptHint: 'minimalist architectural arch' }
      ];
      const fallbackPatterns = [
        { id: 'pat_hanji_grid', name: '미세 창살 격자', file: 'img/patterns/pat_hanji_grid.svg', tileMode: 'repeat', moodTags: ['창', '격자'], promptHint: 'subtle hairline grid' },
        { id: 'pat_wave_lines', name: '동심 물결 파동선', file: 'img/patterns/pat_wave_lines.svg', tileMode: 'radial', moodTags: ['물결', '파도'], promptHint: 'fine concentric wave lines' },
        { id: 'pat_dot_matrix', name: '미니멀 점묘 매트릭스', file: 'img/patterns/pat_dot_matrix.svg', tileMode: 'repeat', moodTags: ['별', '눈'], promptHint: 'sparse geometric dot matrix' }
      ];
      for (const s of fallbackShapes) await this._registerItem('shape', s);
      for (const p of fallbackPatterns) await this._registerItem('pattern', p);
    }

    await this.autoProbeNumberedAssets();
    return this.manifest;
  }

  async autoProbeNumberedAssets(maxCount = 25) {
    const exts = ['png', 'jpg', 'webp', 'svg'];

    const probeSequence = async (category, prefix, folderPath) => {
      let consecutiveMiss = 0;
      for (let i = 1; i <= maxCount; i++) {
        const numStr = String(i).padStart(2, '0');
        let foundThisIndex = false;

        for (const ext of exts) {
          const relPath = `${folderPath}/${prefix}_${numStr}.${ext}`;
          if (this.registeredPaths.has(relPath)) {
            foundThisIndex = true;
            break;
          }
          const img = await this._tryLoadImage(relPath);
          if (img) {
            const id = `${prefix}_${numStr}`;
            await this._registerItem(category, {
              id,
              name: `${prefix}_${numStr}.${ext}`,
              file: relPath,
              geometryType: 'numbered_asset',
              tileMode: 'repeat',
              moodTags: this.extractTagsFromFilename(`${prefix}_${numStr}.${ext}`),
              promptHint: `custom geometric ${category} ${id}`
            }, img);
            foundThisIndex = true;
            break;
          }
        }

        if (foundThisIndex) {
          consecutiveMiss = 0;
        } else {
          consecutiveMiss++;
          if (consecutiveMiss >= 3) break;
        }
      }
    };

    await probeSequence('shape', 'shape', 'img');
    await probeSequence('pattern', 'pat', 'img/patterns');
  }

  async importFolderFiles(fileList) {
    const validExts = /\.(png|jpe?g|webp|svg|gif)$/i;
    let addedShapes = 0;
    let addedPatterns = 0;

    const files = Array.from(fileList).filter(f => validExts.test(f.name));
    files.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));

    for (const file of files) {
      const relPath = (file.webkitRelativePath || file.name).replace(/\\/g, '/');
      const lowerPath = relPath.toLowerCase();

      const isPattern = lowerPath.includes('/patterns/') ||
                        lowerPath.startsWith('patterns/') ||
                        /^pat[_\-]|^pattern[_\-]/i.test(file.name);

      const category = isPattern ? 'pattern' : 'shape';
      const dataUrl = await this._readFileAsDataURL(file);
      const img = await this._tryLoadImage(dataUrl);
      if (!img) continue;

      const cleanName = file.name.replace(/\.[^/.]+$/, '');
      const id = `folder_${category}_${cleanName}_${Math.floor(Math.random() * 1000)}`;
      const extractedTags = this.extractTagsFromFilename(file.name);

      await this._registerItem(category, {
        id,
        name: file.name,
        file: relPath,
        geometryType: 'folder_asset',
        tileMode: 'repeat',
        moodTags: extractedTags,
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

  exportManifestJson() {
    const cleanList = (arr) => arr.map(item => ({
      id: item.id,
      name: item.name,
      file: item.file.startsWith('data:') ? `img/${item.name}` : item.file,
      geometryType: item.geometryType || 'custom',
      tileMode: item.tileMode || 'repeat',
      moodTags: item.moodTags || [],
      promptHint: item.promptHint || ''
    }));

    return {
      version: '4.0',
      shapes: cleanList(this.manifest.shapes),
      patterns: cleanList(this.manifest.patterns)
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
          if (text.includes(tag)) score += 4;
        }
        if (s.geometryType === jamo.axisDirection || s.geometryType === jamo.strokeGeometry) {
          score += 2;
        }
        if ((scene.index % this.manifest.shapes.length) === i) {
          score += 1.5;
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
          if (text.includes(tag)) sc += 3;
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
