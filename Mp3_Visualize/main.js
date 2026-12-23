import { AudioEngine } from './src/core/audioEngine.js';
import { SeaVoyageRenderer } from './src/renderer/seaVoyageRenderer.js';
import { VoyageRecorder } from './src/tools/voyageRecorder.js';

export const DEFAULTS = {
  timeOfDay: 0.20,
  sensitivity: 0.65,     // 기존 1.3 기준 50% 상한(1.25) 안쪽 기본값
  waveScale: 0.30,
  rippleScale: 1.5,
  glitterScale: 1.35,
  buoyancy: 0.0,
  heelAngle: 0.0,
  skyBlend: 0.35,
  starCount: 0.85,
  cloudAmount: 0.65,
  cloudShape: 0,
  bodyElevation: 0.24
};

const stage = document.getElementById('stage-wrap') || document.body;
const canvas = document.getElementById('c');
const audio = new AudioEngine();
const voyage = new SeaVoyageRenderer(canvas, DEFAULTS);
const recorder = new VoyageRecorder(canvas, (w, h) => voyage.resize(w, h));

recorder.applyRatio(stage);
window.addEventListener('resize', () => recorder.applyRatio(stage));

const mapIds = {
  'time-slider': 'timeOfDay',
  'sens': 'sensitivity',
  'wave-scale': 'waveScale',
  'ripple-scale': 'rippleScale',
  'glitter-scale': 'glitterScale',
  'buoyancy': 'buoyancy',
  'heel-angle': 'heelAngle',
  'sky-blend': 'skyBlend',
  'star-count': 'starCount',
  'cloud-amount': 'cloudAmount',
  'cloud-shape': 'cloudShape',
  'body-elevation': 'bodyElevation'
};

function applyValuesToUI(vals) {
  for (const [id, key] of Object.entries(mapIds)) {
    const input = document.getElementById(id);
    if (!input) continue;
    input.value = vals[key];
    const badge = document.querySelector(`.val[data-for="${id}"]`);
    if (badge) badge.textContent = Number(vals[key]).toFixed(2);
  }
}

function readValuesFromUI() {
  const next = {};
  for (const [id, key] of Object.entries(mapIds)) {
    const input = document.getElementById(id);
    next[key] = input ? parseFloat(input.value) : DEFAULTS[key];
  }
  next.sensitivity = Math.min(1.25, next.sensitivity);
  return next;
}

function syncFromUI() {
  const vals = readValuesFromUI();
  for (const [id, key] of Object.entries(mapIds)) {
    const badge = document.querySelector(`.val[data-for="${id}"]`);
    if (badge) badge.textContent = Number(vals[key]).toFixed(2);
  }
  voyage.updateParams(vals);
}

applyValuesToUI(DEFAULTS);
syncFromUI();

for (const id of Object.keys(mapIds)) {
  const el = document.getElementById(id);
  el?.addEventListener('input', syncFromUI);
  if (el?.tagName === 'SELECT') el.addEventListener('change', syncFromUI);
}

document.getElementById('btn-reset')?.addEventListener('click', () => {
  applyValuesToUI(DEFAULTS);
  syncFromUI();
});

document.getElementById('audio-file')?.addEventListener('change', (e) => {
  if (e.target.files?.[0]) audio.loadFile(e.target.files[0]);
});
document.getElementById('btn-play')?.addEventListener('click', () => audio.togglePlay());
document.getElementById('btn-ratio')?.addEventListener('click', (e) => {
  e.target.textContent = recorder.cycleRatio(stage);
});
document.getElementById('btn-rec')?.addEventListener('click', (e) => {
  const recording = recorder.toggleRecord(30);
  e.target.textContent = recording ? '■ 중지' : '● 녹화';
});

let prev = performance.now();
function loop(now) {
  const dt = Math.min((now - prev) / 1000, 0.05);
  prev = now;
  const sens = Math.min(1.25, parseFloat(document.getElementById('sens')?.value ?? DEFAULTS.sensitivity));
  voyage.render(dt, audio.sample(sens));
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

window.__voyageDebug = () => ({
  params: { ...voyage.params },
  uniforms: {
    dayMix: voyage.seaMat?.uniforms?.uDayMix?.value,
    waveScale: voyage.seaMat?.uniforms?.uWaveScale?.value,
    rippleScale: voyage.seaMat?.uniforms?.uRippleScale?.value,
    glitterScale: voyage.seaMat?.uniforms?.uGlitterScale?.value,
    skyBlend: voyage.skyMat?.uniforms?.uSkyBlend?.value,
    starCount: voyage.skyMat?.uniforms?.uStarCount?.value,
    cloudAmount: voyage.skyMat?.uniforms?.uCloudAmount?.value,
    cloudShape: voyage.skyMat?.uniforms?.uCloudShape?.value,
    bodyElevation: voyage.skyMat?.uniforms?.uBodyElevation?.value
  },
  ship: {
    y: Number(voyage.shipPivot?.position?.y?.toFixed(3)),
    heelZ: Number(voyage.shipPivot?.rotation?.z?.toFixed(3))
  },
  sprayCount: voyage.sprayCount
});

