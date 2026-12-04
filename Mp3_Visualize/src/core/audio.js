/**
 * src/core/audio.js
 * 통합 오디오 엔진: MP3 로딩, 파형(Waveform) 추출, 2048 FFT 대역 분석, 재생/시크 제어
 */
import { store } from './store.js';
import { eventBus } from './event-bus.js';

class AudioEngine {
  constructor() {
    this.audioEl = new Audio();
    this.audioEl.crossOrigin = 'anonymous';

    this.audioCtx = null;
    this.analyser = null;
    this.source = null;
    this.freqData = null;
    this.isConnected = false;
    this.objectUrl = null;

    this._bindAudioEvents();
  }

  _bindAudioEvents() {
    this.audioEl.addEventListener('loadedmetadata', () => {
      store.setState({ duration: this.audioEl.duration || 0 }, 'audio:loaded');
    });

    this.audioEl.addEventListener('ended', () => {
      store.setState({ isPlaying: false }, 'audio:ended');
      eventBus.emit('audio:playbackEnded');
    });
  }

  _ensureContext() {
    if (!this.audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      this.audioCtx = new Ctx();
      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 2048;
      this.analyser.smoothingTimeConstant = 0.82;
      this.freqData = new Uint8Array(this.analyser.frequencyBinCount);
    }

    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }

    if (!this.isConnected) {
      this.source = this.audioCtx.createMediaElementSource(this.audioEl);
      this.source.connect(this.analyser);
      this.analyser.connect(this.audioCtx.destination);
      this.isConnected = true;
    }
  }

  /** File 객체 또는 URL로부터 오디오 로드 + 파형 추출 */
  async loadFromFile(file) {
    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
    this.objectUrl = URL.createObjectURL(file);
    await this._loadSource(this.objectUrl, file.name);
  }

  async loadFromUrl(url, name = 'sample.mp3') {
    await this._loadSource(url, name);
  }

  async _loadSource(src, name) {
    this.pause();
    this.audioEl.src = src;
    this.audioEl.load();

    store.setState(
      {
        audioLoaded: true,
        audioName: name,
        currentTime: 0,
        isPlaying: false,
      },
      'audio:sourceChanged'
    );

    // 백그라운드에서 파형 피크 추출 (플레이바 시각화용)
    try {
      this._ensureContext();
      const resp = await fetch(src);
      const buf = await resp.arrayBuffer();
      const decoded = await this.audioCtx.decodeAudioData(buf);
      const peaks = this._extractPeaks(decoded, 280);
      store.setState({ waveformPeaks: peaks, duration: decoded.duration }, 'audio:waveformReady');
    } catch (err) {
      console.warn('[AudioEngine] 파형 추출 생략:', err.message);
    }
  }

  _extractPeaks(audioBuffer, numBars = 280) {
    const channel = audioBuffer.getChannelData(0);
    const blockSize = Math.max(1, Math.floor(channel.length / numBars));
    const peaks = new Float32Array(numBars);

    for (let i = 0; i < numBars; i++) {
      let max = 0;
      const start = i * blockSize;
      const end = Math.min(channel.length, start + blockSize);
      for (let j = start; j < end; j += 4) {
        const v = Math.abs(channel[j]);
        if (v > max) max = v;
      }
      peaks[i] = max;
    }
    return peaks;
  }

  async play() {
    if (!store.getState().audioLoaded) return false;
    this._ensureContext();
    await this.audioEl.play();
    store.setState({ isPlaying: true }, 'audio:playState');
    return true;
  }

  pause() {
    this.audioEl.pause();
    store.setState({ isPlaying: false }, 'audio:playState');
  }

  togglePlay() {
    if (this.audioEl.paused) {
      return this.play();
    }
    this.pause();
    return false;
  }

  seek(timeSec) {
    if (!Number.isFinite(this.audioEl.duration)) return;
    const clamped = Math.max(0, Math.min(this.audioEl.duration, timeSec));
    this.audioEl.currentTime = clamped;
    store.setState({ currentTime: clamped }, 'audio:seek');
  }

  getCurrentTime() {
    return this.audioEl.currentTime || 0;
  }

  getDuration() {
    return this.audioEl.duration || store.getState().duration || 0;
  }

  /** 오디오 녹화용 MediaStream 트랙 반환 */
  getAudioStream() {
    if (this.audioEl.captureStream) return this.audioEl.captureStream();
    if (this.audioEl.mozCaptureStream) return this.audioEl.mozCaptureStream();
    return null;
  }

  /** 대역별 평균 음압(0~1) 계산 */
  _bandAvg(lowHz, highHz, gain) {
    if (!this.analyser || !this.audioCtx) return 0;
    const hzPerBin = this.audioCtx.sampleRate / this.analyser.fftSize;
    const lowIdx = Math.max(0, Math.floor(lowHz / hzPerBin));
    const highIdx = Math.min(this.freqData.length - 1, Math.floor(highHz / hzPerBin));
    if (highIdx < lowIdx) return 0;

    let sum = 0;
    for (let i = lowIdx; i <= highIdx; i++) sum += this.freqData[i];
    const avg = sum / (highIdx - lowIdx + 1) / 255;
    return Math.min(1, avg * gain);
  }

  /** 매 프레임 렌더러에 전달할 통합 오디오 스냅샷 */
  getFrameData() {
    const gain = store.getState().audioGain || 1.0;
    const currentTime = this.getCurrentTime();
    const duration = this.getDuration();

    if (!this.analyser || this.audioEl.paused) {
      return {
        currentTime,
        duration,
        volume: 0,
        subBass: 0,
        bass: 0,
        mid: 0,
        treble: 0,
        bands24: new Float32Array(24),
        raw: this.freqData || new Uint8Array(1024),
      };
    }

    this.analyser.getByteFrequencyData(this.freqData);

    let total = 0;
    for (let i = 0; i < this.freqData.length; i++) total += this.freqData[i];
    const volume = Math.min(1, (total / this.freqData.length / 255) * gain);

    const bands24 = new Float32Array(24);
    for (let i = 0; i < 24; i++) {
      const f1 = Math.pow(2, i / 2.2) * 20;
      const f2 = Math.pow(2, (i + 1) / 2.2) * 20;
      bands24[i] = this._bandAvg(f1, f2, gain);
    }

    return {
      currentTime,
      duration,
      volume,
      subBass: this._bandAvg(20, 60, gain),
      bass: this._bandAvg(60, 250, gain),
      mid: this._bandAvg(250, 4000, gain),
      treble: this._bandAvg(4000, 14000, gain),
      bands24,
      raw: this.freqData,
    };
  }
}

export const audioEngine = new AudioEngine();
