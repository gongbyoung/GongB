/**
 * [모듈 7] js/mandalaGenerator.js
 * 역할: 1) 현재 자막/음절의 실제 자음·모음을 100% 일치시켜 화면에 아티스트 벡터 조형 + 자체 회전으로 배치,
 *       2) Shape와 패턴 이미지에 실시간 감마(Gamma)·대비 보정을 적용하여 굵은 선을 세선화,
 *       3) 자막 숨김('none') 및 한 글자 컷 렌더링을 수행합니다.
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

    // 감마 보정된 Shape/Pattern 이미지 오프스크린 캐시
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

  /**
   * 픽셀 단위 감마(Gamma) 및 대비(Contrast) 보정 오프스크린 캔버스 반환
   * gamma > 1.0 이면 중간 톤/번진 굵은 선의 밝기가 억제되어 얇고 정교한 선만 남습니다.
   */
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

      // 감마 Lookup Table (0~255) 미리 계산해 초고속 처리
      const lut = new Uint8ClampedArray(256);
      for (let i = 0; i < 256; i++) {
        let norm = i / 255;
        // 대비 적용
        norm = (norm - 0.5) * contrast + 0.5;
        norm = Math.max(0, Math.min(1, norm));
        // 감마 지수 적용 (norm ^ gamma)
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
    const baseMaxRadius = minDim * 0.42 * mappedParams.radiusScale;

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
      this._drawCompositeMandalaUnit(ctx, cx, cy, baseMaxRadius, 1.0, 1.0, mappedParams.rotationAngle, shapeConfig, mappedParams, lyricData, plan, planner, paletteColors);
      return;
    }

    this.spawnTimer += dt * shapeConfig.flowSpeed;
    const beatTrigger = musicMapper.syncConfig.beatSpawnLayer && mappedParams.isBeatTriggered && this.spawnTimer > shapeConfig.spawnInterval * 0.45;

    if (this.spawnTimer >= shapeConfig.spawnInterval || beatTrigger) {
      this.spawnTimer = 0;
      if (this.dynamicRings.length > 14) this.dynamicRings.shift();
      this.dynamicRings.push({
        progress: 0,
        seedAngle: mappedParams.rotationAngle
      });
    }

    this._drawCompositeMandalaUnit(ctx, cx, cy, baseMaxRadius * 0.42, 0.55, 0.5, mappedParams.rotationAngle, shapeConfig, mappedParams, lyricData, plan, planner, paletteColors);

    for (let i = this.dynamicRings.length - 1; i >= 0; i--) {
      const ring = this.dynamicRings[i];
      ring.progress += (dt * shapeConfig.flowSpeed) / 3.2;

      if (ring.progress >= 1.0) {
        this.dynamicRings.splice(i, 1);
        continue;
      }

      let scaleFactor, alpha, twist;
      if (flowMode === 'expand') {
        scaleFactor = 0.12 + Math.pow(ring.progress, 0.85) * 1.65;
        alpha = Math.sin(ring.progress * Math.PI) * 0.92;
        twist = ring.seedAngle + ring.progress * shapeConfig.spiralTwist * 2.2;
      } else {
        const inv = 1.0 - ring.progress;
        scaleFactor = 0.02 + Math.pow(inv, 1.15) * 1.72;
        alpha = Math.sin(ring.progress * Math.PI) * 0.95;
        twist = ring.seedAngle - ring.progress * shapeConfig.spiralTwist * 3.0;
      }

      this._drawCompositeMandalaUnit(
        ctx, cx, cy,
        baseMaxRadius * scaleFactor,
        scaleFactor,
        alpha,
        twist,
        shapeConfig, mappedParams, lyricData, plan, planner, paletteColors
      );
    }
  }

  _drawCompositeMandalaUnit(ctx, cx, cy, radius, scaleRatio, alpha, rotation, shapeConfig, mappedParams, lyricData, plan, planner, paletteColors) {
    if (radius < 4 || alpha <= 0.01) return;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

    // A. img/ Shape 레퍼런스 렌더링 (감마 & 대비 세선화 보정 적용)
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
        ctx.rotate(rotation * 0.5);
        ctx.globalCompositeOperation = shapeConfig.shapeBlendMode || 'screen';
        ctx.globalAlpha *= shapeConfig.shapeWeight;
        const size = radius * 2.15 * (shapeConfig.shapeScale || 1.0);
        ctx.drawImage(shapeImg, -size / 2, -size / 2, size, size);
        ctx.restore();
      }
    }

    // B. 보조 기하학 골격
    if (shapeConfig.skeletonStyle !== 'none' && shapeConfig.skeletonOpacity > 0.01) {
      const sym = shapeConfig.symmetry;
      const layers = shapeConfig.layers;

      ctx.save();
      ctx.globalAlpha *= shapeConfig.skeletonOpacity;

      for (let l = layers; l >= 1; l--) {
        const ratio = l / layers;
        const r = radius * (0.28 + ratio * 0.72);
        const dir = l % 2 === 0 ? 1 : -1;
        const colorHex = paletteColors[(l) % paletteColors.length] || '#e2e8f0';

        ctx.save();
        ctx.rotate(rotation * dir * (1 + (layers - l) * 0.08));
        this._drawSkeletonLayer(
          ctx,
          shapeConfig.skeletonStyle,
          sym,
          r,
          r * 0.36,
          shapeConfig.petalCurvature * mappedParams.petalBloom,
          colorHex,
          mappedParams.filigreeIntensity
        );
        ctx.restore();
      }
      ctx.restore();
    }

    // C. 현재 자막/음절과 100% 일치하는 아티스트 자모 + 자체 회전
    if (plan && plan.jamoProfile && shapeConfig.jamoWeight > 0.02) {
      this._drawArtisticJamoField(ctx, radius, rotation, lyricData, plan.jamoProfile, shapeConfig, paletteColors);
    }

    ctx.restore();
  }

  _drawSkeletonLayer(ctx, skeletonStyle, symmetry, radius, innerRadius, curve, colorHex, filigree) {
    const step = (Math.PI * 2) / symmetry;

    if (skeletonStyle === 'concentric_rings') {
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.strokeStyle = this._withAlpha(colorHex, 0.65);
      ctx.lineWidth = 1.1;
      ctx.stroke();

      ctx.beginPath();
      ctx.setLineDash([4, 7]);
      ctx.arc(0, 0, radius * 0.85, 0, Math.PI * 2);
      ctx.strokeStyle = this._withAlpha(colorHex, 0.35);
      ctx.stroke();
      ctx.setLineDash([]);
      return;
    }

    if (skeletonStyle === 'arch_polygon') {
      ctx.beginPath();
      for (let i = 0; i <= symmetry; i++) {
        const a = i * step;
        const px = Math.cos(a) * radius;
        const py = Math.sin(a) * radius;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.strokeStyle = this._withAlpha(colorHex, 0.68);
      ctx.lineWidth = 1.2;
      ctx.stroke();
      return;
    }

    if (skeletonStyle === 'radial_rays') {
      for (let i = 0; i < symmetry; i++) {
        const a = i * step;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * innerRadius * 0.6, Math.sin(a) * innerRadius * 0.6);
        ctx.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
        ctx.strokeStyle = this._withAlpha(colorHex, 0.55);
        ctx.lineWidth = 1.0;
        ctx.stroke();
      }
      return;
    }

    const spread = step * 0.44 * curve;
    const ctrlR = innerRadius + (radius - innerRadius) * 0.56;

    for (let i = 0; i < symmetry; i++) {
      ctx.save();
      ctx.rotate(i * step);

      ctx.beginPath();
      ctx.moveTo(innerRadius * 0.72, 0);
      ctx.quadraticCurveTo(Math.cos(-spread) * ctrlR, Math.sin(-spread) * ctrlR, radius, 0);
      ctx.quadraticCurveTo(Math.cos(spread) * ctrlR, Math.sin(spread) * ctrlR, innerRadius * 0.72, 0);
      ctx.closePath();

      const grad = ctx.createRadialGradient(innerRadius * 0.5, 0, 1, radius * 0.6, 0, radius);
      grad.addColorStop(0, this._withAlpha(colorHex, 0.22));
      grad.addColorStop(0.75, this._withAlpha(colorHex, 0.06));
      grad.addColorStop(1, this._withAlpha(colorHex, 0.01));
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.strokeStyle = this._withAlpha(colorHex, 0.55);
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    }
  }

  /**
   * 현재 자막 문장 및 현재 발음 중인 글자의 실제 자음·모음만 추출해 화면에 일치시켜 그리는 엔진
   */
  _drawArtisticJamoField(ctx, radius, rotation, lyricData, jamoProfile, shapeConfig, paletteColors) {
    // 1. 현재 자막/음절과 일치하는 정확한 자음·모음 토큰 목록 생성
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
      // 'active_char_first': 현재 자막 글자의 초·중·종성을 맨 앞에 배치하고, 이어서 현재 문장의 실제 자음·모음만 나열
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
    const outerR = radius * 1.15;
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
      let sizeScale = isPrimaryFocus ? 1.22 : 0.92;

      if (shapeConfig.jamoLayout === 'golden_spiral') {
        const theta = i * goldenAngle + rotation * 0.35;
        const dist = innerR + Math.sqrt(t) * (outerR - innerR);
        x = Math.cos(theta) * dist;
        y = Math.sin(theta) * dist;
        baseAngle = theta;
        sizeScale *= (0.7 + (1 - t) * 0.55);
      } else if (shapeConfig.jamoLayout === 'asymmetric_drift') {
        const flowAngle = -0.45 + (rNorm - 0.5) * 0.8;
        const spreadAlong = (t - 0.5) * outerR * 2.1;
        const perpOffset = (rNorm2 - 0.5) * outerR * 1.15;
        x = Math.cos(flowAngle) * spreadAlong - Math.sin(flowAngle) * perpOffset;
        y = Math.sin(flowAngle) * spreadAlong + Math.cos(flowAngle) * perpOffset;
        const curDist = Math.hypot(x, y);
        if (curDist < innerR && curDist > 0.001) {
          x = (x / curDist) * innerR;
          y = (y / curDist) * innerR;
        }
        baseAngle = flowAngle;
        sizeScale *= (0.75 + rNorm * 0.65);
      } else if (shapeConfig.jamoLayout === 'orbit_constellation') {
        const orbitIdx = i % 3;
        const orbitR = innerR + ((orbitIdx + 1) / 3) * (outerR - innerR);
        const theta = (i / count) * Math.PI * 2 + orbitIdx * 1.1 + rotation * (orbitIdx % 2 === 0 ? 0.4 : -0.3);
        x = Math.cos(theta) * orbitR * 1.18;
        y = Math.sin(theta) * orbitR * 0.82;
        baseAngle = theta;
      } else if (shapeConfig.jamoLayout === 'axis_split') {
        const side = i % 2 === 0 ? 1 : -1;
        if (jamoProfile.axisDirection === 'vertical_drop') {
          x = side * (innerR + rNorm * (outerR - innerR) * 0.7);
          y = (t - 0.5) * outerR * 1.7;
        } else {
          x = (t - 0.5) * outerR * 1.7;
          y = side * (innerR + rNorm * (outerR - innerR) * 0.7);
        }
        baseAngle = 0;
      } else {
        const theta = (i / count) * Math.PI * 2 + rotation * 0.4;
        const dist = innerR + (outerR - innerR) * 0.65;
        x = Math.cos(theta) * dist;
        y = Math.sin(theta) * dist;
        baseAngle = theta;
      }

      const jitterMag = shapeConfig.jamoJitter * radius * 0.25;
      x += (rNorm - 0.5) * jitterMag;
      y += (rNorm2 - 0.5) * jitterMag;

      // 초기 각도 + 각 자모의 자체 회전(Self-Spin) 결합
      const spinDir = (i % 2 === 0 ? 1 : -0.85);
      const selfSpinAngle = this.timeElapsed * shapeConfig.jamoSelfSpinSpeed * spinDir;

      let initAngle = 0;
      if (shapeConfig.jamoRotationMode === 'tangential') {
        initAngle = baseAngle + Math.PI / 2;
      } else if (shapeConfig.jamoRotationMode === 'organic_tilt') {
        initAngle = (rNorm - 0.5) * 1.2;
      } else if (shapeConfig.jamoRotationMode === 'counter_spin') {
        initAngle = -rotation * 0.9 + i * 0.4;
      }

      const drawAngle = initAngle + selfSpinAngle;
      const glyphSize = radius * 0.22 * shapeConfig.jamoScale * sizeScale;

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
