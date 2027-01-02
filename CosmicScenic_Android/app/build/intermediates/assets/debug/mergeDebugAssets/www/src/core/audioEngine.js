export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.analyser = null;
    this.data = null;
    this.audio = null;
    this.smooth = { bass: 0, mid: 0, treble: 0 };
  }

  init() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 512;
      this.analyser.smoothingTimeConstant = 0.82;
      this.data = new Uint8Array(this.analyser.frequencyBinCount);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  loadFile(file) {
    this.init();
    if (!this.audio) {
      this.audio = new Audio();
      this.audio.crossOrigin = 'anonymous';
      const src = this.ctx.createMediaElementSource(this.audio);
      src.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
    }
    this.audio.src = URL.createObjectURL(file);
    this.audio.play();
  }

  togglePlay() {
    if (!this.audio) return;
    this.init();
    if (this.audio.paused) this.audio.play();
    else this.audio.pause();
  }

  sample(sensitivity = 1.3) {
    if (!this.analyser || !this.data) return this.smooth;
    this.analyser.getByteFrequencyData(this.data);
    const avg = (a, b) => {
      let s = 0;
      for (let i = a; i < b; i++) s += this.data[i];
      return (s / ((b - a) * 255)) * sensitivity;
    };
    const b = avg(0, 12);
    const m = avg(12, 64);
    const t = avg(64, 160);
    this.smooth.bass += (b - this.smooth.bass) * 0.25;
    this.smooth.mid += (m - this.smooth.mid) * 0.22;
    this.smooth.treble += (t - this.smooth.treble) * 0.22;
    return this.smooth;
  }
}
