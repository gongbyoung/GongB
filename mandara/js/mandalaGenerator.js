/**
 * [모듈 7] js/mandalaGenerator.js
 * 역할: 1) 그라디언트 그래프(보간 곡선 포함) 기반 예술 채색 배경 및 문양 도색,
 *       2) 다중 노이즈(필름 그레인, 유기적 흐름, 한지 섬유결) 오프스크린 타일 합성,
 *       3) 3가지 전개 모드(하나 만들기 / 무한 생성 / 무한 소멸) 레이어 생명주기 관리,
 *       4) img/ Shape·패턴·한글 자음모음 기하학 조형 + 한 글자 단위 자막 오버레이 렌더링을 수행합니다.
 */
window.MandalaApp = window.MandalaApp || {};

class MandalaGenerator {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');

    // 무한 생성 / 무한 소멸 동적 레이어 풀
    this.dynamicRings = [];
    this.spawnTimer = 0;
    this.particles = [];
    this.timeElapsed = 0;

    // 다중 노이즈 오프스크린 타일 캐시 (60FPS 성능 보장)
    this.noiseTiles = this._createNoiseTiles();
  }

  _createNoiseTiles() {
    const size = 180;

    // 1. 필름 그레인 타일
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

    // 2. 유기적 흐름(Organic Flow) 저주파 구름 노이즈 타일
    const orgCanvas = document.createElement('canvas');
    orgCanvas.width = size;
    orgCanvas.height = size;
    const oCtx = orgCanvas.getContext('2d');
    for (let i = 0; i < 45; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const r = 18 + Math.random() * 35;
      const grad = oCtx.createRadialGradient(x, y, 1, x, y, r);
      grad.addColorStop(0, i % 2 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.18)');
      grad.addColorStop(1, 'rgba(128,128,128,0)');
      oCtx.fillStyle = grad;
      oCtx.beginPath();
      oCtx.arc(x, y, r, 0, Math.PI * 2);
      oCtx.fill();
    }

    // 3. 한지·캔버스 섬유결(Paper Fiber) 타일
    const paperCanvas = document.createElement('canvas');
    paperCanvas.width = size;
    paperCanvas.height = size;
    const pCtx = paperCanvas.getContext('2d');
    pCtx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    pCtx.lineWidth = 0.7;
    for (let i = 0; i < 120; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const len = 8 + Math.random() * 22;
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

  render(shapeConfig, mappedParams, lyricData, plan, planner, musicMapper, dt = 0.016) {
    this.timeElapsed += dt;
    const ctx = this.ctx;
    const width = this.canvas.width;
    const height = this.canvas.height;

    // 자막 안전 여백을 제외한 시각 중심점 계산
    const marginPx = height * shapeConfig.safeMarginRatio;
    let cx = width / 2;
    let cy = height / 2;
    if (shapeConfig.safeMarginZone === 'bottom') {
      cy = (height - marginPx) / 2;
    } else if (shapeConfig.safeMarginZone === 'top') {
      cy = marginPx + (height - marginPx) / 2;
    }

    const usableHeight = shapeConfig.safeMarginZone === 'center' ? height * 0.7 : (height - marginPx);
    const minDim = Math.min(width, usableHeight);
    const baseMaxRadius = minDim * 0.42 * mappedParams.radiusScale;

    // 1. 예술 채색: 그라디언트 그래프 기반 배경 + 수묵 잔상(Ink Trail)
    this._renderGradientBackground(ctx, width, height, cx, cy, baseMaxRadius, shapeConfig, mappedParams);

    // 2. 패턴 레이어 (Turbo Z Image 패턴 에셋 타일링)
    if (plan && plan.selectedPattern && shapeConfig.patternOpacity > 0.01) {
      this._renderPatternLayer(ctx, width, height, cx, cy, plan.selectedPattern, planner, shapeConfig, mappedParams);
    }

    // 3. 전개 모드 실행 (하나 만들기: single / 무한 생성: expand / 무한 소멸: vanish)
    const flowMode = plan ? plan.effectiveMode : 'single';
    this._updateAndRenderFlowMode(ctx, cx, cy, baseMaxRadius, flowMode, shapeConfig, mappedParams, plan, planner, musicMapper, dt);

    // 4. 다중 노이즈 레이어 합성 (필름 그레인 + 유기적 흐름 + 한지 섬유결)
    this._renderNoiseLayers(ctx, width, height, shapeConfig);

    // 5. 한 글자 단위 자막 오버레이 렌더링 (안전 여백 구역 보호)
    if (shapeConfig.showSubtitle && lyricData && lyricData.scene) {
      this._renderCharacterSubtitles(ctx, width, height, lyricData, shapeConfig, mappedParams);
    }
  }

  _renderGradientBackground(ctx, width, height, cx, cy, radius, shapeConfig, mappedParams) {
    const stops = shapeConfig.currentGradientStops;
    const shift = mappedParams.colorShiftOffset * shapeConfig.audioColorShift;
    const curve = shapeConfig.gradientGraph.curve;

    let grad;
    if (shapeConfig.gradientGraph.type === 'linear') {
      grad = ctx.createLinearGradient(0, 0, width, height);
    } else {
      grad = ctx.createRadialGradient(cx, cy, radius * 0.05, cx, cy, Math.max(width, height) * 0.78);
    }

    // 그라디언트 그래프 보간 곡선 적용 (중간 스톱을 추가해 S커브/강조형 표현)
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
    // 수묵 잔상 깊이(inkTrailAlpha)만큼 이전 프레임을 은은히 남김
    ctx.globalAlpha = Math.max(0.12, 1.0 - shapeConfig.inkTrailAlpha * 0.82);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  _renderPatternLayer(ctx, width, height, cx, cy, patternAsset, planner, shapeConfig, mappedParams) {
    const img = planner.loadedImages.get(patternAsset.id);
    if (!img) return;

    ctx.save();
    ctx.globalAlpha = shapeConfig.patternOpacity * (0.75 + mappedParams.filigreeIntensity * 0.25);
    ctx.globalCompositeOperation = 'overlay';

    if (patternAsset.tileMode === 'radial') {
      ctx.translate(cx, cy);
      ctx.rotate(mappedParams.rotationAngle * 0.35);
      const count = shapeConfig.symmetry;
      for (let i = 0; i < count; i++) {
        ctx.save();
        ctx.rotate((i / count) * Math.PI * 2);
        const s = 180 * shapeConfig.patternScale;
        ctx.drawImage(img, 20, -s / 2, s, s);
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

  _updateAndRenderFlowMode(ctx, cx, cy, baseMaxRadius, flowMode, shapeConfig, mappedParams, plan, planner, musicMapper, dt) {
    const paletteColors = shapeConfig.currentGradientStops.map(s => s.color);

    if (flowMode === 'single') {
      // [모드 1: 하나 만들기] - 단일 완성형 조형이 중앙에서 호흡하며 응집
      this.dynamicRings = [];
      this._drawCompositeMandalaUnit(ctx, cx, cy, baseMaxRadius, 1.0, 1.0, mappedParams.rotationAngle, shapeConfig, mappedParams, plan, planner, paletteColors);
      return;
    }

    // [모드 2: 무한 생성(expand)] & [모드 3: 무한 소멸(vanish)] 주기적 레이어 방출
    this.spawnTimer += dt * shapeConfig.flowSpeed;
    const beatTrigger = musicMapper.syncConfig.beatSpawnLayer && mappedParams.isBeatTriggered && this.spawnTimer > shapeConfig.spawnInterval * 0.45;

    if (this.spawnTimer >= shapeConfig.spawnInterval || beatTrigger) {
      this.spawnTimer = 0;
      if (this.dynamicRings.length > 14) this.dynamicRings.shift();
      this.dynamicRings.push({
        progress: 0, // 0 -> 1 수명 진행도
        seedAngle: mappedParams.rotationAngle,
        colorOffset: Math.floor(Math.random() * paletteColors.length)
      });
    }

    // 코어 기준 조형 은은히 유지
    this._drawCompositeMandalaUnit(ctx, cx, cy, baseMaxRadius * 0.42, 0.55, 0.5, mappedParams.rotationAngle, shapeConfig, mappedParams, plan, planner, paletteColors);

    for (let i = this.dynamicRings.length - 1; i >= 0; i--) {
      const ring = this.dynamicRings[i];
      ring.progress += (dt * shapeConfig.flowSpeed) / 3.2;

      if (ring.progress >= 1.0) {
        this.dynamicRings.splice(i, 1);
        continue;
      }

      let scaleFactor, alpha, twist;
      if (flowMode === 'expand') {
        // 중앙(0.1)에서 외곽(1.75)으로 무한 확산하며 서서히 투명해짐
        scaleFactor = 0.12 + Math.pow(ring.progress, 0.85) * 1.65;
        alpha = Math.sin(ring.progress * Math.PI) * 0.92;
        twist = ring.seedAngle + ring.progress * shapeConfig.spiralTwist * 2.2;
      } else {
        // 외곽(1.75)에서 중앙 소실점(0.02)으로 무한 수렴하며 소멸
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
        shapeConfig, mappedParams, plan, planner, paletteColors
      );
    }
  }

  /**
   * 하나의 통합 조형 유닛(img Shape + 기하학 꽃잎 레이어 + 한글 자음·모음 조형) 그리기
   */
  _drawCompositeMandalaUnit(ctx, cx, cy, radius, scaleRatio, alpha, rotation, shapeConfig, mappedParams, plan, planner, paletteColors) {
    if (radius < 4 || alpha <= 0.01) return;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

    // A. img/ 폴더 Shape 레퍼런스 렌더링
    if (plan && plan.selectedShape && shapeConfig.shapeWeight > 0.02) {
      const shapeImg = planner.loadedImages.get(plan.selectedShape.id);
      if (shapeImg) {
        ctx.save();
        ctx.rotate(rotation * 0.5);
        ctx.globalAlpha *= shapeConfig.shapeWeight;
        const size = radius * 2.15;
        ctx.drawImage(shapeImg, -size / 2, -size / 2, size, size);
        ctx.restore();
      }
    }

    // B. 다층 기하학 만다라 꽃잎 골격
    const sym = shapeConfig.symmetry;
    const layers = shapeConfig.layers;
    for (let l = layers; l >= 1; l--) {
      const ratio = l / layers;
      const r = radius * (0.28 + ratio * 0.72);
      const dir = l % 2 === 0 ? 1 : -1;
      const colorHex = paletteColors[(l) % paletteColors.length] || '#e2e8f0';

      ctx.save();
      ctx.rotate(rotation * dir * (1 + (layers - l) * 0.08));
      this._drawGeometricPetals(ctx, sym, r, r * 0.36, shapeConfig.petalCurvature * mappedParams.petalBloom, colorHex, mappedParams.filigreeIntensity);
      ctx.restore();
    }

    // C. 한글 자음·모음 기하학 조형 오버레이
    if (plan && plan.jamoProfile && shapeConfig.jamoWeight > 0.02) {
      this._drawJamoGeometry(ctx, radius * 0.82, rotation, plan.jamoProfile, shapeConfig, paletteColors);
    }

    ctx.restore();
  }

  _drawGeometricPetals(ctx, symmetry, radius, innerRadius, curve, colorHex, filigree) {
    const step = (Math.PI * 2) / symmetry;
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
      grad.addColorStop(0, this._withAlpha(colorHex, 0.26));
      grad.addColorStop(0.75, this._withAlpha(colorHex, 0.08));
      grad.addColorStop(1, this._withAlpha(colorHex, 0.01));
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.strokeStyle = this._withAlpha(colorHex, 0.68);
      ctx.lineWidth = 1.4;
      ctx.stroke();

      if (filigree > 0.5) {
        ctx.beginPath();
        ctx.arc(radius + 3, 0, 1.5 + filigree, 0, Math.PI * 2);
        ctx.fillStyle = this._withAlpha(colorHex, 0.8);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  _drawJamoGeometry(ctx, radius, rotation, jamoProfile, shapeConfig, paletteColors) {
    const tokens = [...(jamoProfile.dominantConsonants || []), ...(jamoProfile.dominantVowels || [])];
    if (!tokens.length) return;

    ctx.save();
    ctx.globalAlpha *= shapeConfig.jamoWeight;
    const accentColor = paletteColors[2] || '#f8fafc';
    ctx.strokeStyle = this._withAlpha(accentColor, 0.85);
    ctx.fillStyle = this._withAlpha(accentColor, 0.85);
    ctx.lineWidth = shapeConfig.jamoStrokeWidth;
    ctx.font = `300 ${Math.max(14, Math.round(radius * 0.22))}px 'Pretendard', sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const count = Math.max(4, Math.min(12, tokens.length * 2));
    for (let i = 0; i < count; i++) {
      const token = tokens[i % tokens.length];
      const angle = (i / count) * Math.PI * 2 - rotation * 0.7;

      let x = Math.cos(angle) * radius * 0.68;
      let y = Math.sin(angle) * radius * 0.68;

      if (shapeConfig.jamoLayout === 'axis_split') {
        const side = i % 2 === 0 ? 1 : -1;
        if (jamoProfile.axisDirection === 'vertical_drop') {
          x = side * radius * 0.45;
          y = ((i / count) - 0.5) * radius * 1.4;
        } else {
          x = ((i / count) - 0.5) * radius * 1.4;
          y = side * radius * 0.45;
        }
      } else if (shapeConfig.jamoLayout === 'orbit_constellation') {
        const orbitR = radius * (i % 2 === 0 ? 0.5 : 0.88);
        x = Math.cos(angle) * orbitR;
        y = Math.sin(angle) * orbitR;
      }

      ctx.save();
      ctx.translate(x, y);
      if (shapeConfig.jamoLayout === 'radial_ring') {
        ctx.rotate(angle + Math.PI / 2);
      }
      ctx.fillText(token, 0, 0);

      // 자모를 감싸는 기하학 보조 프레임
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.14, 0, Math.PI * 2);
      ctx.strokeStyle = this._withAlpha(accentColor, 0.32);
      ctx.lineWidth = 0.9;
      ctx.stroke();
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
    const baseSize = shapeConfig.subtitleSize * (shapeConfig.aspectRatio === '9:16' ? 0.95 : 1.05);

    // 안전 여백 위치 좌표
    let yPos = height - (height * shapeConfig.safeMarginRatio * 0.5);
    if (shapeConfig.safeMarginZone === 'top') {
      yPos = height * shapeConfig.safeMarginRatio * 0.5;
    } else if (shapeConfig.safeMarginZone === 'center') {
      yPos = height * 0.5;
    }

    // 배경 명도에 따른 자동 자막 색상 대비
    const topStopHex = shapeConfig.currentGradientStops[shapeConfig.currentGradientStops.length - 1].color;
    const isLightBg = shapeConfig.autoSubtitleContrast && this._getLuminance(topStopHex) > 0.58;
    const textColor = isLightBg ? '#111827' : '#f8fafc';
    const subTextColor = isLightBg ? 'rgba(17, 24, 39, 0.35)' : 'rgba(248, 250, 252, 0.32)';

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (mode === 'single_char_cut' && activeCharObj) {
      // [한 글자 컷]: 현재 타이밍의 음절 하나를 건축적 여백 위에 미니멀하게 크게 연출
      const pulse = mappedParams.charPulseScale || 1.0;
      const charSize = Math.round(baseSize * 1.45 * pulse);
      ctx.font = `300 ${charSize}px 'Pretendard', sans-serif`;

      // 미세 기하학 가이드 프레임
      const boxSize = charSize * 1.65;
      ctx.strokeStyle = isLightBg ? 'rgba(17,24,39,0.22)' : 'rgba(248,250,252,0.22)';
      ctx.lineWidth = 1;
      ctx.strokeRect(width / 2 - boxSize / 2, yPos - boxSize / 2, boxSize, boxSize);

      ctx.fillStyle = textColor;
      ctx.fillText(activeCharObj.char, width / 2, yPos);

      // 하단 보조 전체 문장 진행 표시
      ctx.font = `400 ${Math.max(13, Math.round(baseSize * 0.42))}px 'Pretendard', sans-serif`;
      ctx.fillStyle = subTextColor;
      ctx.fillText(scene.lyricText, width / 2, yPos + boxSize * 0.78, width - 60);
    } else if (mode === 'typewriter_line') {
      // [글자 단위 누적 타자기]: 현재 시점까지의 글자들만 선명히 표출
      const visibleText = scene.charTimings.slice(0, activeCharIndex + 1).map(c => c.char).join('');
      ctx.font = `500 ${baseSize}px 'Pretendard', sans-serif`;
      ctx.fillStyle = textColor;
      ctx.fillText(visibleText, width / 2, yPos, width - 64);
    } else {
      // [문장 전체]
      ctx.font = `500 ${baseSize}px 'Pretendard', sans-serif`;
      ctx.fillStyle = textColor;
      ctx.fillText(scene.lyricText, width / 2, yPos, width - 64);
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
