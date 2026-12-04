/**
 * src/renderer/paint-wipe.js
 * [모드 1] Paint Wipe (ART LAB 계승)
 * - 업로드된 이미지를 흑백 스케치(밑그림)로 깔고, 오디오 에너지에 반응하는 붓/지우개 마스크로
 *   원본 컬러 아트 버퍼를 서서히 공개하는 영상 디자이너용 연출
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
      { key: 'brushSize', type: 'range', label: '붓 크기 (Brush Size)', min: 20, max: 220, step: 5, default: 90 },
      { key: 'wipeSpeed', type: 'range', label: '공개 속도 (Wipe Speed)', min: 1, max: 20, step: 1, default: 6 },
      { key: 'sketchOpacity', type: 'range', label: '밑그림 진하기', min: 0.1, max: 1.0, step: 0.05, default: 0.45 },
      { key: 'colorBoost', type: 'range', label: '채도/대비 보정', min: 0.8, max: 1.6, step: 0.05, default: 1.15 },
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

  _buildSequenceBuffers(seq, width, height) {
    const colorCanvas = document.createElement('canvas');
    colorCanvas.width = width;
    colorCanvas.height = height;
    const cCtx = colorCanvas.getContext('2d');
    this.drawImageFitted(cCtx, seq.img, width, height, 'contain', seq.scale || 1.0);

    // 밑그림(스케치/그레이스케일+대비) 버퍼 생성
    const sketchCanvas = document.createElement('canvas');
    sketchCanvas.width = width;
    sketchCanvas.height = height;
    const sCtx = sketchCanvas.getContext('2d');
    sCtx.filter = 'grayscale(100%) contrast(160%) brightness(110%)';
    this.drawImageFitted(sCtx, seq.img, width, height, 'contain', seq.scale || 1.0);
    sCtx.filter = 'none';

    seq._buffers = { colorCanvas, sketchCanvas, width, height };
  }

  render(ctx, { width, height, audio, sequence, storeState, params }) {
    this._ensureSize(width, height);

    ctx.fillStyle = storeState.bgColor || '#05070c';
    ctx.fillRect(0, 0, width, height);

    if (!sequence || !sequence.img) {
      ctx.save();
      ctx.fillStyle = '#475569';
      ctx.font = '600 28px "Noto Sans KR", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('왼쪽 [+ IMAGE] 또는 우측 [SAMPLE LOAD]로 이미지를 불러오세요.', width / 2, height / 2);
      ctx.restore();
      return;
    }

    if (!sequence._buffers || sequence._buffers.width !== width || sequence._buffers.height !== height) {
      this._buildSequenceBuffers(sequence, width, height);
    }

    // 시퀀스 전환 시 마스크 초기화
    if (this.lastSeqId !== sequence.id) {
      this.lastSeqId = sequence.id;
      this.maskCtx.clearRect(0, 0, width, height);
      this.brushX = width * 0.25;
      this.brushY = height * 0.5;
    }

    const { colorCanvas, sketchCanvas } = sequence._buffers;
    const brushSize = (params.brushSize || 90) * (1 + audio.bass * 1.4);
    const wipeCount = Math.max(1, Math.floor((params.wipeSpeed || 6) * (0.4 + audio.volume * 2.2)));

    // 1) 밑그림 레이어 깔기
    ctx.save();
    ctx.globalAlpha = params.sketchOpacity ?? 0.45;
    ctx.drawImage(sketchCanvas, 0, 0);
    ctx.restore();

    // 2) 음악이 재생 중이거나 음압이 있을 때 붓 마스크 확장
    if (storeState.isPlaying || audio.volume > 0.01) {
      this.maskCtx.save();
      for (let i = 0; i < wipeCount; i++) {
        // 유기적인 붓 이동 (화면 중앙 가중 랜덤 워크)
        this.brushX += (Math.random() - 0.5) * width * 0.28;
        this.brushY += (Math.random() - 0.5) * height * 0.28;
        if (this.brushX < 0 || this.brushX > width) this.brushX = width * (0.15 + Math.random() * 0.7);
        if (this.brushY < 0 || this.brushY > height) this.brushY = height * (0.15 + Math.random() * 0.7);

        const customBrush = storeState.customBrushImg;
        if (customBrush) {
          this.maskCtx.save();
          this.maskCtx.translate(this.brushX, this.brushY);
          this.maskCtx.rotate(Math.random() * Math.PI * 2);
          this.maskCtx.drawImage(customBrush, -brushSize, -brushSize, brushSize * 2, brushSize * 2);
          this.maskCtx.restore();
        } else {
          const grad = this.maskCtx.createRadialGradient(
            this.brushX,
            this.brushY,
            brushSize * 0.1,
            this.brushX,
            this.brushY,
            brushSize
          );
          grad.addColorStop(0, 'rgba(255,255,255,0.95)');
          grad.addColorStop(0.6, 'rgba(255,255,255,0.55)');
          grad.addColorStop(1, 'rgba(255,255,255,0)');
          this.maskCtx.fillStyle = grad;
          this.maskCtx.beginPath();
          this.maskCtx.arc(this.brushX, this.brushY, brushSize, 0, Math.PI * 2);
          this.maskCtx.fill();
        }
      }
      this.maskCtx.restore();
    }

    // 3) 마스크 영역만큼만 풀컬러 아트 버퍼 합성
    this.revealCtx.clearRect(0, 0, width, height);
    this.revealCtx.globalCompositeOperation = 'source-over';
    this.revealCtx.drawImage(this.maskCanvas, 0, 0);
    this.revealCtx.globalCompositeOperation = 'source-in';
    this.revealCtx.filter = `saturate(${params.colorBoost || 1.15})`;
    this.revealCtx.drawImage(colorCanvas, 0, 0);
    this.revealCtx.filter = 'none';

    ctx.drawImage(this.revealCanvas, 0, 0);
  }
}
