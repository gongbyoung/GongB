/**
 * [모듈 7] js/mandalaGenerator.js
 * 역할: 1) 가사/구간 변경 시 즉시 컷 교체를 금지하고, '중심 생성(Emergence)' 또는 '중심 소멸(Convergence)'
 *          세대 파동(Generation Wave)으로 이전 만다라와 새 만다라가 자연스럽게 겹쳐 전환되도록 렌더링,
 *       2) Shape 이미지를 4축(대칭 각수 연동 · 링 모티프 가중치 · 방위각 반경 변조 · 링 조각 반복 스탬프)으로
 *          만다라 생성 알고리즘 자체에 깊게 통합,
 *       3) 3D 입체 셰이딩 + 아티스트 자모 + 무자막/한 글자 컷 출력을 수행합니다.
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
    this.radialProfileCache = new Map();

    // 세대 전환(Generation Transition) 상태 관리: 즉시 교체 방지
    this.currentGeneration = null;
    this.outgoingGeneration = null;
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
   * [Shape 적용 축 ③] Shape 이미지의 방위각(0~360도, 64분할)별 평균 밝기를 샘플링하여
   * 만다라 링 반경이 Shape 윤곽을 따라 돌출·수축하도록 프로파일을 추출합니다.
   */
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

      // 정규화 (-1.0 ~ +1.0 변조 계수)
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

  /**
   * 장면(Scene) 전환 감지: 즉시 교체하지 않고 이전 세대(outgoingGeneration)를 보존하며
   * 중심 생성(emerge) 또는 중심 소멸(vanish) 이행 곡선으로 자연스럽게 교차시킴
   */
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
      // 이전 세대를 퇴장 슬롯으로 이동 (즉시 삭제하지 않음!)
      this.outgoingGeneration = {
        ...this.currentGeneration,
        exitProgress: 0.0,
        exitDirection: shapeConfig.transitionMode === 'center_vanish'
          ? 'vanish'
          : (shapeConfig.transitionMode === 'center_emerge' ? 'expand' : plan.effectiveMode)
      };

      // 새 세대는 중심(progress = 0.0)에서 탄생하여 서서히 성장
      this.currentGeneration = {
        sceneId: incomingId,
        plan,
        lyricData,
        progress: 0.0,
        mode: plan.effectiveMode
      };
    } else {
      // 같은 장면 내에서는 현재 음절 자모 정보만 실시간 동기화
      this.currentGeneration.lyricData = lyricData;
      this.currentGeneration.plan = plan;
    }

    const overlapDur = Math.max(0.4, shapeConfig.transitionOverlapSec || 1.8);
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

    if (isStudioPreview) {
      this._drawCompositeMandalaUnit(ctx, cx, cy, baseMaxRadius, 1.0, 1.0, mappedParams.rotationAngle, shapeConfig, mappedParams, lyricData, plan, planner, shapeConfig.currentGradientStops.map(s => s.color), true);
    } else {
      this._renderGenerationsWithFlow(ctx, cx, cy, baseMaxRadius, shapeConfig, mappedParams, planner, musicMapper, dt);
    }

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

  /**
   * 퇴장 세대(outgoingGeneration)와 입장 세대(currentGeneration)를 중심 생성·소멸 곡선으로 교차 렌더링
   */
  _renderGenerationsWithFlow(ctx, cx, cy, baseMaxRadius, shapeConfig, mappedParams, planner, musicMapper, dt) {
    const paletteColors = shapeConfig.currentGradientStops.map(s => s.color);

    // 1. 퇴장 중인 이전 가사 세대: 외곽으로 커지며 소멸하거나, 중심 소실점으로 빨려들며 소멸
    if (this.outgoingGeneration) {
      const outGen = this.outgoingGeneration;
      const p = outGen.exitProgress; // 0 -> 1
      const ease = p * p * (3 - 2 * p);

      let outScale, outAlpha, outRot;
      if (outGen.exitDirection === 'vanish') {
        // 중심으로 빨려들며 수축 소멸
        outScale = Math.max(0.05, 1.0 - ease * 0.92);
        outAlpha = Math.max(0, (1.0 - ease) * 0.9);
        outRot = mappedParams.rotationAngle - ease * shapeConfig.spiralTwist * 2.5;
      } else {
        // 중심에서 밀려나 외곽으로 확산 소멸
        outScale = 1.0 + ease * 0.72;
        outAlpha = Math.max(0, (1.0 - ease) * 0.85);
        outRot = mappedParams.rotationAngle + ease * shapeConfig.spiralTwist * 1.4;
      }

      this._drawCompositeMandalaUnit(
        ctx, cx, cy,
        baseMaxRadius * outScale,
        outScale,
        outAlpha,
        outRot,
        shapeConfig, mappedParams,
        outGen.lyricData, outGen.plan, planner, paletteColors,
        false
      );
    }

    // 2. 현재 활성 세대: 전환 초기에는 중심(0.18)에서 피어나며 1.0 크기로 자리 잡음
    if (this.currentGeneration) {
      const curGen = this.currentGeneration;
      const ep = curGen.progress; // 0 -> 1
      const emergeEase = 1 - Math.pow(1 - ep, 2.4);

      const entryScale = 0.18 + emergeEase * 0.82;
      const entryAlpha = Math.min(1.0, 0.25 + emergeEase * 0.75);
      const entryRot = mappedParams.rotationAngle - (1 - emergeEase) * shapeConfig.spiralTwist * 1.6;

      const flowMode = curGen.plan ? curGen.plan.effectiveMode : 'expand';

      if (flowMode === 'single') {
        this.dynamicRings = [];
        this._drawCompositeMandalaUnit(
          ctx, cx, cy,
          baseMaxRadius * entryScale,
          entryScale,
          entryAlpha,
          entryRot,
          shapeConfig, mappedParams,
          curGen.lyricData, curGen.plan, planner, paletteColors,
          true
        );
        return;
      }

      // 연속 생성 / 연속 소멸 파동 레이어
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

      // 중심 본체
      this._drawCompositeMandalaUnit(
        ctx, cx, cy,
        baseMaxRadius * 0.82 * entryScale,
        0.82 * entryScale,
        entryAlpha * 0.92,
        entryRot,
        shapeConfig, mappedParams,
        curGen.lyricData, curGen.plan, planner, paletteColors,
        true
      );

      for (let i = this.dynamicRings.length - 1; i >= 0; i--) {
        const ring = this.dynamicRings[i];
        ring.progress += (dt * shapeConfig.flowSpeed) / 3.4;

        if (ring.progress >= 1.0) {
          this.dynamicRings.splice(i, 1);
          continue;
        }

        let scaleFactor, alpha, twist;
        if (flowMode === 'expand') {
          scaleFactor = (0.20 + Math.pow(ring.progress, 0.85) * 1.38) * entryScale;
          alpha = Math.sin(ring.progress * Math.PI) * 0.78 * entryAlpha;
          twist = ring.seedAngle + ring.progress * shapeConfig.spiralTwist * 1.4;
        } else {
          const inv = 1.0 - ring.progress;
          scaleFactor = (0.14 + Math.pow(inv, 1.05) * 1.38) * entryScale;
          alpha = Math.sin(ring.progress * Math.PI) * 0.82 * entryAlpha;
          twist = ring.seedAngle - ring.progress * shapeConfig.spiralTwist * 1.4;
        }

        this._drawCompositeMandalaUnit(
          ctx, cx, cy,
          baseMaxRadius * scaleFactor,
          scaleFactor,
          alpha,
          twist,
          shapeConfig, mappedParams,
          curGen.lyricData, curGen.plan, planner, paletteColors,
          false
        );
      }
    }
  }

  /**
   * Shape 4축 심층 적용(대칭 각수 연동 · 링 모티프 가중치 · 방위각 반경 변조 · 문양 조각 반복 스탬프) + 3D 셰이딩 렌더링
   */
  _drawCompositeMandalaUnit(ctx, cx, cy, radius, scaleRatio, alpha, rotation, shapeConfig, mappedParams, lyricData, plan, planner, paletteColors, includeJamo = true) {
    if (radius < 6 || alpha <= 0.01) return;

    const depth3D = shapeConfig.depth3D ?? 0.85;
    const tilt3D = shapeConfig.tilt3D ?? 0.35;

    const tiltX = 1.0 - tilt3D * 0.18 * Math.abs(Math.sin(this.timeElapsed * 0.42));
    const tiltY = 1.0 - tilt3D * 0.14 * Math.abs(Math.cos(this.timeElapsed * 0.35));

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(tiltX, tiltY);
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

    const rimHex = paletteColors[3] || '#f8fafc';

    // Shape 이미지 & 방위각 프로파일 준비
    let adjustedShapeImg = null;
    let radialProfile = null;
    if (plan && plan.selectedShape) {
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

    // [Shape 적용 축 ①] 대칭 각수(N) 연동 계산
    let effectiveSymmetry = shapeConfig.symmetry;
    if (plan && plan.shapeMorphology && (shapeConfig.shapeSymmetrySync ?? 0) > 0.01) {
      const targetN = plan.shapeMorphology.suggestedSymmetry || shapeConfig.symmetry;
      const blended = Math.round(shapeConfig.symmetry + (targetN - shapeConfig.symmetry) * shapeConfig.shapeSymmetrySync);
      effectiveSymmetry = Math.max(4, Math.min(24, blended % 2 === 0 ? blended : blended + 1));
    }

    // 3D 기단 입체 섀도우 원반
    if (depth3D > 0.05 && shapeConfig.skeletonStyle !== 'none') {
      ctx.save();
      ctx.globalAlpha *= 0.40 * depth3D;
      ctx.beginPath();
      ctx.arc(4 * depth3D, 10 * depth3D, radius * 1.01, 0, Math.PI * 2);
      ctx.fillStyle = '#03050a';
      ctx.fill();
      ctx.restore();
    }

    // 1. 3D 성전 만다라 다층 링 골격 (Shape 모티프 가중치 + 방위각 변조 + 조각 스탬프 적용)
    if (shapeConfig.skeletonStyle !== 'none' && shapeConfig.skeletonOpacity > 0.01) {
      const layers = shapeConfig.layers;

      ctx.save();
      ctx.globalAlpha *= shapeConfig.skeletonOpacity;

      const defaultTempleOrder = ['lotus_petal', 'gate_3d', 'beads_3d', 'diamond_mandala', 'scallop_3d', 'flame_3d'];
      const shapeRecipe = (plan && plan.shapeMorphology && plan.shapeMorphology.ringRecipe)
        ? plan.shapeMorphology.ringRecipe
        : defaultTempleOrder;

      for (let l = layers; l >= 1; l--) {
        const ratio = l / layers;
        const rOut = radius * (0.24 + ratio * 0.76);
        const rIn = radius * (0.24 + ((l - 1) / layers) * 0.72);
        const zElev = Math.max(0.1, Math.min(1.0, 0.25 + (1 - ratio) * 0.75));
        const dir = l % 2 === 0 ? 1 : -1;

        const baseHex = paletteColors[l % paletteColors.length] || '#2b3648';
        const accentHex = paletteColors[(l + 2) % paletteColors.length] || '#c86d51';
        const zShift = (zElev - 0.5) * 14 * depth3D;

        ctx.save();
        ctx.translate(-zShift * 0.4, -zShift * 0.65);
        ctx.rotate(rotation * dir * (0.65 + (layers - l) * 0.08));

        // [Shape 적용 축 ②] 링 모티프 가중치 반영도에 따라 Shape 전용 링 배합 사용
        let ringType = shapeConfig.skeletonStyle;
        if (shapeConfig.skeletonStyle === 'sacred_3d_temple') {
          const useShapeRecipe = (shapeConfig.shapeMotifWeight ?? 0.75) >= ((l % 3) * 0.33);
          const activeOrder = useShapeRecipe ? shapeRecipe : defaultTempleOrder;
          ringType = activeOrder[(layers - l) % activeOrder.length];
        } else if (shapeConfig.skeletonStyle === 'multi_mandala_mix') {
          const cycle = ['lotus_petal', 'diamond_mandala', 'arch_polygon', 'concentric_rings'];
          ringType = cycle[(l - 1) % cycle.length];
        }

        this._draw3DMandalaRing(
          ctx,
          ringType,
          effectiveSymmetry,
          rIn,
          rOut,
          shapeConfig.petalCurvature * mappedParams.petalBloom,
          baseHex,
          accentHex,
          rimHex,
          mappedParams.filigreeIntensity,
          zElev,
          depth3D,
          radialProfile,
          shapeConfig.shapeRadialModulation ?? 0.45
        );

        // [Shape 적용 축 ④] 문양 조각 반복(Stamp): 짝수 층 링 슬롯마다 Shape 모티프를 대칭 반복 조각으로 삽입
        if (adjustedShapeImg && (shapeConfig.shapeStampRepeat ?? 0) > 0.02 && l % 2 === 0) {
          this._drawShapeRingStamps(
            ctx,
            adjustedShapeImg,
            effectiveSymmetry,
            (rIn + rOut) / 2,
            Math.max(12, (rOut - rIn) * 0.92),
            shapeConfig.shapeStampRepeat,
            shapeConfig.shapeBlendMode || 'screen'
          );
        }

        ctx.restore();
      }
      ctx.restore();
    }

    // 2. 중앙 기준 Shape 레이어 (감마·대비 세선화 보정)
    if (adjustedShapeImg && shapeConfig.shapeWeight > 0.02) {
      ctx.save();
      ctx.rotate(rotation * 0.35);
      ctx.globalCompositeOperation = shapeConfig.shapeBlendMode || 'screen';
      ctx.globalAlpha *= shapeConfig.shapeWeight;
      const size = radius * 1.95 * (shapeConfig.shapeScale || 1.0);
      ctx.drawImage(adjustedShapeImg, -size / 2, -size / 2, size, size);
      ctx.restore();
    }

    // 3. 3D 만다라 중심 로제트 & 삼각 성전 코어
    if (shapeConfig.skeletonStyle !== 'none') {
      this._draw3DCenterTempleCore(ctx, radius * 0.22, paletteColors, rimHex, rotation, depth3D);
    }

    // 4. 현재 자막/음절과 일치하는 아티스트 자모
    if (includeJamo && plan && plan.jamoProfile && shapeConfig.jamoWeight > 0.02) {
      this._drawArtisticJamoField(ctx, radius, rotation, lyricData, plan.jamoProfile, shapeConfig, paletteColors);
    }

    ctx.restore();
  }

  /**
   * [Shape 적용 축 ④] Shape 이미지를 지정된 링 반경 위에 N각 대칭 반복 조각(Stamp)으로 배치
   */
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

  _sampleRadialMod(radialProfile, theta, modStrength) {
    if (!radialProfile || modStrength <= 0.01) return 1.0;
    const normAngle = (((theta % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2);
    const binIdx = Math.min(radialProfile.length - 1, Math.floor(normAngle * radialProfile.length));
    return 1.0 + radialProfile[binIdx] * 0.24 * modStrength;
  }

  _draw3DMandalaRing(ctx, ringType, symmetry, rIn, rOut, curve, baseHex, accentHex, rimHex, filigree, zElev, depth3D, radialProfile, radialModStrength) {
    const step = (Math.PI * 2) / symmetry;
    const rm = (rIn + rOut) / 2;
    const band = Math.max(8, rOut - rIn);

    if (ringType === 'gate_3d') {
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
      const count = symmetry * 3;
      ctx.beginPath();
      ctx.arc(0, 0, rm, 0, Math.PI * 2);
      ctx.strokeStyle = this._withAlpha(rimHex, 0.45);
      ctx.lineWidth = 0.9;
      ctx.stroke();

      for (let i = 0; i < count; i++) {
        const a = i * (Math.PI * 2) / count;
        const mod = this._sampleRadialMod(radialProfile, a, radialModStrength);
        const lf = Math.cos(a + 0.8);
        ctx.beginPath();
        ctx.arc(Math.cos(a) * rm * mod, Math.sin(a) * rm * mod, Math.max(2.5, band * 0.24 * mod), 0, Math.PI * 2);
        this._paint3D(ctx, i % 2 === 0 ? rimHex : accentHex, rimHex, 0.92, 0.7, lf, zElev + 0.15, depth3D);
      }
      return;
    }

    if (ringType === 'scallop_3d') {
      const count = symmetry * 2;
      const aStep = (Math.PI * 2) / count;
      for (let i = 0; i < count; i++) {
        const a0 = i * aStep;
        const a1 = a0 + aStep;
        const am = a0 + aStep / 2;
        const mod = this._sampleRadialMod(radialProfile, am, radialModStrength);
        const ctrl = (2 * rOut - rIn) * mod;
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
      const count = symmetry * 2;
      const fStep = (Math.PI * 2) / count;
      const w = Math.PI * rIn / count * 0.95;
      for (let i = 0; i < count; i++) {
        const theta = i * fStep;
        const mod = this._sampleRadialMod(radialProfile, theta, radialModStrength);
        const lf = Math.cos(theta + 0.7);
        const tip = rOut * mod * (0.96 + 0.06 * Math.sin(this.timeElapsed * 8 + i * 1.7));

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
      for (let i = 0; i <= 64; i++) {
        const a = (i / 64) * Math.PI * 2;
        const mod = this._sampleRadialMod(radialProfile, a, radialModStrength * 0.6);
        const px = Math.cos(a) * rOut * mod;
        const py = Math.sin(a) * rOut * mod;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.strokeStyle = this._withAlpha(rimHex, 0.72);
      ctx.lineWidth = 1.4;
      ctx.stroke();

      for (let i = 0; i < symmetry; i++) {
        const a = i * step;
        const mod = this._sampleRadialMod(radialProfile, a, radialModStrength * 0.6);
        ctx.beginPath();
        ctx.arc(Math.cos(a) * rOut * mod, Math.sin(a) * rOut * mod, 3.0 + filigree * 1.2, 0, Math.PI * 2);
        this._paint3D(ctx, accentHex, rimHex, 0.9, 0.8, Math.cos(a + 0.8), zElev, depth3D);
      }
      return;
    }

    if (ringType === 'arch_polygon') {
      ctx.beginPath();
      for (let i = 0; i <= symmetry; i++) {
        const a = i * step;
        const mod = this._sampleRadialMod(radialProfile, a, radialModStrength * 0.7);
        const px = Math.cos(a) * rOut * mod;
        const py = Math.sin(a) * rOut * mod;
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
        const mod = this._sampleRadialMod(radialProfile, theta, radialModStrength);
        const lf = Math.cos(theta + 0.8);
        ctx.save();
        ctx.rotate(theta);
        ctx.beginPath();
        ctx.moveTo(rIn * 0.85, 0);
        ctx.lineTo(Math.cos(-halfAngle) * rm * mod, Math.sin(-halfAngle) * rm * mod);
        ctx.lineTo(rOut * mod, 0);
        ctx.lineTo(Math.cos(halfAngle) * rm * mod, Math.sin(halfAngle) * rm * mod);
        ctx.closePath();
        this._paint3D(ctx, accentHex, rimHex, 0.78, 1.1, lf, zElev, depth3D);
        ctx.restore();
      }
      return;
    }

    // 기본/3D 다중 중첩 연꽃 꽃잎 (lotus_petal + Shape 방위각 반경 변조)
    const spread = step * 0.46 * curve;

    for (let i = 0; i < symmetry; i++) {
      const theta = i * step;
      const mod = this._sampleRadialMod(radialProfile, theta, radialModStrength);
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
      this._paint3D(ctx, baseHex, rimHex, 0.76, 1.2, lf * 0.85, zElev, depth3D);

      const innerSpread = spread * 0.58;
      const innerOut = rIn + (modOut - rIn) * 0.82;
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
