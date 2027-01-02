export class VoyageRecorder {
  constructor(canvas, onResize) {
    this.canvas = canvas;
    this.onResize = onResize;
    this.ratio = '16:9';
    this.recorder = null;
    this.chunks = [];
  }

  cycleRatio(container) {
    const order = ['16:9', '9:16', 'FULL'];
    this.ratio = order[(order.indexOf(this.ratio) + 1) % order.length];
    this.applyRatio(container);
    return this.ratio;
  }

  applyRatio(container) {
    const w = container.clientWidth;
    const h = container.clientHeight;
    let cw = w, ch = h;
    if (this.ratio === '16:9') {
      if (w / h > 16 / 9) { ch = h; cw = h * (16 / 9); }
      else { cw = w; ch = w * (9 / 16); }
    } else if (this.ratio === '9:16') {
      if (w / h > 9 / 16) { ch = h; cw = h * (9 / 16); }
      else { cw = w; ch = w * (16 / 9); }
    }
    this.canvas.style.width = `${cw}px`;
    this.canvas.style.height = `${ch}px`;
    this.onResize(cw, ch);
  }

  toggleRecord(fps = 30) {
    if (this.recorder && this.recorder.state === 'recording') {
      this.recorder.stop();
      return false;
    }
    const stream = this.canvas.captureStream(fps);
    this.recorder = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp9' });
    this.chunks = [];
    this.recorder.ondataavailable = (e) => { if (e.data.size > 0) this.chunks.push(e.data); };
    this.recorder.onstop = () => {
      const blob = new Blob(this.chunks, { type: 'video/webm' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `sea_voyage_${Date.now()}.webm`;
      a.click();
    };
    this.recorder.start();
    return true;
  }
}
