/**
 * [모듈 5] js/mandalaGenerator.js
 * 역할: HTML5 Canvas 2D 컨텍스트에 파스텔 수채화 / 동양 수묵화 / 몽환 야광 스타일의
 *       다층 만다라 기하학 문양, 꽃잎 끝 입자(이슬/먹물 방울), 비트 충격파, 가사 자막을 렌더링합니다.
 */
window.MandalaApp = window.MandalaApp || {};

class MandalaGenerator {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.particles = [];
  }

  render(shapeConfig, mappedParams, lyricState, dt = 0.016) {
    const ctx = this.ctx;
    const width = this.canvas.width;
    const height = this.canvas.height;
    const cx = width / 2;
    const cy = height / 2 - (shapeConfig.aspectRatio === '9:16' ? 40 : 15);
    const minDim = Math.min(width, height);
    const baseMaxRadius = minDim * 0.36 * mappedParams.radiusScale;

    const style = shapeConfig.activeStyle;
    const isSumi = style === 'sumi';

    // 1. 배경 채우기 (수묵화일 경우 은은한 한지 질감 트레일, 그 외엔 몽환적 잔상 페이드)
    ctx.save();
    ctx.fillStyle = shapeConfig.getBackgroundCss();
    ctx.globalAlpha = isSumi ? 0.32 : 0.26;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();

    // 2. 비트 충격파 링 렌더링
    if (mappedParams.shockwavePulse > 0.05) {
      ctx.save();
      ctx.beginPath();
      const waveRadius = baseMaxRadius * (0.85 + (1.8 - mappedParams.shockwavePulse) * 0.45);
      ctx.arc(cx, cy, waveRadius, 0, Math.PI * 2);
      ctx.strokeStyle = isSumi
        ? `rgba(30, 41, 59, ${mappedParams.shockwavePulse * 0.25})`
        : this._withAlpha(shapeConfig.activePalette[0], mappedParams.shockwavePulse * 0.35);
      ctx.lineWidth = 2 + mappedParams.shockwavePulse * 3;
      ctx.stroke();
      ctx.restore();
    }

    // 3. 다층 대칭 만다라 문양 그리기 (바깥층 -> 안쪽층 순서로 겹침 표현)
    const symmetryCount = Math.max(4, Math.round(shapeConfig.currentSymmetry));
    const layers = shapeConfig.layers;
    const palette = shapeConfig.activePalette;

    ctx.save();
    ctx.translate(cx, cy);

    if (style === 'neon_zen') {
      ctx.globalCompositeOperation = 'lighter';
    }

    for (let layer = layers; layer >= 1; layer--) {
      const layerRatio = layer / layers;
      const layerRadius = baseMaxRadius * (0.24 + layerRatio * 0.76);
      const direction = layer % 2 === 0 ? 1 : -1;
      const layerRot = mappedParams.rotationAngle * direction * (1 + (layers - layer) * 0.12);
      const colorHex = palette[(layer - 1) % palette.length];

      ctx.save();
      ctx.rotate(layerRot);

      this._drawMandalaLayer(ctx, {
        symmetry: symmetryCount,
        radius: layerRadius,
        innerRadius: layerRadius * 0.38,
        petalCurve: shapeConfig.petalCurve * mappedParams.petalBloom,
        strokeWidth: shapeConfig.strokeWidth * (isSumi ? 1.25 : 0.95),
        colorHex,
        style,
        filigree: mappedParams.filigreeIntensity,
        layerIndex: layer
      });

      // 꽃잎 끝 이슬/먹물 입자 생성
      if (shapeConfig.showParticles && layer === layers && Math.random() < mappedParams.particleSpawnRate * 0.65) {
        const angle = (Math.floor(Math.random() * symmetryCount) / symmetryCount) * Math.PI * 2 + layerRot;
        this._spawnTipParticle(cx + Math.cos(angle) * layerRadius, cy + Math.sin(angle) * layerRadius, angle, colorHex, isSumi);
      }

      ctx.restore();
    }

    // 중심 연꽃 코어
    this._drawCenterCore(ctx, baseMaxRadius * 0.16, palette[0], isSumi, mappedParams.shockwavePulse);

    ctx.restore();

    // 4. 입자 업데이트 및 그리기
    this._updateAndDrawParticles(ctx, dt, isSumi);

    // 5. 가사 자막 오버레이 렌더링
    if (shapeConfig.showSubtitle && lyricState && lyricState.text) {
      this._drawSubtitleOverlay(ctx, width, height, lyricState, shapeConfig, isSumi);
    }
  }

  _drawMandalaLayer(ctx, opts) {
    const { symmetry, radius, innerRadius, petalCurve, strokeWidth, colorHex, style, filigree, layerIndex } = opts;
    const stepAngle = (Math.PI * 2) / symmetry;
    const isSumi = style === 'sumi';

    for (let i = 0; i < symmetry; i++) {
      ctx.save();
      ctx.rotate(i * stepAngle);

      const spread = stepAngle * 0.46 * petalCurve;
      const ctrlR = innerRadius + (radius - innerRadius) * 0.58;

      // 꽃잎 베지어 곡선 경로
      ctx.beginPath();
      ctx.moveTo(innerRadius * 0.7, 0);
      ctx.quadraticCurveTo(
        Math.cos(-spread) * ctrlR,
        Math.sin(-spread) * ctrlR,
        radius,
        0
      );
      ctx.quadraticCurveTo(
        Math.cos(spread) * ctrlR,
        Math.sin(spread) * ctrlR,
        innerRadius * 0.7,
        0
      );
      ctx.closePath();

      if (isSumi) {
        // 동양 수묵화: 먹물 농담 번짐 그라데이션 + 붓터치 테두리
        const grad = ctx.createRadialGradient(innerRadius * 0.6, 0, 2, radius * 0.6, 0, radius);
        grad.addColorStop(0, 'rgba(15, 23, 42, 0.24)');
        grad.addColorStop(0.65, 'rgba(51, 65, 85, 0.09)');
        grad.addColorStop(1, 'rgba(148, 163, 184, 0.02)');
        ctx.fillStyle = grad;
        ctx.fill();

        ctx.strokeStyle = layerIndex % 2 === 0 ? 'rgba(15, 23, 42, 0.72)' : 'rgba(71, 85, 105, 0.45)';
        ctx.lineWidth = strokeWidth;
        ctx.stroke();
      } else {
        // 파스텔 / 몽환 야광: 은은한 투명 그라데이션 채우기
        const grad = ctx.createRadialGradient(innerRadius * 0.5, 0, 2, radius * 0.5, 0, radius);
        grad.addColorStop(0, this._withAlpha(colorHex, style === 'neon_zen' ? 0.34 : 0.28));
        grad.addColorStop(0.75, this._withAlpha(colorHex, 0.12));
        grad.addColorStop(1, this._withAlpha(colorHex, 0.02));
        ctx.fillStyle = grad;
        ctx.fill();

        ctx.strokeStyle = this._withAlpha(colorHex, style === 'neon_zen' ? 0.85 : 0.65);
        ctx.lineWidth = strokeWidth;
        ctx.stroke();
      }

      // 고음 에너지에 반응하는 내부 세공 라인 및 꽃잎 끝 점 장식
      if (filigree > 0.45) {
        ctx.beginPath();
        ctx.moveTo(innerRadius * 0.85, 0);
        ctx.lineTo(radius * (0.72 + Math.min(0.22, filigree * 0.12)), 0);
        ctx.strokeStyle = isSumi
          ? 'rgba(30, 41, 59, 0.35)'
          : this._withAlpha(colorHex, 0.45);
        ctx.lineWidth = Math.max(0.8, strokeWidth * 0.5);
        ctx.stroke();

        // 꽃잎 끝 구슬/먹점
        ctx.beginPath();
        ctx.arc(radius + 4, 0, 1.8 + filigree * 1.4, 0, Math.PI * 2);
        ctx.fillStyle = isSumi ? 'rgba(15, 23, 42, 0.6)' : this._withAlpha(colorHex, 0.8);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  _drawCenterCore(ctx, coreRadius, colorHex, isSumi, pulse) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, coreRadius * (1 + pulse * 0.15), 0, Math.PI * 2);
    ctx.fillStyle = isSumi ? 'rgba(15, 23, 42, 0.82)' : this._withAlpha(colorHex, 0.55);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, coreRadius * 0.45, 0, Math.PI * 2);
    ctx.fillStyle = isSumi ? '#f4f1ea' : '#ffffff';
    ctx.fill();
    ctx.restore();
  }

  _spawnTipParticle(x, y, angle, colorHex, isSumi) {
    if (this.particles.length > 140) this.particles.shift();
    const speed = 25 + Math.random() * 45;
    this.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed + (Math.random() - 0.5) * 18,
      vy: Math.sin(angle) * speed + (Math.random() - 0.5) * 18,
      size: 1.5 + Math.random() * 2.5,
      life: 1.0,
      decay: 0.7 + Math.random() * 0.6,
      color: isSumi ? '#1e293b' : colorHex
    });
  }

  _updateAndDrawParticles(ctx, dt, isSumi) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= p.decay * dt;

      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
      ctx.fillStyle = this._withAlpha(p.color, p.life * (isSumi ? 0.55 : 0.75));
      ctx.fill();
      ctx.restore();
    }
  }

  _drawSubtitleOverlay(ctx, width, height, lyricState, shapeConfig, isSumi) {
    const fontSize = shapeConfig.subtitleSize * (shapeConfig.aspectRatio === '9:16' ? 0.92 : 1.0);
    const yPos = height - (shapeConfig.aspectRatio === '9:16' ? 140 : 65);

    // 가사 등장/퇴장 부드러운 페이드
    const fadeIn = Math.min(1, lyricState.progress * 6);
    const alpha = Math.max(0.2, fadeIn);

    ctx.save();
    ctx.font = `600 ${fontSize}px 'Pretendard', sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // 가독성을 위한 은은한 배경 필(Pill)
    const textMetrics = ctx.measureText(lyricState.text);
    const padX = 24;
    const padY = 14;
    const boxW = Math.min(width - 48, textMetrics.width + padX * 2);
    const boxH = fontSize + padY * 2;

    ctx.fillStyle = isSumi
      ? `rgba(244, 241, 234, ${0.78 * alpha})`
      : `rgba(10, 12, 18, ${0.58 * alpha})`;
    this._roundRect(ctx, width / 2 - boxW / 2, yPos - boxH / 2, boxW, boxH, 12);
    ctx.fill();

    ctx.fillStyle = isSumi
      ? `rgba(15, 23, 42, ${alpha})`
      : `rgba(248, 250, 252, ${alpha})`;
    ctx.fillText(lyricState.text, width / 2, yPos, width - 64);
    ctx.restore();
  }

  _roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  _withAlpha(hex, alpha) {
    const clean = hex.replace('#', '');
    const num = parseInt(clean, 16);
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
  }
}

window.MandalaApp.MandalaGenerator = MandalaGenerator;
