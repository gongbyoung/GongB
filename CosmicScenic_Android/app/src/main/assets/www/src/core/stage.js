/**
 * src/core/stage.js
 * 단일 1920x1080 / 1080x1920 고해상도 Canvas 스테이지 & 60fps 렌더 루프 관리자
 */
import { store } from './store.js';
import { eventBus } from './event-bus.js';
import { audioEngine } from './audio.js';
import { postFX } from './post-fx.js';
import { getRendererById } from '../renderer/registry.js';

class StageManager {
  constructor() {
    this.canvas = document.getElementById('mainCanvas');
    this.ctx = this.canvas ? this.canvas.getContext('2d', { willReadFrequently: true }) : null;
    this.baseInstance = null;
    this.overlayInstances = new Map();
    this.rafId = null;
    this.lastTime = performance.now();

    // 모드/시퀀스 전환 시 부드러운 크로스 디졸브(Fade In/Out)용 스냅샷 버퍼
    this.transitionCanvas = document.createElement('canvas');
    this.transitionCtx = this.transitionCanvas.getContext('2d');
    this.transitionAlpha = 0;
    this.transitionDuration = 0.85; // 0.85초 부드러운 전환
  }

  _startCrossfade(duration = 0.85) {
    if (!this.canvas || this.canvas.width === 0 || this.canvas.height === 0) return;
    if (this.transitionCanvas.width !== this.canvas.width || this.transitionCanvas.height !== this.canvas.height) {
      this.transitionCanvas.width = this.canvas.width;
      this.transitionCanvas.height = this.canvas.height;
    }
    this.transitionCtx.clearRect(0, 0, this.transitionCanvas.width, this.transitionCanvas.height);
    this.transitionCtx.drawImage(this.canvas, 0, 0);
    this.transitionAlpha = 1.0;
    this.transitionDuration = duration;
  }

  init() {
    this.applyAspectRatio(store.getState().aspectRatio);
    this.switchBaseMode(store.getState().activeBaseMode);
    this.syncOverlays(store.getState().activeOverlays);

    eventBus.on('store:changed', (state) => {
      if (state.aspectRatio) this.applyAspectRatio(state.aspectRatio);
    });

    this.startLoop();
  }

  applyAspectRatio(ratio) {
    if (!this.canvas) return;
    const targetW = ratio === '9:16' ? 1080 : 1920;
    const targetH = ratio === '9:16' ? 1920 : 1080;

    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
      if (this.baseInstance && this.baseInstance.onResize) {
        this.baseInstance.onResize(targetW, targetH);
      }
      this.overlayInstances.forEach((inst) => {
        if (inst.onResize) inst.onResize(targetW, targetH);
      });
    }
  }

  switchBaseMode(modeId) {
    if (this.baseInstance) {
      this._startCrossfade(0.75);
      if (this.baseInstance.destroy) this.baseInstance.destroy();
    }
    const RendererClass = getRendererById(modeId);
    if (!RendererClass) return;

    this.baseInstance = new RendererClass();
    if (this.baseInstance.init) {
      this.baseInstance.init(this.ctx, store);
    }
    store.setState({ activeBaseMode: modeId }, 'mode:baseChanged');
  }

  syncOverlays(overlayIds) {
    // 꺼진 오버레이 제거
    for (const [id, inst] of this.overlayInstances.entries()) {
      if (!overlayIds.includes(id)) {
        if (inst.destroy) inst.destroy();
        this.overlayInstances.delete(id);
      }
    }
    // 새로 켜진 오버레이 생성
    overlayIds.forEach((id) => {
      if (!this.overlayInstances.has(id)) {
        const Cls = getRendererById(id);
        if (Cls) {
          const inst = new Cls();
          if (inst.init) inst.init(this.ctx, store);
          this.overlayInstances.set(id, inst);
        }
      }
    });
  }

  startLoop() {
    const tick = (now) => {
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;

      const state = store.getState();
      const audio = audioEngine.getFrameData();

      if (state.isPlaying) {
        state.currentTime = audio.currentTime;
        eventBus.emit('audio:tick', audio);
      }

      if (this.ctx && this.canvas) {
        const width = this.canvas.width;
        const height = this.canvas.height;
        const activeSeq = this._getActiveSequence(state.sequences, audio.currentTime);
        const activeSub = this._getActiveSubtitle(state.subtitles, audio.currentTime);

        // 시퀀스 이미지 전환 순간 부드러운 크로스 디졸브(Fade In/Out) 트리거
        const seqId = activeSeq ? activeSeq.id : null;
        if (this._lastActiveSeqId !== undefined && this._lastActiveSeqId !== seqId && seqId !== null) {
          this._startCrossfade(0.95);
        }
        this._lastActiveSeqId = seqId;

        const renderState = {
          width,
          height,
          dt,
          now: now / 1000,
          audio,
          sequence: activeSeq,
          subtitle: activeSub,
          storeState: state,
        };

        if (this.baseInstance) {
          const params = store.getModeParams(this.baseInstance.constructor.meta.id);
          this.baseInstance.render(this.ctx, { ...renderState, params });
        } else {
          this.ctx.fillStyle = state.bgColor;
          this.ctx.fillRect(0, 0, width, height);
        }

        this.overlayInstances.forEach((inst) => {
          const params = store.getModeParams(inst.constructor.meta.id);
          inst.render(this.ctx, { ...renderState, params });
        });

        // 전역 시네마틱 PostFX Pro (카메라 펀치·블룸·RGB 색수차·LUT·필름그레인·레터박스)
        postFX.apply(this.ctx, this.canvas, audio, state.postFX || {}, dt);

        // 크로스 디졸브 전환 오버레이 (이전 장면이 서서히 페이드아웃되며 새 장면이 페이드인)
        if (this.transitionAlpha > 0.005) {
          this.ctx.save();
          const smoothAlpha = this.transitionAlpha * this.transitionAlpha * (3 - 2 * this.transitionAlpha);
          this.ctx.globalAlpha = Math.max(0, Math.min(1, smoothAlpha));
          this.ctx.drawImage(this.transitionCanvas, 0, 0, width, height);
          this.ctx.restore();
          this.transitionAlpha = Math.max(0, this.transitionAlpha - dt / Math.max(0.2, this.transitionDuration));
        }
      }

      eventBus.emit('stage:frameRendered', { canvas: this.canvas, now });
      this.rafId = requestAnimationFrame(tick);
    };

    this.rafId = requestAnimationFrame(tick);
  }

  _getActiveSequence(sequences, timeSec) {
    if (!sequences || sequences.length === 0) return null;
    const found = sequences.find((s) => timeSec >= s.start && timeSec <= s.end);
    return found || sequences[sequences.length - 1];
  }

  _getActiveSubtitle(subtitles, timeSec) {
    if (!subtitles || subtitles.length === 0) return null;
    return subtitles.find((s) => timeSec >= s.start && timeSec <= s.end) || null;
  }
}

export const stageManager = new StageManager();
