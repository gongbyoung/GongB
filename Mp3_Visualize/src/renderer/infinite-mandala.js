/**
 * src/renderer/infinite-mandala.js
 * [Infinite Mandala — 가사·구간 연동 부드러운 크로스 디졸브 만다라]
 * - 기존 029_infinite_mandala.js의 노라인(No-Stroke) 그라디언트 4종 쉐이프(연꽃잎/레이스띠/겹꽃잎/다이아)와
 *   3-Band(Bass/Mid/Treble) 주파수 반응을 통합 스튜디오 규격으로 업그레이드
 * - 가사 줄 전환 또는 시드 변경 시 직전 만다라 프레임을 prevCanvas에 보관해
 *   0.95초 Smoothstep 크로스 디졸브(Fade In/Out)로 어지러움 없이 우아하게 전환
 */
import { BaseRenderer } from './base-renderer.js';

const PALETTES = {
  neon: { bg: '#05070e', c1: '#00f0ff', c2: '#ff2a85', c3: '#7c3aed', glow: '#a5f3fc' },
  pastel: { bg: '#131024', c1: '#c084fc', c2: '#67e8f9', c3: '#f472b6', glow: '#fbcfe8' },
  goldLotus: { bg: '#080b14', c1: '#fbbf24', c2: '#f59e0b', c3: '#38bdf8', glow: '#fef08a' },
  monochrome: { bg: '#07070a', c1: '#ffffff', c2: '#cbd5e1', c3: '#64748b', glow: '#f8fafc' },
};

export class InfiniteMandalaRenderer extends BaseRenderer {
  static meta = {
    id: 'infinite-mandala',
    name: 'Infinite Mandala',
    layer: 'base',
  };

  static getControlsSchema() {
    return [
      {
        key: 'palette',
        type: 'select',
        label: '만다라 테마 (Color)',
        default: 'pastel',
        options: [
          { value: 'pastel', label: '몽환 파스텔 (Pastel)' },
          { value: 'neon', label: '사이버 네온 (Neon)' },
          { value: 'goldLotus', label: '황금 연꽃 (Gold & Blue)' },
          { value: 'monochrome', label: '모노크롬 수묵 (Monochrome)' },
        ],
      },
      {
        key: 'lyricSync',
        type: 'select',
        label: '가사 연동 부드러운 변형',
        default: 'on',
        options: [
          { value: 'on', label: 'On (가사마다 페이드인·아웃 전환)' },
          { value: 'off', label: 'Off (고정 패턴 유지)' },
        ],
      },
      { key: 'ringSpacing', type: 'range', label: '만다라 겹 간격 (Density)', min: 24, max: 90, step: 4, default: 46 },
      { key: 'expandSpeed', type: 'range', label: '확장 속도 (Speed)', min: 0.3, max: 2.2, step: 0.1, default: 0.8 },
      { key: 'fillDegree', type: 'range', label: '그라디언트 채움 정도', min: 0.2, max: 1.0, step: 0.05, default: 0.75 },
      { key: 'bgOpacity', type: 'range', label: '배경 이미지 투명도', min: 0.0, max: 0.85, step: 0.05, default: 0.35 },
    ];
  }

  init() {
    this.rings = [];
    this.spawnIndex = 0;
    this.currentSeed = 42;
    this.lastSubKey = null;

    this.curCanvas = document.createElement('canvas');
    this.curCtx = this.curCanvas.getContext('2d');
    this.prevCanvas = document.createElement('canvas');
    this.prevCtx = this.prevCanvas.getContext('2d');
    this.fadeAlpha = 0; // 1 -> 0 으로 이전 패턴이 서서히 페이드아웃
  }

  _ensureSize(width, height) {
    if (this.curCanvas.width !== width || this.curCanvas.height !== height) {
      this.curCanvas.width = width;
      this.curCanvas.height = height;
      this.prevCanvas.width = width;
      this.prevCanvas.height = height;
    }
  }

  _triggerPatternCrossfade(newSeed) {
    if (this.curCanvas.width > 0 && this.curCanvas.height > 0) {
      this.prevCtx.clearRect(0, 0, this.prevCanvas.width, this.prevCanvas.height);
      this.prevCtx.drawImage(this.curCanvas, 0, 0);
      this.fadeAlpha = 1.0;
    }
    this.currentSeed = newSeed;
    this.rings = [];
    this.spawnIndex = 0;
  }

  _pseudoRand(seed, index) {
    const x = Math.sin(seed * 12.9898 + index * 78.233) * 43758.5453;
    return x - Math.floor(x);
  }

  _gradFill(ctx, color, y0, y1, fillDegree) {
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, color);
    g.addColorStop(Math.max(0.05, Math.min(1, fillDegree)), 'rgba(0,0,0,0)');
    return g;
  }

  _drawShape(ctx, ring, color, palette, fillDegree) {
    const th = ring.thickness;
    if (ring.type === 0) {
      // 정교한 연꽃잎
      ctx.fillStyle = this._gradFill(ctx, color, 0, -60, fillDegree);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(15 * th, -20, 20 * th, -40, 0, -60);
      ctx.bezierCurveTo(-20 * th, -40, -15 * th, -20, 0, 0);
      ctx.fill();

      ctx.save();
      ctx.globalAlpha *= 0.35 * fillDegree;
      ctx.fillStyle = palette.glow;
      ctx.beginPath();
      ctx.moveTo(0, -5);
      ctx.bezierCurveTo(8 * th, -20, 10 * th, -35, 0, -50);
      ctx.bezierCurveTo(-10 * th, -35, -8 * th, -20, 0, -5);
      ctx.fill();
      ctx.restore();
    } else if (ring.type === 1) {
      // 구멍 뚫린 레이스 띠
      const w = (Math.PI * 260) / ring.symmetry;
      ctx.fillStyle = this._gradFill(ctx, color, 30, -20, fillDegree);
      ctx.beginPath();
      ctx.moveTo(-w * 0.5, 0);
      ctx.quadraticCurveTo(0, -20, w * 0.5, 0);
      ctx.quadraticCurveTo(w * 0.5 + 10, 15, w * 0.5, 30);
      ctx.quadraticCurveTo(0, 10, -w * 0.5, 30);
      ctx.quadraticCurveTo(-w * 0.5 - 10, 15, -w * 0.5, 0);
      ctx.moveTo(5, 15);
      ctx.arc(0, 15, 6, 0, Math.PI * 2, true);
      ctx.fill();
    } else if (ring.type === 2) {
      // 둥근 겹꽃잎
      ctx.fillStyle = this._gradFill(ctx, color, 30, -40, fillDegree);
      ctx.beginPath();
      ctx.arc(0, -20, 20 * th, 0, Math.PI, true);
      ctx.bezierCurveTo(20 * th, 10, 10 * th, 20, 0, 30);
      ctx.bezierCurveTo(-10 * th, 20, -20 * th, 10, -20 * th, -20);
      ctx.fill();
    } else {
      // 기하학 다이아몬드
      ctx.fillStyle = this._gradFill(ctx, color, 10, -45, fillDegree);
      ctx.beginPath();
      ctx.moveTo(0, -45);
      ctx.lineTo(15 * th, -15);
      ctx.lineTo(0, 10);
      ctx.lineTo(-15 * th, -15);
      ctx.closePath();
      ctx.fill();
    }
  }

  render(ctx, { width, height, dt, audio, sequence, subtitle, params }) {
    this._ensureSize(width, height);

    const bass = audio?.bass || 0;
    const mid = audio?.mid || 0;
    const high = audio?.treble ?? audio?.high ?? 0;

    // 가사 줄 변경 시 부드러운 크로스 디졸브로 패턴 전환
    if ((params.lyricSync || 'on') === 'on' && subtitle?.text) {
      const subKey = `${subtitle.start}_${subtitle.text}`;
      if (this.lastSubKey !== null && this.lastSubKey !== subKey) {
        let hash = 42;
        for (let i = 0; i < subKey.length; i++) {
          hash = (hash * 31 + subKey.charCodeAt(i)) % 9973;
        }
        this._triggerPatternCrossfade(hash);
      }
      this.lastSubKey = subKey;
    }

    const palette = PALETTES[params.palette] || PALETTES.pastel;
    const spacing = params.ringSpacing ?? 46;
    const speed = params.expandSpeed ?? 0.8;
    const fillDegree = params.fillDegree ?? 0.75;
    const maxRadius = Math.hypot(width, height) * 0.56;

    // 새 링 스폰
    if (this.rings.length === 0 || this.rings[this.rings.length - 1].radius > spacing) {
      this.spawnIndex++;
      const sr = this._pseudoRand(this.currentSeed, this.spawnIndex);
      const br = this._pseudoRand(this.currentSeed + 1, this.spawnIndex);
      const syms = [6, 8, 12, 16];
      const cKeys = ['c1', 'c2', 'c3', 'glow'];

      this.rings.push({
        radius: 2,
        type: Math.floor(sr * 4),
        symmetry: syms[Math.floor(this._pseudoRand(this.currentSeed + 2, this.spawnIndex) * 4)],
        colorKey: cKeys[Math.floor(this._pseudoRand(this.currentSeed + 3, this.spawnIndex) * 4)],
        rotSpd: (this._pseudoRand(this.currentSeed + 4, this.spawnIndex) < 0.5 ? 1 : -1) * (0.12 + sr * 0.28),
        angle: this._pseudoRand(this.currentSeed + 5, this.spawnIndex) * Math.PI,
        thickness: 0.65 + this._pseudoRand(this.currentSeed + 6, this.spawnIndex) * 0.5,
        audioBand: Math.floor(br * 3),
      });
    }

    // 현재 만다라를 curCanvas에 렌더링
    const mCtx = this.curCtx;
    mCtx.clearRect(0, 0, width, height);
    mCtx.save();
    mCtx.translate(width * 0.5, height * 0.5);

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      const bandVal = r.audioBand === 0 ? bass : r.audioBand === 1 ? mid : high;

      r.radius += dt * (42 * speed + bandVal * 65);
      r.angle += r.rotSpd * dt;

      if (r.radius > maxRadius) {
        this.rings.splice(i, 1);
        continue;
      }

      // 중심 페이드인 + 외곽 페이드아웃 (어지러운 깜빡임 방지)
      const inAlpha = Math.min(1, r.radius / 65);
      const outAlpha = Math.max(0, 1 - Math.pow(r.radius / maxRadius, 2.2));
      const ringAlpha = inAlpha * outAlpha * (0.68 + bandVal * 0.32);

      const col = palette[r.colorKey] || palette.c1;
      const scaleFactor = (0.45 + (r.radius / maxRadius) * 1.45) * (1 + bandVal * 0.24);

      mCtx.save();
      mCtx.globalAlpha = ringAlpha;
      for (let s = 0; s < r.symmetry; s++) {
        const theta = r.angle + (s / r.symmetry) * Math.PI * 2;
        mCtx.save();
        mCtx.rotate(theta);
        mCtx.translate(0, -r.radius);
        mCtx.scale(scaleFactor, scaleFactor);
        this._drawShape(mCtx, r, col, palette, fillDegree);
        mCtx.restore();
      }
      mCtx.restore();
    }
    mCtx.restore();

    // 1. 배경 + 시퀀스 이미지 합성
    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, width, height);

    const seqImg = sequence?.img || sequence?.image;
    if (seqImg && (params.bgOpacity ?? 0.35) > 0.01) {
      ctx.save();
      ctx.globalAlpha = params.bgOpacity ?? 0.35;
      this.drawImageFitted(ctx, seqImg, width, height, 'cover', 1.02 + bass * 0.02);
      ctx.restore();
    }

    // 2. 만다라 합성 + 이전 패턴 부드러운 페이드아웃 크로스 디졸브
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    if (this.fadeAlpha > 0.005) {
      const smoothPrev = this.fadeAlpha * this.fadeAlpha * (3 - 2 * this.fadeAlpha);
      ctx.globalAlpha = 1 - smoothPrev;
      ctx.drawImage(this.curCanvas, 0, 0);
      ctx.globalAlpha = smoothPrev;
      ctx.drawImage(this.prevCanvas, 0, 0);
      this.fadeAlpha = Math.max(0, this.fadeAlpha - dt / 0.95);
    } else {
      ctx.drawImage(this.curCanvas, 0, 0);
    }
    ctx.restore();
  }

  destroy() {
    this.rings = [];
  }
}
