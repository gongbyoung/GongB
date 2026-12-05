/**
 * src/core/post-fx.js
 * 시네마틱 후처리(Post-Processing) 파이프라인
 * - 1/4 해상도 오프스크린 다운샘플 블룸(AE Deep Glow 느낌)
 * - 베이스 킥(Transient) 순간 미세 플래시 & 비네팅
 */
class PostFX {
  constructor() {
    this.bloomCanvas = document.createElement('canvas');
    this.bloomCtx = this.bloomCanvas.getContext('2d');
  }

  apply(ctx, canvas, audio, params = {}) {
    const width = canvas.width;
    const height = canvas.height;
    const bloomIntensity = params.bloom ?? 0.55;

    // 1) 다중 스케일 블룸 (1/4 해상도 오프스크린 블러 -> lighter 합성)
    if (bloomIntensity > 0.02) {
      const bw = Math.max(160, Math.floor(width / 4));
      const bh = Math.max(90, Math.floor(height / 4));
      if (this.bloomCanvas.width !== bw || this.bloomCanvas.height !== bh) {
        this.bloomCanvas.width = bw;
        this.bloomCanvas.height = bh;
      }

      this.bloomCtx.clearRect(0, 0, bw, bh);
      this.bloomCtx.save();
      this.bloomCtx.filter = 'blur(6px) brightness(1.25)';
      this.bloomCtx.drawImage(canvas, 0, 0, bw, bh);
      this.bloomCtx.restore();

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(0.85, bloomIntensity * (0.65 + audio.bass * 0.55));
      ctx.drawImage(this.bloomCanvas, 0, 0, width, height);
      ctx.restore();
    }

    // 2) 강한 베이스 타격 시 미세한 시네마틱 글로우 펄스
    if (audio.bass > 0.72) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(255, 255, 255, ${((audio.bass - 0.72) * 0.14).toFixed(3)})`;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
  }
}

export const postFX = new PostFX();
