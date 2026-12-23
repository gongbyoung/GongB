/**
 * src/core/export.js
 * 통합 내보내기 모듈:
 * - WebCodecs + vendor/mp4-muxer.js 기반 H.264 MP4 출력 (오디오 포함)
 * - 미지원 브라우저 시 MediaRecorder WebM 자동 폴백
 * - 고해상도 PNG 스냅샷 저장
 */
import { store } from './store.js';
import { eventBus } from './event-bus.js';
import { audioEngine } from './audio.js';
import { showToast } from './utils.js';

class ExportManager {
  constructor() {
    this.isRecording = false;
    this.mode = null; // 'mp4' | 'webm'
    this.muxer = null;
    this.videoEncoder = null;
    this.mediaRecorder = null;
    this.recordedChunks = [];
    this.frameCount = 0;
    this.fps = 30;
    this._unsubFrame = null;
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

    const canUseMp4 = typeof window.VideoEncoder !== 'undefined' && typeof window.Mp4Muxer !== 'undefined';

    audioEngine.seek(0);
    await audioEngine.play();

    // 음악 종료 시 자동 녹화 완료
    const unsubEnd = eventBus.on('audio:playbackEnded', () => {
      unsubEnd();
      if (this.isRecording) this.stop();
    });

    if (canUseMp4) {
      try {
        await this._startMp4Muxer(canvas);
        return;
      } catch (err) {
        console.warn('[Export] MP4 인코더 초기화 실패, WebM으로 폴백:', err);
      }
    }
    this._startWebMRecorder(canvas);
  }

  async _startMp4Muxer(canvas) {
    this.mode = 'mp4';
    this.frameCount = 0;
    const width = canvas.width;
    const height = canvas.height;

    this.muxer = new window.Mp4Muxer.Muxer({
      target: new window.Mp4Muxer.ArrayBufferTarget(),
      video: { codec: 'avc', width, height },
      fastStart: 'in-memory',
    });

    const frameDurationUs = Math.round(1_000_000 / this.fps);

    this.videoEncoder = new window.VideoEncoder({
      output: (chunk, meta) => {
        if (Number.isFinite(chunk.duration) && chunk.duration >= 0) {
          this.muxer.addVideoChunk(chunk, meta);
        } else {
          const data = new Uint8Array(chunk.byteLength);
          chunk.copyTo(data);
          this.muxer.addVideoChunkRaw(data, chunk.type, chunk.timestamp, frameDurationUs, meta);
        }
      },
      error: (e) => console.error('[VideoEncoder]', e),
    });

    this.videoEncoder.configure({
      codec: 'avc1.42002A', // H.264 Baseline/Main High-Res
      width,
      height,
      bitrate: 10_000_000, // 10 Mbps
      framerate: this.fps,
    });

    let lastEncodeTime = 0;
    const intervalMs = 1000 / this.fps;

    this._unsubFrame = eventBus.on('stage:frameRendered', ({ canvas: c, now }) => {
      if (!this.isRecording || !this.videoEncoder) return;
      if (now - lastEncodeTime < intervalMs * 0.9) return;
      lastEncodeTime = now;

      const timestampUs = Math.round((this.frameCount / this.fps) * 1_000_000);
      const frame = new window.VideoFrame(c, { timestamp: timestampUs, duration: frameDurationUs });
      const kfInterval = Math.max(12, Math.round(this.fps * 2));
      this.videoEncoder.encode(frame, { keyFrame: this.frameCount % kfInterval === 0 });
      frame.close();
      this.frameCount++;
    });

    showToast('H.264 MP4 녹화가 시작되었습니다.');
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
    showToast('WebM 녹화가 시작되었습니다.');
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

    if (this.mode === 'mp4' && this.videoEncoder && this.muxer) {
      await this.videoEncoder.flush();
      this.videoEncoder.close();
      this.muxer.finalize();
      const buffer = this.muxer.target.buffer;
      const blob = new Blob([buffer], { type: 'video/mp4' });
      this._triggerDownload(blob, `cosmic_studio_h264_${Date.now()}.mp4`);
      this.videoEncoder = null;
      this.muxer = null;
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
