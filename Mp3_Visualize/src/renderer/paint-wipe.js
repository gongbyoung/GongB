/**
 * src/renderer/paint-wipe.js
 * [모드 1] Cinematic Paint Wipe
 * - Sobel 윤곽선 펜/목탄 스케치 밑그림 위에 오디오 비트에 맞춰 붓털(Bristle) 마스크로
 *   원본 컬러가 스며들듯 공개되며, 켄 번즈(Ken Burns) 미세 줌 모션이 함께 작동함
 */
import { BaseRenderer } from './base-renderer.js';

export class PaintWipeRenderer extends BaseRenderer {
  static meta = {
    id: 'paint-wipe',
    name: 'Paint Wipe',
    layer: 'base',
  };

  static getControlsSchema() {
    return [
      { key: 'brushSize', type: 'range', label: '붓 크기 (Brush Size)', min: 30, max: 260, step: 10, default: 110 },
      { key: 'wipeSpeed', type: 'range', label: '공개 속도 (Wipe Speed)', min: 1, max: 20, step: 1, default: 7 },
      { key: 'sketchOpacity', type: 'range', label: '선화 밑그림 진하기', min: 0.1, max: 1.0, step: 0.05, default: 0.65 },
      { key: 'kenBurns', type: 'range', label: '시네마틱 줌 (Ken Burns)', min: 0, max: 0.2, step: 0.02, default: 0.08 },
    ];
  }

  init() {
    this.maskCanvas = document.createElement('canvas');
    this.maskCtx = this.maskCanvas.getContext('2d');
    this.revealCanvas = document.createElement('canvas');
    this.revealCtx = this.revealCanvas.getContext('2d');
    this.lastSeqId = null;
    this.brushX = 0;
    this.brushY = 0;
    this.brushAngle = 0;
  }

  _ensureSize(width, height) {
    if (this.maskCanvas.width !== width || this.maskCanvas.height !== height) {
      this.maskCanvas.width = width;
      this.maskCanvas.height = height;
      this.revealCanvas.width = width;
      this.revealCanvas.height = height;
      this.brushX = width / 2;
      this.brushY = height / 2;
    }
  }

  /** 정교한 Sobel 펜/목탄 스케치 선화 + 풀컬러 버퍼 생성 */
  _buildSequenceBuffers(seq, width, height) {
    const colorCanvas = document.createElement('canvas');
    colorCanvas.width = width;
    colorCanvas.height = height;
    const cCtx = colorCanvas.getContext('2d', { willReadFrequently: true });
    this.drawImageFitted(cCtx, seq.img, width, height, 'cover', seq.scale || 1.0);

    const sketchCanvas = document.createElement('canvas');
    sketchCanvas.width = width;
    sketchCanvas.height = height;
    const sCtx = sketchCanvas.getContext('2d');

    const src = cCtx.getImageData(0, 0, width, height);
    const dst = sCtx.createImageData(width, height);
    const d = src.data;
    const out = dst.data;

    const lum = (x, y) => {
      const i = (y * width + x) * 4;
      return 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    };

    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const gx = -lum(x - 1, y) + lum(x + 1, y);
        const gy = -lum(x, y - 1) + lum(x, y + 1);
        const edge = Math.min(255, Math.hypot(gx, gy) * 1.8);
        const idx = (y * width + x) * 4;
        // 다크 캔버스 위 은은한 은빛/연필 선화
        out[idx] = edge;
        out[idx + 1] = edge;
        out[idx + 2] = Math.min(255, edge * 1.1);
        out[idx + 3] = edge > 18 ? Math.min(255, edge * 1.3) : 0;
      }
    }
    sCtx.putImageData(dst, 0, 0);

    seq._buffers = { colorCanvas, sketchCanvas, width, height };
  }

  render(ctx, { width, height, audio, sequence, storeState, params }) {
    this._ensureSize(width, height);

    ctx.fillStyle = storeState.bgColor || '#05070c';
    ctx.fillRect(0, 0, width, height);

    if (!sequence || !sequence.img) return;

    if (!sequence._buffers || sequence._buffers.width !== width || sequence._buffers.height !== height) {
      this._buildSequenceBuffers(sequence, width, height);
    }

    if (this.lastSeqId !== sequence.id) {
      this.lastSeqId = sequence.id;
      this.maskCtx.clearRect(0, 0, width, height);
      this.brushX = width * 0.2;
      this.brushY = height * 0.5;
    }

    const { colorCanvas, sketchCanvas } = sequence._buffers;
    const brushSize = (params.brushSize || 110) * (1 + audio.bass * 1.3);
    const wipeCount = Math.max(1, Math.floor((params.wipeSpeed || 7) * (0.4 + audio.volume * 2.4)));

    // 시퀀스 진행률에 따른 Ken Burns 미세 줌
    const seqDur = Math.max(1, sequence.end - sequence.start);
    const seqProg = Math.max(0, Math.min(1, (audio.currentTime - sequence.start) / seqDur));
    const zoom = 1 + seqProg * (params.kenBurns ?? 0.08);

    // 붓 마스크 확장 (여러 갈래 붓털 브러시 스트로크)
    if (storeState.isPlaying || audio.volume > 0.01) {
      for (let i = 0; i < wipeCount; i++) {
        this.brushAngle += (Math.random() - 0.5) * 1.1;
        const step = brushSize * 0.65;
        this.brushX += Math.cos(this.brushAngle) * step;
        this.brushY += Math.sin(this.brushAngle) * step;

        if (this.brushX < 0 || this.brushX > width) this.brushX = width * (0.15 + Math.random() * 0.7);
        if (this.brushY < 0 || this.brushY > height) this.brushY = height * (0.15 + Math.random() * 0.7);

        const customBrush = storeState.customBrushImg;
        if (customBrush) {
          this.maskCtx.save();
          this.maskCtx.translate(this.brushX, this.brushY);
          this.maskCtx.rotate(this.brushAngle);
          this.maskCtx.drawImage(customBrush, -brushSize, -brushSize, brushSize * 2, brushSize * 2);
          this.maskCtx.restore();
        } else {
          // 5갈래 붓털(Bristle) 느낌의 타원 스트로크
          this.maskCtx.save();
          this.maskCtx.translate(this.brushX, this.brushY);
          this.maskCtx.rotate(this.brushAngle);
          for (let b = -2; b <= 2; b++) {
            const by = b * (brushSize * 0.18);
            const grad = this.maskCtx.createRadialGradient(0, by, brushSize * 0.05, 0, by, brushSize * 0.55);
            grad.addColorStop(0, 'rgba(255,255,255,0.85)');
            grad.addColorStop(1, 'rgba(255,255,255,0)');
            this.maskCtx.fillStyle = grad;
            this.maskCtx.beginPath();
            this.maskCtx.ellipse(0, by, brushSize * 0.85, brushSize * 0.38, 0, 0, Math.PI * 2);
            this.maskCtx.fill();
          }
          this.maskCtx.restore();
        }
      }
    }

    // 1) Ken Burns 줌 적용하여 선화 밑그림 렌더링
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-width / 2, -height / 2);

    ctx.globalAlpha = params.sketchOpacity ?? 0.65;
    ctx.drawImage(sketchCanvas, 0, 0);

    // 2) 붓 마스크 영역만큼만 풀컬러 합성
    this.revealCtx.clearRect(0, 0, width, height);
    this.revealCtx.globalCompositeOperation = 'source-over';
    this.revealCtx.drawImage(this.maskCanvas, 0, 0);
    this.revealCtx.globalCompositeOperation = 'source-in';
    this.revealCtx.drawImage(colorCanvas, 0, 0);

    ctx.globalAlpha = 1.0;
    ctx.drawImage(this.revealCanvas, 0, 0);
    ctx.restore();
  }
}
