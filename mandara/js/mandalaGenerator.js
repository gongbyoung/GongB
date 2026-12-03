/**
 * [모듈 7] js/mandalaGenerator.js
 * 역할: v10의 3D 입체 셰이딩(법선 방향 하이라이트·그림자·Z축 시차·원근 틸트)과
 *       풍부한 만다라 링(연꽃잎 petal, 사각 관문 gate, 구슬 링 beads, 가리비 scallop, 불꽃 flame,
 *       다이아몬드 diamond, 별 star, 물결 wave, 삼각 성전 tri, 중심 로제트 center)을
 *       기존 모듈형 파이프라인(GitHub Shape/패턴 감마 보정 + 아티스트 자모 + 3모드 전개 + 자막)에 융합합니다.
 */
window.MandalaApp = window.MandalaApp || {};

class MandalaGenerator {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.jamoArtist = new window.MandalaApp.JamoVectorArtist();

    this.dynamicRings = [];
    this.spawnTimer = 0;
    this.timeElapsed = 0;
    this.noiseTiles = this._createNoiseTiles();
    this.gammaImageCache = new Map();
  }

  _createNoiseTiles() {
    const size = 220;

    const grainCanvas = document.createElement('canvas');
    grainCanvas.width = size;
    grainCanvas.height = size;
    const gCtx = grainCanvas.getContext('2d');
    const gImg = gCtx.createImageData(size, size);
    for (let i = 0; i < gImg.data.length; i += 4) {
      const v = Math.floor(Math.random() * 255);
      gImg.data[i] = v;
      gImg.data[i + 1] = v;
      gImg.data[i + 2] = v;
      gImg.data[i + 3] = 255;
    }
    gCtx.putImageData(gImg, 0, 0);

    const orgCanvas = document.createElement('canvas');
    orgCanvas.width = size;
    orgCanvas.height = size;
    const oCtx = orgCanvas.getContext('2d');
    for (let i = 0; i < 45; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const r = 22 + Math.random() * 40;
      const grad = oCtx.createRadialGradient(x, y, 1, x, y, r);
      grad.addColorStop(0, i % 2 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.18)');
      grad.addColorStop(1, 'rgba(128,128,128,0)');
      oCtx.fillStyle = grad;
      oCtx.beginPath();
      oCtx.arc(x, y, r, 0, Math.PI * 2);
      oCtx.fill();
    }

    const paperCanvas = document.createElement('canvas');
    paperCanvas.width = size;
    paperCanvas.height = size;
    const pCtx = paperCanvas.getContext('2d');
    pCtx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    pCtx.lineWidth = 0.8;
    for (let i = 0; i < 140; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const len = 10 + Math.random() * 25;
      const ang = Math.random() * Math.PI * 2;
      pCtx.beginPath();
      pCtx.moveTo(x, y);
      pCtx.quadraticCurveTo(
        x + Math.cos(ang + 0.4) * len * 0.5,
        y + Math.sin(ang + 0.4) * len * 0.5,
        x + Math.cos(ang) * len,
        y + Math.sin(ang) * len
      );
      pCtx.stroke();
    }

    return { grainCanvas, orgCanvas, paperCanvas };
  }

  _shadeColor(hexOrRgb, deltaL = 0) {
    if (!hexOrRgb) return '#ffffff';
    let r = 255, g = 255, b = 255;
    if (hexOrRgb.startsWith('#')) {
      const clean = hexOrRgb.replace('#', '');
      const num = parseInt(clean, 16);
      r = (num >> 16) & 255;
      g = (num >> 8) & 255;
      b = num & 255;
    }
    const amt = Math.round(deltaL * 2.55);
    r = Math.max(0, Math.min(255, r + amt));
    g = Math.max(0, Math.min(255, g + amt));
    b = Math.max(0, Math.min(255, b + amt));
    return `rgb(${r}, ${g}, ${b})`;
  }

  _paint3D(ctx, baseHex, rimHex, alpha, lineWidth, lightFactor, zElev, depth3D) {
    const zBias = (zElev - 0.5) * 18 * depth3D;
    const shaded = this._shadeColor(baseHex, lightFactor * 22 * depth3D + zBias);

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.fillStyle = shaded;
    ctx.fill();

    if (lineWidth > 0) {
      ctx.strokeStyle = this._shadeColor(rimHex || '#ffffff', 16 * depth3D);
      ctx.lineWidth = lineWidth;
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
    ctx.restore();
  }

  _getGammaAdjustedImage(assetId, img, gamma = 1.0, contrast = 1.0) {
    if (!img) return null;
    if (Math.abs(gamma - 1.0) < 0.03 && Math.abs(contrast - 1.0) < 0.03) {
      return img;
    }

    const gKey = `${assetId}_${gamma.toFixed(2)}_${contrast.toFixed(2)}`;
    if (this.gammaImageCache.has(gKey)) {
      return this.gammaImageCache.get(gKey);
    }

    const w = img.naturalWidth || img.width || 400;
    const h = img.naturalHeight || img.height || 400;
    if (w === 0 || h === 0) return img;

    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    const octx = off.getContext('2d');
    octx.drawImage(img, 0, 0, w, h);

    try {
      const imgData = octx.getImageData(0, 0, w, h);
      const data = imgData.data;

      const lut = new Uint8ClampedArray(256);
      for (let i = 0; i < 256; i++) {
        let norm = i / 255;
        norm = (norm - 0.5) * contrast + 0.5;
        norm = Math.max(0, Math.min(1, norm));
        const corrected = Math.pow(norm, gamma);
        lut[i] = Math.round(corrected * 255);
      }

      for (let i = 0; i < data.length; i += 4) {
        data[i] = lut[data[i]];
        data[i + 1] = lut[data[i + 1]];
        data[i + 2] = lut[data[i + 2]];
      }
      octx.putImageData(imgData, 0, 0);

      if (this.gammaImageCache.size > 40) {
        const firstKey = this.gammaImageCache.keys().next().value;
        this.gammaImageCache.delete(firstKey);
      }
      this.gammaImageCache.set(gKey, off);
      return off;
    } catch (e) {
      return img;
    }
  }

  renderToTarget(targetCanvas, shapeConfig, mappedParams, lyricData, plan, planner, musicMapper, dt = 0.016, isStudioPreview = false) {
    if (!targetCanvas) return;
    this.timeElapsed += dt;

    const ctx = targetCanvas.getContext('2d');
    const width = targetCanvas.width;
    const height = targetCanvas.height;

    const isSubtitleHidden = !shapeConfig.showSubtitle || shapeConfig.subtitleMode === 'none';
    const effectiveMarginRatio = isSubtitleHidden ? 0 : shapeConfig.safeMarginRatio;

    const marginPx = height * effectiveMarginRatio;
    let cx = width / 2;
    let cy = height / 2;
    if (!isSubtitleHidden) {
      if (shapeConfig.safeMarginZone === 'bottom') {
        cy = (height - marginPx) / 2;
      } else if (shapeConfig.safeMarginZone === 'top') {
        cy = marginPx + (height - marginPx) / 2;
      }
    }

    const usableHeight = (!isSubtitleHidden && shapeConfig.safeMarginZone === 'center') ? height * 0.72 : (height - marginPx);
    const minDim = Math.min(width, usableHeight);
    const baseMaxRadius = minDim * 0.44 * mappedParams.radiusScale;

    this._renderGradientBackground(ctx, width, height, cx, cy, baseMaxRadius, shapeConfig, mappedParams, isStudioPreview);

    if (plan && plan.selectedPattern && shapeConfig.patternOpacity > 0.01) {
      this._renderPatternLayer(ctx, width, height, cx, cy, plan.selectedPattern, planner, shapeConfig, mappedParams);
    }

    const flowMode = isStudioPreview ? 'single' : (plan ? plan.effectiveMode : 'single');
    this._updateAndRenderFlowMode(ctx, cx, cy, baseMaxRadius, flowMode, shapeConfig, mappedParams, lyricData, plan, planner, musicMapper, dt, isStudioPreview);

    this._renderNoiseLayers(ctx, width, height, shapeConfig);

    if (isStudioPreview && shapeConfig.showSafeZoneGuide && !isSubtitleHidden) {
      this._renderSafeZoneGuide(ctx, width, height, shapeConfig);
    }

    if (!isStudioPreview && !isSubtitleHidden && lyricData && lyricData.scene && !lyricData.isSilentGap) {
      this._renderCharacterSubtitles(ctx, width, height, lyricData, shapeConfig, mappedParams);
    }
  }

  render(shapeConfig, mappedParams, lyricData, plan, planner, musicMapper, dt = 0.016) {
    this.renderToTarget(this.canvas, shapeConfig, mappedParams, lyricData, plan, planner, musicMapper, dt, false);
  }

  _renderSafeZoneGuide(ctx, width, height, shapeConfig) {
    const marginPx = height * shapeConfig.safeMarginRatio;
    let yStart = height - marginPx;
    if (shapeConfig.safeMarginZone === 'top') yStart = 0;
    else if (shapeConfig.safeMarginZone === 'center') yStart = (height - marginPx) / 2;

    ctx.save();
    ctx.strokeStyle = 'rgba(236, 72, 153, 0.65)';
    ctx.setLineDash([8, 6]);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(12, yStart + 4, width - 24, marginPx - 8);
    ctx.fillStyle = 'rgba(236, 72, 153, 0.85)';
    ctx.font = '600 13px Pretendard, sans-serif';
    ctx.fillText(`자막 안전 여백 구역 (${Math.round(shapeConfig.safeMarginRatio * 100)}%)`, 24, yStart + 24);
    ctx.restore();
  }

  _renderGradientBackground(ctx, width, height, cx, cy, radius, shapeConfig, mappedParams, isStudioPreview) {
    const stops = shapeConfig.currentGradientStops;
    const shift = mappedParams.colorShiftOffset * shapeConfig.audioColorShift;
    const curve = shapeConfig.gradientGraph.curve;

    let grad;
    if (shapeConfig.gradientGraph.type === 'linear') {
      grad = ctx.createLinearGradient(0, 0, width, height);
    } else {
      grad = ctx.createRadialGradient(cx, cy, radius * 0.05, cx, cy, Math.max(width, height) * 0.78);
    }

    stops.forEach((st, idx) => {
      let pos = Math.max(0, Math.min(1, st.pos + (idx === 1 || idx === 2 ? shift : 0)));
      if (curve === 'smooth') {
        pos = pos * pos * (3 - 2 * pos);
      } else if (curve === 'vivid' && (idx === 1 || idx === 2)) {
        pos = Math.min(0.95, pos * 1.08);
      }
      grad.addColorStop(pos, st.color);
    });

    ctx.save();
    ctx.globalAlpha = isStudioPreview ? 1.0 : Math.max(0.12, 1.0 - shapeConfig.inkTrailAlpha * 0.82);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  _renderPatternLayer(ctx, width, height, cx, cy, patternAsset, planner, shapeConfig, mappedParams) {
    const rawImg = planner.loadedImages.get(patternAsset.id);
    if (!rawImg) return;

    const img = this._getGammaAdjustedImage(patternAsset.id, rawImg, shapeConfig.patternGamma, 1.0);

    const tileMode = shapeConfig.patternTileMode === 'auto'
      ? (patternAsset.tileMode || 'repeat')
      : shapeConfig.patternTileMode;

    ctx.save();
    ctx.globalAlpha = shapeConfig.patternOpacity * (0.75 + mappedParams.filigreeIntensity * 0.25);
    ctx.globalCompositeOperation = 'screen';

    if (tileMode === 'radial') {
      ctx.translate(cx, cy);
      ctx.rotate(mappedParams.rotationAngle * 0.35);
      const count = shapeConfig.symmetry;
      for (let i = 0; i < count; i++) {
        ctx.save();
        ctx.rotate((i / count) * Math.PI * 2);
        const s = 240 * shapeConfig.patternScale;
        ctx.drawImage(img, 24, -s / 2, s, s);
        ctx.restore();
      }
    } else {
      const pattern = ctx.createPattern(img, 'repeat');
      if (pattern) {
        const matrix = new DOMMatrix().scale(shapeConfig.patternScale, shapeConfig.patternScale);
        pattern.setTransform(matrix);
        ctx.fillStyle = pattern;
        ctx.fillRect(0, 0, width, height);
      }
    }
    ctx.restore();
  }

  _updateAndRenderFlowMode(ctx, cx, cy, baseMaxRadius, flowMode, shapeConfig, mappedParams, lyricData, plan, planner, musicMapper, dt, isStudioPreview) {
    const paletteColors = shapeConfig.currentGradientStops.map(s => s.color);

    if (flowMode === 'single' || isStudioPreview) {
      if (!isStudioPreview) this.dynamicRings = [];
      this._drawCompositeMandalaUnit(ctx, cx, cy, baseMaxRadius, 1.0, 1.0, mappedParams.rotationAngle, shapeConfig, mappedParams, lyricData, plan, planner, paletteColors, true);
      return;
    }

    this.spawnTimer += dt * shapeConfig.flowSpeed;
    const beatTrigger = musicMapper.syncConfig.beatSpawnLayer && mappedParams.isBeatTriggered && this.spawnTimer > shapeConfig.spawnInterval * 0.45;

    if (this.spawnTimer >= shapeConfig.spawnInterval || beatTrigger) {
      this.spawnTimer = 0;
      if (this.dynamicRings.length > 7) this.dynamicRings.shift();
      this.dynamicRings.push({
        progress: 0,
        seedAngle: mappedParams.rotationAngle
      });
    }

    // 중심 3D 만다라 본체
    this._drawCompositeMandalaUnit(ctx, cx, cy, baseMaxRadius * 0.80, 0.85, 0.90, mappedParams.rotationAngle, shapeConfig, mappedParams, lyricData, plan, planner, paletteColors, true);

    for (let i = this.dynamicRings.length - 1; i >= 0; i--) {
      const ring = this.dynamicRings[i];
      ring.progress += (dt * shapeConfig.flowSpeed) / 3.4;

      if (ring.progress >= 1.0) {
        this.dynamicRings.splice(i, 1);
        continue;
      }

      let scaleFactor, alpha, twist;
      if (flowMode === 'expand') {
        scaleFactor = 0.22 + Math.pow(ring.progress, 0.85) * 1.38;
        alpha = Math.sin(ring.progress * Math.PI) * 0.82;
        twist = ring.seedAngle + ring.progress * shapeConfig.spiralTwist * 1.4;
      } else {
        const inv = 1.0 - ring.progress;
        scaleFactor = 0.16 + Math.pow(inv, 1.05) * 1.38;
        alpha = Math.sin(ring.progress * Math.PI) * 0.85;
        twist = ring.seedAngle - ring.progress * shapeConfig.spiralTwist * 1.4;
      }

      this._drawCompositeMandalaUnit(
        ctx, cx, cy,
        baseMaxRadius * scaleFactor,
        scaleFactor,
        alpha,
        twist,
        shapeConfig, mappedParams, lyricData, plan, planner, paletteColors,
        i === this.dynamicRings.length - 1
      );
    }
  }

  /**
   * 3D 입체 셰이딩 + Z고도 시차 + 원근 틸트가 결합된 다층 성전 만다라 유닛 렌더링
   */
  _drawCompositeMandalaUnit(ctx, cx, cy, radius, scaleRatio, alpha, rotation, shapeConfig, mappedParams, lyricData, plan, planner, paletteColors, includeJamo = true) {
    if (radius < 6 || alpha <= 0.01) return;

    const depth3D = shapeConfig.depth3D ?? 0.80;
    const tilt3D = shapeConfig.tilt3D ?? 0.35;

    // 3D 원근 틸트 비율
    const tiltX = 1.0 - tilt3D * 0.18 * Math.abs(Math.sin(this.timeElapsed * 0.42));
    const tiltY = 1.0 - tilt3D * 0.14 * Math.abs(Math.cos(this.timeElapsed * 0.35));

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(tiltX, tiltY);
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

    const rimHex = paletteColors[3] || '#f8fafc';

    // 3D 기단 입체 섀도우 원반
    if (depth3D > 0.05 && shapeConfig.skeletonStyle !== 'none') {
      ctx.save();
      ctx.globalAlpha *= 0.42 * depth3D;
      ctx.beginPath();
      ctx.arc(4 * depth3D, 10 * depth3D, radius * 1.01, 0, Math.PI * 2);
      ctx.fillStyle = '#03050a';
      ctx.fill();
      ctx.restore();
    }

    // 1. 3D 성전 만다라 다층 링 골격
    if (shapeConfig.skeletonStyle !== 'none' && shapeConfig.skeletonOpacity > 0.01) {
      const sym = shapeConfig.symmetry;
      const layers = shapeConfig.layers;

      ctx.save();
      ctx.globalAlpha *= shapeConfig.skeletonOpacity;

      for (let l = layers; l >= 1; l--) {
        const ratio = l / layers;
        const rOut = radius * (0.24 + ratio * 0.76);
        const rIn = radius * (0.24 + ((l - 1) / layers) * 0.72);
        const zElev = Math.max(0.1, Math.min(1.0, 0.25 + (1 - ratio) * 0.75));
        const dir = l % 2 === 0 ? 1 : -1;

        const baseHex = paletteColors[l % paletteColors.length] || '#2b3648';
        const accentHex = paletteColors[(l + 2) % paletteColors.length] || '#c86d51';

        // Z고도 시차 이동 (높은 층이 광원 쪽으로 돌출)
        const zShift = (zElev - 0.5) * 14 * depth3D;

        ctx.save();
        ctx.translate(-zShift * 0.4, -zShift * 0.65);
        ctx.rotate(rotation * dir * (0.65 + (layers - l) * 0.08));

        // 스타일에 따른 층별 3D 링 타입 결정
        let ringType = shapeConfig.skeletonStyle;
        if (shapeConfig.skeletonStyle === 'sacred_3d_temple') {
          // v10 성전 만다라 조합: 외곽 불꽃/연꽃 -> 사각 관문(gate) -> 구슬(beads) -> 가리비/다이아 -> 별/꽃잎
          const templeOrder = ['lotus_petal', 'gate_3d', 'beads_3d', 'diamond_mandala', 'scallop_3d', 'flame_3d'];
          ringType = templeOrder[(layers - l) % templeOrder.length];
        } else if (shapeConfig.skeletonStyle === 'multi_mandala_mix') {
          const cycle = ['lotus_petal', 'diamond_mandala', 'arch_polygon', 'concentric_rings'];
          ringType = cycle[(l - 1) % cycle.length];
        }

        this._draw3DMandalaRing(
          ctx,
          ringType,
          sym,
          rIn,
          rOut,
          shapeConfig.petalCurvature * mappedParams.petalBloom,
          baseHex,
          accentHex,
          rimHex,
          mappedParams.filigreeIntensity,
          zElev,
          depth3D
        );
        ctx.restore();
      }
      ctx.restore();
    }

    // 2. GitHub img/ 폴더 Shape 에셋 렌더링
    if (plan && plan.selectedShape && shapeConfig.shapeWeight > 0.02) {
      const rawShapeImg = planner.loadedImages.get(plan.selectedShape.id);
      if (rawShapeImg) {
        const shapeImg = this._getGammaAdjustedImage(
          plan.selectedShape.id,
          rawShapeImg,
          shapeConfig.shapeGamma,
          shapeConfig.shapeContrast
        );
        ctx.save();
        ctx.rotate(rotation * 0.35);
        ctx.globalCompositeOperation = shapeConfig.shapeBlendMode || 'screen';
        ctx.globalAlpha *= shapeConfig.shapeWeight;
        const size = radius * 1.95 * (shapeConfig.shapeScale || 1.0);
        ctx.drawImage(shapeImg, -size / 2, -size / 2, size, size);
        ctx.restore();
      }
    }

    // 3. 3D 만다라 중심 로제트 & 삼각 성전 코어
    if (shapeConfig.skeletonStyle !== 'none') {
      this._draw3DCenterTempleCore(ctx, radius * 0.22, paletteColors, rimHex, rotation, depth3D);
    }

    // 4. 현재 자막/음절과 일치하는 아티스트 자모 (만다라 구조 안에 조화롭게 배치)
    if (includeJamo && plan && plan.jamoProfile && shapeConfig.jamoWeight > 0.02) {
      this._drawArtisticJamoField(ctx, radius, rotation, lyricData, plan.jamoProfile, shapeConfig, paletteColors);
    }

    ctx.restore();
  }

  _draw3DMandalaRing(ctx, ringType, symmetry, rIn, rOut, curve, baseHex, accentHex, rimHex, filigree, zElev, depth3D) {
    const step = (Math.PI * 2) / symmetry;
    const rm = (rIn + rOut) / 2;
    const band = Math.max(8, rOut - rIn);

    if (ringType === 'gate_3d') {
      // v10 사각 관문(Palace Gate) 3D 구조
      const s = rOut / Math.SQRT2 * 0.94;
      const gStep = s * 0.09;
      const ws = [0.40 * s, 0.29 * s, 0.17 * s];

      ctx.beginPath();
      ctx.rect(-s, -s, 2 * s, 2 * s);
      ctx.rect(-s * 0.88, -s * 0.88, s * 1.76, s * 1.76);
      ctx.save();
      ctx.fillStyle = this._shadeColor(baseHex, 14 * depth3D);
      ctx.globalAlpha = 0.88;
      ctx.fill('evenodd');
      ctx.strokeStyle = rimHex;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();

      for (let k = 0; k < 4; k++) {
        const sideLight = Math.cos(k * Math.PI / 2 + 0.8);
        ctx.save();
        ctx.rotate(k * Math.PI / 2);
        for (let j = 0; j < 3; j++) {
          ctx.beginPath();
          ctx.rect(s + j * gStep - 1, -ws[j], gStep + 1, 2 * ws[j]);
          this._paint3D(ctx, j % 2 === 0 ? accentHex : baseHex, rimHex, 0.9, 0.9, sideLight - j * 0.15, zElev, depth3D);
        }
        ctx.restore();
      }
      return;
    }

    if (ringType === 'beads_3d') {
      // v10 입체 구슬(Beads) 링
      const count = symmetry * 3;
      ctx.beginPath();
      ctx.arc(0, 0, rm, 0, Math.PI * 2);
      ctx.strokeStyle = this._withAlpha(rimHex, 0.45);
      ctx.lineWidth = 0.9;
      ctx.stroke();

      for (let i = 0; i < count; i++) {
        const a = i * (Math.PI * 2) / count;
        const lf = Math.cos(a + 0.8);
        ctx.beginPath();
        ctx.arc(Math.cos(a) * rm, Math.sin(a) * rm, Math.max(2.5, band * 0.24), 0, Math.PI * 2);
        this._paint3D(ctx, i % 2 === 0 ? rimHex : accentHex, rimHex, 0.92, 0.7, lf, zElev + 0.15, depth3D);
      }
      return;
    }

    if (ringType === 'scallop_3d') {
      // v10 가리비 물결(Scallop) 3D 아치 링
      const count = symmetry * 2;
      const aStep = (Math.PI * 2) / count;
      const ctrl = 2 * rOut - rIn;
      for (let i = 0; i < count; i++) {
        const a0 = i * aStep;
        const a1 = a0 + aStep;
        const am = a0 + aStep / 2;
        const lf = Math.cos(am + 0.8);

        ctx.beginPath();
        ctx.moveTo(Math.cos(a0) * rIn, Math.sin(a0) * rIn);
        ctx.quadraticCurveTo(Math.cos(am) * ctrl, Math.sin(am) * ctrl, Math.cos(a1) * rIn, Math.sin(a1) * rIn);
        ctx.closePath();
        this._paint3D(ctx, i % 2 === 0 ? baseHex : accentHex, rimHex, 0.86, 1.0, lf, zElev, depth3D);
      }
      return;
    }

    if (ringType === 'flame_3d') {
      // v10 불꽃 파동(Flame) 3D 링
      const count = symmetry * 2;
      const fStep = (Math.PI * 2) / count;
      const w = Math.PI * rIn / count * 0.95;
      for (let i = 0; i < count; i++) {
        const theta = i * fStep;
        const lf = Math.cos(theta + 0.7);
        const tip = rOut * (0.96 + 0.06 * Math.sin(this.timeElapsed * 8 + i * 1.7));

        ctx.save();
        ctx.rotate(theta);
        ctx.beginPath();
        ctx.moveTo(rIn, -w);
        ctx.bezierCurveTo(rIn + band * 0.7, -w * 0.9, rIn + band * 0.5, -w * 0.1, tip, w * 0.35);
        ctx.bezierCurveTo(rIn + band * 0.55, w * 0.6, rIn + band * 0.2, w, rIn, w);
        ctx.closePath();
        this._paint3D(ctx, accentHex, rimHex, 0.85, 0.9, lf, zElev, depth3D);
        ctx.restore();
      }
      return;
    }

    if (ringType === 'concentric_rings') {
      ctx.beginPath();
      ctx.arc(0, 0, rOut, 0, Math.PI * 2);
      ctx.strokeStyle = this._withAlpha(rimHex, 0.72);
      ctx.lineWidth = 1.4;
      ctx.stroke();

      for (let i = 0; i < symmetry; i++) {
        const a = i * step;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * rOut, Math.sin(a) * rOut, 3.0 + filigree * 1.2, 0, Math.PI * 2);
        this._paint3D(ctx, accentHex, rimHex, 0.9, 0.8, Math.cos(a + 0.8), zElev, depth3D);
      }
      return;
    }

    if (ringType === 'arch_polygon') {
      ctx.beginPath();
      for (let i = 0; i <= symmetry; i++) {
        const a = i * step;
        const px = Math.cos(a) * rOut;
        const py = Math.sin(a) * rOut;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      this._paint3D(ctx, baseHex, rimHex, 0.35, 1.5, 0.5, zElev, depth3D);
      return;
    }

    if (ringType === 'diamond_mandala') {
      const halfAngle = step * 0.36 * Math.max(0.4, Math.min(1.1, curve));
      for (let i = 0; i < symmetry; i++) {
        const theta = i * step;
        const lf = Math.cos(theta + 0.8);
        ctx.save();
        ctx.rotate(theta);
        ctx.beginPath();
        ctx.moveTo(rIn * 0.85, 0);
        ctx.lineTo(Math.cos(-halfAngle) * rm, Math.sin(-halfAngle) * rm);
        ctx.lineTo(rOut, 0);
        ctx.lineTo(Math.cos(halfAngle) * rm, Math.sin(halfAngle) * rm);
        ctx.closePath();
        this._paint3D(ctx, accentHex, rimHex, 0.78, 1.1, lf, zElev, depth3D);
        ctx.restore();
      }
      return;
    }

    // 기본/3D 다중 중첩 연꽃 꽃잎 (lotus_petal)
    const spread = step * 0.46 * curve;
    const ctrlR = rIn + (rOut - rIn) * 0.58;

    for (let i = 0; i < symmetry; i++) {
      const theta = i * step;
      const lf = Math.cos(theta + 0.85);
      ctx.save();
      ctx.rotate(theta);

      // 꽃잎 뒤편 입체 그림자
      if (depth3D > 0.05) {
        ctx.save();
        ctx.translate(2.5 * depth3D, 3.5 * depth3D);
        ctx.beginPath();
        ctx.moveTo(rIn * 0.78, 0);
        ctx.quadraticCurveTo(Math.cos(-spread) * ctrlR, Math.sin(-spread) * ctrlR, rOut, 0);
        ctx.quadraticCurveTo(Math.cos(spread) * ctrlR, Math.sin(spread) * ctrlR, rIn * 0.78, 0);
        ctx.closePath();
        ctx.globalAlpha = 0.24 * depth3D;
        ctx.fillStyle = '#000000';
        ctx.fill();
        ctx.restore();
      }

      // 외곽 꽃잎 면
      ctx.beginPath();
      ctx.moveTo(rIn * 0.78, 0);
      ctx.quadraticCurveTo(Math.cos(-spread) * ctrlR, Math.sin(-spread) * ctrlR, rOut, 0);
      ctx.quadraticCurveTo(Math.cos(spread) * ctrlR, Math.sin(spread) * ctrlR, rIn * 0.78, 0);
      ctx.closePath();
      this._paint3D(ctx, baseHex, rimHex, 0.76, 1.2, lf * 0.85, zElev, depth3D);

      // 내부 중첩 꽃잎 볼륨
      const innerSpread = spread * 0.58;
      const innerOut = rIn + (rOut - rIn) * 0.82;
      ctx.beginPath();
      ctx.moveTo(rIn * 0.85, 0);
      ctx.quadraticCurveTo(Math.cos(-innerSpread) * ctrlR, Math.sin(-innerSpread) * ctrlR, innerOut, 0);
      ctx.quadraticCurveTo(Math.cos(innerSpread) * ctrlR, Math.sin(innerSpread) * ctrlR, rIn * 0.85, 0);
      ctx.closePath();
      this._paint3D(ctx, accentHex, rimHex, 0.82, 0.8, lf + 0.25, zElev + 0.12, depth3D);

      ctx.restore();
    }
  }

  _draw3DCenterTempleCore(ctx, coreR, paletteColors, rimHex, rotation, depth3D) {
    const baseHex = paletteColors[1] || '#2b3648';
    const accentHex = paletteColors[2] || '#c86d51';

    ctx.save();
    ctx.rotate(-rotation * 0.55);

    // 이중 역삼각(스리 얀트라 스타일) 코어
    for (let d = 0; d < 2; d++) {
      ctx.beginPath();
      for (let j = 0; j < 3; j++) {
        const a = -Math.PI / 2 + j * (Math.PI * 2) / 3 + (d ? Math.PI : 0);
        const x = Math.cos(a) * coreR;
        const y = Math.sin(a) * coreR;
        if (j === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      this._paint3D(ctx, d === 0 ? accentHex : baseHex, rimHex, 0.78, 1.1, d === 0 ? 0.75 : -0.25, 0.85, depth3D);
    }

    // 중심 8엽 연꽃 빈두(Bindu)
    for (let i = 0; i < 8; i++) {
      const a = i * (Math.PI * 2) / 8;
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(coreR * 0.15, 0);
      ctx.quadraticCurveTo(coreR * 0.35, -coreR * 0.22, coreR * 0.56, 0);
      ctx.quadraticCurveTo(coreR * 0.35, coreR * 0.22, coreR * 0.15, 0);
      ctx.closePath();
      this._paint3D(ctx, accentHex, rimHex, 0.9, 0.8, Math.cos(a + 0.8), 0.95, depth3D);
      ctx.restore();
    }

    ctx.beginPath();
    ctx.arc(0, 0, coreR * 0.16, 0, Math.PI * 2);
    this._paint3D(ctx, rimHex, rimHex, 0.95, 0.8, 1.0, 1.0, depth3D);

    ctx.restore();
  }

  _drawArtisticJamoField(ctx, radius, rotation, lyricData, jamoProfile, shapeConfig, paletteColors) {
    let tokens = [];
    let primaryTokens = [];

    if (lyricData && lyricData.activeCharObj && lyricData.activeCharObj.decomposed && lyricData.activeCharObj.decomposed.isHangul) {
      primaryTokens = lyricData.activeCharObj.decomposed.jamoList || [];
    }

    if (shapeConfig.jamoSyncTarget === 'consonants_only') {
      tokens = (jamoProfile.orderedConsonants || []).slice();
    } else if (shapeConfig.jamoSyncTarget === 'sentence_exact') {
      tokens = (jamoProfile.orderedAllJamo || []).slice();
    } else {
      const sentenceJamo = (jamoProfile.orderedConsonants || []).slice();
      tokens = [...primaryTokens, ...sentenceJamo];
    }

    if (!tokens.length) return;

    ctx.save();
    ctx.globalAlpha *= shapeConfig.jamoWeight;

    const mainColor = paletteColors[3] || '#f8fafc';
    const accentColor = paletteColors[2] || '#c86d51';
    const count = shapeConfig.jamoCount;
    const innerR = radius * shapeConfig.jamoInnerHollow;
    const outerR = radius * 1.02;
    const goldenAngle = 2.399963229728653;

    const seededRand = (idx) => {
      const x = Math.sin(shapeConfig.jamoRandomSeed * 97.13 + idx * 31.7) * 43758.5453;
      return x - Math.floor(x);
    };

    for (let i = 0; i < count; i++) {
      const token = tokens[i % tokens.length];
      const isPrimaryFocus = i < primaryTokens.length;
      const t = count > 1 ? i / (count - 1) : 0.5;
      const rNorm = seededRand(i);
      const rNorm2 = seededRand(i + 101);

      let x = 0;
      let y = 0;
      let baseAngle = 0;
      let sizeScale = isPrimaryFocus ? 1.12 : 0.9;

      if (shapeConfig.jamoLayout === 'orbit_constellation') {
        const orbitIdx = i % 2;
        const orbitR = innerR + (orbitIdx === 0 ? 0.25 : 0.72) * (outerR - innerR);
        const theta = (i / count) * Math.PI * 2 + orbitIdx * 0.45 + rotation * 0.45;
        x = Math.cos(theta) * orbitR;
        y = Math.sin(theta) * orbitR;
        baseAngle = theta;
      } else if (shapeConfig.jamoLayout === 'golden_spiral') {
        const theta = i * goldenAngle + rotation * 0.35;
        const dist = innerR + Math.sqrt(t) * (outerR - innerR);
        x = Math.cos(theta) * dist;
        y = Math.sin(theta) * dist;
        baseAngle = theta;
        sizeScale *= (0.72 + (1 - t) * 0.45);
      } else if (shapeConfig.jamoLayout === 'asymmetric_drift') {
        const flowAngle = -0.45 + (rNorm - 0.5) * 0.8;
        const spreadAlong = (t - 0.5) * outerR * 1.8;
        const perpOffset = (rNorm2 - 0.5) * outerR * 1.0;
        x = Math.cos(flowAngle) * spreadAlong - Math.sin(flowAngle) * perpOffset;
        y = Math.sin(flowAngle) * spreadAlong + Math.cos(flowAngle) * perpOffset;
        const curDist = Math.hypot(x, y);
        if (curDist < innerR && curDist > 0.001) {
          x = (x / curDist) * innerR;
          y = (y / curDist) * innerR;
        }
        baseAngle = flowAngle;
      } else if (shapeConfig.jamoLayout === 'axis_split') {
        const side = i % 2 === 0 ? 1 : -1;
        if (jamoProfile.axisDirection === 'vertical_drop') {
          x = side * (innerR + rNorm * (outerR - innerR) * 0.65);
          y = (t - 0.5) * outerR * 1.5;
        } else {
          x = (t - 0.5) * outerR * 1.5;
          y = side * (innerR + rNorm * (outerR - innerR) * 0.65);
        }
        baseAngle = 0;
      } else {
        const theta = (i / count) * Math.PI * 2 + rotation * 0.4;
        const dist = innerR + (outerR - innerR) * 0.6;
        x = Math.cos(theta) * dist;
        y = Math.sin(theta) * dist;
        baseAngle = theta;
      }

      const jitterMag = shapeConfig.jamoJitter * radius * 0.22;
      x += (rNorm - 0.5) * jitterMag;
      y += (rNorm2 - 0.5) * jitterMag;

      const spinDir = (i % 2 === 0 ? 1 : -0.85);
      const selfSpinAngle = this.timeElapsed * shapeConfig.jamoSelfSpinSpeed * spinDir;

      let initAngle = 0;
      if (shapeConfig.jamoRotationMode === 'tangential') {
        initAngle = baseAngle + Math.PI / 2;
      } else if (shapeConfig.jamoRotationMode === 'organic_tilt') {
        initAngle = (rNorm - 0.5) * 1.1;
      } else if (shapeConfig.jamoRotationMode === 'counter_spin') {
        initAngle = -rotation * 0.9 + i * 0.4;
      }

      const drawAngle = initAngle + selfSpinAngle;
      const glyphSize = radius * 0.20 * shapeConfig.jamoScale * sizeScale;

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(drawAngle);
      this.jamoArtist.drawArtisticJamo(ctx, token, glyphSize, {
        artStyle: shapeConfig.jamoArtStyle,
        deformAmount: shapeConfig.jamoDeformAmount,
        shadowBlur: shapeConfig.jamoShadowBlur,
        strokeWidth: shapeConfig.jamoStrokeWidth,
        doubleOffset: shapeConfig.jamoDoubleOffset,
        colorHex: mainColor,
        accentHex: accentColor,
        isPrimaryFocus
      });
      ctx.restore();
    }

    ctx.restore();
  }

  _renderNoiseLayers(ctx, width, height, shapeConfig) {
    const nl = shapeConfig.noiseLayers;
    const offsetX = Math.sin(this.timeElapsed * nl.speed * 3.1) * 40;
    const offsetY = Math.cos(this.timeElapsed * nl.speed * 2.7) * 40;

    const applyTile = (tileCanvas, amount, blendMode) => {
      if (amount <= 0.01) return;
      ctx.save();
      ctx.globalAlpha = amount * 0.45;
      ctx.globalCompositeOperation = blendMode;
      const pat = ctx.createPattern(tileCanvas, 'repeat');
      if (pat) {
        const matrix = new DOMMatrix().translate(offsetX, offsetY).scale(nl.scale, nl.scale);
        pat.setTransform(matrix);
        ctx.fillStyle = pat;
        ctx.fillRect(0, 0, width, height);
      }
      ctx.restore();
    };

    applyTile(this.noiseTiles.grainCanvas, nl.filmGrain, 'overlay');
    applyTile(this.noiseTiles.orgCanvas, nl.organicFlow, 'soft-light');
    applyTile(this.noiseTiles.paperCanvas, nl.paperFiber, 'multiply');
  }

  _renderCharacterSubtitles(ctx, width, height, lyricData, shapeConfig, mappedParams) {
    const { scene, activeCharIndex, activeCharObj } = lyricData;
    const mode = shapeConfig.subtitleMode;
    if (mode === 'none') return;

    const baseSize = shapeConfig.subtitleSize * (shapeConfig.aspectRatio === '9:16' ? 1.0 : 1.05);

    let yPos = height - (height * shapeConfig.safeMarginRatio * 0.5);
    if (shapeConfig.safeMarginZone === 'top') {
      yPos = height * shapeConfig.safeMarginRatio * 0.5;
    } else if (shapeConfig.safeMarginZone === 'center') {
      yPos = height * 0.5;
    }

    const topStopHex = shapeConfig.currentGradientStops[shapeConfig.currentGradientStops.length - 1].color;
    const isLightBg = shapeConfig.autoSubtitleContrast && this._getLuminance(topStopHex) > 0.58;
    const textColor = isLightBg ? '#111827' : '#f8fafc';
    const subTextColor = isLightBg ? 'rgba(17, 24, 39, 0.38)' : 'rgba(248, 250, 252, 0.35)';

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (mode === 'single_char_cut' && activeCharObj) {
      const pulse = mappedParams.charPulseScale || 1.0;
      const charSize = Math.round(baseSize * 1.55 * pulse);
      ctx.font = `300 ${charSize}px 'Pretendard', sans-serif`;

      const boxSize = charSize * 1.65;
      ctx.strokeStyle = isLightBg ? 'rgba(17,24,39,0.22)' : 'rgba(248,250,252,0.22)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(width / 2 - boxSize / 2, yPos - boxSize / 2, boxSize, boxSize);

      ctx.fillStyle = textColor;
      ctx.fillText(activeCharObj.char, width / 2, yPos);

      ctx.font = `400 ${Math.max(16, Math.round(baseSize * 0.42))}px 'Pretendard', sans-serif`;
      ctx.fillStyle = subTextColor;
      ctx.fillText(scene.lyricText, width / 2, yPos + boxSize * 0.78, width - 90);
    } else if (mode === 'typewriter_line') {
      const visibleText = scene.charTimings.slice(0, activeCharIndex + 1).map(c => c.char).join('');
      ctx.font = `500 ${baseSize}px 'Pretendard', sans-serif`;
      ctx.fillStyle = textColor;
      ctx.fillText(visibleText, width / 2, yPos, width - 90);
    } else {
      ctx.font = `500 ${baseSize}px 'Pretendard', sans-serif`;
      ctx.fillStyle = textColor;
      ctx.fillText(scene.lyricText, width / 2, yPos, width - 90);
    }

    ctx.restore();
  }

  _getLuminance(hex) {
    const clean = (hex || '#000000').replace('#', '');
    const num = parseInt(clean, 16);
    const r = ((num >> 16) & 255) / 255;
    const g = ((num >> 8) & 255) / 255;
    const b = (num & 255) / 255;
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  _withAlpha(hex, alpha) {
    const clean = (hex || '#ffffff').replace('#', '');
    const num = parseInt(clean, 16);
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
  }
}

window.MandalaApp.MandalaGenerator = MandalaGenerator;
