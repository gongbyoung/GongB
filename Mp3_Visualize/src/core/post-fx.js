/**
 * src/core/post-fx.js
 * [PostFX Pro — 유튜브 1억 뷰 MV급 시네마틱 후처리 파이프라인]
 * - GPU/Canvas2D 고속 합성으로 60fps & MP4 인코딩 속도를 유지하면서 영화적 질감 구현:
 *   1) 카메라 펀치 줌 & 핸드헬드 미세 진동 (비트 타격 순간 입체감)
 *   2) 다중 스케일 블룸 (AE Deep Glow 느낌)
 *   3) 광학 RGB 색수차 (Chromatic Aberration — 타격/고음 순간 렌즈 색분리)
 *   4) 아나모픽 가로 렌즈 플레어 (Anamorphic Streak)
 *   5) 시네마틱 LUT 컬러 그레이딩 (Teal & Orange / Cyber Neon / Moody Film / Golden Hour)
 *   6) 타일링 필름 그레인 (디지털 인조미 제거) + 비네팅 + 2.39:1 레터박스
 */
class PostFX {
  constructor() {
    this.bloomCanvas = document.createElement('canvas');
    this.bloomCtx = this.bloomCanvas.getContext('2d');

    this.workCanvas = document.createElement('canvas');
    this.workCtx = this.workCanvas.getContext('2d');

    this.grainCanvas = document.createElement('canvas');
    this.grainCanvas.width = 256;
    this.grainCanvas.height = 256;
    this.grainCtx = this.grainCanvas.getContext('2d');
    this.grainPattern = null;
    this._initGrainTexture();

    this.smoothBass = 0;
    this.punchZoom = 0;
    this.shakePhase = 0;
    this.flashAlpha = 0;
  }

  _initGrainTexture() {
    const w = 256;
    const h = 256;
    const img = this.grainCtx.createImageData(w, h);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const v = Math.floor(Math.random() * 255);
      d[i] = v;
      d[i + 1] = v;
      d[i + 2] = v;
      d[i + 3] = 28;
    }
    this.grainCtx.putImageData(img, 0, 0);
  }

  triggerSceneFlash(intensity = 0.55) {
    this.flashAlpha = Math.max(this.flashAlpha, intensity);
  }

  apply(ctx, canvas, audio, params = {}, dt = 0.016) {
    const width = canvas.width;
    const height = canvas.height;
    const bass = audio?.bass || 0;
    const mid = audio?.mid || 0;
    const treble = audio?.treble ?? audio?.high ?? 0;

    const bloomIntensity = params.bloom ?? 0.55;
    const camStrength = params.cameraMotion ?? 0.65;
    const rgbStrength = params.rgbSplit ?? 0.5;
    const grainStrength = params.filmGrain ?? 0.25;
    const lut = params.lut || 'teal-orange';
    const letterbox = params.letterbox === 'on';

    this.smoothBass += (bass - this.smoothBass) * 0.25;
    this.shakePhase += dt * (2.2 + mid * 4.5);

    // 강한 베이스 순간 카메라 펀치 줌 스파이크
    if (bass > 0.62) {
      this.punchZoom = Math.max(this.punchZoom, (bass - 0.58) * 0.085 * camStrength);
    }
    this.punchZoom *= Math.pow(0.84, dt * 60);

    // 1) 카메라 펀치 줌 & 핸드헬드 모션 + RGB 색수차 (workCanvas 백업 후 변형)
    const needTransform = (camStrength > 0.02 && (this.punchZoom > 0.001 || this.smoothBass > 0.1)) || (rgbStrength > 0.05 && bass > 0.52);
    if (needTransform) {
      if (this.workCanvas.width !== width || this.workCanvas.height !== height) {
        this.workCanvas.width = width;
        this.workCanvas.height = height;
      }
      this.workCtx.clearRect(0, 0, width, height);
      this.workCtx.drawImage(canvas, 0, 0);

      const zoom = 1.0 + this.punchZoom + this.smoothBass * 0.012 * camStrength;
      const shakeX = Math.sin(this.shakePhase * 1.7) * (2.5 + bass * 8) * camStrength;
      const shakeY = Math.cos(this.shakePhase * 2.3) * (2.0 + bass * 6) * camStrength;

      ctx.save();
      ctx.clearRect(0, 0, width, height);
      ctx.translate(width * 0.5 + shakeX, height * 0.5 + shakeY);
      ctx.scale(zoom, zoom);
      ctx.drawImage(this.workCanvas, -width * 0.5, -height * 0.5);

      // RGB 색수차 (고속 광학 분산 느낌: 좌우 미세 오프셋 screen 합성)
      if (rgbStrength > 0.05 && (bass > 0.52 || treble > 0.62)) {
        const shift = (Math.max(bass - 0.45, treble - 0.55) * 14) * rgbStrength;
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.min(0.24, 0.12 * rgbStrength);
        ctx.drawImage(this.workCanvas, -width * 0.5 - shift, -height * 0.5);
        ctx.drawImage(this.workCanvas, -width * 0.5 + shift, -height * 0.5);
      }
      ctx.restore();
    }

    // 2) 다중 스케일 블룸 (1/4 해상도 오프스크린 블러 -> lighter 합성)
    if (bloomIntensity > 0.02) {
      const bw = Math.max(160, Math.floor(width / 4));
      const bh = Math.max(90, Math.floor(height / 4));
      if (this.bloomCanvas.width !== bw || this.bloomCanvas.height !== bh) {
        this.bloomCanvas.width = bw;
        this.bloomCanvas.height = bh;
      }

      this.bloomCtx.clearRect(0, 0, bw, bh);
      this.bloomCtx.save();
      this.bloomCtx.filter = 'blur(8px) brightness(1.22)';
      this.bloomCtx.drawImage(canvas, 0, 0, bw, bh);
      this.bloomCtx.restore();

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(0.85, bloomIntensity * (0.58 + bass * 0.55));
      ctx.drawImage(this.bloomCanvas, 0, 0, width, height);
      ctx.restore();
    }

    // 3) 아나모픽 가로 렌즈 플레어 (강한 비트 피크 시)
    if (bloomIntensity > 0.15 && (bass > 0.66 || treble > 0.72)) {
      const flareAlpha = Math.min(0.38, Math.max(bass - 0.64, treble - 0.70) * 1.1 * bloomIntensity);
      const fy = height * (0.28 + Math.sin(this.shakePhase * 0.4) * 0.08);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const streak = ctx.createLinearGradient(0, fy, width, fy);
      streak.addColorStop(0, 'rgba(56, 189, 248, 0)');
      streak.addColorStop(0.35, `rgba(56, 189, 248, ${flareAlpha})`);
      streak.addColorStop(0.5, `rgba(255, 255, 255, ${(flareAlpha * 1.15).toFixed(3)})`);
      streak.addColorStop(0.65, `rgba(56, 189, 248, ${flareAlpha})`);
      streak.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = streak;
      ctx.fillRect(0, fy - 2, width, 4);
      ctx.restore();
    }

    // 4) 시네마틱 컬러 그레이딩 LUT
    if (lut !== 'none') {
      ctx.save();
      if (lut === 'teal-orange') {
        ctx.globalCompositeOperation = 'soft-light';
        const g = ctx.createLinearGradient(0, 0, width, height);
        g.addColorStop(0, 'rgba(14, 116, 144, 0.36)');
        g.addColorStop(0.5, 'rgba(20, 40, 60, 0.12)');
        g.addColorStop(1, 'rgba(234, 88, 12, 0.32)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, width, height);
      } else if (lut === 'cyber-neon') {
        ctx.globalCompositeOperation = 'soft-light';
        const g = ctx.createLinearGradient(0, 0, width, height);
        g.addColorStop(0, 'rgba(168, 85, 247, 0.35)');
        g.addColorStop(1, 'rgba(6, 182, 212, 0.35)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, width, height);
      } else if (lut === 'moody-film') {
        ctx.globalCompositeOperation = 'multiply';
        ctx.fillStyle = 'rgba(238, 232, 222, 0.18)';
        ctx.fillRect(0, 0, width, height);
        ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = 'rgba(28, 22, 34, 0.22)';
        ctx.fillRect(0, 0, width, height);
      } else if (lut === 'golden-hour') {
        ctx.globalCompositeOperation = 'soft-light';
        const g = ctx.createRadialGradient(width * 0.5, height * 0.3, 10, width * 0.5, height * 0.5, width * 0.8);
        g.addColorStop(0, 'rgba(251, 191, 36, 0.38)');
        g.addColorStop(1, 'rgba(124, 45, 18, 0.28)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, width, height);
      }
      ctx.restore();
    }

    // 5) 시네마틱 비네팅
    ctx.save();
    const vig = ctx.createRadialGradient(
      width * 0.5, height * 0.5, Math.min(width, height) * 0.32,
      width * 0.5, height * 0.5, Math.max(width, height) * 0.74
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(2,4,10,0.52)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();

    // 6) 필름 그레인 (타일링 패턴 고속 합성)
    if (grainStrength > 0.02) {
      if (!this.grainPattern) {
        this.grainPattern = ctx.createPattern(this.grainCanvas, 'repeat');
      }
      if (this.grainPattern) {
        ctx.save();
        ctx.globalCompositeOperation = 'overlay';
        ctx.globalAlpha = Math.min(0.65, grainStrength);
        const ox = Math.floor(Math.random() * 256);
        const oy = Math.floor(Math.random() * 256);
        ctx.translate(ox, oy);
        ctx.fillStyle = this.grainPattern;
        ctx.fillRect(-ox, -oy, width + 256, height + 256);
        ctx.restore();
      }
    }

    // 7) 시퀀스 전환 필름 플래시 디졸브
    if (this.flashAlpha > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(255, 248, 235, ${this.flashAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
      this.flashAlpha *= Math.pow(0.86, dt * 60);
    }

    // 8) 2.39:1 시네마스코프 레터박스 바
    if (letterbox && width > height) {
      const barH = Math.round(height * 0.11);
      ctx.save();
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, width, barH);
      ctx.fillRect(0, height - barH, width, barH);
      ctx.restore();
    }
  }
}

export const postFX = new PostFX();
