/**
 * src/renderer/narrative-sky.js
 * [Narrative Sky Cloud — 전체 곡 서사 분석 연동 실제 자연하늘 WebGL 시뮬레이터]
 * - 기존 Real Sky Cloud는 보존하고, audio.js의 전체 곡 분석(songProfile)과 연동되는 상위 버전
 * - 곡의 진행률(0%~100%) + 구간 에너지 + 음색 밝기 + 비트 밀집도 + 가사 감정에 따라:
 *   · 시간대(새벽 여명 -> 맑은 낮 -> 장엄한 노을/절정 -> 별이 뜨는 밤하늘) 자동 전이
 *   · 구름 형태(새털구름 -> 뭉게구름 -> 웅장한 적란운) 자동 변태
 *   · 태양 빛내림(God Rays) + 절정 킥 순간 구름 내부 번개(Sheet Lightning) + 밤하늘 별빛
 */
import { BaseRenderer } from './base-renderer.js';

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpVec3(v1, v2, t) {
  return [lerp(v1[0], v2[0], t), lerp(v1[1], v2[1], t), lerp(v1[2], v2[2], t)];
}

// 실제 자연 하늘 4막 시간대 팔레트
const SKY_STAGES = [
  // 0: 새벽 여명 (Dawn)
  {
    t: 0.0,
    zenith: [0.07, 0.11, 0.28],
    horizon: [0.78, 0.48, 0.46],
    cloudLight: [0.98, 0.82, 0.78],
    cloudShadow: [0.22, 0.20, 0.34],
    sunGlow: [1.0, 0.72, 0.56],
    starVis: 0.35,
  },
  // 1: 맑은 낮 (Daylight)
  {
    t: 0.32,
    zenith: [0.12, 0.40, 0.80],
    horizon: [0.64, 0.84, 0.97],
    cloudLight: [1.0, 0.99, 0.97],
    cloudShadow: [0.38, 0.49, 0.65],
    sunGlow: [1.0, 0.96, 0.84],
    starVis: 0.0,
  },
  // 2: 절정 황금 노을 (Golden Sunset Climax)
  {
    t: 0.68,
    zenith: [0.10, 0.13, 0.32],
    horizon: [0.96, 0.44, 0.18],
    cloudLight: [1.0, 0.80, 0.54],
    cloudShadow: [0.24, 0.13, 0.24],
    sunGlow: [1.0, 0.64, 0.24],
    starVis: 0.08,
  },
  // 3: 여운의 별밤 (Starry Night)
  {
    t: 1.0,
    zenith: [0.02, 0.04, 0.11],
    horizon: [0.07, 0.14, 0.28],
    cloudLight: [0.55, 0.66, 0.84],
    cloudShadow: [0.05, 0.07, 0.14],
    sunGlow: [0.42, 0.58, 0.88],
    starVis: 0.95,
  },
];

export class NarrativeSkyRenderer extends BaseRenderer {
  static meta = {
    id: 'narrative-sky',
    name: 'Narrative Sky Cloud',
    layer: 'base',
  };

  static getControlsSchema() {
    return [
      {
        key: 'narrativeMode',
        type: 'select',
        label: '하늘 서사 모드 (Story)',
        default: 'autoCycle',
        options: [
          { value: 'autoCycle', label: '전체 곡 서사 자동 (새벽→낮→노을→밤)' },
          { value: 'energyDriven', label: '음악 에너지 중심 (맑음 ↔ 폭풍/노을)' },
        ],
      },
      { key: 'cloudDistance', type: 'range', label: '구름과의 거리 (Distance)', min: 0.35, max: 2.5, step: 0.05, default: 1.0 },
      { key: 'godRayPower', type: 'range', label: '빛내림 (God Rays)', min: 0.0, max: 2.0, step: 0.1, default: 1.0 },
      { key: 'lightningPower', type: 'range', label: '번개 강도 (0=끄기)', min: 0.0, max: 1.5, step: 0.1, default: 0.0 },
      { key: 'narrativeSpeed', type: 'range', label: '바람/서사 감도', min: 0.3, max: 2.0, step: 0.1, default: 1.0 },
      { key: 'bgBlend', type: 'range', label: '배경 이미지 합성도', min: 0.0, max: 0.9, step: 0.05, default: 0.35 },
    ];
  }

  init() {
    this.timeAcc = 0;
    this.smoothEnergy = 0.25;
    this.smoothBright = 0.5;
    this.smoothDensity = 0.3;
    this.smoothBass = 0;
    this.lightningFlash = 0;
    this.lyricStormBias = 0; // +면 먹구름, -면 햇살

    this.glCanvas = document.createElement('canvas');
    this.glCanvas.width = 1152;
    this.glCanvas.height = 648;
    this.gl = this.glCanvas.getContext('webgl', { alpha: false, antialias: false, preserveDrawingBuffer: true });
    this.lastUploadedImg = null;
    this.hasBgTex = 0;
    this.bgImgWidth = 1;
    this.bgImgHeight = 1;

    if (this.gl) {
      this._initGL();
    }
  }

  _initGL() {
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
      uniform float u_energy;
      uniform float u_cloudMix; // 0: 새털(Cirrus) -> 0.5: 뭉게(FBM) -> 1.0: 적란운(Billow)
      uniform float u_density;
      uniform float u_cloudDistance;
      uniform float u_songSeed;
      uniform float u_godRayPower;
      uniform float u_lightning;
      uniform float u_starVis;
      uniform float u_sunHeight;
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
        mat2 rot = mat2(cos(0.5), sin(0.5), -sin(0.5), cos(0.5));
        for (int i = 0; i < 5; i++) {
          v += a * noise(p);
          p = rot * p * 2.02 + vec2(100.0);
          a *= 0.5;
        }
        return v;
      }

      float billowNoise(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 5; i++) {
          v += a * abs(noise(p) * 2.0 - 1.0);
          p = rot * p * 2.03;
          a *= 0.5;
        }
        return v;
      }

      float cirrusNoise(vec2 p) {
        vec2 sp = vec2(p.x * 0.25 - p.y * 0.8, p.y * 2.2 + p.x * 0.3);
        return pow(fbm(sp + vec2(fbm(p * 1.4))), 1.35);
      }

      float sampleCloudField(vec2 uv) {
        float cCirrus = cirrusNoise(uv * 1.15);
        float cFbm = fbm(uv);
        float cBillow = billowNoise(uv * 0.85);
        if (u_cloudMix < 0.5) {
          return mix(cCirrus, cFbm, u_cloudMix * 2.0);
        }
        return mix(cFbm, cBillow, (u_cloudMix - 0.5) * 2.0);
      }

      void main() {
        vec2 st = (gl_FragCoord.xy - 0.5 * u_resolution) / u_resolution.y;
        // 지평선 절단 없는 순수 하늘 천정(Upward Sky) 투영 + 구름 거리 연동
        vec2 skyCoord = st / (1.0 - clamp(st.y, -0.5, 0.5) * 0.36);
        float distScale = mix(0.22, 1.35, clamp((u_cloudDistance - 0.35) / 2.15, 0.0, 1.0));
        vec2 baseUV = skyCoord * distScale + vec2(u_songSeed * 1.37, u_songSeed * 2.91);

        vec2 warp = vec2(
          fbm(baseUV * 1.1 + vec2(2.3 + u_songSeed, 6.1)),
          fbm(baseUV * 1.1 + vec2(8.1, 1.4 + u_songSeed))
        ) * 0.55;
        vec2 warpedUV = baseUV + warp * 0.45;

        float accum = 0.0;
        for (int i = 0; i < 10; i++) {
          float fi = float(i) + 1.0;
          vec2 off = vec2(sin(fi * 13.57 + u_songSeed) * 16.0, cos(fi * 27.89 + u_songSeed) * 16.0);
          vec2 luv = warpedUV * (1.0 + (fi - 1.0) * 0.13) + off + vec2(u_time * (0.55 + fi * 0.05), u_time * 0.03);
          accum = max(accum, sampleCloudField(luv));
        }

        float thresh = mix(0.66, 0.22, clamp(u_density, 0.0, 1.0));
        float bassExp = u_bass * 0.12;
        float finalDensity = smoothstep(thresh - bassExp, thresh + 0.36, accum);

        // 하늘 전체 그라데이션 (수평선 없이 전체가 맑고 깊은 하늘)
        float skyGrad = clamp(v_uv.y, 0.0, 1.0);
        vec3 skyCol = mix(u_skyHorizon, u_skyZenith, skyGrad);

        // 밤하늘 별빛 (여명/밤하늘 서사 구간)
        if (u_starVis > 0.02) {
          vec2 starGrid = floor(gl_FragCoord.xy * 0.35);
          float starRand = hash(starGrid);
          if (starRand > 0.992) {
            float twinkle = 0.55 + 0.45 * sin(u_time * 18.0 + starRand * 100.0);
            skyCol += vec3(0.92, 0.96, 1.0) * u_starVis * twinkle * (1.0 - finalDensity * 0.85);
          }
        }

        // 태양 글로우 & 갓 레이 (God Rays)
        vec2 sunPos = vec2(sin(u_time * 0.12) * 0.22, mix(-0.08, 0.28, u_sunHeight));
        float sunDist = length(st - sunPos);
        float sunHalo = exp(-sunDist * 2.6) * (0.35 + u_energy * 0.22);
        skyCol += u_sunGlow * sunHalo;

        // 방사형 갓 레이 샘플링
        float godRay = 0.0;
        if (u_godRayPower > 0.05) {
          vec2 rayDir = (sunPos - st) * 0.09;
          vec2 raySt = st;
          for (int r = 0; r < 6; r++) {
            raySt += rayDir;
            vec2 rCoord = raySt / (1.0 - clamp(raySt.y, -0.5, 0.5) * 0.36);
            vec2 rUV = rCoord * distScale + vec2(u_time * 0.55 + u_songSeed * 1.37, u_songSeed * 2.91);
            float occ = smoothstep(thresh, thresh + 0.35, fbm(rUV));
            godRay += (1.0 - occ) * exp(-length(raySt - sunPos) * 1.4);
          }
          godRay = (godRay / 6.0) * u_godRayPower * (0.45 + u_energy * 0.65);
        }

        // 시퀀스 배경 이미지 블렌딩
        vec3 currentSky = skyCol;
        if (u_hasBgTexture > 0.5) {
          vec2 stScreen = gl_FragCoord.xy / u_resolution;
          float sAsp = u_resolution.x / u_resolution.y;
          float iAsp = u_imageResolution.x / max(1.0, u_imageResolution.y);
          vec2 bgUV = stScreen;
          if (sAsp > iAsp) {
            float s = iAsp / sAsp;
            bgUV.y = (bgUV.y - 0.5) * s + 0.5;
          } else {
            float s = sAsp / iAsp;
            bgUV.x = (bgUV.x - 0.5) * s + 0.5;
          }
          bgUV.y = 1.0 - bgUV.y;
          vec3 texCol = texture2D(u_bgTexture, clamp(bgUV, 0.0, 1.0)).rgb;
          currentSky = mix(skyCol, texCol, u_bgBlend);
        }

        // 구름 역광 & 실버 라이닝
        float lightSlope = fbm(warpedUV + vec2(0.04, 0.04)) - accum;
        float shadowFactor = clamp(0.42 + lightSlope * 2.5, 0.0, 1.0);
        float edgeGlow = pow(clamp(1.0 - abs(finalDensity - 0.5) * 2.0, 0.0, 1.0), 3.0) * 0.45;

        vec3 cloudCol = mix(u_cloudShadow, u_cloudLight, shadowFactor);
        cloudCol += u_cloudLight * edgeGlow * (1.0 + u_bass * 0.5);

        // 절정 구간 구름 내부 번개 (옵션 0이면 절대 실행 안됨)
        if (u_lightning > 0.01) {
          float boltNoise = smoothstep(0.42, 0.72, accum);
          cloudCol += vec3(0.68, 0.85, 1.0) * u_lightning * boltNoise * 1.25;
        }

        float cloudAlpha = clamp(finalDensity * 0.96, 0.0, 1.0);
        vec3 finalColor = mix(currentSky, cloudCol, cloudAlpha);
        finalColor += u_sunGlow * godRay * (1.0 - cloudAlpha * 0.55);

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

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(this.program, 'a_position');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    this.uniforms = {};
    [
      'u_resolution', 'u_time', 'u_bass', 'u_energy', 'u_cloudMix', 'u_density',
      'u_cloudDistance', 'u_songSeed', 'u_godRayPower', 'u_lightning', 'u_starVis', 'u_sunHeight', 'u_bgBlend',
      'u_skyZenith', 'u_skyHorizon', 'u_cloudLight', 'u_cloudShadow', 'u_sunGlow',
      'u_bgTexture', 'u_hasBgTexture', 'u_imageResolution',
    ].forEach((n) => {
      this.uniforms[n] = gl.getUniformLocation(this.program, n);
    });
  }

  _compileShader(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.error('[NarrativeSky Shader Error]', gl.getShaderInfoLog(sh));
      return null;
    }
    return sh;
  }

  _sampleSkyPalette(cyclePos) {
    const p = Math.max(0, Math.min(1, cyclePos));
    for (let i = 0; i < SKY_STAGES.length - 1; i++) {
      const a = SKY_STAGES[i];
      const b = SKY_STAGES[i + 1];
      if (p >= a.t && p <= b.t) {
        const localT = (p - a.t) / Math.max(0.001, b.t - a.t);
        const smoothT = localT * localT * (3 - 2 * localT);
        return {
          zenith: lerpVec3(a.zenith, b.zenith, smoothT),
          horizon: lerpVec3(a.horizon, b.horizon, smoothT),
          cloudLight: lerpVec3(a.cloudLight, b.cloudLight, smoothT),
          cloudShadow: lerpVec3(a.cloudShadow, b.cloudShadow, smoothT),
          sunGlow: lerpVec3(a.sunGlow, b.sunGlow, smoothT),
          starVis: lerp(a.starVis, b.starVis, smoothT),
        };
      }
    }
    return SKY_STAGES[SKY_STAGES.length - 1];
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

  render(ctx, { width, height, dt, audio, sequence, subtitle, storeState, params }) {
    if (!this.gl || !this.program) {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, width, height);
      return;
    }

    const bass = audio?.bass || 0;
    const isBeat = audio?.isBeat || false;
    const audioTime = audio?.currentTime || 0;
    const duration = Math.max(1, audio?.duration || storeState?.duration || 180);
    const songProgress = Math.max(0, Math.min(1, audioTime / duration));

    // 1. 전체 곡 사전 분석(songProfile) 조회 (현재 + 1.5초 선행)
    let targetEnergy = bass * 0.7;
    let targetBright = 0.55;
    let targetBeatDensity = 0.3;

    const prof = storeState?.songProfile;
    if (prof && prof.energyCurve?.length > 0) {
      const idx = Math.min(
        prof.energyCurve.length - 1,
        Math.max(0, Math.floor((audioTime + 1.2) * prof.sampleRateHz))
      );
      targetEnergy = prof.energyCurve[idx];
      targetBright = prof.brightnessCurve[idx];
      targetBeatDensity = prof.beatDensityCurve[idx];
    }

    // 2. 가사 감정 키워드 보조 보간
    let lyricBiasTarget = 0;
    if (subtitle?.text) {
      if (/(비|눈물|폭풍|어둠|슬픔|밤|먹구름)/.test(subtitle.text)) lyricBiasTarget = 0.22;
      else if (/(빛|태양|햇살|꿈|사랑|봄|하늘)/.test(subtitle.text)) lyricBiasTarget = -0.18;
    }
    this.lyricStormBias += (lyricBiasTarget - this.lyricStormBias) * Math.min(1, dt * 0.8);

    // 초저주파 스무딩 (갑작스러운 변화 없이 서서히 하늘이 변함)
    const slowLerp = Math.min(1, dt * 0.85);
    this.smoothEnergy += (targetEnergy - this.smoothEnergy) * slowLerp;
    this.smoothBright += (targetBright - this.smoothBright) * slowLerp;
    this.smoothDensity += (targetBeatDensity - this.smoothDensity) * slowLerp;
    this.smoothBass += (bass - this.smoothBass) * 0.16;

    // 절정 구간(energy > 0.68)에서 강한 비트 시 구름 내부 번개 트리거 (기본 0.0으로 꺼져 있음)
    const lightningCfg = params.lightningPower ?? 0.0;
    if (lightningCfg > 0.05 && this.smoothEnergy > 0.68 && isBeat && bass > 0.56) {
      this.lightningFlash = Math.max(this.lightningFlash, lightningCfg * 0.85);
    }
    this.lightningFlash *= Math.pow(0.84, dt * 60);

    // 바람 속도 연동
    const nSpeed = params.narrativeSpeed ?? 1.0;
    this.timeAcc += dt * (0.018 + this.smoothDensity * 0.025 + this.smoothEnergy * 0.018) * nSpeed;

    // 하늘 시간대 결정 (서사 자동 순환 vs 에너지 중심)
    const cyclePos = params.narrativeMode === 'energyDriven'
      ? Math.min(0.92, 0.25 + this.smoothEnergy * 0.55 + this.lyricStormBias * 0.3)
      : songProgress;
    const skyTheme = this._sampleSkyPalette(cyclePos);

    // 구름 형태: 잔잔함(새털) -> 중간(뭉게) -> 절정(적란운)
    const cloudMix = Math.max(0, Math.min(1, this.smoothEnergy * 1.15));
    // 구름 밀도: 엔딩(85% 이후)에서는 별이 보이도록 서서히 걷힘
    const endingClear = songProgress > 0.84 ? (songProgress - 0.84) / 0.16 : 0;
    const cloudDensity = Math.max(0.18, Math.min(0.88, 0.32 + this.smoothEnergy * 0.45 + this.lyricStormBias - endingClear * 0.35));

    // 배경 시퀀스 이미지 업로드
    const gl = this.gl;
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

    gl.viewport(0, 0, this.glCanvas.width, this.glCanvas.height);
    gl.useProgram(this.program);

    // 노래별 고유 지문(곡 길이·이름 해시)으로 곡마다 다른 구름 배치/구도 생성
    const songName = storeState?.audioName || 'default';
    let songSeed = (duration % 97) * 0.13;
    for (let i = 0; i < songName.length; i++) {
      songSeed = (songSeed + songName.charCodeAt(i) * 0.17) % 50.0;
    }

    const u = this.uniforms;
    gl.uniform2f(u.u_resolution, this.glCanvas.width, this.glCanvas.height);
    gl.uniform1f(u.u_time, this.timeAcc);
    gl.uniform1f(u.u_bass, this.smoothBass);
    gl.uniform1f(u.u_energy, this.smoothEnergy);
    gl.uniform1f(u.u_cloudMix, cloudMix);
    gl.uniform1f(u.u_density, cloudDensity);
    gl.uniform1f(u.u_cloudDistance, params.cloudDistance ?? 1.0);
    gl.uniform1f(u.u_songSeed, songSeed);
    gl.uniform1f(u.u_godRayPower, (params.godRayPower ?? 1.0) * (1.0 - endingClear * 0.8));
    gl.uniform1f(u.u_lightning, lightningCfg > 0.05 ? this.lightningFlash : 0.0);
    gl.uniform1f(u.u_starVis, skyTheme.starVis);
    gl.uniform1f(u.u_sunHeight, Math.sin(songProgress * Math.PI));
    gl.uniform1f(u.u_bgBlend, params.bgBlend ?? 0.35);

    gl.uniform3fv(u.u_skyZenith, skyTheme.zenith);
    gl.uniform3fv(u.u_skyHorizon, skyTheme.horizon);
    gl.uniform3fv(u.u_cloudLight, skyTheme.cloudLight);
    gl.uniform3fv(u.u_cloudShadow, skyTheme.cloudShadow);
    gl.uniform3fv(u.u_sunGlow, skyTheme.sunGlow);

    gl.uniform1i(u.u_bgTexture, 0);
    gl.uniform1f(u.u_hasBgTexture, this.hasBgTex);
    gl.uniform2f(u.u_imageResolution, this.bgImgWidth, this.bgImgHeight);

    gl.drawArrays(gl.TRIANGLES, 0, 6);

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
