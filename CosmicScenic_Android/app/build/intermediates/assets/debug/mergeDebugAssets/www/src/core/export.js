/**
 * src/core/export.js
 * 통합 내보내기 모듈 (Mediabunny 기반 최신 MP4 인코딩):
 * - Mediabunny (Output + Mp4OutputFormat + BufferTarget + CanvasSource) 기반 H.264 MP4 출력
 * - 오프라인/미지원 브라우저 시 MediaRecorder WebM 자동 폴백
 * - 12 ~ 30fps 선택 지원 & 고해상도 PNG 스냅샷 저장
 */
import { store } from './store.js';
import { eventBus } from './event-bus.js';
import { audioEngine } from './audio.js';
import { showToast } from './utils.js';

const MEDIABUNNY_CDN = 'https://cdn.jsdelivr.net/npm/mediabunny@latest/+esm';

class ExportManager {
  constructor() {
    this.isRecording = false;
    this.mode = null; // 'mp4' | 'webm'
    this.output = null;
    this.canvasSource = null;
    this.mediaRecorder = null;
    this.recordedChunks = [];
    this.frameCount = 0;
    this.fps = 24;
    this._unsubFrame = null;
    this._isAddingFrame = false;
  }

  savePngSnapshot() {
    const canvas = document.getElementById('mainCanvas');
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `cosmic_studio_${Date.now()}.png`;
    a.click();
    showToast('PNG 스냅샷이 저장되었습니다.');
  }

  async toggleRecording() {
    if (this.isRecording) {
      await this.stop();
    } else {
      await this.start();
    }
  }

  async start() {
    const canvas = document.getElementById('mainCanvas');
    if (!canvas) return;

    if (!store.getState().audioLoaded) {
      showToast('먼저 MP3 오디오 파일을 불러와주세요.');
      return;
    }

    this.isRecording = true;
    const rawFps = Number(store.getState().exportFps) || 24;
    this.fps = Math.min(30, Math.max(12, rawFps));
    store.setState({ isRecording: true }, 'export:started');
    this._updateRecButton(true);

    const canUseWebCodecs = typeof window.VideoEncoder !== 'undefined';

    audioEngine.seek(0);
    await audioEngine.play();

    const unsubEnd = eventBus.on('audio:playbackEnded', () => {
      unsubEnd();
      if (this.isRecording) this.stop();
    });

    if (canUseWebCodecs) {
      try {
        await this._startMediabunnyMp4(canvas);
        return;
      } catch (err) {
        console.warn('[Export] Mediabunny MP4 초기화 실패, WebM으로 폴백:', err);
      }
    }
    this._startWebMRecorder(canvas);
  }

  async _startMediabunnyMp4(canvas) {
    const {
      Output,
      Mp4OutputFormat,
      BufferTarget,
      CanvasSource,
      QUALITY_HIGH,
    } = await import(MEDIABUNNY_CDN);

    this.mode = 'mp4';
    this.frameCount = 0;
    this._isAddingFrame = false;

    this.output = new Output({
      format: new Mp4OutputFormat({ fastStart: 'in-memory' }),
      target: new BufferTarget(),
    });

    this.canvasSource = new CanvasSource(canvas, {
      codec: 'avc',
      bitrate: QUALITY_HIGH,
    });

    this.output.addVideoTrack(this.canvasSource, { frameRate: this.fps });
    await this.output.start();

    const frameDurationSec = 1 / this.fps;
    const intervalMs = 1000 / this.fps;
    const kfInterval = Math.max(12, Math.round(this.fps * 2));
    let lastEncodeTime = 0;

    this._unsubFrame = eventBus.on('stage:frameRendered', async ({ canvas: c, now }) => {
      if (!this.isRecording || !this.canvasSource || this._isAddingFrame) return;
      if (now - lastEncodeTime < intervalMs * 0.9) return;
      lastEncodeTime = now;

      this._isAddingFrame = true;
      try {
        const timestampSec = this.frameCount * frameDurationSec;
        const isKey = this.frameCount % kfInterval === 0;
        await this.canvasSource.add(timestampSec, frameDurationSec, { keyFrame: isKey });
        this.frameCount++;
      } catch (err) {
        console.warn('[Mediabunny] 프레임 인코딩 경고:', err);
      } finally {
        this._isAddingFrame = false;
      }
    });

    showToast(`Mediabunny H.264 MP4 녹화 시작 (${this.fps}fps)`);
  }

  _startWebMRecorder(canvas) {
    this.mode = 'webm';
    this.recordedChunks = [];
    const videoStream = canvas.captureStream(this.fps);
    const combined = new MediaStream(videoStream.getVideoTracks());

    const audioStream = audioEngine.getAudioStream();
    if (audioStream && audioStream.getAudioTracks().length > 0) {
      combined.addTrack(audioStream.getAudioTracks()[0]);
    }

    const mime = ['video/webm; codecs=vp9,opus', 'video/webm; codecs=vp8,opus', 'video/webm'].find((t) =>
      MediaRecorder.isTypeSupported(t)
    );
    this.mediaRecorder = new MediaRecorder(combined, mime ? { mimeType: mime, videoBitsPerSecond: 8_000_000 } : {});

    this.mediaRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) this.recordedChunks.push(e.data);
    };
    this.mediaRecorder.onstop = () => {
      const blob = new Blob(this.recordedChunks, { type: 'video/webm' });
      this._triggerDownload(blob, `cosmic_studio_${Date.now()}.webm`);
    };
    this.mediaRecorder.start();
    showToast(`WebM 녹화가 시작되었습니다 (${this.fps}fps).`);
  }

  async stop() {
    if (!this.isRecording) return;
    this.isRecording = false;
    store.setState({ isRecording: false }, 'export:stopped');
    this._updateRecButton(false);

    if (this._unsubFrame) {
      this._unsubFrame();
      this._unsubFrame = null;
    }

    audioEngine.pause();

    if (this.mode === 'mp4' && this.output) {
      try {
        await this.output.finalize();
        const buffer = this.output.target.buffer;
        const blob = new Blob([buffer], { type: 'video/mp4' });
        this._triggerDownload(blob, `cosmic_mediabunny_${this.fps}fps_${Date.now()}.mp4`);
      } catch (err) {
        console.error('[Mediabunny] finalize 오류:', err);
        showToast('MP4 저장 중 오류가 발생했습니다.');
      } finally {
        this.output = null;
        this.canvasSource = null;
      }
    } else if (this.mode === 'webm' && this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      this.mediaRecorder.stop();
    }
  }

  _triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`저장 완료: ${filename}`);
  }

  _updateRecButton(recording) {
    const btn = document.getElementById('recBtn');
    if (!btn) return;
    btn.textContent = recording ? '■ STOP & SAVE' : '● START REC (MP4)';
    btn.style.background = recording ? '#0284c7' : '#e11d48';
  }
}

export const exportManager = new ExportManager();
