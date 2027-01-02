/**
 * src/renderer/organic-flower.js
 * [Organic Flower — 세상의 모든 꽃·꽃봉오리·꽃술을 표현하는 프로시저럴 보태니컬 엔진]
 * - 장미·벚꽃·연꽃·해바라기·백합·코스모스 프리셋 및 커스텀 조합 지원
 * - 꽃잎 층 수(1~6겹), 층당 꽃잎 수(4~24장), 꽃잎 끝 모양(둥근형/뾰족형/노치/물결),
 *   꽃잎 너비, 꽃봉오리 개화도(0.15~1.0), 꽃술 형태 5종(방사형 수술/피보나치 씨앗/연밥 왕관/밀집 점묘/없음) 모두 조절 가능
 */
import { BaseRenderer } from './base-renderer.js';
import { CosmicNebulaRenderer } from './cosmic-nebula.js';

const FLOWER_PRESETS = {
  rose: { layers: 5, count: 8, tip: 'round', widthRatio: 1.15, stamen: 'denseDots' },
  cherry: { layers: 1, count: 5, tip: 'notched', widthRatio: 0.92, stamen: 'filament' },
  lotus: { layers: 4, count: 10, tip: 'pointed', widthRatio: 0.62, stamen: 'lotusPod' },
  sunflower: { layers: 2, count: 22, tip: 'pointed', widthRatio: 0.34, stamen: 'fibonacci' },
  lily: { layers: 2, count: 3, tip: 'pointed', widthRatio: 0.56, stamen: 'filament' },
  cosmos: { layers: 1, count: 8, tip: 'ruffled', widthRatio: 0.72, stamen: 'denseDots' },
};

export class OrganicFlowerRenderer extends BaseRenderer {
  static meta = {
    id: 'organic-flower',
    name: 'Organic Flower',
    layer: 'base',
  };

  static getControlsSchema() {
    return [
      {
        key: 'flowerPreset',
        type: 'select',
        label: '꽃 품종 프리셋 (Preset)',
        default: 'lotus',
        options: [
          { value: 'custom', label: '직접 커스텀 (아래 슬라이더 적용)' },
          { value: 'rose', label: '장미 (Rose — 다층 말림)' },
          { value: 'cherry', label: '벚꽃 (Cherry Blossom)' },
          { value: 'lotus', label: '연꽃 (Lotus + 연밥)' },
          { value: 'sunflower', label: '해바라기 (Sunflower + 황금나선)' },
          { value: 'lily', label: '백합 (Lily + 긴 수술)' },
          { value: 'cosmos', label: '코스모스 (Cosmos)' },
        ],
      },
      { key: 'bloomOpen', type: 'range', label: '꽃봉오리 개화도 (Bloom)', min: 0.15, max: 1.0, step: 0.05, default: 0.85 },
      { key: 'petalLayers', type: 'range', label: '꽃잎 층 수 (커스텀)', min: 1, max: 6, step: 1, default: 4 },
      { key: 'petalCount', type: 'range', label: '층당 꽃잎 수 (커스텀)', min: 4, max: 24, step: 1, default: 10 },
      {
        key: 'petalTip',
        type: 'select',
        label: '꽃잎 끝 모양 (커스텀)',
        default: 'pointed',
        options: [
          { value: 'round', label: '둥근 꽃잎 (장미/모란)' },
          { value: 'pointed', label: '뾰족 꽃잎 (연꽃/백합/해바라기)' },
          { value: 'notched', label: '하트 갈라짐 (벚꽃)' },
          { value: 'ruffled', label: '물결 주름 (코스모스/카네이션)' },
        ],
      },
      { key: 'petalWidth', type: 'range', label: '꽃잎 너비 비율 (커스텀)', min: 0.25, max: 1.4, step: 0.05, default: 0.72 },
      {
        key: 'stamenStyle',
        type: 'select',
        label: '꽃술 형태 (커스텀)',
        default: 'filament',
        options: [
          { value: 'filament', label: '방사형 긴 수술 + 꽃밥' },
          { value: 'fibonacci', label: '피보나치 황금나선 씨앗판' },
          { value: 'lotusPod', label: '연밥 왕관 형태 (Lotus Pod)' },
          { value: 'denseDots', label: '밀집 꽃가루 원반' },
          { value: 'none', label: '꽃술 없음 (봉오리/장미)' },
        ],
      },
      { key: 'petalColor', type: 'color', label: '꽃잎 외곽 색상', default: '#f472b6' },
      { key: 'coreColor', type: 'color', label: '꽃잎 속/꽃술 색상', default: '#fde047' },
      {
        key: 'nebulaBg',
        type: 'select',
        label: '배경 우주 성운 (Cosmic Nebula)',
        default: 'deepBlue',
        options: [
          { value: 'deepBlue', label: '심우주 시안/블루 성운' },
          { value: 'violetDream', label: '바이올렛 성운' },
          { value: 'goldenMist', label: '황금빛 은하 성운' },
          { value: 'off', label: '배경 성운 끄기 (단색)' },
        ],
      },
      { key: 'bgOpacity', type: 'range', label: '배경 이미지 투명도', min: 0.0, max: 0.85, step: 0.05, default: 0.3 },
    ];
  }

  init() {
    this.timeAcc = 0;
    this.smoothBass = 0;
    this.smoothMid = 0;
    this.smoothHigh = 0;
    this.nebulaBgRenderer = new CosmicNebulaRenderer();
    this.nebulaBgRenderer.init();
  }

  _drawSinglePetal(ctx, len, w, tipStyle, innerRgb, outerRgb, sway, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;

    const grad = ctx.createLinearGradient(0, 0, len, 0);
    grad.addColorStop(0, `rgba(${innerRgb}, 0.95)`);
    grad.addColorStop(0.38, `rgba(${outerRgb}, 0.88)`);
    grad.addColorStop(1, `rgba(${outerRgb}, 0.96)`);

    ctx.fillStyle = grad;
    ctx.strokeStyle = `rgba(255, 255, 255, 0.28)`;
    ctx.lineWidth = 1.2;

    const hw = w * 0.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);

    if (tipStyle === 'pointed') {
      ctx.bezierCurveTo(len * 0.35, -hw * 1.15, len * 0.75, -hw * 0.55 + sway * 0.4, len, sway);
      ctx.bezierCurveTo(len * 0.75, hw * 0.55 + sway * 0.4, len * 0.35, hw * 1.15, 0, 0);
    } else if (tipStyle === 'notched') {
      // 벚꽃 특유의 하트 노치 갈라짐
      ctx.bezierCurveTo(len * 0.3, -hw * 0.9, len * 0.85, -hw * 1.05, len, -hw * 0.28 + sway);
      ctx.lineTo(len * 0.86, sway);
      ctx.lineTo(len, hw * 0.28 + sway);
      ctx.bezierCurveTo(len * 0.85, hw * 1.05, len * 0.3, hw * 0.9, 0, 0);
    } else if (tipStyle === 'ruffled') {
      // 물결 주름 끝
      ctx.bezierCurveTo(len * 0.35, -hw * 0.85, len * 0.78, -hw * 0.95, len * 0.96, -hw * 0.45 + sway);
      ctx.quadraticCurveTo(len * 1.03, -hw * 0.22 + sway, len * 0.94, -hw * 0.08 + sway);
      ctx.quadraticCurveTo(len * 1.04, hw * 0.08 + sway, len * 0.94, hw * 0.22 + sway);
      ctx.quadraticCurveTo(len * 1.02, hw * 0.38 + sway, len * 0.96, hw * 0.45 + sway);
      ctx.bezierCurveTo(len * 0.78, hw * 0.95, len * 0.35, hw * 0.85, 0, 0);
    } else {
      // round (둥근 꽃잎)
      ctx.bezierCurveTo(len * 0.35, -hw * 1.25, len * 0.95, -hw * 1.1, len, sway);
      ctx.bezierCurveTo(len * 0.95, hw * 1.1, len * 0.35, hw * 1.25, 0, 0);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 꽃잎 맥(Veins) 디테일
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(len * 0.08, 0);
    ctx.quadraticCurveTo(len * 0.5, sway * 0.35, len * 0.82, sway * 0.75);
    ctx.stroke();

    ctx.restore();
  }

  _drawStamen(ctx, stamenStyle, radius, coreColor, high, now) {
    if (stamenStyle === 'none') return;

    ctx.save();
    if (stamenStyle === 'fibonacci') {
      // 해바라기 황금각(137.508°) 씨앗 나선
      const goldenAngle = Math.PI * (3 - Math.sqrt(5));
      const discR = radius * 0.34;
      ctx.fillStyle = '#271a0c';
      ctx.beginPath();
      ctx.arc(0, 0, discR, 0, Math.PI * 2);
      ctx.fill();

      const seedCount = 140;
      for (let i = 0; i < seedCount; i++) {
        const r = Math.sqrt(i / seedCount) * (discR * 0.92);
        const ang = i * goldenAngle + now * 0.15;
        const sx = Math.cos(ang) * r;
        const sy = Math.sin(ang) * r;
        ctx.fillStyle = i > seedCount * 0.7 ? coreColor : '#92400e';
        ctx.beginPath();
        ctx.arc(sx, sy, 2.2 + (i / seedCount) * 2.2 + high * 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (stamenStyle === 'lotusPod') {
      // 연꽃 연밥 왕관
      const podR = radius * 0.19;
      ctx.fillStyle = '#65a30d';
      ctx.beginPath();
      ctx.arc(0, 0, podR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = coreColor;
      ctx.lineWidth = 2;
      ctx.stroke();

      // 연밥 주변 수술 링
      const ringCount = 28;
      for (let i = 0; i < ringCount; i++) {
        const ang = (i / ringCount) * Math.PI * 2;
        const r1 = podR * 1.05;
        const r2 = podR * (1.55 + high * 0.25);
        ctx.strokeStyle = coreColor;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * r1, Math.sin(ang) * r1);
        ctx.lineTo(Math.cos(ang) * r2, Math.sin(ang) * r2);
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * r2, Math.sin(ang) * r2, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (stamenStyle === 'denseDots') {
      // 밀집 꽃가루 원반
      const dotCount = 55;
      for (let i = 0; i < dotCount; i++) {
        const ang = i * 2.39996;
        const r = Math.sqrt(i / dotCount) * radius * 0.20;
        ctx.fillStyle = coreColor;
        ctx.globalAlpha = 0.65 + (i % 3) * 0.12;
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * r, Math.sin(ang) * r, 2.0 + high * 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // filament: 방사형 긴 수술 + 꽃밥
      const filCount = 16;
      for (let i = 0; i < filCount; i++) {
        const ang = (i / filCount) * Math.PI * 2 + Math.sin(now * 1.2 + i) * 0.04;
        const len = radius * (0.24 + (i % 2) * 0.08 + high * 0.06);
        const cx = Math.cos(ang + 0.15) * len * 0.55;
        const cy = Math.sin(ang + 0.15) * len * 0.55;
        const ex = Math.cos(ang) * len;
        const ey = Math.sin(ang) * len;

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(cx, cy, ex, ey);
        ctx.stroke();

        ctx.shadowColor = coreColor;
        ctx.shadowBlur = 10 + high * 14;
        ctx.fillStyle = coreColor;
        ctx.beginPath();
        ctx.ellipse(ex, ey, 4.5, 2.6, ang + Math.PI * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  render(ctx, { width, height, dt, now, audio, sequence, params }) {
    const bass = audio?.bass || 0;
    const mid = audio?.mid || 0;
    const high = audio?.treble ?? audio?.high ?? 0;

    this.smoothBass += (bass - this.smoothBass) * 0.22;
    this.smoothMid += (mid - this.smoothMid) * 0.22;
    this.smoothHigh += (high - this.smoothHigh) * 0.25;
    this.timeAcc += dt * (0.5 + this.smoothMid * 0.6);

    // 1. 배경: Cosmic Nebula 성운 (또는 단색)
    const nebulaMode = params.nebulaBg || 'deepBlue';
    if (nebulaMode !== 'off' && this.nebulaBgRenderer) {
      this.nebulaBgRenderer.render(ctx, {
        width,
        height,
        dt,
        now,
        audio,
        sequence,
        params: {
          palette: nebulaMode,
          particleCount: 900,
          tiltRatio: 0.48,
          rotSpeed: 0.07,
          syncStrength: 0.9,
          bgOpacity: params.bgOpacity ?? 0.3,
        },
      });
    } else {
      const bg = ctx.createRadialGradient(width * 0.5, height * 0.5, 10, width * 0.5, height * 0.5, Math.max(width, height) * 0.7);
      bg.addColorStop(0, '#0f1022');
      bg.addColorStop(1, '#04050a');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      const seqImg = sequence?.img || sequence?.image;
      if (seqImg && (params.bgOpacity ?? 0.3) > 0.01) {
        ctx.save();
        ctx.globalAlpha = params.bgOpacity ?? 0.3;
        this.drawImageFitted(ctx, seqImg, width, height, 'cover', 1.02 + this.smoothBass * 0.02);
        ctx.restore();
      }
    }

    // 2. 프리셋 vs 커스텀 파라미터 해석
    const presetKey = params.flowerPreset || 'lotus';
    const preset = FLOWER_PRESETS[presetKey];
    const layers = preset ? preset.layers : (params.petalLayers ?? 4);
    const count = preset ? preset.count : (params.petalCount ?? 10);
    const tipStyle = preset ? preset.tip : (params.petalTip || 'pointed');
    const widthRatio = preset ? preset.widthRatio : (params.petalWidth ?? 0.72);
    const stamenStyle = preset ? preset.stamen : (params.stamenStyle || 'filament');

    const baseOpen = params.bloomOpen ?? 0.85;
    const openScale = Math.min(1.15, baseOpen + this.smoothBass * 0.16);
    const maxRadius = Math.min(width, height) * 0.38 * openScale;

    const outerRgb = this._hexToRgb(params.petalColor || '#f472b6');
    const innerRgb = this._hexToRgb(params.coreColor || '#fde047');

    const cx = width * 0.5;
    const cy = height * 0.5;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.sin(this.timeAcc * 0.25) * 0.08);

    // 외곽 글로우 오라
    const aura = ctx.createRadialGradient(0, 0, 10, 0, 0, maxRadius * 1.2);
    aura.addColorStop(0, `rgba(${outerRgb}, ${0.18 + this.smoothBass * 0.2})`);
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, maxRadius * 1.2, 0, Math.PI * 2);
    ctx.fill();

    // 3. 바깥층 -> 안쪽층 순으로 겹쳐 그리기 (입체 원근감)
    for (let l = layers - 1; l >= 0; l--) {
      const layerRatio = layers > 1 ? l / (layers - 1) : 1;
      // 봉오리(openScale 낮음)일수록 안쪽 층이 더 오므라듦
      const len = maxRadius * (0.42 + layerRatio * 0.58);
      const w = len * widthRatio * (0.75 + openScale * 0.25);
      const layerOffsetAng = (l % 2) * (Math.PI / count) + l * 0.18;
      const sway = Math.sin(this.timeAcc * 2.2 + l) * (8 + this.smoothMid * 18);

      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + layerOffsetAng;
        const audioWave = (i % 2 === 0 ? this.smoothMid : this.smoothHigh) * 14;
        ctx.save();
        ctx.rotate(ang);
        this._drawSinglePetal(
          ctx,
          len + audioWave,
          w,
          tipStyle,
          innerRgb,
          outerRgb,
          sway * (i % 2 === 0 ? 1 : -1),
          0.78 + (1 - layerRatio) * 0.18
        );
        ctx.restore();
      }
    }

    // 4. 중앙 꽃술 렌더링
    this._drawStamen(ctx, stamenStyle, maxRadius, params.coreColor || '#fde047', this.smoothHigh, now);

    ctx.restore();
  }

  _hexToRgb(hex) {
    const clean = hex.replace('#', '');
    const n = parseInt(clean, 16);
    if (Number.isNaN(n)) return '244, 114, 182';
    return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
  }

  destroy() {}
}
