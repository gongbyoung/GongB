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
    this._prevBass = 0;
    this._beatCooldownUntil = 0;

    this._bindAudioEvents();
  }

  _bindAudioEvents() {
    this.audioEl.addEventListener('loadedmetadata', () => {
      store.setState({ duration: this.audioEl.duration || 0 }, 'audio:loaded');
    });

    this.audioEl.addEventListener('ended', async () => {
      const state = store.getState();
      const nextIdx = state.currentTrackIndex + 1;
      if (state.playlist && nextIdx < state.playlist.length) {
        await this.playTrackAt(nextIdx, true);
      } else {
        store.setState({ isPlaying: false }, 'audio:ended');
        eventBus.emit('audio:playbackEnded');
      }
    });
  }

  normalizeBaseName(fileName = '') {
    return fileName.normalize('NFC').replace(/\.[^/.]+$/, '').trim().toLowerCase();
  }

  _syncTrackSubtitles(fileName) {
    const base = this.normalizeBaseName(fileName);
    const srtMap = store.getState().srtMap || {};
    const matched = srtMap[base] || [];
    store.setState({ subtitles: matched }, 'subtitles:updated');
    return matched.length;
  }

  async setPlaylist(files) {
    const tracks = Array.from(files).map((file, idx) => ({
      id: `trk_${Date.now()}_${idx}`,
      name: file.name,
      baseName: this.normalizeBaseName(file.name),
      file,
    }));
    store.setState({ playlist: tracks, currentTrackIndex: tracks.length > 0 ? 0 : -1 }, 'playlist:updated');
    if (tracks.length > 0) {
      await this.playTrackAt(0, false);
    }
    return tracks.length;
  }

  async playTrackAt(index, autoPlay = true) {
    const state = store.getState();
    const track = state.playlist?.[index];
    if (!track) return false;

    store.setState({ currentTrackIndex: index }, 'playlist:updated');
    this._syncTrackSubtitles(track.name);
    await this.loadFromFile(track.file);
    if (autoPlay) {
      await this.play();
    }
    return true;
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
      const beatEvents = this._extractBeatEvents(decoded);
      store.setState({ waveformPeaks: peaks, beatEvents, duration: decoded.duration }, 'audio:waveformReady');
    } catch (err) {
      console.warn('[AudioEngine] 파형 추출 생략:', err.message);
    }
  }

  /**
   * 전체 오디오 버퍼를 선행 분석(Pre-analysis)하여 정확한 Onset 비트 타임라인 추출
   * - Low(저음 킥/베이스), Mid(중음 보컬/코드), High(고음 하이햇/신스) 대역 분리 감지
   */
  _extractBeatEvents(audioBuffer) {
    const data = audioBuffer.getChannelData(0);
    const sr = audioBuffer.sampleRate;
    const hopSize = Math.floor(sr / 30); // 30Hz (33.3ms 단위 정밀 분석)
    const events = [];

    let lp1 = 0; // 로우패스 필터 상태 (저음 분리)
    let lp2 = 0; // 미드패스용 로우패스 상태
    let prevLow = 0, prevMid = 0, prevHigh = 0;
    let avgLow = 0.01, avgMid = 0.01, avgHigh = 0.01;
    let cd = [0, 0, 0, 0];

    const alphaLow = 0.04;
    const alphaMid = 0.25;

    for (let pos = 0; pos < data.length; pos += hopSize) {
      const end = Math.min(data.length, pos + hopSize);
      let sumLow = 0, sumMid = 0, sumHigh = 0;
      let prevSample = pos > 0 ? data[pos - 1] : 0;

      for (let i = pos; i < end; i++) {
        const s = data[i];
        lp1 += alphaLow * (s - lp1);
        lp2 += alphaMid * (s - lp2);

        const low = lp1;
        const mid = lp2 - lp1;
        const high = s - prevSample;
        prevSample = s;

        sumLow += low * low;
        sumMid += mid * mid;
        sumHigh += high * high;
      }

      const n = Math.max(1, end - pos);
      const eLow = Math.sqrt(sumLow / n);
      const eMid = Math.sqrt(sumMid / n);
      const eHigh = Math.sqrt(sumHigh / n);

      avgLow = avgLow * 0.92 + eLow * 0.08;
      avgMid = avgMid * 0.92 + eMid * 0.08;
      avgHigh = avgHigh * 0.92 + eHigh * 0.08;

      const time = pos / sr;
      for (let g = 0; g < 4; g++) if (cd[g] > 0) cd[g]--;

      // 0: Drum/Kick (저음 급상승)
      if (eLow > avgLow * 1.45 && eLow - prevLow > 0.015 && cd[0] <= 0) {
        events.push({ time, group: 0, lane: events.length % 3, energy: Math.min(1, eLow / (avgLow * 2.2)) });
        cd[0] = 6;
      }
      // 1: Bass (지속 저음 피크)
      if (eLow > avgLow * 1.25 && cd[1] <= 0) {
        events.push({ time, group: 1, lane: 3 + (events.length % 3), energy: Math.min(1, eLow / (avgLow * 2.0)) });
        cd[1] = 8;
      }
      // 2: Vocal/Mid (중음 선율 피크)
      if (eMid > avgMid * 1.42 && eMid - prevMid > 0.01 && cd[2] <= 0) {
        events.push({ time, group: 2, lane: 6 + (events.length % 3), energy: Math.min(1, eMid / (avgMid * 2.2)) });
        cd[2] = 7;
      }
      // 3: High/Synth (고음 타격)
      if (eHigh > avgHigh * 1.5 && eHigh - prevHigh > 0.008 && cd[3] <= 0) {
        events.push({ time, group: 3, lane: 9 + (events.length % 3), energy: Math.min(1, eHigh / (avgHigh * 2.4)) });
        cd[3] = 5;
      }

      prevLow = eLow;
      prevMid = eMid;
      prevHigh = eHigh;
    }

    return events;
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

    const subBass = this._bandAvg(20, 60, gain);
    const bass = this._bandAvg(60, 250, gain);
    const mid = this._bandAvg(250, 4000, gain);
    const treble = this._bandAvg(4000, 14000, gain);

    // 실시간 Transient Beat (음악감독급 칼박자 킥/스네어 감지)
    const nowSec = performance.now() / 1000;
    const bassDelta = bass - (this._prevBass || 0);
    this._prevBass = bass;
    let isBeat = false;
    if (bassDelta > 0.065 && bass > 0.36 && nowSec >= (this._beatCooldownUntil || 0)) {
      isBeat = true;
      this._beatCooldownUntil = nowSec + 0.14;
    }

    return {
      currentTime,
      duration,
      volume,
      subBass,
      bass,
      mid,
      treble,
      high: treble,
      isBeat,
      bands24,
      raw: this.freqData,
      frequencyData: this.freqData,
    };
  }
}

export const audioEngine = new AudioEngine();
