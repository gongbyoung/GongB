/**
 * src/renderer/sky-cloud.js
 * [Real Sky Cloud — WebGL FBM 대기/구름 시뮬레이터]
 * - 기존 018_cloud.js의 WebGL FBM 셰이더를 오프스크린 GL 캔버스에서 구동하고,
 *   단일 Canvas 2D 스테이지(mainCanvas)에 합성하여 PostFX·자막·MP4 Export와 100% 호환되도록 개선
 * - 5가지 시네마틱 하늘 프리셋(노을/오로라/맑은 낮/파스텔/폭풍) 및 오디오 베이스 반응형 실버 라이닝 지원
 */
import { BaseRenderer } from './base-renderer.js';

const SKY_PRESETS = {
  sunset: {
    zenith: [0.09, 0.14, 0.34],
    horizon: [0.95, 0.45, 0.24],
    cloudLight: [1.0, 0.85, 0.68],
    cloudShadow: [0.24, 0.14, 0.26],
    sunGlow: [1.0, 0.62, 0.28],
  },
  aurora: {
    zenith: [0.02, 0.04, 0.12],
    horizon: [0.08, 0.32, 0.36],
    cloudLight: [0.42, 0.95, 0.78],
    cloudShadow: [0.05, 0.08, 0.18],
    sunGlow: [0.25, 0.85, 0.72],
  },
  daylight: {
    zenith: [0.12, 0.38, 0.78],
    horizon: [0.66, 0.84, 0.96],
    cloudLight: [1.0, 0.99, 0.97],
    cloudShadow: [0.38, 0.48, 0.64],
    sunGlow: [1.0, 0.95, 0.82],
  },
  dreamy: {
    zenith: [0.24, 0.16, 0.46],
    horizon: [0.96, 0.68, 0.82],
    cloudLight: [1.0, 0.88, 0.96],
    cloudShadow: [0.34, 0.24, 0.45],
    sunGlow: [0.98, 0.72, 0.88],
  },
  storm: {
    zenith: [0.04, 0.06, 0.10],
    horizon: [0.18, 0.23, 0.30],
    cloudLight: [0.62, 0.70, 0.82],
    cloudShadow: [0.05, 0.07, 0.11],
    sunGlow: [0.48, 0.62, 0.85],
  },
};

export class SkyCloudRenderer extends BaseRenderer {
  static meta = {
    id: 'sky-cloud',
    name: 'Real Sky Cloud',
    layer: 'base',
  };

  static getControlsSchema() {
    return [
      {
        key: 'preset',
        label: '하늘 테마 (Sky Preset)',
        type: 'select',
        options: [
          { value: 'sunset', label: '노을빛 석양 (Sunset)' },
          { value: 'aurora', label: '오로라 밤하늘 (Aurora Night)' },
          { value: 'daylight', label: '맑은 푸른 하늘 (Daylight)' },
          { value: 'dreamy', label: '몽환 파스텔 (Dreamy Pastel)' },
          { value: 'storm', label: '폭풍우/번개 (Dramatic Storm)' },
        ],
        default: 'sunset',
      },
      {
        key: 'cloudType',
        label: '구름 형태 (Cloud Type)',
        type: 'select',
        options: [
          { value: '0', label: '뭉게구름 (Cumulus)' },
          { value: '1', label: '비늘/고적운 (Mackerel)' },
          { value: '2', label: '새털/권운 (Cirrus)' },
          { value: '3', label: '입체 적운 (Billow)' },
          { value: '4', label: '시네마틱 혼합 (Hybrid)' },
        ],
        default: '4',
      },
      { key: 'density', label: '구름 밀도 (Density)', type: 'range', min: 0.15, max: 0.95, step: 0.05, default: 0.55 },
      { key: 'scale', label: '구름 크기 (Scale)', type: 'range', min: 0.3, max: 2.0, step: 0.05, default: 1.0 },
      { key: 'windSpeed', label: '바람 속도 (Wind)', type: 'range', min: 0.0, max: 3.0, step: 0.1, default: 1.0 },
      { key: 'audioReact', label: '오디오 발광 반응', type: 'range', min: 0.0, max: 2.5, step: 0.1, default: 1.2 },
      { key: 'bgBlend', label: '배경 이미지 합성도', type: 'range', min: 0.0, max: 1.0, step: 0.05, default: 0.65 },
    ];
  }

  init() {
    this.timeAcc = 0;
    this.smoothBass = 0;
    this.smoothHigh = 0;
    this.glCanvas = document.createElement('canvas');
    this.glCanvas.width = 1152;
    this.glCanvas.height = 648;

    this.gl = this.glCanvas.getContext('webgl', {
      alpha: false,
      antialias: false,
      preserveDrawingBuffer: true,
    });
    this.lastUploadedImg = null;
    this.hasBgTex = 0;
    this.bgImgWidth = 1;
    this.bgImgHeight = 1;

    if (this.gl) {
      this._initWebGL();
    }
  }

  _initWebGL() {
    const gl = this.gl;
    this.bgTexture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.bgTexture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    const vsSource = `
      attribute vec2 a_position;
      varying vec2 v_uv;
      void main() {
        v_uv = a_position * 0.5 + 0.5;
        gl_Position = vec4(a_position, 0.0, 1.0);
      }
    `;

    const fsSource = `
      precision highp float;
      varying vec2 v_uv;

      uniform vec2 u_resolution;
      uniform float u_time;
      uniform float u_bass;
      uniform float u_high;
      uniform float u_cloudType;
      uniform float u_density;
      uniform float u_scale;
      uniform float u_audioReact;
      uniform float u_bgBlend;

      uniform vec3 u_skyZenith;
      uniform vec3 u_skyHorizon;
      uniform vec3 u_cloudLight;
      uniform vec3 u_cloudShadow;
      uniform vec3 u_sunGlow;

      uniform sampler2D u_bgTexture;
      uniform float u_hasBgTexture;
      uniform vec2 u_imageResolution;

      float hash(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        vec2 shift = vec2(100.0);
        mat2 rot = mat2(cos(0.5), sin(0.5), -sin(0.5), cos(0.5));
        for (int i = 0; i < 5; i++) {
          v += a * noise(p);
          p = rot * p * 2.02 + shift;
          a *= 0.5;
        }
        return v;
      }

      float billowNoise(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 5; i++) {
          float n = noise(p);
          v += a * abs(n * 2.0 - 1.0);
          p = rot * p * 2.03;
          a *= 0.5;
        }
        return v;
      }

      float mackerelRipple(vec2 p) {
        vec2 grid = p * 3.5;
        float ripple = sin(grid.x + noise(grid * 0.5) * 3.0) * cos(grid.y + noise(grid * 0.8) * 3.0);
        ripple = ripple * 0.5 + 0.5;
        return mix(ripple, fbm(p * 2.5), 0.42);
      }

      float cirrusNoise(vec2 p) {
        vec2 stretchedP = vec2(p.x * 0.25 - p.y * 0.8, p.y * 2.2 + p.x * 0.3);
        float warp = fbm(stretchedP + vec2(fbm(p * 1.5)));
        return pow(warp, 1.3);
      }

      void main() {
        vec2 st = (gl_FragCoord.xy - 0.5 * u_resolution) / u_resolution.y;
        float horizonOffset = max(0.001, st.y + 0.38);
        vec2 skyCoord = vec2(st.x / horizonOffset, 1.0 / horizonOffset);

        float zoomScale = mix(0.85, 0.12, clamp(u_scale * 0.5, 0.0, 1.0));
        vec2 baseUV = skyCoord * zoomScale;

        vec2 warpOffset = vec2(
          fbm(baseUV * 1.15 + vec2(3.1, 7.4)),
          fbm(baseUV * 1.15 + vec2(9.2, 1.7))
        ) * 0.55;
        vec2 warpedUV = baseUV + warpOffset * 0.45;

        float accumulatedCloud = 0.0;
        for (int i = 0; i < 14; i++) {
          float fi = float(i) + 1.0;
          vec2 layerOffset = vec2(sin(fi * 13.57) * 18.0, cos(fi * 27.89) * 18.0);
          vec2 layerUV = warpedUV * (1.0 + (fi - 1.0) * 0.12) + layerOffset + vec2(u_time * (0.65 + fi * 0.06), u_time * 0.04);

          float sampleVal = 0.0;
          if (u_cloudType < 0.5) {
            sampleVal = mix(fbm(layerUV), billowNoise(layerUV * 0.9), 0.25);
          } else if (u_cloudType < 1.5) {
            sampleVal = mix(mackerelRipple(layerUV * 1.5), fbm(layerUV), 0.35);
          } else if (u_cloudType < 2.5) {
            sampleVal = mix(cirrusNoise(layerUV * 1.1), fbm(layerUV), 0.3);
          } else if (u_cloudType < 3.5) {
            sampleVal = mix(billowNoise(layerUV * 0.85), fbm(layerUV), 0.35);
          } else {
            sampleVal = max(cirrusNoise(layerUV) * 0.72, billowNoise(layerUV * 0.9) * 0.88);
          }

          accumulatedCloud = max(accumulatedCloud, sampleVal);
        }

        float densityThreshold = mix(0.62, 0.18, clamp(u_density, 0.0, 1.0));
        float bassExpansion = u_bass * u_audioReact * 0.24;
        float finalDensity = smoothstep(densityThreshold - bassExpansion, densityThreshold + 0.36, accumulatedCloud);

        float skyGradFactor = clamp(st.y + 0.5, 0.0, 1.0);
        vec3 baseSky = mix(u_skyHorizon, u_skyZenith, skyGradFactor);

        // 태양/대기 산란 글로우
        vec2 sunPos = vec2(0.0, -0.15);
        float sunDist = length(st - sunPos);
        float sunHalo = exp(-sunDist * 2.6) * (0.35 + u_bass * u_audioReact * 0.22);
        baseSky += u_sunGlow * sunHalo;

        vec3 currentSky = baseSky;
        if (u_hasBgTexture > 0.5) {
          vec2 stScreen = gl_FragCoord.xy / u_resolution;
          float screenAspect = u_resolution.x / u_resolution.y;
          float imgAspect = u_imageResolution.x / max(1.0, u_imageResolution.y);
          vec2 bgUV = stScreen;
          if (screenAspect > imgAspect) {
            float s = imgAspect / screenAspect;
            bgUV.y = (bgUV.y - 0.5) * s + 0.5;
          } else {
            float s = screenAspect / imgAspect;
            bgUV.x = (bgUV.x - 0.5) * s + 0.5;
          }
          bgUV.y = 1.0 - bgUV.y;
          vec3 texCol = texture2D(u_bgTexture, clamp(bgUV, 0.0, 1.0)).rgb;
          currentSky = mix(baseSky, texCol, u_bgBlend);
        }

        // 역광 & 실버 라이닝
        float lightSlope = fbm(warpedUV + vec2(0.04, 0.04)) - accumulatedCloud;
        float shadowFactor = clamp(0.42 + lightSlope * 2.4, 0.0, 1.0);
        float edgeGlow = pow(clamp(1.0 - abs(finalDensity - 0.5) * 2.0, 0.0, 1.0), 3.0) * 0.45;

        vec3 cloudColor = mix(u_cloudShadow, u_cloudLight, shadowFactor);
        cloudColor += u_cloudLight * edgeGlow * (1.0 + u_bass * u_audioReact * 0.9);
        cloudColor += u_sunGlow * (u_high * u_audioReact * 0.14);

        float horizonFade = smoothstep(0.0, 0.22, horizonOffset);
        float cloudAlpha = clamp(finalDensity * horizonFade * 0.96, 0.0, 1.0);

        vec3 finalColor = mix(currentSky, cloudColor, cloudAlpha);
        if (u_hasBgTexture <= 0.5) {
          finalColor = mix(u_skyHorizon + u_sunGlow * sunHalo * 0.4, finalColor, horizonFade);
        }

        gl_FragColor = vec4(clamp(finalColor, 0.0, 1.0), 1.0);
      }
    `;

    const vs = this._compileShader(gl, gl.VERTEX_SHADER, vsSource);
    const fs = this._compileShader(gl, gl.FRAGMENT_SHADER, fsSource);
    if (!vs || !fs) return;

    this.program = gl.createProgram();
    gl.attachShader(this.program, vs);
    gl.attachShader(this.program, fs);
    gl.linkProgram(this.program);
    gl.useProgram(this.program);

    const posBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(this.program, 'a_position');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    this.uniforms = {};
    [
      'u_resolution', 'u_time', 'u_bass', 'u_high', 'u_cloudType',
      'u_density', 'u_scale', 'u_audioReact', 'u_bgBlend',
      'u_skyZenith', 'u_skyHorizon', 'u_cloudLight', 'u_cloudShadow', 'u_sunGlow',
      'u_bgTexture', 'u_hasBgTexture', 'u_imageResolution',
    ].forEach((name) => {
      this.uniforms[name] = gl.getUniformLocation(this.program, name);
    });
  }

  _compileShader(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.error('[SkyCloudRenderer Shader Error]', gl.getShaderInfoLog(sh));
      return null;
    }
    return sh;
  }

  onResize(width, height) {
    if (!this.glCanvas) return;
    // 성능과 부드러운 구름 퀄리티 균형을 위해 0.6배 해상도로 GL 렌더링 후 업스케일
    const targetW = Math.max(480, Math.round(width * 0.6));
    const targetH = Math.max(480, Math.round(height * 0.6));
    if (this.glCanvas.width !== targetW || this.glCanvas.height !== targetH) {
      this.glCanvas.width = targetW;
      this.glCanvas.height = targetH;
    }
  }

  render(ctx, state) {
    const { width, height, dt, audio, sequence, params } = state;
    if (!this.gl || !this.program) {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, width, height);
      return;
    }

    const gl = this.gl;
    const bass = audio?.bass || 0;
    const high = audio?.high || 0;
    this.smoothBass += (bass - this.smoothBass) * 0.16;
    this.smoothHigh += (high - this.smoothHigh) * 0.18;

    const wind = params.windSpeed ?? 1.0;
    this.timeAcc += dt * (0.028 * wind + this.smoothBass * 0.018 * (params.audioReact ?? 1.2));

    // 배경 시퀀스 이미지 업로드 (변경 시 1회)
    const seqImg = sequence?.img || sequence?.image || null;
    if (seqImg && seqImg !== this.lastUploadedImg) {
      try {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.bgTexture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, seqImg);
        this.lastUploadedImg = seqImg;
        this.hasBgTex = 1.0;
        this.bgImgWidth = seqImg.naturalWidth || seqImg.width || 1920;
        this.bgImgHeight = seqImg.naturalHeight || seqImg.height || 1080;
      } catch (_) {
        this.hasBgTex = 0.0;
      }
    } else if (!seqImg) {
      this.lastUploadedImg = null;
      this.hasBgTex = 0.0;
    }

    const theme = SKY_PRESETS[params.preset] || SKY_PRESETS.sunset;

    gl.viewport(0, 0, this.glCanvas.width, this.glCanvas.height);
    gl.useProgram(this.program);

    const u = this.uniforms;
    gl.uniform2f(u.u_resolution, this.glCanvas.width, this.glCanvas.height);
    gl.uniform1f(u.u_time, this.timeAcc);
    gl.uniform1f(u.u_bass, this.smoothBass);
    gl.uniform1f(u.u_high, this.smoothHigh);
    gl.uniform1f(u.u_cloudType, Number(params.cloudType ?? 4));
    gl.uniform1f(u.u_density, params.density ?? 0.55);
    gl.uniform1f(u.u_scale, params.scale ?? 1.0);
    gl.uniform1f(u.u_audioReact, params.audioReact ?? 1.2);
    gl.uniform1f(u.u_bgBlend, params.bgBlend ?? 0.65);

    gl.uniform3fv(u.u_skyZenith, theme.zenith);
    gl.uniform3fv(u.u_skyHorizon, theme.horizon);
    gl.uniform3fv(u.u_cloudLight, theme.cloudLight);
    gl.uniform3fv(u.u_cloudShadow, theme.cloudShadow);
    gl.uniform3fv(u.u_sunGlow, theme.sunGlow);

    gl.uniform1i(u.u_bgTexture, 0);
    gl.uniform1f(u.u_hasBgTexture, this.hasBgTex);
    gl.uniform2f(u.u_imageResolution, this.bgImgWidth, this.bgImgHeight);

    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // 2D 스테이지에 업스케일 합성
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(this.glCanvas, 0, 0, width, height);
    ctx.restore();
  }

  destroy() {
    this.gl = null;
    this.glCanvas = null;
    this.program = null;
  }
}
