/**
 * [모듈 1] js/audioAnalyzer.js
 * 역할: Web Audio API를 이용한 오디오 디코딩, 실시간 주파수(저음/중음/고음) 에너지 추출,
 *       비트 온셋(Beat Kick) 감지, 노래 분위기(잔잔/고조/여운) 판별 및 내장 신스를 제공합니다.
 */
window.MandalaApp = window.MandalaApp || {};

class AudioAnalyzer {
  constructor() {
    this.audioCtx = null;
    this.analyser = null;
    this.sourceNode = null;
    this.mediaStreamDest = null;
    this.gainNode = null;

    this.audioBuffer = null;
    this.isPlaying = false;
    this.startTime = 0;
    this.pauseOffset = 0;
    this.duration = 0;

    this.fftSize = 2048;
    this.freqData = null;

    this.energyHistory = [];
    this.beatCooldown = 0;
    this.prevOverall = 0;

    this.synthInterval = null;
    this.synthMode = 'none';
  }

  initContext() {
    if (!this.audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      this.audioCtx = new AudioContextClass();

      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = this.fftSize;
      this.analyser.smoothingTimeConstant = 0.82;

      this.gainNode = this.audioCtx.createGain();
      this.gainNode.gain.value = 0.85;

      this.mediaStreamDest = this.audioCtx.createMediaStreamDestination();

      this.gainNode.connect(this.analyser);
      this.analyser.connect(this.audioCtx.destination);
      this.analyser.connect(this.mediaStreamDest);

      this.freqData = new Uint8Array(this.analyser.frequencyBinCount);
    }
    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }
  }

  async loadAudioFile(file) {
    this.stop();
    this.synthMode = 'none';
    this.initContext();

    const arrayBuffer = await file.arrayBuffer();
    this.audioBuffer = await this.audioCtx.decodeAudioData(arrayBuffer);
    this.duration = this.audioBuffer.duration;
    this.pauseOffset = 0;
    return this.duration;
  }

  loadSynthPreset(presetName) {
    this.stop();
    this.audioBuffer = null;
    this.synthMode = presetName;
    if (presetName === 'none') {
      this.duration = 0;
      return 0;
    }
    this.initContext();
    this.duration = 30;
    this.pauseOffset = 0;
    return this.duration;
  }

  play() {
    if (this.isPlaying) return;
    this.initContext();

    if (this.audioBuffer) {
      this.sourceNode = this.audioCtx.createBufferSource();
      this.sourceNode.buffer = this.audioBuffer;
      this.sourceNode.connect(this.gainNode);

      this.startTime = this.audioCtx.currentTime - this.pauseOffset;
      this.sourceNode.start(0, this.pauseOffset);
      this.isPlaying = true;

      this.sourceNode.onended = () => {
        if (this.isPlaying && this.getCurrentTime() >= this.duration - 0.05) {
          this.stop();
          if (typeof this.onEndedCallback === 'function') this.onEndedCallback();
        }
      };
    } else if (this.synthMode !== 'none') {
      this.startTime = this.audioCtx.currentTime - this.pauseOffset;
      this.isPlaying = true;
      this._startSynthLoop();
    }
  }

  pause() {
    if (!this.isPlaying) return;
    this.pauseOffset = this.getCurrentTime();
    this._cleanupSource();
    this.isPlaying = false;
  }

  stop() {
    this._cleanupSource();
    this.isPlaying = false;
    this.pauseOffset = 0;
  }

  seek(seconds) {
    const wasPlaying = this.isPlaying;
    if (wasPlaying) {
      this._cleanupSource();
      this.isPlaying = false;
    }
    this.pauseOffset = Math.max(0, Math.min(seconds, this.duration));
    if (wasPlaying) this.play();
  }

  _cleanupSource() {
    if (this.sourceNode) {
      try {
        this.sourceNode.onended = null;
        this.sourceNode.stop();
        this.sourceNode.disconnect();
      } catch (e) {}
      this.sourceNode = null;
    }
    if (this.synthInterval) {
      clearInterval(this.synthInterval);
      this.synthInterval = null;
    }
  }

  getCurrentTime() {
    if (!this.isPlaying || !this.audioCtx) return this.pauseOffset;
    const elapsed = this.audioCtx.currentTime - this.startTime;
    if (this.synthMode !== 'none' && elapsed >= this.duration) {
      this.stop();
      if (typeof this.onEndedCallback === 'function') this.onEndedCallback();
      return 0;
    }
    return Math.min(elapsed, this.duration);
  }

  getMetrics(syncConfig = {}) {
    if (!this.analyser || !this.isPlaying) {
      return {
        bass: 0, mid: 0, treble: 0, overall: 0, delta: 0,
        isBeat: false, beatStrength: 0, moodVibe: 'calm'
      };
    }

    this.analyser.getByteFrequencyData(this.freqData);

    const sampleRate = this.audioCtx.sampleRate;
    const binHz = sampleRate / this.fftSize;

    const bassEnd = Math.floor(250 / binHz);
    const midEnd = Math.floor(2500 / binHz);
    const trebleEnd = Math.floor(12000 / binHz);

    let bassSum = 0, midSum = 0, trebleSum = 0;
    for (let i = 1; i <= bassEnd; i++) bassSum += this.freqData[i];
    for (let i = bassEnd + 1; i <= midEnd; i++) midSum += this.freqData[i];
    for (let i = midEnd + 1; i <= trebleEnd; i++) trebleSum += this.freqData[i];

    const rawBass = bassSum / (bassEnd * 255);
    const rawMid = midSum / ((midEnd - bassEnd) * 255);
    const rawTreble = trebleSum / ((trebleEnd - midEnd) * 255);

    const bassThresh = syncConfig.bassThreshold ?? 0.2;
    const bass = rawBass > bassThresh ? (rawBass - bassThresh) / (1 - bassThresh) : 0;
    const mid = rawMid;
    const treble = rawTreble;
    const overall = bass * 0.45 + mid * 0.35 + treble * 0.2;
    const delta = overall - this.prevOverall;
    this.prevOverall = overall;

    const instantBass = rawBass * rawBass;
    this.energyHistory.push(instantBass);
    if (this.energyHistory.length > 42) this.energyHistory.shift();

    const avgEnergy = this.energyHistory.reduce((a, b) => a + b, 0) / this.energyHistory.length;
    let isBeat = false;
    let beatStrength = 0;

    if (this.beatCooldown > 0) {
      this.beatCooldown--;
    } else if (instantBass > avgEnergy * 1.42 && rawBass > 0.3) {
      isBeat = true;
      beatStrength = Math.min(1.6, (instantBass - avgEnergy) * 3.8);
      this.beatCooldown = 8;
    }

    // 노래 분위기 분류 (고조 / 감쇠·여운 / 안정)
    let moodVibe = 'calm';
    if (overall > 0.42 || delta > 0.04) {
      moodVibe = 'energetic';
    } else if (delta < -0.025 || (overall < 0.22 && mid > bass)) {
      moodVibe = 'fading';
    }

    return { bass, mid, treble, overall, delta, isBeat, beatStrength, moodVibe };
  }

  getAudioStream() {
    this.initContext();
    return this.mediaStreamDest.stream;
  }

  _startSynthLoop() {
    let step = 0;
    const scales = {
      piano: [261.63, 329.63, 392.00, 493.88, 523.25, 493.88, 392.00, 329.63],
      beat: [65.41, 65.41, 130.81, 65.41, 98.00, 65.41, 146.83, 196.00],
      gayageum: [293.66, 329.63, 440.00, 523.25, 587.33, 440.00, 329.63, 293.66]
    };

    const triggerNote = () => {
      if (!this.isPlaying || !this.audioCtx) return;
      const now = this.audioCtx.currentTime;
      const notes = scales[this.synthMode] || scales.piano;
      const freq = notes[step % notes.length];

      const osc = this.audioCtx.createOscillator();
      const env = this.audioCtx.createGain();

      if (this.synthMode === 'beat') {
        osc.type = step % 2 === 0 ? 'sine' : 'triangle';
        if (step % 2 === 0) {
          osc.frequency.setValueAtTime(145, now);
          osc.frequency.exponentialRampToValueAtTime(42, now + 0.18);
        } else {
          osc.frequency.setValueAtTime(freq * 2, now);
        }
        env.gain.setValueAtTime(0.65, now);
        env.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      } else if (this.synthMode === 'gayageum') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.linearRampToValueAtTime(freq * 1.03, now + 0.15);
        osc.frequency.linearRampToValueAtTime(freq, now + 0.35);

        const filter = this.audioCtx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1150, now);

        osc.connect(filter);
        filter.connect(env);
        env.gain.setValueAtTime(0.4, now);
        env.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
        env.connect(this.gainNode);
        osc.start(now);
        osc.stop(now + 0.58);
        step++;
        return;
      } else {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        env.gain.setValueAtTime(0.35, now);
        env.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
      }

      osc.connect(env);
      env.connect(this.gainNode);
      osc.start(now);
      osc.stop(now + 0.68);
      step++;
    };

    triggerNote();
    this.synthInterval = setInterval(triggerNote, 380);
  }
}

window.MandalaApp.AudioAnalyzer = AudioAnalyzer;
