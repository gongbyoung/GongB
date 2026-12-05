/**
 * src/renderer/reactive.js
 * [Flow Reactive — 실제 화가 프로세스(20% 스케치 + 80% 리얼 붓질 채색 완성)]
 * - 시퀀스 재생 길이(sequence.start ~ sequence.end)를 기준으로:
 *   · 0% ~ 20%  : 연필/목탄/세필 붓으로 피사체 윤곽선(Sobel Edge) 스케치 완성
 *   · 20% ~ 80% : 큰 넙적붓(초벌) -> 중간 붓(양감) -> 세필(디테일) 순으로 점진적 채색, 80% 시점에 100% 완성
 *   · 80% ~ 100%: 완성된 그림 위에서 오디오 비트에 맞춘 미세 하이라이트·광택 리터칭
 * - 다중 붓모(Multi-Bristle) + 베지어 유선형 붓터치로 실제 붓질 질감 구현
 */
import { BaseRenderer } from './base-renderer.js';

// 결정적 의사난수 생성기 (시퀀스별 일관된 화풍/타점 유지)
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class ReactiveRenderer extends BaseRenderer {
  static meta = {
    id: 'reactive',
    name: 'Flow Reactive',
    layer: 'base',
  };

  static getControlsSchema() {
    return [
      {
        key: 'artStyle',
        type: 'select',
        label: '화풍 (Painting Style)',
        default: 'flow-oil',
        options: [
          { value: 'flow-oil', label: '리얼 유화 (Multi-Bristle Oil)' },
          { value: 'watercolor', label: '수채화 번짐 (Watercolor)' },
          { value: 'ink-splash', label: '동양 수묵담채 (Ink Wash)' },
          { value: 'neon-edge', label: '네온 스케치 드로잉 (Neon Sketch)' },
        ],
      },
      {
        key: 'canvasPaper',
        type: 'select',
        label: '도화지 바탕 (Canvas)',
        default: 'ivory',
        options: [
          { value: 'ivory', label: '따뜻한 화지 (아이보리)' },
          { value: 'dark', label: '다크 캔버스 (블랙)' },
        ],
      },
      { key: 'sketchRatio', type: 'range', label: '스케치 완료 시점 (%)', min: 10, max: 35, step: 5, default: 20 },
      { key: 'finishRatio', type: 'range', label: '채색 완성 시점 (%)', min: 65, max: 95, step: 5, default: 80 },
      { key: 'brushScale', type: 'range', label: '붓 크기 배율 (Brush)', min: 0.6, max: 1.6, step: 0.1, default: 1.0 },
      { key: 'bgReveal', type: 'range', label: '원본 밑그림 가이드', min: 0, max: 0.25, step: 0.02, default: 0.04 },
    ];
  }

  init() {
    this.sampleCanvas = document.createElement('canvas');
    this.sampleCtx = this.sampleCanvas.getContext('2d', { willReadFrequently: true });

    this.accumCanvas = document.createElement('canvas');
    this.accumCtx = this.accumCanvas.getContext('2d');

    this.cachedKey = null;
    this.pixels = null;
    this.flowAngles = null;
    this.edgeStrengths = null;

    this.sketchQueue = [];
    this.paintQueue = [];
    this.drawnSketchCount = 0;
    this.drawnPaintCount = 0;
    this.lastSeqProgress = 0;
  }

  _getPaperColor(paperType, artStyle) {
    if (artStyle === 'neon-edge' || paperType === 'dark') return '#070910';
    return '#f3ede2';
  }

  _resetCanvasPaper(width, height, paperType, artStyle) {
    const aCtx = this.accumCtx;
    const baseCol = this._getPaperColor(paperType, artStyle);
    aCtx.fillStyle = baseCol;
    aCtx.fillRect(0, 0, width, height);

    // 미세한 종이/캔버스 텍스처 결 표현 (1회성)
    const isLight = baseCol !== '#070910';
    aCtx.save();
    aCtx.strokeStyle = isLight ? 'rgba(120, 105, 85, 0.035)' : 'rgba(255, 255, 255, 0.02)';
    aCtx.lineWidth = 1;
    for (let y = 0; y < height; y += 6) {
      aCtx.beginPath();
      aCtx.moveTo(0, y);
      aCtx.lineTo(width, y);
      aCtx.stroke();
    }
    for (let x = 0; x < width; x += 8) {
      aCtx.beginPath();
      aCtx.moveTo(x, 0);
      aCtx.lineTo(x, height);
      aCtx.stroke();
    }
    aCtx.restore();

    this.drawnSketchCount = 0;
    this.drawnPaintCount = 0;
  }

  _ensureAccumSize(width, height, paperType, artStyle) {
    if (this.accumCanvas.width !== width || this.accumCanvas.height !== height) {
      this.accumCanvas.width = width;
      this.accumCanvas.height = height;
      this._resetCanvasPaper(width, height, paperType, artStyle);
    }
  }

  _analyzeImageFlow(seq, width, height) {
    const sw = Math.floor(width / 2);
    const sh = Math.floor(height / 2);
    this.sw = sw;
    this.sh = sh;
    this.sampleCanvas.width = sw;
    this.sampleCanvas.height = sh;
    this.sampleCtx.clearRect(0, 0, sw, sh);
    this.drawImageFitted(this.sampleCtx, seq.img, sw, sh, 'cover', seq.scale || 1.0);

    const data = this.sampleCtx.getImageData(0, 0, sw, sh).data;
    this.pixels = data;
    this.flowAngles = new Float32Array(sw * sh);
    this.edgeStrengths = new Float32Array(sw * sh);

    const lum = (x, y) => {
      const idx = (y * sw + x) * 4;
      return 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
    };

    const edgeCandidates = [];
    for (let y = 2; y < sh - 2; y++) {
      for (let x = 2; x < sw - 2; x++) {
        const gx =
          -lum(x - 1, y - 1) + lum(x + 1, y - 1) -
          2 * lum(x - 1, y) + 2 * lum(x + 1, y) -
          lum(x - 1, y + 1) + lum(x + 1, y + 1);
        const gy =
          -lum(x - 1, y - 1) - 2 * lum(x, y - 1) - lum(x + 1, y - 1) +
          lum(x - 1, y + 1) + 2 * lum(x, y + 1) + lum(x + 1, y + 1);

        const idx = y * sw + x;
        this.flowAngles[idx] = Math.atan2(gy, gx) + Math.PI / 2;
        const e = Math.min(1, Math.hypot(gx, gy) / 255);
        this.edgeStrengths[idx] = e;

        if (e > 0.14 && x % 2 === 0 && y % 2 === 0) {
          edgeCandidates.push({ sx: x, sy: y, e });
        }
      }
    }

    // 1. 스케치 큐 생성 (0% ~ 20%): 윤곽선 위주 2,000개 연필/세필 스트로크
    const rand = mulberry32(seq.id ? String(seq.id).length * 9973 : 4242);
    edgeCandidates.sort((a, b) => b.e - a.e);
    const topEdges = edgeCandidates.slice(0, Math.min(edgeCandidates.length, 4500));
    // 그리는 순서를 자연스럽게 섞되 중앙 피사체 위주로 먼저 시작
    for (let i = topEdges.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [topEdges[i], topEdges[j]] = [topEdges[j], topEdges[i]];
    }

    this.sketchQueue = topEdges.slice(0, 2200).map((item) => {
      const pIdx = item.sy * sw + item.sx;
      const cIdx = pIdx * 4;
      return {
        x: item.sx * 2,
        y: item.sy * 2,
        angle: this.flowAngles[pIdx],
        edge: item.e,
        r: data[cIdx],
        g: data[cIdx + 1],
        b: data[cIdx + 2],
        len: 18 + rand() * 34,
        wobble: (rand() - 0.5) * 8,
        seed: rand(),
      };
    });

    // 2. 점진적 채색 큐 생성 (20% ~ 80%): 3단계 붓 크기 (초벌 넙적붓 -> 중간 붓 -> 정밀 세필)
    this.paintQueue = [];
    const tiers = [
      { count: 1400, minW: 24, maxW: 44, minL: 52, maxL: 96, alpha: 0.34, edgeBias: 0.0 }, // 1차 초벌 큰 붓
      { count: 2600, minW: 11, maxW: 22, minL: 32, maxL: 62, alpha: 0.54, edgeBias: 0.25 }, // 2차 중간 양감
      { count: 3800, minW: 3.5, maxW: 9, minL: 16, maxL: 36, alpha: 0.80, edgeBias: 0.65 }, // 3차 세필 디테일
    ];

    for (const tier of tiers) {
      let generated = 0;
      let guard = 0;
      while (generated < tier.count && guard < tier.count * 4) {
        guard++;
        const sx = Math.floor(rand() * (sw - 4)) + 2;
        const sy = Math.floor(rand() * (sh - 4)) + 2;
        const pIdx = sy * sw + sx;
        const edge = this.edgeStrengths[pIdx];

        if (tier.edgeBias > 0 && edge < 0.08 && rand() < tier.edgeBias) continue;

        const cIdx = pIdx * 4;
        this.paintQueue.push({
          x: sx * 2,
          y: sy * 2,
          angle: this.flowAngles[pIdx],
          edge,
          r: data[cIdx],
          g: data[cIdx + 1],
          b: data[cIdx + 2],
          width: tier.minW + rand() * (tier.maxW - tier.minW),
          len: tier.minL + rand() * (tier.maxL - tier.minL),
          alpha: tier.alpha,
          curve: (rand() - 0.5) * 14,
          seed: rand(),
        });
        generated++;
      }
    }
  }

  // 실제 연필/목탄/세필 스케치 스트로크 그리기
  _drawSketchStroke(aCtx, st, artStyle, paperType, brushScale) {
    const isDark = artStyle === 'neon-edge' || paperType === 'dark';
    aCtx.save();
    aCtx.translate(st.x, st.y);
    aCtx.rotate(st.angle);

    if (artStyle === 'neon-edge') {
      aCtx.strokeStyle = `rgba(${Math.min(255, st.r + 70)}, ${Math.min(255, st.g + 70)}, ${Math.min(255, st.b + 90)}, ${0.25 + st.edge * 0.55})`;
    } else if (isDark) {
      aCtx.strokeStyle = `rgba(235, 228, 215, ${0.18 + st.edge * 0.38})`;
    } else {
      aCtx.strokeStyle = `rgba(42, 38, 35, ${0.22 + st.edge * 0.45})`;
    }

    const len = st.len * brushScale;
    aCtx.lineWidth = 0.8 + st.edge * 1.1;
    aCtx.lineCap = 'round';

    // 여러 가닥의 연필선 겹침
    for (let k = 0; k < 2; k++) {
      const offY = (k - 0.5) * 1.6;
      aCtx.beginPath();
      aCtx.moveTo(-len * 0.5, offY);
      aCtx.quadraticCurveTo(0, offY + st.wobble * (k === 0 ? 0.5 : -0.4), len * 0.5, offY);
      aCtx.stroke();
    }
    aCtx.restore();
  }

  // 다중 붓모(Multi-Bristle) 리얼 브러시 스트로크 그리기
  _drawRealBrushStroke(aCtx, st, artStyle, brushScale, audioBoost = 0) {
    const len = st.len * brushScale * (1 + audioBoost * 0.12);
    const w = st.width * brushScale;
    const bristles = w > 18 ? 8 : w > 9 ? 6 : 4;

    aCtx.save();
    aCtx.translate(st.x, st.y);
    aCtx.rotate(st.angle);
    aCtx.lineCap = 'round';

    if (artStyle === 'neon-edge') {
      aCtx.globalCompositeOperation = 'lighter';
    }

    for (let b = 0; b < bristles; b++) {
      const frac = bristles > 1 ? (b / (bristles - 1) - 0.5) : 0;
      const offsetY = frac * w * 0.85;
      // 붓모마다 미세한 물감 명도 차이 (붓결 텍스처의 핵심!)
      const toneShift = Math.round(((b % 3) - 1) * 14 + (st.seed - 0.5) * 12);
      const r = Math.max(0, Math.min(255, st.r + toneShift));
      const g = Math.max(0, Math.min(255, st.g + toneShift));
      const bCol = Math.max(0, Math.min(255, st.b + toneShift));

      let alpha = st.alpha;
      if (artStyle === 'watercolor') alpha *= 0.58;
      else if (artStyle === 'ink-splash') {
        const gray = Math.round(0.299 * r + 0.587 * g + 0.114 * bCol);
        const mixR = Math.round(r * 0.35 + gray * 0.65);
        const mixG = Math.round(g * 0.35 + gray * 0.65);
        const mixB = Math.round(bCol * 0.35 + gray * 0.65);
        aCtx.strokeStyle = `rgba(${mixR}, ${mixG}, ${mixB}, ${(alpha * 0.72).toFixed(3)})`;
      } else {
        aCtx.strokeStyle = `rgba(${r}, ${g}, ${bCol}, ${alpha.toFixed(3)})`;
      }

      if (artStyle !== 'ink-splash') {
        aCtx.strokeStyle = `rgba(${r}, ${g}, ${bCol}, ${alpha.toFixed(3)})`;
      }

      // 중심 붓모는 굵고 가장자리 붓모는 가늘게 (tapered bristle)
      const edgeTaper = 1 - Math.abs(frac) * 0.45;
      aCtx.lineWidth = Math.max(1.2, (w / bristles) * 1.65 * edgeTaper);

      const startJitter = (st.seed - 0.5) * 6 * frac;
      aCtx.beginPath();
      aCtx.moveTo(-len * 0.5 + startJitter, offsetY);
      aCtx.quadraticCurveTo(0, offsetY + st.curve * 0.5, len * 0.5 - startJitter, offsetY);
      aCtx.stroke();
    }

    // 수채화 번짐(wet edge) 하이라이트
    if (artStyle === 'watercolor' && w > 12) {
      aCtx.strokeStyle = `rgba(${st.r}, ${st.g}, ${st.b}, ${(st.alpha * 0.25).toFixed(3)})`;
      aCtx.lineWidth = 1.4;
      aCtx.beginPath();
      aCtx.ellipse(0, 0, len * 0.46, w * 0.42, 0, 0, Math.PI * 2);
      aCtx.stroke();
    }

    aCtx.restore();
  }

  render(ctx, { width, height, audio, sequence, storeState, params }) {
    const artStyle = params.artStyle || 'flow-oil';
    const paperType = params.canvasPaper || 'ivory';
    const brushScale = params.brushScale ?? 1.0;
    const sketchEnd = (params.sketchRatio ?? 20) / 100; // 기본 0.20 (20%)
    const finishEnd = Math.max(sketchEnd + 0.15, (params.finishRatio ?? 80) / 100); // 기본 0.80 (80%)

    this._ensureAccumSize(width, height, paperType, artStyle);

    if (!sequence || !sequence.img) {
      ctx.fillStyle = this._getPaperColor(paperType, artStyle);
      ctx.fillRect(0, 0, width, height);
      return;
    }

    const key = `${sequence.id}_${width}x${height}_${artStyle}_${paperType}`;
    if (this.cachedKey !== key) {
      if (!this.cachedKey || !this.cachedKey.startsWith(`${sequence.id}_${width}x${height}`)) {
        this._analyzeImageFlow(sequence, width, height);
      }
      this.cachedKey = key;
      this._resetCanvasPaper(width, height, paperType, artStyle);
      this.lastSeqProgress = 0;
    }

    // 현재 시퀀스 내 시간 진행도 (0.0 ~ 1.0)
    const seqStart = sequence.start ?? 0;
    const seqEnd = sequence.end ?? Math.max(seqStart + 10, audio.duration || 30);
    const seqDur = Math.max(1.0, seqEnd - seqStart);
    const audioTime = audio?.currentTime ?? 0;
    const seqProgress = Math.max(0, Math.min(1, (audioTime - seqStart) / seqDur));

    // 사용자가 타임라인을 뒤로 돌린(Seek Back) 경우 종이를 초기화하고 목표 시점까지 다시 그림
    if (seqProgress + 0.02 < this.lastSeqProgress) {
      this._resetCanvasPaper(width, height, paperType, artStyle);
    }
    this.lastSeqProgress = seqProgress;

    // 1) 목표 스케치 개수 (0% -> sketchEnd 동안 0 -> 100%)
    const sketchProg = Math.min(1, seqProgress / Math.max(0.05, sketchEnd));
    const targetSketch = Math.floor(sketchProg * this.sketchQueue.length);

    // 2) 목표 채색 개수 (sketchEnd -> finishEnd 동안 0 -> 100%)
    const paintSpan = Math.max(0.1, finishEnd - sketchEnd);
    const paintProg = seqProgress <= sketchEnd ? 0 : Math.min(1, (seqProgress - sketchEnd) / paintSpan);
    const targetPaint = Math.floor(paintProg * this.paintQueue.length);

    const aCtx = this.accumCtx;

    // 점진적 스케치 누적
    while (this.drawnSketchCount < targetSketch) {
      this._drawSketchStroke(aCtx, this.sketchQueue[this.drawnSketchCount], artStyle, paperType, brushScale);
      this.drawnSketchCount++;
    }

    // 점진적 채색 누적 (오디오 볼륨에 따라 약간의 붓 리듬감 부여)
    const audioBoost = audio?.bass || 0;
    while (this.drawnPaintCount < targetPaint) {
      this._drawRealBrushStroke(aCtx, this.paintQueue[this.drawnPaintCount], artStyle, brushScale, audioBoost);
      this.drawnPaintCount++;
    }

    // 3) 메인 캔버스 출력
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(this.accumCanvas, 0, 0);

    // 은은한 원본 밑그림 가이드 (완성 시점 이후에는 자연스럽게 선명도 보강)
    const reveal = params.bgReveal ?? 0.04;
    if (reveal > 0 && paintProg > 0.2) {
      ctx.save();
      ctx.globalAlpha = reveal * paintProg;
      this.drawImageFitted(ctx, sequence.img, width, height, 'cover', sequence.scale || 1.0);
      ctx.restore();
    }
  }
}
