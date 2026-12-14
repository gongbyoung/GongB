/**
 * [모듈 7] js/mandalaGenerator.js
 * 역할: 가사/구간 변경 시 급격한 크기 변화나 어지러운 회전을 억제하고,
 *       이전 세대 페이드아웃(alpha 1→0)과 새 세대 페이드인(alpha 0→1)이 부드럽게 겹쳐
 *       전환되는 크로스페이드(Cross-Fade) 3D 만다라 & 자모 쉐이프 렌더러입니다.
 */
window.MandalaApp = window.MandalaApp || {};

class MandalaGenerator {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.jamoArtist = new window.MandalaApp.JamoVectorArtist();

    this.timeElapsed = 0;
    this.noiseTiles = this._createNoiseTiles();
    this.gammaImageCache = new Map();
    this.radialProfileCache = new Map();
    this.painterlyTiles = this._createPainterlyTiles();

    this.currentGeneration = null;
    this.outgoingGeneration = null;
  }

  _easeInOutSine(t) {
    return -(Math.cos(Math.PI * Math.max(0, Math.min(1, t))) - 1) / 2;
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

  _createPainterlyTiles() {
    const size = 240;

    const wcCanvas = document.createElement('canvas');
    wcCanvas.width = size;
    wcCanvas.height = size;
    const wcCtx = wcCanvas.getContext('2d');
    for (let i = 0; i < 28; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const r = 24 + Math.random() * 52;
      const g = wcCtx.createRadialGradient(x, y, r * 0.1, x, y, r);
      g.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
      g.addColorStop(0.75, 'rgba(220, 235, 255, 0.08)');
      g.addColorStop(0.95, 'rgba(255, 255, 255, 0.16)');
      g.addColorStop(1, 'rgba(255, 255, 255, 0)');
      wcCtx.fillStyle = g;
      wcCtx.beginPath();
      wcCtx.arc(x, y, r, 0, Math.PI * 2);
      wcCtx.fill();
    }

    const oilCanvas = document.createElement('canvas');
    oilCanvas.width = size;
    oilCanvas.height = size;
    const oCtx = oilCanvas.getContext('2d');
    for (let i = 0; i < 110; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const len = 14 + Math.random() * 28;
      const ang = (Math.random() - 0.5) * 1.2;
      const thick = 3 + Math.random() * 5.5;
      oCtx.save();
      oCtx.translate(x, y);
      oCtx.rotate(ang);
      oCtx.fillStyle = i % 2 === 0 ? 'rgba(255, 250, 240, 0.11)' : 'rgba(15, 18, 28, 0.14)';
      oCtx.beginPath();
      oCtx.roundRect(-len / 2, -thick / 2, len, thick, thick / 2);
      oCtx.fill();
      oCtx.restore();
    }

    const dotCanvas = document.createElement('canvas');
    dotCanvas.width = size;
    dotCanvas.height = size;
    const dCtx = dotCanvas.getContext('2d');
    const step = 10;
    for (let gx = 0; gx < size; gx += step) {
      for (let gy = 0; gy < size; gy += step) {
        const jx = gx + ((gy / step) % 2) * (step * 0.5) + (Math.random() - 0.5) * 3;
        const jy = gy + (Math.random() - 0.5) * 3;
        const r = 1.1 + Math.random() * 1.9;
        dCtx.fillStyle = ((gx + gy) / step) % 3 === 0
          ? 'rgba(255, 240, 200, 0.45)'
          : 'rgba(255, 255, 255, 0.34)';
        dCtx.beginPath();
        dCtx.arc(jx, jy, r, 0, Math.PI * 2);
        dCtx.fill();
      }
    }

    return { wcCanvas, oilCanvas, dotCanvas };
  }

  _getShapeRadialProfile(assetId, img) {
    if (!img) return null;
    if (this.radialProfileCache.has(assetId)) {
      return this.radialProfileCache.get(assetId);
    }

    const bins = 64;
    const profile = new Float32Array(bins).fill(0.5);

    try {
      const s = 96;
      const off = document.createElement('canvas');
      off.width = s;
      off.height = s;
      const octx = off.getContext('2d');
      octx.drawImage(img, 0, 0, s, s);
      const data = octx.getImageData(0, 0, s, s).data;

      const cx = s / 2;
      const cy = s / 2;
      const maxR = s * 0.46;

      for (let b = 0; b < bins; b++) {
        const theta = (b / bins) * Math.PI * 2;
        const cos = Math.cos(theta);
        const sin = Math.sin(theta);
        let weightedSum = 0;
        let samples = 0;

        for (let rStep = 0.2; rStep <= 1.0; rStep += 0.1) {
          const px = Math.floor(cx + cos * maxR * rStep);
          const py = Math.floor(cy + sin * maxR * rStep);
          if (px >= 0 && px < s && py >= 0 && py < s) {
            const idx = (py * s + px) * 4;
            const lum = (data[idx] + data[idx + 1] + data[idx + 2]) / (3 * 255);
            const alpha = data[idx + 3] / 255;
            weightedSum += lum * alpha * rStep;
            samples++;
          }
        }
        profile[b] = samples > 0 ? (weightedSum / samples) : 0.5;
      }

      let minV = 1, maxV = 0;
      for (let i = 0; i < bins; i++) {
        if (profile[i] < minV) minV = profile[i];
        if (profile[i] > maxV) maxV = profile[i];
      }
      const span = Math.max(0.05, maxV - minV);
      for (let i = 0; i < bins; i++) {
        profile[i] = ((profile[i] - minV) / span) * 2 - 1;
      }

      this.radialProfileCache.set(assetId, profile);
      return profile;
    } catch (e) {
      return null;
    }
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

  _paint3D(ctx, baseHex, rimHex, alpha, lineWidthScale, lightFactor, zElev, depth3D, shapeConfig = {}, gradBounds = null) {
    const fillStyleMode = shapeConfig.mandalaFillStyle || 'radial_petal_grad';
    const fillOpacity = shapeConfig.mandalaFillOpacity ?? 0.88;
    const strokeW = (shapeConfig.mandalaStrokeWidth ?? 1.6) * lineWidthScale;
    const strokeOpacity = shapeConfig.mandalaStrokeOpacity ?? 0.92;
    const richness = shapeConfig.mandalaColorRichness ?? 0.72;
    const strokeColor = shapeConfig.currentMandalaStroke || rimHex || '#ffd98a';

    const zBias = (zElev - 0.5) * 18 * depth3D;
    const mainShaded = this._shadeColor(baseHex, lightFactor * 22 * depth3D + zBias);

    ctx.save();

    if (fillStyleMode !== 'wire_only' && fillOpacity > 0.01) {
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha * fillOpacity));

      if (fillStyleMode === 'radial_petal_grad' && gradBounds && richness > 0.02) {
        const { rStart, rEnd, innerHex } = gradBounds;
        const innerCol = this._shadeColor(innerHex || baseHex, -12 * richness + zBias * 0.5);
        const outerCol = this._shadeColor(baseHex, (lightFactor * 26 * depth3D) + 14 * richness);
        const grad = ctx.createLinearGradient(rStart, 0, rEnd, 0);
        grad.addColorStop(0, innerCol);
        grad.addColorStop(0.62, mainShaded);
        grad.addColorStop(1, outerCol);
        ctx.fillStyle = grad;
      } else {
        ctx.fillStyle = mainShaded;
      }
      ctx.fill();
    }

    if (strokeW > 0.05 && strokeOpacity > 0.01) {
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha * strokeOpacity));
      ctx.strokeStyle = this._shadeColor(strokeColor, lightFactor * 12 * depth3D);
      ctx.lineWidth = strokeW;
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

  _syncGenerationTransition(plan, lyricData, shapeConfig, dt) {
    if (!plan) return;
    const incomingId = plan.sceneId;

    if (!this.currentGeneration) {
      this.currentGeneration = {
        sceneId: incomingId,
        plan,
        lyricData,
        progress: 1.0,
        mode: plan.effectiveMode
      };
      return;
    }

    if (this.currentGeneration.sceneId !== incomingId) {
      // 이전 세대를 보존해 현재 투명도에서 0으로 서서히 페이드아웃
      this.outgoingGeneration = {
        ...this.currentGeneration,
        startExitAlpha: this._easeInOutSine(this.currentGeneration.progress),
        exitProgress: 0.0,
        exitDirection: shapeConfig.transitionMode === 'center_vanish'
          ? 'vanish'
          : (shapeConfig.transitionMode === 'center_emerge' ? 'expand' : plan.effectiveMode)
      };

      // 새 세대는 투명도 0에서 시작해 자연스럽게 페이드인
      this.currentGeneration = {
        sceneId: incomingId,
        plan,
        lyricData,
        progress: 0.0,
        mode: plan.effectiveMode
      };
    } else {
      this.currentGeneration.lyricData = lyricData;
      this.currentGeneration.plan = plan;
    }

    const overlapDur = Math.max(0.5, shapeConfig.transitionOverlapSec || 2.2);
    if (this.currentGeneration.progress < 1.0) {
      this.currentGeneration.progress = Math.min(1.0, this.currentGeneration.progress + dt / overlapDur);
    }

    if (this.outgoingGeneration) {
      this.outgoingGeneration.exitProgress += dt / overlapDur;
      if (this.outgoingGeneration.exitProgress >= 1.0) {
        this.outgoingGeneration = null;
      }
    }
  }

  renderToTarget(targetCanvas, shapeConfig, mappedParams, lyricData, plan, planner, musicMapper, dt = 0.016, isStudioPreview = false) {
    if (!targetCanvas) return;
    this.timeElapsed += dt;

    if (!isStudioPreview) {
      this._syncGenerationTransition(plan, lyricData, shapeConfig, dt);
    }

    const ctx = targetCanvas.getContext('2d');
    const width = targetCanvas.width;
    const height = targetCanvas.height;
    const inc = shapeConfig.includeLayers || {};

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

    if (inc.patternLayer !== false && plan && plan.selectedPattern && shapeConfig.patternOpacity > 0.01) {
      this._renderPatternLayer(ctx, width, height, cx, cy, plan.selectedPattern, planner, shapeConfig, mappedParams);
    }

    if (isStudioPreview) {
      this._drawCompositeMandalaUnit(ctx, cx, cy, baseMaxRadius, 1.0, 1.0, mappedParams.rotationAngle, shapeConfig, mappedParams, lyricData, plan, planner, true);
    } else {
      this._renderGenerationsSmoothCrossfade(ctx, cx, cy, baseMaxRadius, shapeConfig, mappedParams, planner);
    }

    if ((shapeConfig.neonGlowStrength ?? 0) > 0.01) {
      this._renderNeonGlowLayer(ctx, width, height, cx, cy, baseMaxRadius, shapeConfig, mappedParams);
    }

    this._renderPainterlyPasses(ctx, width, height, cx, cy, baseMaxRadius, shapeConfig);

    if (inc.noiseTexture !== false) {
      this._renderNoiseLayers(ctx, width, height, shapeConfig);
    }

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

  /**
   * 어지러운 급확대·급수축·역회전 없이 차분한 교차 페이드 인·아웃(Cross-Fade)으로 전환
   */
  _renderGenerationsSmoothCrossfade(ctx, cx, cy, baseMaxRadius, shapeConfig, mappedParams, planner) {
    const twistAmt = shapeConfig.spiralTwist ?? 0.12;

    // 1. 이전 가사 세대: 제자리에서 투명도만 부드럽게 0으로 페이드아웃
    if (this.outgoingGeneration) {
      const outGen = this.outgoingGeneration;
      const easeOut = this._easeInOutSine(outGen.exitProgress);
      const startAlpha = outGen.startExitAlpha ?? 1.0;

      let outScale = 1.0;
      let outRot = mappedParams.rotationAngle;
      if (outGen.exitDirection === 'vanish') {
        outScale = 1.0 - easeOut * 0.14; // 미세하게 중심 쪽으로 가라앉음
        outRot = mappedParams.rotationAngle - easeOut * twistAmt * 0.35;
      } else {
        outScale = 1.0 + easeOut * 0.12; // 미세하게 바깥으로 번지며 흩어짐
        outRot = mappedParams.rotationAngle + easeOut * twistAmt * 0.35;
      }

      const outAlpha = Math.max(0, startAlpha * (1.0 - easeOut));

      if (outAlpha > 0.005) {
        this._drawCompositeMandalaUnit(
          ctx, cx, cy,
          baseMaxRadius * outScale,
          outScale,
          outAlpha,
          outRot,
          shapeConfig, mappedParams,
          outGen.lyricData, outGen.plan, planner,
          false
        );
      }
    }

    // 2. 새 가사 세대: 투명도 0 -> 1로 서서히 피어나듯 페이드인 (크기는 0.88 -> 1.0의 잔잔한 호흡)
    if (this.currentGeneration) {
      const curGen = this.currentGeneration;
      const easeIn = this._easeInOutSine(curGen.progress);

      const entryScale = 0.88 + easeIn * 0.12;
      const entryAlpha = easeIn;
      const entryRot = mappedParams.rotationAngle - (1.0 - easeIn) * twistAmt * 0.30;

      if (entryAlpha > 0.005) {
        this._drawCompositeMandalaUnit(
          ctx, cx, cy,
          baseMaxRadius * entryScale,
          entryScale,
          entryAlpha,
          entryRot,
          shapeConfig, mappedParams,
          curGen.lyricData, curGen.plan, planner,
          true
        );
      }
    }
  }

  _renderNeonGlowLayer(ctx, width, height, cx, cy, radius, shapeConfig, mappedParams) {
    const glowAmt = shapeConfig.neonGlowStrength ?? 0.42;
    const coreBoost = shapeConfig.neonCoreBoost ?? 0.48;
    const pulseSpeed = shapeConfig.neonPulseSpeed ?? 1.0;
    const pulse = 0.92 + 0.08 * Math.sin(this.timeElapsed * pulseSpeed * Math.PI * 2);

    let neonHex = shapeConfig.currentMandalaStroke || shapeConfig.currentGradientStops[2]?.color || '#6ae4ff';
    if (shapeConfig.neonColorMode === 'cyber_cyan') neonHex = '#38f8ff';
    else if (shapeConfig.neonColorMode === 'plasma_magenta') neonHex = '#ff4fd8';
    else if (shapeConfig.neonColorMode === 'solar_gold') neonHex = '#ffd15c';

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(cx, cy);

    const haloR = radius * 1.08;
    const radGrad = ctx.createRadialGradient(0, 0, radius * 0.1, 0, 0, haloR);
    radGrad.addColorStop(0, this._withAlpha(neonHex, glowAmt * 0.16 * pulse));
    radGrad.addColorStop(0.6, this._withAlpha(neonHex, glowAmt * 0.07));
    radGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = radGrad;
    ctx.beginPath();
    ctx.arc(0, 0, haloR, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowColor = neonHex;
    ctx.shadowBlur = 20 * glowAmt * pulse;
    const ringCount = 2;
    for (let i = 1; i <= ringCount; i++) {
      const r = radius * (i / ringCount);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.strokeStyle = this._withAlpha(neonHex, glowAmt * 0.42 * pulse);
      ctx.lineWidth = (1.0 + coreBoost * 1.4) / i;
      ctx.stroke();
    }

    if (coreBoost > 0.05) {
      ctx.shadowBlur = 15 * coreBoost;
      ctx.fillStyle = this._withAlpha('#ffffff', coreBoost * 0.50 * pulse);
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(3, radius * 0.03 * coreBoost), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  _renderPainterlyPasses(ctx, width, height, cx, cy, radius, shapeConfig) {
    const wcBlur = shapeConfig.watercolorBlur ?? 0;
    const wcBleed = shapeConfig.watercolorBleed ?? 0;
    const oilAmt = shapeConfig.oilImpasto ?? 0;
    const oilSize = shapeConfig.oilBrushSize ?? 1.0;
    const dotAmt = shapeConfig.pointillismDensity ?? 0;
    const dotSize = shapeConfig.pointillismDotSize ?? 1.0;

    if (wcBlur > 0.01) {
      ctx.save();
      ctx.filter = `blur(${(wcBlur * 9).toFixed(1)}px)`;
      ctx.globalAlpha = wcBlur * 0.32;
      ctx.globalCompositeOperation = 'soft-light';
      ctx.drawImage(ctx.canvas, 0, 0);
      ctx.restore();
    }
    if (wcBleed > 0.01) {
      ctx.save();
      ctx.globalAlpha = wcBleed * 0.38;
      ctx.globalCompositeOperation = 'screen';
      const pat = ctx.createPattern(this.painterlyTiles.wcCanvas, 'repeat');
      if (pat) {
        const m = new DOMMatrix().scale(1.4 + wcBleed, 1.4 + wcBleed);
        pat.setTransform(m);
        ctx.fillStyle = pat;
        ctx.fillRect(0, 0, width, height);
      }
      ctx.restore();
    }

    if (oilAmt > 0.01) {
      ctx.save();
      ctx.globalAlpha = oilAmt * 0.52;
      ctx.globalCompositeOperation = 'overlay';
      const pat = ctx.createPattern(this.painterlyTiles.oilCanvas, 'repeat');
      if (pat) {
        const m = new DOMMatrix().scale(oilSize, oilSize);
        pat.setTransform(m);
        ctx.fillStyle = pat;
        ctx.fillRect(0, 0, width, height);
      }
      ctx.restore();
    }

    if (dotAmt > 0.01) {
      ctx.save();
      ctx.globalAlpha = dotAmt * 0.60;
      ctx.globalCompositeOperation = 'screen';
      const pat = ctx.createPattern(this.painterlyTiles.dotCanvas, 'repeat');
      if (pat) {
        const m = new DOMMatrix().scale(dotSize, dotSize);
        pat.setTransform(m);
        ctx.fillStyle = pat;
        ctx.fillRect(0, 0, width, height);
      }
      ctx.restore();
    }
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
    ctx.globalAlpha = isStudioPreview ? 1.0 : Math.max(0.18, 1.0 - shapeConfig.inkTrailAlpha * 0.72);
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

  _drawCompositeMandalaUnit(ctx, cx, cy, radius, scaleRatio, alpha, rotation, shapeConfig, mappedParams, lyricData, plan, planner, includeJamo = true) {
    if (radius < 6 || alpha <= 0.005) return;

    const inc = shapeConfig.includeLayers || {};
    const depth3D = shapeConfig.depth3D ?? 0.85;
    const tilt3D = shapeConfig.tilt3D ?? 0.30;
    const dna = (shapeConfig.lyricAdaptiveMorph !== false && plan && plan.sceneDNA) ? plan.sceneDNA : null;

    const mandalaPalette = shapeConfig.currentMandalaColors || ['#1e3a5f', '#2e6f95', '#d97742', '#f4d58d'];
    const rimHex = shapeConfig.currentMandalaStroke || '#ffd98a';

    const tiltX = 1.0 - tilt3D * 0.12;
    const tiltY = 1.0 - tilt3D * 0.08;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(tiltX, tiltY);
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

    let adjustedShapeImg = null;
    let radialProfile = null;
    if (inc.githubShape !== false && plan && plan.selectedShape) {
      const rawShapeImg = planner.loadedImages.get(plan.selectedShape.id);
      if (rawShapeImg) {
        adjustedShapeImg = this._getGammaAdjustedImage(
          plan.selectedShape.id,
          rawShapeImg,
          shapeConfig.shapeGamma,
          shapeConfig.shapeContrast
        );
        if ((shapeConfig.shapeRadialModulation ?? 0) > 0.01) {
          radialProfile = this._getShapeRadialProfile(plan.selectedShape.id, rawShapeImg);
        }
      }
    }

    let baseSym = dna ? dna.dynamicSymmetry : shapeConfig.symmetry;
    let effectiveSymmetry = baseSym;
    if (plan && plan.shapeMorphology && (shapeConfig.shapeSymmetrySync ?? 0) > 0.01) {
      const targetN = plan.shapeMorphology.suggestedSymmetry || baseSym;
      const blended = Math.round(baseSym + (targetN - baseSym) * shapeConfig.shapeSymmetrySync);
      effectiveSymmetry = Math.max(4, Math.min(24, blended % 2 === 0 ? blended : blended + 1));
    }

    const effectiveLayers = dna ? dna.dynamicLayers : shapeConfig.layers;
    const effectiveCurvature = (dna ? dna.dynamicCurvature : shapeConfig.petalCurvature) * mappedParams.petalBloom;
    const effectiveTwist = dna ? dna.twistSkew : (shapeConfig.shapeTwistSkew ?? 0.25);

    const activeShapeConfig = dna ? {
      ...shapeConfig,
      shapeMorphMode: dna.shapeMorphMode,
      shapeWaveFreq: dna.waveFreq,
      jamoConnectMode: dna.jamoConnectMode,
      jamoConnectCurve: dna.jamoConnectCurve,
      jamoRadialRepeat: dna.jamoRadialRepeat,
      frameDeformMode: dna.frameDeformMode,
      frameReconnectMode: dna.frameReconnectMode,
      frameConcaveConvex: dna.frameConcaveConvex,
      jamoArtStyle: dna.jamoArtStyle,
      jamoLayout: dna.jamoLayout
    } : shapeConfig;

    // 1. 3D 만다라 층위별 채색 & 경계선 렌더링
    if (inc.temple3D !== false && shapeConfig.skeletonStyle !== 'none' && shapeConfig.skeletonOpacity > 0.01) {
      if (depth3D > 0.05) {
        ctx.save();
        ctx.globalAlpha *= 0.36 * depth3D;
        ctx.beginPath();
        ctx.arc(4 * depth3D, 10 * depth3D, radius * 1.01, 0, Math.PI * 2);
        ctx.fillStyle = '#03050a';
        ctx.fill();
        ctx.restore();
      }

      ctx.save();
      ctx.globalAlpha *= shapeConfig.skeletonOpacity;

      const distinctRoles = (dna && dna.ringOrder)
        ? dna.ringOrder
        : ['lotus_petal', 'diamond_mandala', 'gate_3d', 'beads_3d', 'scallop_3d', 'arch_polygon'];
      const layerScaleMod = shapeConfig.shapeLayerScaleMod ?? 0.25;

      for (let l = effectiveLayers; l >= 1; l--) {
        const ratio = l / effectiveLayers;
        const nonLinearRatio = Math.pow(ratio, 0.90 + layerScaleMod * 0.28);
        const rOut = radius * (0.22 + nonLinearRatio * 0.78);
        const rIn = radius * (0.22 + Math.pow(Math.max(0, (l - 1) / effectiveLayers), 0.90 + layerScaleMod * 0.28) * 0.74);
        const zElev = Math.max(0.1, Math.min(1.0, 0.25 + (1 - ratio) * 0.75));
        const dir = l % 2 === 0 ? 1 : -1;

        const baseHex = mandalaPalette[(l - 1) % mandalaPalette.length];
        const accentHex = mandalaPalette[(l + 1) % mandalaPalette.length];
        const zShift = (zElev - 0.5) * 14 * depth3D;

        ctx.save();
        ctx.translate(-zShift * 0.4, -zShift * 0.65);
        ctx.rotate(rotation * dir * (0.45 + (effectiveLayers - l) * 0.06) + l * effectiveTwist * 0.28);

        let ringType = shapeConfig.skeletonStyle;
        if (shapeConfig.skeletonStyle === 'sacred_3d_temple' || shapeConfig.skeletonStyle === 'multi_mandala_mix') {
          ringType = distinctRoles[(l - 1) % distinctRoles.length];
        }

        const layerSym = (ringType === 'beads_3d')
          ? effectiveSymmetry * 2
          : (ringType === 'arch_polygon' ? Math.max(4, Math.floor(effectiveSymmetry / 2)) : effectiveSymmetry);

        this._draw3DMandalaRing(
          ctx,
          ringType,
          layerSym,
          rIn,
          rOut,
          effectiveCurvature,
          baseHex,
          accentHex,
          rimHex,
          mappedParams.filigreeIntensity,
          zElev,
          depth3D,
          radialProfile,
          shapeConfig.shapeRadialModulation ?? 0.55,
          activeShapeConfig
        );

        if (adjustedShapeImg && (shapeConfig.shapeStampRepeat ?? 0) > 0.02 && l === effectiveLayers) {
          this._drawShapeRingStamps(
            ctx,
            adjustedShapeImg,
            effectiveSymmetry,
            (rIn + rOut) / 2,
            Math.max(12, (rOut - rIn) * 0.85),
            shapeConfig.shapeStampRepeat,
            shapeConfig.shapeBlendMode || 'screen'
          );
        }

        ctx.restore();
      }
      ctx.restore();

      this._draw3DCenterTempleCore(ctx, radius * 0.20, mandalaPalette, rimHex, rotation, depth3D, activeShapeConfig);
    }

    // 2. 중앙 기준 GitHub Shape 레이어
    if (adjustedShapeImg && shapeConfig.shapeWeight > 0.02) {
      ctx.save();
      ctx.rotate(rotation * 0.30);
      ctx.globalCompositeOperation = shapeConfig.shapeBlendMode || 'screen';
      ctx.globalAlpha *= shapeConfig.shapeWeight;
      const size = radius * 1.95 * (shapeConfig.shapeScale || 1.0);
      ctx.drawImage(adjustedShapeImg, -size / 2, -size / 2, size, size);
      ctx.restore();
    }

    // 3. 자모 쉐이프 주력 렌더링
    if (includeJamo && plan && plan.jamoProfile) {
      this._renderJamoSuite(ctx, radius, rotation, lyricData, plan.jamoProfile, activeShapeConfig, mandalaPalette, rimHex, depth3D);
    }

    ctx.restore();
  }

  _renderJamoSuite(ctx, radius, rotation, lyricData, jamoProfile, shapeConfig, mandalaPalette, rimHex, depth3D) {
    const inc = shapeConfig.includeLayers || {};
    const needWeb = inc.jamoPointWeb !== false && (shapeConfig.jamoConnectAlpha ?? 0.82) > 0.01;
    const needFrame = inc.concaveFrame !== false && (shapeConfig.frameReconnectAlpha ?? 0.78) > 0.01;
    const needGlyphs = inc.jamoGlyphs !== false && (shapeConfig.jamoWeight ?? 0.78) > 0.01;

    if (!needWeb && !needFrame && !needGlyphs) return;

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
      tokens = [...primaryTokens, ...(jamoProfile.orderedConsonants || [])];
    }
    if (!tokens.length) tokens = ['ㅇ', 'ㅁ', 'ㄹ', 'ㅅ'];

    const mainColor = rimHex || mandalaPalette[3] || '#f8fafc';
    const fillPrimary = mandalaPalette[1] || '#2e6f95';
    const accentColor = mandalaPalette[2] || '#d97742';
    const count = shapeConfig.jamoCount;
    const innerR = radius * shapeConfig.jamoInnerHollow;
    const outerR = radius * 0.96;
    const goldenAngle = 2.399963229728653;

    const seededRand = (idx) => {
      const x = Math.sin(shapeConfig.jamoRandomSeed * 97.13 + idx * 31.7) * 43758.5453;
      return x - Math.floor(x);
    };

    const nodes = [];
    for (let i = 0; i < count; i++) {
      const token = tokens[i % tokens.length];
      const isPrimaryFocus = i < primaryTokens.length;
      const t = count > 1 ? i / (count - 1) : 0.5;
      const rNorm = seededRand(i);
      const rNorm2 = seededRand(i + 101);

      let x = 0, y = 0, baseAngle = 0;
      let sizeScale = isPrimaryFocus ? 1.18 : 0.95;

      if (shapeConfig.jamoLayout === 'orbit_constellation') {
        const orbitIdx = i % 2;
        const orbitR = innerR + (orbitIdx === 0 ? 0.25 : 0.72) * (outerR - innerR);
        const theta = (i / count) * Math.PI * 2 + orbitIdx * 0.45 + rotation * 0.35;
        x = Math.cos(theta) * orbitR;
        y = Math.sin(theta) * orbitR;
        baseAngle = theta;
      } else if (shapeConfig.jamoLayout === 'golden_spiral') {
        const theta = i * goldenAngle + rotation * 0.30;
        const dist = innerR + Math.sqrt(t) * (outerR - innerR);
        x = Math.cos(theta) * dist;
        y = Math.sin(theta) * dist;
        baseAngle = theta;
        sizeScale *= (0.75 + (1 - t) * 0.45);
      } else if (shapeConfig.jamoLayout === 'asymmetric_drift') {
        const flowAngle = -0.45 + (rNorm - 0.5) * 0.8;
        const spreadAlong = (t - 0.5) * outerR * 1.7;
        const perpOffset = (rNorm2 - 0.5) * outerR * 0.95;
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
        const theta = (i / count) * Math.PI * 2 + rotation * 0.35;
        const dist = innerR + (outerR - innerR) * 0.6;
        x = Math.cos(theta) * dist;
        y = Math.sin(theta) * dist;
        baseAngle = theta;
      }

      const jitterMag = shapeConfig.jamoJitter * radius * 0.20;
      x += (rNorm - 0.5) * jitterMag;
      y += (rNorm2 - 0.5) * jitterMag;

      const glyphSize = radius * 0.24 * shapeConfig.jamoScale * sizeScale;
      nodes.push({ i, token, isPrimaryFocus, x, y, baseAngle, rNorm, glyphSize });
    }

    if (needWeb && nodes.length >= 2) {
      this._drawConnectedJamoMandala(ctx, nodes, rotation, shapeConfig, mainColor, fillPrimary, accentColor, depth3D);
    }

    if (needFrame && nodes.length >= 1) {
      this._drawDeformedFrameMandala(ctx, nodes, rotation, shapeConfig, mainColor, fillPrimary, accentColor, depth3D);
    }

    if (needGlyphs) {
      ctx.save();
      ctx.globalAlpha *= shapeConfig.jamoWeight;
      for (const nd of nodes) {
        const spinDir = (nd.i % 2 === 0 ? 1 : -0.85);
        const selfSpinAngle = this.timeElapsed * shapeConfig.jamoSelfSpinSpeed * spinDir;

        let initAngle = 0;
        if (shapeConfig.jamoRotationMode === 'tangential') {
          initAngle = nd.baseAngle + Math.PI / 2;
        } else if (shapeConfig.jamoRotationMode === 'organic_tilt') {
          initAngle = (nd.rNorm - 0.5) * 1.1;
        } else if (shapeConfig.jamoRotationMode === 'counter_spin') {
          initAngle = -rotation * 0.8 + nd.i * 0.4;
        }

        ctx.save();
        ctx.translate(nd.x, nd.y);
        ctx.rotate(initAngle + selfSpinAngle);
        this.jamoArtist.drawArtisticJamo(ctx, nd.token, nd.glyphSize, {
          artStyle: shapeConfig.jamoArtStyle,
          deformAmount: shapeConfig.jamoDeformAmount,
          shadowBlur: shapeConfig.jamoShadowBlur,
          strokeWidth: shapeConfig.jamoStrokeWidth,
          doubleOffset: shapeConfig.jamoDoubleOffset,
          colorHex: mainColor,
          accentHex: accentColor,
          isPrimaryFocus: nd.isPrimaryFocus
        });
        ctx.restore();
      }
      ctx.restore();
    }
  }

  _drawConnectedJamoMandala(ctx, nodes, rotation, shapeConfig, mainColor, fillPrimary, accentColor, depth3D) {
    const repeats = Math.max(1, shapeConfig.jamoRadialRepeat || 8);
    const stepSkip = Math.max(1, shapeConfig.jamoConnectStep || 1);
    const connectMode = shapeConfig.jamoConnectMode || 'sequential_ring';
    const curveMode = shapeConfig.jamoConnectCurve || 'straight';

    ctx.save();
    ctx.globalAlpha *= (shapeConfig.jamoConnectAlpha ?? 0.82);

    for (let rep = 0; rep < repeats; rep++) {
      const repAngle = (rep / repeats) * Math.PI * 2 + rotation * 0.22;
      const lf = Math.cos(repAngle + 0.8);

      ctx.save();
      ctx.rotate(repAngle);

      ctx.beginPath();
      if (connectMode === 'center_spoke') {
        for (let i = 0; i < nodes.length; i += stepSkip) {
          const n = nodes[i];
          ctx.moveTo(0, 0);
          ctx.lineTo(n.x, n.y);
        }
        ctx.strokeStyle = this._withAlpha(mainColor, 0.85);
        ctx.lineWidth = Math.max(1.2, shapeConfig.jamoStrokeWidth * 1.05);
        ctx.stroke();
      } else {
        const stride = connectMode === 'star_skip' ? Math.max(2, stepSkip + 1) : stepSkip;
        const pts = [];
        for (let i = 0; i < nodes.length; i += stride) pts.push(nodes[i]);
        if (pts.length >= 2) {
          ctx.moveTo(pts[0].x, pts[0].y);
          for (let i = 1; i <= pts.length; i++) {
            const prev = pts[(i - 1) % pts.length];
            const curr = pts[i % pts.length];
            if (curveMode === 'smooth') {
              const mx = (prev.x + curr.x) / 2;
              const my = (prev.y + curr.y) / 2;
              const bend = 16 * (depth3D + 0.3) * (i % 2 === 0 ? 1 : -1);
              ctx.quadraticCurveTo(mx - (curr.y - prev.y) * 0.14 + bend * 0.25, my + (curr.x - prev.x) * 0.14, curr.x, curr.y);
            } else {
              ctx.lineTo(curr.x, curr.y);
            }
          }
          ctx.closePath();

          ctx.fillStyle = this._withAlpha(
            this._shadeColor(rep % 2 === 0 ? fillPrimary : accentColor, lf * 18 * depth3D),
            0.24
          );
          ctx.fill();
          ctx.strokeStyle = this._withAlpha(mainColor, 0.85);
          ctx.lineWidth = Math.max(1.2, shapeConfig.jamoStrokeWidth * 1.0);
          ctx.stroke();
        }
      }

      ctx.fillStyle = this._withAlpha(accentColor, 0.95);
      for (let i = 0; i < nodes.length; i++) {
        ctx.beginPath();
        ctx.arc(nodes[i].x, nodes[i].y, 3.0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.restore();
  }

  _drawDeformedFrameMandala(ctx, nodes, rotation, shapeConfig, mainColor, fillPrimary, accentColor, depth3D) {
    const repeats = Math.max(1, shapeConfig.jamoRadialRepeat || 8);
    const deformVal = shapeConfig.frameConcaveConvex ?? 0.65;
    const deformMode = shapeConfig.frameDeformMode || 'mixed_wave';
    const reconnectMode = shapeConfig.frameReconnectMode || 'vertices_loop';

    const deformedFrames = nodes.map((nd, idx) => {
      const half = nd.glyphSize * 0.66;
      let signedCurvature = (deformVal - 0.5) * 2.0;
      if (deformMode === 'concave_pinch') signedCurvature = -Math.abs(deformVal * 1.45);
      else if (deformMode === 'convex_bulge') signedCurvature = Math.abs(deformVal * 1.45);
      else if (deformMode === 'mixed_wave') {
        signedCurvature = (idx % 2 === 0 ? 1 : -1) * (0.40 + deformVal * 0.95);
      }

      const bulge = signedCurvature * half * 0.58;
      const cTL = { x: nd.x - half * (1 - bulge * 0.15), y: nd.y - half * (1 - bulge * 0.15) };
      const cTR = { x: nd.x + half * (1 - bulge * 0.15), y: nd.y - half * (1 - bulge * 0.15) };
      const cBR = { x: nd.x + half * (1 - bulge * 0.15), y: nd.y + half * (1 - bulge * 0.15) };
      const cBL = { x: nd.x - half * (1 - bulge * 0.15), y: nd.y + half * (1 - bulge * 0.15) };

      const mTop = { x: nd.x, y: nd.y - half - bulge };
      const mRight = { x: nd.x + half + bulge, y: nd.y };
      const mBottom = { x: nd.x, y: nd.y + half + bulge };
      const mLeft = { x: nd.x - half - bulge, y: nd.y };

      return { nd, cTL, cTR, cBR, cBL, mTop, mRight, mBottom, mLeft };
    });

    ctx.save();
    ctx.globalAlpha *= (shapeConfig.frameReconnectAlpha ?? 0.78);

    for (let rep = 0; rep < repeats; rep++) {
      const repAngle = (rep / repeats) * Math.PI * 2 - rotation * 0.18;
      const lf = Math.cos(repAngle + 0.8);

      ctx.save();
      ctx.rotate(repAngle);

      ctx.strokeStyle = this._withAlpha(accentColor, 0.85);
      ctx.lineWidth = Math.max(1.1, shapeConfig.jamoStrokeWidth * 0.95);

      for (let fIdx = 0; fIdx < deformedFrames.length; fIdx++) {
        const fr = deformedFrames[fIdx];
        ctx.beginPath();
        ctx.moveTo(fr.cTL.x, fr.cTL.y);
        ctx.quadraticCurveTo(fr.mTop.x, fr.mTop.y, fr.cTR.x, fr.cTR.y);
        ctx.quadraticCurveTo(fr.mRight.x, fr.mRight.y, fr.cBR.x, fr.cBR.y);
        ctx.quadraticCurveTo(fr.mBottom.x, fr.mBottom.y, fr.cBL.x, fr.cBL.y);
        ctx.quadraticCurveTo(fr.mLeft.x, fr.mLeft.y, fr.cTL.x, fr.cTL.y);
        ctx.closePath();

        ctx.fillStyle = this._withAlpha(
          this._shadeColor(fIdx % 2 === 0 ? fillPrimary : accentColor, lf * 20 * depth3D),
          0.22
        );
        ctx.fill();
        ctx.stroke();
      }

      if (deformedFrames.length >= 2) {
        ctx.strokeStyle = this._withAlpha(mainColor, 0.72 + depth3D * 0.18);
        ctx.lineWidth = 1.2;
        ctx.beginPath();

        for (let i = 0; i < deformedFrames.length; i++) {
          const cur = deformedFrames[i];
          const nxt = deformedFrames[(i + 1) % deformedFrames.length];

          if (reconnectMode === 'midpoints_web' || reconnectMode === 'both') {
            ctx.moveTo(cur.mTop.x, cur.mTop.y);
            ctx.lineTo(nxt.mBottom.x, nxt.mBottom.y);
          }
          if (reconnectMode === 'vertices_loop' || reconnectMode === 'both') {
            ctx.moveTo(cur.cTR.x, cur.cTR.y);
            ctx.lineTo(nxt.cTL.x, nxt.cTL.y);
          }
        }
        ctx.stroke();
      }

      ctx.restore();
    }

    ctx.restore();
  }

  _drawShapeRingStamps(ctx, shapeImg, symmetry, ringRadius, stampSize, stampAlpha, blendMode) {
    const step = (Math.PI * 2) / symmetry;
    ctx.save();
    ctx.globalAlpha *= stampAlpha * 0.85;
    ctx.globalCompositeOperation = blendMode;

    for (let i = 0; i < symmetry; i++) {
      ctx.save();
      ctx.rotate(i * step);
      ctx.translate(ringRadius, 0);
      ctx.rotate(Math.PI / 2);
      ctx.drawImage(shapeImg, -stampSize / 2, -stampSize / 2, stampSize, stampSize);
      ctx.restore();
    }
    ctx.restore();
  }

  _sampleRadialMod(radialProfile, theta, modStrength, waveFreq = 3, morphMode = 'faceted_star') {
    const baseMod = radialProfile ? radialProfile[
      Math.min(radialProfile.length - 1, Math.floor(((((theta % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2)) * radialProfile.length))
    ] : 0;

    let shapeTerm = 0;
    if (morphMode === 'faceted_star') {
      shapeTerm = (Math.abs(((theta * waveFreq / Math.PI) % 2) - 1) - 0.5) * 0.9;
    } else if (morphMode === 'spiral_warp') {
      shapeTerm = Math.cos(theta * waveFreq) * 0.55;
    } else if (morphMode === 'organic_bloom') {
      shapeTerm = Math.sin(theta * waveFreq) * Math.cos(theta * 2) * 0.65;
    } else {
      shapeTerm = Math.sin(theta * waveFreq) * 0.5;
    }

    const combined = baseMod * 0.65 + shapeTerm * 0.55;
    return Math.max(0.70, 1.0 + combined * 0.24 * Math.max(0, modStrength));
  }

  _draw3DMandalaRing(ctx, ringType, symmetry, rIn, rOut, curve, baseHex, accentHex, rimHex, filigree, zElev, depth3D, radialProfile, radialModStrength, shapeConfig = {}) {
    const step = (Math.PI * 2) / symmetry;
    const rm = (rIn + rOut) / 2;
    const band = Math.max(8, rOut - rIn);
    const waveFreq = shapeConfig.shapeWaveFreq || 3;
    const morphMode = shapeConfig.shapeMorphMode || 'faceted_star';

    if (ringType === 'gate_3d') {
      const s = rOut / Math.SQRT2 * 0.94;
      const gStep = s * 0.09;
      const ws = [0.40 * s, 0.29 * s, 0.17 * s];

      ctx.beginPath();
      ctx.rect(-s, -s, 2 * s, 2 * s);
      ctx.rect(-s * 0.88, -s * 0.88, s * 1.76, s * 1.76);
      ctx.save();
      if (shapeConfig.mandalaFillStyle !== 'wire_only') {
        ctx.fillStyle = this._shadeColor(baseHex, 14 * depth3D);
        ctx.globalAlpha = shapeConfig.mandalaFillOpacity ?? 0.88;
        ctx.fill('evenodd');
      }
      ctx.globalAlpha = shapeConfig.mandalaStrokeOpacity ?? 0.92;
      ctx.strokeStyle = rimHex;
      ctx.lineWidth = shapeConfig.mandalaStrokeWidth ?? 1.6;
      ctx.stroke();
      ctx.restore();

      for (let k = 0; k < 4; k++) {
        const sideLight = Math.cos(k * Math.PI / 2 + 0.8);
        ctx.save();
        ctx.rotate(k * Math.PI / 2);
        for (let j = 0; j < 3; j++) {
          ctx.beginPath();
          ctx.rect(s + j * gStep - 1, -ws[j], gStep + 1, 2 * ws[j]);
          this._paint3D(ctx, j % 2 === 0 ? accentHex : baseHex, rimHex, 0.92, 0.85, sideLight - j * 0.15, zElev, depth3D, shapeConfig);
        }
        ctx.restore();
      }
      return;
    }

    if (ringType === 'beads_3d') {
      const count = symmetry * 2;
      ctx.beginPath();
      ctx.arc(0, 0, rm, 0, Math.PI * 2);
      ctx.strokeStyle = this._withAlpha(rimHex, (shapeConfig.mandalaStrokeOpacity ?? 0.92) * 0.55);
      ctx.lineWidth = Math.max(0.6, (shapeConfig.mandalaStrokeWidth ?? 1.6) * 0.6);
      ctx.stroke();

      for (let i = 0; i < count; i++) {
        const a = i * (Math.PI * 2) / count;
        const mod = this._sampleRadialMod(radialProfile, a, radialModStrength, waveFreq, morphMode);
        const lf = Math.cos(a + 0.8);
        ctx.beginPath();
        ctx.arc(Math.cos(a) * rm * mod, Math.sin(a) * rm * mod, Math.max(2.5, band * 0.22 * mod), 0, Math.PI * 2);
        this._paint3D(ctx, i % 2 === 0 ? rimHex : accentHex, rimHex, 0.94, 0.65, lf, zElev + 0.15, depth3D, shapeConfig);
      }
      return;
    }

    if (ringType === 'scallop_3d') {
      const count = symmetry;
      const aStep = (Math.PI * 2) / count;
      for (let i = 0; i < count; i++) {
        const a0 = i * aStep;
        const a1 = a0 + aStep;
        const am = a0 + aStep / 2;
        const mod = this._sampleRadialMod(radialProfile, am, radialModStrength, waveFreq, morphMode);
        const ctrl = (2 * rOut - rIn) * mod;
        const lf = Math.cos(am + 0.8);

        ctx.beginPath();
        ctx.moveTo(Math.cos(a0) * rIn, Math.sin(a0) * rIn);
        ctx.quadraticCurveTo(Math.cos(am) * ctrl, Math.sin(am) * ctrl, Math.cos(a1) * rIn, Math.sin(a1) * rIn);
        ctx.closePath();
        this._paint3D(ctx, i % 2 === 0 ? baseHex : accentHex, rimHex, 0.90, 0.9, lf, zElev, depth3D, shapeConfig, { rStart: rIn, rEnd: rOut, innerHex: accentHex });
      }
      return;
    }

    if (ringType === 'flame_3d') {
      const count = symmetry;
      const fStep = (Math.PI * 2) / count;
      const w = Math.PI * rIn / count * 0.95;
      for (let i = 0; i < count; i++) {
        const theta = i * fStep;
        const mod = this._sampleRadialMod(radialProfile, theta, radialModStrength, waveFreq, morphMode);
        const lf = Math.cos(theta + 0.7);
        const tip = rOut * mod;

        ctx.save();
        ctx.rotate(theta);
        ctx.beginPath();
        ctx.moveTo(rIn, -w);
        ctx.bezierCurveTo(rIn + band * 0.7, -w * 0.9, rIn + band * 0.5, -w * 0.1, tip, w * 0.35);
        ctx.bezierCurveTo(rIn + band * 0.55, w * 0.6, rIn + band * 0.2, w, rIn, w);
        ctx.closePath();
        this._paint3D(ctx, accentHex, rimHex, 0.88, 0.85, lf, zElev, depth3D, shapeConfig, { rStart: rIn, rEnd: tip, innerHex: baseHex });
        ctx.restore();
      }
      return;
    }

    if (ringType === 'concentric_rings') {
      ctx.beginPath();
      for (let i = 0; i <= 64; i++) {
        const a = (i / 64) * Math.PI * 2;
        const mod = this._sampleRadialMod(radialProfile, a, radialModStrength * 0.75, waveFreq, morphMode);
        const px = Math.cos(a) * rOut * mod;
        const py = Math.sin(a) * rOut * mod;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.strokeStyle = this._withAlpha(rimHex, shapeConfig.mandalaStrokeOpacity ?? 0.92);
      ctx.lineWidth = shapeConfig.mandalaStrokeWidth ?? 1.6;
      ctx.stroke();

      for (let i = 0; i < symmetry; i++) {
        const a = i * step;
        const mod = this._sampleRadialMod(radialProfile, a, radialModStrength * 0.75, waveFreq, morphMode);
        ctx.beginPath();
        ctx.arc(Math.cos(a) * rOut * mod, Math.sin(a) * rOut * mod, 3.0 + filigree * 1.2, 0, Math.PI * 2);
        this._paint3D(ctx, accentHex, rimHex, 0.92, 0.75, Math.cos(a + 0.8), zElev, depth3D, shapeConfig);
      }
      return;
    }

    if (ringType === 'arch_polygon') {
      ctx.beginPath();
      for (let i = 0; i <= symmetry; i++) {
        const a = i * step;
        const mod = this._sampleRadialMod(radialProfile, a, radialModStrength * 0.85, waveFreq, morphMode);
        const px = Math.cos(a) * rOut * mod;
        const py = Math.sin(a) * rOut * mod;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      this._paint3D(ctx, baseHex, rimHex, 0.48, 1.1, 0.5, zElev, depth3D, shapeConfig);
      return;
    }

    if (ringType === 'diamond_mandala') {
      const halfAngle = step * 0.36 * Math.max(0.4, Math.min(1.1, curve));
      for (let i = 0; i < symmetry; i++) {
        const theta = i * step;
        const mod = this._sampleRadialMod(radialProfile, theta, radialModStrength, waveFreq, morphMode);
        const lf = Math.cos(theta + 0.8);
        ctx.save();
        ctx.rotate(theta);
        ctx.beginPath();
        ctx.moveTo(rIn * 0.85, 0);
        ctx.lineTo(Math.cos(-halfAngle) * rm * mod, Math.sin(-halfAngle) * rm * mod);
        ctx.lineTo(rOut * mod, 0);
        ctx.lineTo(Math.cos(halfAngle) * rm * mod, Math.sin(halfAngle) * rm * mod);
        ctx.closePath();
        this._paint3D(ctx, accentHex, rimHex, 0.86, 0.95, lf, zElev, depth3D, shapeConfig, { rStart: rIn * 0.85, rEnd: rOut * mod, innerHex: baseHex });
        ctx.restore();
      }
      return;
    }

    const spread = step * 0.46 * curve;

    for (let i = 0; i < symmetry; i++) {
      const theta = i * step;
      const mod = this._sampleRadialMod(radialProfile, theta, radialModStrength, waveFreq, morphMode);
      const modOut = rOut * mod;
      const ctrlR = rIn + (modOut - rIn) * 0.58;
      const lf = Math.cos(theta + 0.85);

      ctx.save();
      ctx.rotate(theta);

      if (depth3D > 0.05) {
        ctx.save();
        ctx.translate(2.5 * depth3D, 3.5 * depth3D);
        ctx.beginPath();
        ctx.moveTo(rIn * 0.78, 0);
        ctx.quadraticCurveTo(Math.cos(-spread) * ctrlR, Math.sin(-spread) * ctrlR, modOut, 0);
        ctx.quadraticCurveTo(Math.cos(spread) * ctrlR, Math.sin(spread) * ctrlR, rIn * 0.78, 0);
        ctx.closePath();
        ctx.globalAlpha = 0.24 * depth3D;
        ctx.fillStyle = '#000000';
        ctx.fill();
        ctx.restore();
      }

      ctx.beginPath();
      ctx.moveTo(rIn * 0.78, 0);
      ctx.quadraticCurveTo(Math.cos(-spread) * ctrlR, Math.sin(-spread) * ctrlR, modOut, 0);
      ctx.quadraticCurveTo(Math.cos(spread) * ctrlR, Math.sin(spread) * ctrlR, rIn * 0.78, 0);
      ctx.closePath();
      this._paint3D(ctx, baseHex, rimHex, 0.86, 1.0, lf * 0.85, zElev, depth3D, shapeConfig, { rStart: rIn * 0.78, rEnd: modOut, innerHex: accentHex });

      const innerSpread = spread * 0.58;
      const innerOut = rIn + (modOut - rIn) * 0.82;
      ctx.beginPath();
      ctx.moveTo(rIn * 0.85, 0);
      ctx.quadraticCurveTo(Math.cos(-innerSpread) * ctrlR, Math.sin(-innerSpread) * ctrlR, innerOut, 0);
      ctx.quadraticCurveTo(Math.cos(innerSpread) * ctrlR, Math.sin(innerSpread) * ctrlR, rIn * 0.85, 0);
      ctx.closePath();
      this._paint3D(ctx, accentHex, rimHex, 0.90, 0.75, lf + 0.25, zElev + 0.12, depth3D, shapeConfig, { rStart: rIn * 0.85, rEnd: innerOut, innerHex: baseHex });

      ctx.restore();
    }
  }

  _draw3DCenterTempleCore(ctx, coreR, mandalaPalette, rimHex, rotation, depth3D, shapeConfig = {}) {
    const baseHex = mandalaPalette[0] || '#1e3a5f';
    const accentHex = mandalaPalette[2] || '#d97742';
    const coreHighlight = mandalaPalette[3] || '#f4d58d';

    ctx.save();
    ctx.rotate(-rotation * 0.45);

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
      this._paint3D(ctx, d === 0 ? accentHex : baseHex, rimHex, 0.86, 0.95, d === 0 ? 0.75 : -0.25, 0.85, depth3D, shapeConfig);
    }

    for (let i = 0; i < 8; i++) {
      const a = i * (Math.PI * 2) / 8;
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(coreR * 0.15, 0);
      ctx.quadraticCurveTo(coreR * 0.35, -coreR * 0.22, coreR * 0.56, 0);
      ctx.quadraticCurveTo(coreR * 0.35, coreR * 0.22, coreR * 0.15, 0);
      ctx.closePath();
      this._paint3D(ctx, accentHex, rimHex, 0.92, 0.75, Math.cos(a + 0.8), 0.95, depth3D, shapeConfig, { rStart: coreR * 0.15, rEnd: coreR * 0.56, innerHex: baseHex });
      ctx.restore();
    }

    ctx.beginPath();
    ctx.arc(0, 0, coreR * 0.16, 0, Math.PI * 2);
    this._paint3D(ctx, coreHighlight, rimHex, 0.96, 0.8, 1.0, 1.0, depth3D, shapeConfig);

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
