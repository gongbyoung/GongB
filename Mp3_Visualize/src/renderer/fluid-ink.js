/**
 * src/renderer/fluid-ink.js
 * [Fluid Ink Wash — 오로라 커튼형 유체 수묵 번짐]
 * - 요청사항 반영: 물에 번지는 수묵 유체가 오로라 커튼의 부드러운 실크 파동 형태로
 *   도메인 워핑되며 번져나가도록 WebGL GLSL 유체 셰이더로 재설계
 * - 한지(전통 먹빛)·청화백자·다크 금묵 3가지 수묵 테마 및 겹 수 조절 지원
 */
import { BaseRenderer } from './base-renderer.js';

const INK_THEMES = {
  hanji: {
    paper: '#efe8db',
    inkCore: [0.06, 0.06, 0.08],   // 진한 먹색
    inkMist: [0.28, 0.30, 0.35],   // 담묵 회색
    blendMode: 'source-over',
  },
  blueInk: {
    paper: '#e9eff6',
    inkCore: [0.05, 0.16, 0.38],   // 깊은 청묵
    inkMist: [0.22, 0.42, 0.68],   // 맑은 쪽빛 번짐
    blendMode: 'source-over',
  },
  sumiGold: {
    paper: '#07090e',
    inkCore: [0.92, 0.80, 0.52],   // 금묵 코어
    inkMist: [0.48, 0.42, 0.32],   // 은은한 먹빛 안개
    blendMode: 'screen',
  },
};

export class FluidInkRenderer extends BaseRenderer {
  static meta = {
    id: 'fluid-ink',
    name: 'Fluid Ink Wash',
    layer: 'base',
  };

  static getControlsSchema() {
    return [
      {
        key: 'paperTheme',
        type: 'select',
        label: '수묵 바탕 (Paper)',
        default: 'hanji',
        options: [
          { value: 'hanji', label: '따뜻한 한지 (전통 먹물)' },
          { value: 'blueInk', label: '청화백자 먹빛 (Cobalt Ink)' },
          { value: 'sumiGold', label: '다크 금묵 (Dark Gold Ink)' },
        ],
      },
      { key: 'inkLayers', type: 'range', label: '먹물 커튼 겹 수', min: 1, max: 3, step: 1, default: 2 },
      { key: 'flowSpeed', type: 'range', label: '물 번짐 속도 (Flow)', min: 0.2, max: 2.5, step: 0.1, default: 1.0 },
      { key: 'inkDensity', type: 'range', label: '먹물 농도 (Density)', min: 0.4, max: 2.0, step: 0.1, default: 1.1 },
      { key: 'bgOpacity', type: 'range', label: '배경 이미지 투명도', min: 0.0, max: 0.8, step: 0.05, default: 0.35 },
    ];
  }

  init() {
    this.timeAcc = 0;
    this.smoothBass = 0;
    this.smoothMid = 0;
    this.smoothHigh = 0;

    this.glCanvas = document.createElement('canvas');
    this.glCanvas.width = 1152;
    this.glCanvas.height = 648;
    this.gl = this.glCanvas.getContext('webgl', { alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: true });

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
      uniform float uTime;
      uniform float uBass;
      uniform float uMid;
      uniform float uHigh;
      uniform float uDensity;
      uniform float uLayers;
      uniform vec3 uInkCore;
      uniform vec3 uInkMist;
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

      // 오로라 커튼형 물속 먹물 번짐 수식
      float inkCurtain(vec2 p, float seed, float yOff, float t, float bassMod, float diffMod) {
        vec2 q = p * (1.25 - bassMod * 0.25);
        q.y -= yOff;

        // 2중 도메인 워핑으로 물결치며 퍼지는 먹물 결
        float n1 = snoise(vec2(q.x * 0.85 + t * 0.24 + seed, q.y * 0.55 - t * 0.12));
        float n2 = snoise(vec2(q.x * 1.4 - t * 0.16 + n1 * 0.9, q.y * 0.9 + n1 * 0.7 + seed));

        float waveAmp = 0.22 + bassMod * 0.16;
        float ridge = sin(q.x * 1.45 + n2 * 2.1 + t * 0.35) * waveAmp;
        float dist = q.y - ridge;

        // 먹물의 한쪽 경계는 짙게 맺히고 반대쪽으로 물에 풀리듯 길게 확산
        float spread = dist >= 0.0
          ? exp(-dist * (3.0 - diffMod * 1.5))
          : exp(dist * 7.5);

        float inkFibre = 0.75 + 0.25 * snoise(vec2(q.x * 4.5 + n1 * 2.0, q.y * 2.0 + t * 0.2));
        return spread * inkFibre;
      }

      void main() {
        vec2 st = vUv - 0.5;
        st.x *= uResolution.x / uResolution.y;

        float k1 = inkCurtain(st, 1.5, 0.06, uTime, uBass, uHigh * 0.3);
        float k2 = uLayers >= 1.5 ? inkCurtain(st, 5.1, -0.10, uTime * 1.15 + 1.2, uBass * 0.7, uHigh * 0.4) * 0.82 : 0.0;
        float k3 = uLayers >= 2.5 ? inkCurtain(st, 9.4, 0.20, uTime * 0.85 + 2.4, uBass * 0.5, uHigh * 0.45) * 0.68 : 0.0;

        float totalInk = clamp((k1 + k2 * 0.8 + k3 * 0.6) * 0.72 * uDensity, 0.0, 1.0);
        // 농담(짙은 먹 코어 vs 묽은 담묵 번짐) 분리
        float coreWeight = smoothstep(0.32, 0.85, totalInk);
        vec3 inkColor = mix(uInkMist, uInkCore, coreWeight);

        float edgeFade = smoothstep(0.04, 0.24, vUv.y) * smoothstep(1.0, 0.80, vUv.y);
        gl_FragColor = vec4(inkColor, totalInk * edgeFade);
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
    ['uTime', 'uBass', 'uMid', 'uHigh', 'uDensity', 'uLayers', 'uInkCore', 'uInkMist', 'uResolution'].forEach((n) => {
      this.uniforms[n] = gl.getUniformLocation(this.program, n);
    });
  }

  _compile(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.error('[FluidInk Shader Error]', gl.getShaderInfoLog(sh));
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

  render(ctx, { width, height, dt, audio, sequence, params }) {
    const bass = audio?.bass || 0;
    const mid = audio?.mid || 0;
    const high = audio?.high || 0;

    this.smoothBass += (bass - this.smoothBass) * 0.14;
    this.smoothMid += (mid - this.smoothMid) * 0.14;
    this.smoothHigh += (high - this.smoothHigh) * 0.16;

    const flowSpeed = params.flowSpeed ?? 1.0;
    this.timeAcc += dt * (0.28 * flowSpeed + this.smoothMid * 0.45);

    const theme = INK_THEMES[params.paperTheme] || INK_THEMES.hanji;

    // 1. 한지/수묵 바탕
    ctx.fillStyle = theme.paper;
    ctx.fillRect(0, 0, width, height);

    const seqImg = sequence?.img || sequence?.image;
    if (seqImg && (params.bgOpacity ?? 0.35) > 0.01) {
      ctx.save();
      ctx.globalAlpha = params.bgOpacity ?? 0.35;
      this.drawImageFitted(ctx, seqImg, width, height, 'cover', 1.02 + this.smoothBass * 0.02);
      ctx.restore();
    }

    // 2. 오로라 커튼형 유체 수묵 합성
    if (this.gl && this.program) {
      const gl = this.gl;
      gl.viewport(0, 0, this.glCanvas.width, this.glCanvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(this.program);

      const u = this.uniforms;
      gl.uniform1f(u.uTime, this.timeAcc);
      gl.uniform1f(u.uBass, this.smoothBass);
      gl.uniform1f(u.uMid, this.smoothMid);
      gl.uniform1f(u.uHigh, this.smoothHigh);
      gl.uniform1f(u.uDensity, params.inkDensity ?? 1.1);
      gl.uniform1f(u.uLayers, params.inkLayers ?? 2);
      gl.uniform3fv(u.uInkCore, theme.inkCore);
      gl.uniform3fv(u.uInkMist, theme.inkMist);
      gl.uniform2f(u.uResolution, this.glCanvas.width, this.glCanvas.height);

      gl.drawArrays(gl.TRIANGLES, 0, 6);

      ctx.save();
      ctx.globalCompositeOperation = theme.blendMode;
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
