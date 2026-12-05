/**
 * src/renderer/aurora-curtain.js
 * [Aurora Curtain — 015_three_p5_aurora.js 3중 물리 법칙 GLSL 오로라 커튼]
 * - Layer 1(저음): 스케일·진폭 팽창 / Layer 2(중음): 흐름 속도 가속 / Layer 3(고음): 빛 확산
 * - 밤하늘 별빛 + 시퀀스 배경 이미지 위에 오로라 커튼을 'screen' 블렌드로 환상적으로 합성
 */
import { BaseRenderer } from './base-renderer.js';

const AURORA_THEMES = {
  classic: {
    c1: [0.05, 0.95, 0.65], // 에메랄드 민트
    c2: [0.18, 0.55, 1.00], // 북극 블루
    c3: [0.78, 0.22, 0.95], // 바이올렛 엣지
  },
  neonCosmic: {
    c1: [1.00, 0.05, 0.38], // 기존 015호 마젠타
    c2: [0.00, 1.00, 0.80], // 기존 015호 시안
    c3: [1.00, 0.80, 0.05], // 기존 015호 골드
  },
  polarPink: {
    c1: [0.98, 0.35, 0.68],
    c2: [0.42, 0.88, 0.96],
    c3: [0.65, 0.38, 1.00],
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
        label: '오로라 채색 (Color Style)',
        default: 'neonCosmic',
        options: [
          { value: 'neonCosmic', label: '기존 네온 코스믹 (Magenta/Cyan/Gold)' },
          { value: 'classic', label: '북극 에메랄드 (Emerald/Blue/Violet)' },
          { value: 'polarPink', label: '몽환 핑크 오로라 (Pink/Aqua)' },
        ],
      },
      {
        key: 'shapeMode',
        type: 'select',
        label: '표현 형태 (Shape)',
        default: '0',
        options: [
          { value: '0', label: '실크 커튼 파동 (Curtain)' },
          { value: '1', label: '도트 입자 커튼 (Particle Grid)' },
        ],
      },
      { key: 'size', type: 'range', label: '오로라 크기 (Size)', min: 0.8, max: 3.6, step: 0.1, default: 2.2 },
      { key: 'intensity', type: 'range', label: '발광 강도 (Glow)', min: 0.5, max: 2.2, step: 0.1, default: 1.2 },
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
      r: 0.5 + Math.random() * 1.6,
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
      uniform float uShapeMode;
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

      float aurora(vec2 p, float seed, float offset, float localTime, float scaleMod, float diffMod) {
        float t = localTime + seed * 2.0;
        float baseScale = 3.0 / max(0.5, uSize);
        float currentScale = max(0.5, baseScale - scaleMod);
        vec2 q = p * currentScale;
        q.y += offset;

        float n1 = snoise(q + vec2(t * 0.5, t * 0.2));
        float n2 = snoise(q * 1.5 - vec2(t * 0.8, -t * 0.6) + n1);
        float waveAmp = 0.4 + (scaleMod * 0.16);
        float wave = sin(q.x * 2.0 + n2 * 2.5 + t) * waveAmp;
        float dist = abs(q.y - wave);
        float diffusion = 0.014 + diffMod;
        float glow = diffusion / (dist + 0.006);
        return glow * 0.62;
      }

      void main() {
        vec2 st = vUv - 0.5;
        st.x *= uResolution.x / uResolution.y;

        float mixFactor = uAudioHigh * 0.35;
        vec3 c1 = mix(uColor1, uColor2, mixFactor);
        vec3 c2 = mix(uColor2, uColor3, mixFactor);
        vec3 c3 = mix(uColor3, uColor1, mixFactor);

        vec3 finalColor = vec3(0.0);
        float alpha = 0.0;

        if (uShapeMode < 0.5) {
          float a1 = aurora(st, 42.0, 0.22, uTimeLow, uAudioLow * 1.4, 0.0);
          float a2 = aurora(st, 52.0, 0.0, uTimeMid, 0.0, 0.0);
          float a3 = aurora(st, 62.0, -0.22, uTimeHigh, 0.0, uAudioHigh * 0.06);
          finalColor = (c1 * a1 + c2 * a2 + c3 * a3) * uIntensity * (1.0 + uAudioHigh * 0.85);
          alpha = clamp((a1 + a2 + a3) * 0.55 * uIntensity, 0.0, 1.0);
        } else {
          float cells = 68.0;
          vec2 gridUv = fract(st * cells);
          vec2 cellSt = floor(st * cells) / cells;
          float a1 = aurora(cellSt, 42.0, 0.22, uTimeLow, uAudioLow * 1.4, 0.0);
          float a2 = aurora(cellSt, 52.0, 0.0, uTimeMid, 0.0, 0.0);
          float a3 = aurora(cellSt, 62.0, -0.22, uTimeHigh, 0.0, uAudioHigh * 0.06);
          float sumA = a1 + a2 + a3;
          float radius = clamp(sumA * 0.16 + uAudioHigh * 0.1, 0.0, 0.45);
          float d = length(gridUv - vec2(0.5));
          float mask = smoothstep(radius, radius * 0.35, d);
          finalColor = (c1 * a1 + c2 * a2 + c3 * a3) * uIntensity * mask * 1.4;
          alpha = clamp(sumA * 0.5 * mask * uIntensity, 0.0, 1.0);
        }

        // 상하단 부드러운 페이드
        float vFade = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.85, vUv.y);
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
      'uColor1', 'uColor2', 'uColor3', 'uSize', 'uIntensity', 'uShapeMode', 'uResolution',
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

    this.smoothLow += (low - this.smoothLow) * 0.16;
    this.smoothMid += (mid - this.smoothMid) * 0.16;
    this.smoothHigh += (high - this.smoothHigh) * 0.18;

    this.timeLow += dt * 0.35;
    this.timeMid += dt * (0.45 + this.smoothMid * 2.1);
    this.timeHigh += dt * 0.4;

    // 1. 밤하늘 배경 + 시퀀스 이미지
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, '#02040c');
    sky.addColorStop(1, '#091124');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    if (sequence?.image && (params.bgOpacity ?? 0.45) > 0.01) {
      ctx.save();
      ctx.globalAlpha = params.bgOpacity ?? 0.45;
      this.drawImageFitted(ctx, sequence.image, width, height, 'cover', 1.02 + this.smoothLow * 0.02);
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
      const theme = AURORA_THEMES[params.palette] || AURORA_THEMES.neonCosmic;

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
      gl.uniform1f(u.uSize, params.size ?? 2.2);
      gl.uniform1f(u.uIntensity, params.intensity ?? 1.2);
      gl.uniform1f(u.uShapeMode, Number(params.shapeMode ?? 0));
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
