/**
 * src/renderer/aurora-curtain.js
 * [Aurora Curtain — 리얼 북극 오로라 커튼 (청색/녹색/보라 계열 & 커튼 겹 수 조절)]
 * - 윤슬처럼 자잘하게 겹치던 파동을 정리하고, 실제 북극 하늘처럼 부드럽고 웅장한
 *   수직 빛기둥 커튼 형태로 재설계
 * - 겹 수(curtainCount)와 번짐(diffusion) 옵션으로 밀도를 원하는 대로 조절 가능
 */
import { BaseRenderer } from './base-renderer.js';

const AURORA_THEMES = {
  arcticGreen: {
    c1: [0.06, 0.92, 0.58], // 에메랄드 그린
    c2: [0.08, 0.72, 0.88], // 북극 시안 블루
    c3: [0.16, 0.36, 0.86], // 딥 코발트 블루
  },
  auroraViolet: {
    c1: [0.08, 0.88, 0.66], // 오로라 민트
    c2: [0.22, 0.52, 0.96], // 북극 블루
    c3: [0.58, 0.24, 0.92], // 은은한 바이올렛
  },
  iceBlue: {
    c1: [0.18, 0.94, 0.86], // 아이스 민트
    c2: [0.12, 0.62, 0.98], // 글레이셔 블루
    c3: [0.32, 0.34, 0.88], // 미드나잇 블루
  },
};

export class AuroraCurtainRenderer extends BaseRenderer {
  static meta = {
    id: 'aurora-curtain',
    name: 'Aurora Curtain',
    layer: 'base',
  };

  static getControlsSchema() {
    return [
      {
        key: 'palette',
        type: 'select',
        label: '오로라 채색 (Aurora Color)',
        default: 'arcticGreen',
        options: [
          { value: 'arcticGreen', label: '리얼 북극 녹색·청색 (Emerald/Blue)' },
          { value: 'auroraViolet', label: '녹색·청색·보라 (Green/Blue/Violet)' },
          { value: 'iceBlue', label: '빙하 청색 계열 (Glacier Blue)' },
        ],
      },
      {
        key: 'curtainCount',
        type: 'range',
        label: '오로라 겹 수 (Curtain Layers)',
        min: 1,
        max: 3,
        step: 1,
        default: 2,
      },
      { key: 'size', type: 'range', label: '커튼 폭/스케일 (Scale)', min: 0.8, max: 3.0, step: 0.1, default: 1.8 },
      { key: 'intensity', type: 'range', label: '발광 강도 (Glow)', min: 0.4, max: 2.0, step: 0.1, default: 1.0 },
      { key: 'bgOpacity', type: 'range', label: '배경 이미지 투명도', min: 0.0, max: 0.85, step: 0.05, default: 0.45 },
    ];
  }

  init() {
    this.timeLow = 0;
    this.timeMid = 0;
    this.timeHigh = 0;
    this.smoothLow = 0;
    this.smoothMid = 0;
    this.smoothHigh = 0;

    this.glCanvas = document.createElement('canvas');
    this.glCanvas.width = 1152;
    this.glCanvas.height = 648;
    this.gl = this.glCanvas.getContext('webgl', { alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: true });

    this.stars = Array.from({ length: 140 }, () => ({
      x: Math.random(),
      y: Math.random() * 0.85,
      r: 0.5 + Math.random() * 1.5,
      phase: Math.random() * Math.PI * 2,
    }));

    if (this.gl) {
      this._initGL();
    }
  }

  _initGL() {
    const gl = this.gl;
    const vsSource = `
      attribute vec2 a_position;
      varying vec2 vUv;
      void main() {
        vUv = a_position * 0.5 + 0.5;
        gl_Position = vec4(a_position, 0.0, 1.0);
      }
    `;

    const fsSource = `
      precision highp float;
      varying vec2 vUv;
      uniform float uTimeLow;
      uniform float uTimeMid;
      uniform float uTimeHigh;
      uniform float uAudioLow;
      uniform float uAudioHigh;
      uniform vec3 uColor1;
      uniform vec3 uColor2;
      uniform vec3 uColor3;
      uniform float uSize;
      uniform float uIntensity;
      uniform float uCurtainCount;
      uniform vec2 uResolution;

      vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
      vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
      vec3 permute(vec3 x) { return mod289(((x * 34.0) + 1.0) * x); }

      float snoise(vec2 v) {
        const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
        vec2 i = floor(v + dot(v, C.yy));
        vec2 x0 = v - i + dot(i, C.xx);
        vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
        vec4 x12 = x0.xyxy + C.xxzz;
        x12.xy -= i1;
        i = mod289(i);
        vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
        vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
        m = m * m; m = m * m;
        vec3 x = 2.0 * fract(p * C.www) - 1.0;
        vec3 h = abs(x) - 0.5;
        vec3 ox = floor(x + 0.5);
        vec3 a0 = x - ox;
        m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
        vec3 g;
        g.x = a0.x * x0.x + h.x * x0.y;
        g.yz = a0.yz * x12.xz + h.yz * x12.yw;
        return 130.0 * dot(m, g);
      }

      // 부드럽고 웅장한 커튼형 오로라 (윤슬처럼 자잘한 고주파 제거)
      float auroraCurtain(vec2 p, float seed, float yOff, float t, float scaleMod, float diffMod) {
        float baseScale = 1.35 / max(0.5, uSize * 0.7);
        vec2 q = p * max(0.45, baseScale - scaleMod * 0.35);
        q.y -= yOff;

        // X축은 넓고 부드럽게, Y축은 커튼 빛기둥이 위로 번지도록 비대칭 스케일
        float n1 = snoise(vec2(q.x * 0.65 + t * 0.22 + seed, q.y * 0.25 + t * 0.08));
        float n2 = snoise(vec2(q.x * 1.1 - t * 0.18 + n1 * 0.6, q.y * 0.4 + seed));

        float waveAmp = 0.24 + scaleMod * 0.14;
        float ridge = sin(q.x * 1.35 + n2 * 1.6 + t * 0.45) * waveAmp;
        float dist = q.y - ridge;

        // 커튼 아래 경계는 선명하고, 위쪽으로는 빛기둥이 길게 번져 올라감
        float curtainMask = dist >= 0.0
          ? exp(-dist * (3.2 - diffMod * 1.8))
          : exp(dist * 11.0);

        // 커튼 내부의 세로 빛줄기 결 (Aurora Rays)
        float rays = 0.72 + 0.28 * snoise(vec2(q.x * 6.5 + n1 * 1.5, t * 0.3));
        return curtainMask * rays;
      }

      void main() {
        vec2 st = vUv - 0.5;
        st.x *= uResolution.x / uResolution.y;

        float a1 = auroraCurtain(st, 1.2, 0.08, uTimeLow, uAudioLow * 0.7, uAudioHigh * 0.25);
        float a2 = uCurtainCount >= 1.5 ? auroraCurtain(st, 4.7, -0.05, uTimeMid, uAudioLow * 0.4, uAudioHigh * 0.35) * 0.85 : 0.0;
        float a3 = uCurtainCount >= 2.5 ? auroraCurtain(st, 8.3, 0.18, uTimeHigh, uAudioLow * 0.2, uAudioHigh * 0.45) * 0.72 : 0.0;

        // 높이에 따라 아래는 에메랄드, 위쪽은 블루/바이올렛으로 자연스럽게 그라데이션
        float heightGrad = clamp((vUv.y - 0.25) * 1.4, 0.0, 1.0);
        vec3 ribbonCol1 = mix(uColor1, uColor2, heightGrad);
        vec3 ribbonCol2 = mix(uColor2, uColor3, heightGrad);

        vec3 finalColor = (ribbonCol1 * a1 + ribbonCol2 * a2 + mix(uColor1, uColor3, 0.5) * a3);
        finalColor *= uIntensity * (0.88 + uAudioHigh * 0.45 + uAudioLow * 0.25);

        float alpha = clamp((a1 + a2 * 0.8 + a3 * 0.6) * 0.78 * uIntensity, 0.0, 1.0);
        float vFade = smoothstep(0.08, 0.32, vUv.y) * smoothstep(1.0, 0.78, vUv.y);
        gl_FragColor = vec4(clamp(finalColor * vFade, 0.0, 1.0), alpha * vFade);
      }
    `;

    const vs = this._compile(gl, gl.VERTEX_SHADER, vsSource);
    const fs = this._compile(gl, gl.FRAGMENT_SHADER, fsSource);
    if (!vs || !fs) return;

    this.program = gl.createProgram();
    gl.attachShader(this.program, vs);
    gl.attachShader(this.program, fs);
    gl.linkProgram(this.program);
    gl.useProgram(this.program);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(this.program, 'a_position');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    this.uniforms = {};
    [
      'uTimeLow', 'uTimeMid', 'uTimeHigh', 'uAudioLow', 'uAudioHigh',
      'uColor1', 'uColor2', 'uColor3', 'uSize', 'uIntensity', 'uCurtainCount', 'uResolution',
    ].forEach((n) => {
      this.uniforms[n] = gl.getUniformLocation(this.program, n);
    });
  }

  _compile(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.error('[AuroraCurtain Shader Error]', gl.getShaderInfoLog(sh));
      return null;
    }
    return sh;
  }

  onResize(width, height) {
    if (!this.glCanvas) return;
    const tw = Math.max(480, Math.round(width * 0.6));
    const th = Math.max(480, Math.round(height * 0.6));
    if (this.glCanvas.width !== tw || this.glCanvas.height !== th) {
      this.glCanvas.width = tw;
      this.glCanvas.height = th;
    }
  }

  render(ctx, { width, height, dt, now, audio, sequence, params }) {
    const low = audio?.bass || 0;
    const mid = audio?.mid || 0;
    const high = audio?.high || 0;

    this.smoothLow += (low - this.smoothLow) * 0.14;
    this.smoothMid += (mid - this.smoothMid) * 0.14;
    this.smoothHigh += (high - this.smoothHigh) * 0.16;

    this.timeLow += dt * 0.28;
    this.timeMid += dt * (0.34 + this.smoothMid * 1.4);
    this.timeHigh += dt * 0.32;

    // 1. 밤하늘 배경 + 시퀀스 이미지
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, '#020510');
    sky.addColorStop(1, '#071326');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    const seqImg = sequence?.img || sequence?.image;
    if (seqImg && (params.bgOpacity ?? 0.45) > 0.01) {
      ctx.save();
      ctx.globalAlpha = params.bgOpacity ?? 0.45;
      this.drawImageFitted(ctx, seqImg, width, height, 'cover', 1.02 + this.smoothLow * 0.02);
      ctx.restore();
    }

    // 2. 별빛
    ctx.save();
    for (const s of this.stars) {
      const tw = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(now * 2.0 + s.phase));
      ctx.globalAlpha = tw * (0.65 + this.smoothHigh * 0.35);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(s.x * width, s.y * height, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 3. 오프스크린 WebGL 오로라 커튼 합성
    if (this.gl && this.program) {
      const gl = this.gl;
      const theme = AURORA_THEMES[params.palette] || AURORA_THEMES.arcticGreen;

      gl.viewport(0, 0, this.glCanvas.width, this.glCanvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(this.program);

      const u = this.uniforms;
      gl.uniform1f(u.uTimeLow, this.timeLow);
      gl.uniform1f(u.uTimeMid, this.timeMid);
      gl.uniform1f(u.uTimeHigh, this.timeHigh);
      gl.uniform1f(u.uAudioLow, this.smoothLow);
      gl.uniform1f(u.uAudioHigh, this.smoothHigh);
      gl.uniform3fv(u.uColor1, theme.c1);
      gl.uniform3fv(u.uColor2, theme.c2);
      gl.uniform3fv(u.uColor3, theme.c3);
      gl.uniform1f(u.uSize, params.size ?? 1.8);
      gl.uniform1f(u.uIntensity, params.intensity ?? 1.0);
      gl.uniform1f(u.uCurtainCount, params.curtainCount ?? 2);
      gl.uniform2f(u.uResolution, this.glCanvas.width, this.glCanvas.height);

      gl.drawArrays(gl.TRIANGLES, 0, 6);

      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(this.glCanvas, 0, 0, width, height);
      ctx.restore();
    }
  }

  destroy() {
    this.gl = null;
    this.glCanvas = null;
  }
}
