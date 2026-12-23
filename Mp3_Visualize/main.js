import { AudioEngine } from './src/core/audioEngine.js';
import { SeaVoyageRenderer } from './src/renderer/seaVoyageRenderer.js';
import { VoyageRecorder } from './src/tools/voyageRecorder.js';

const stage = document.getElementById('stage-wrap') || document.body;
const canvas = document.getElementById('c');
const audio = new AudioEngine();
const voyage = new SeaVoyageRenderer(canvas);
const recorder = new VoyageRecorder(canvas, (w, h) => voyage.resize(w, h));

recorder.applyRatio(stage);
window.addEventListener('resize', () => recorder.applyRatio(stage));

document.getElementById('audio-file')?.addEventListener('change', (e) => {
  if (e.target.files?.[0]) audio.loadFile(e.target.files[0]);
});
document.getElementById('btn-play')?.addEventListener('click', () => audio.togglePlay());
document.getElementById('btn-ratio')?.addEventListener('click', (e) => {
  e.target.textContent = `비율: ${recorder.cycleRatio(stage)}`;
});
document.getElementById('time-slider')?.addEventListener('input', (e) => {
  voyage.setTimeOfDay(parseFloat(e.target.value));
});
document.getElementById('btn-rec')?.addEventListener('click', (e) => {
  const recording = recorder.toggleRecord(30);
  e.target.textContent = recording ? '■ 녹화 중지' : '● 녹화';
});

let prev = performance.now();
function loop(now) {
  const dt = Math.min((now - prev) / 1000, 0.05);
  prev = now;
  const sens = parseFloat(document.getElementById('sens')?.value || '1.3');
  voyage.render(dt, audio.sample(sens));
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
