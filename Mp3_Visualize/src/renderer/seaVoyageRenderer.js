import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export class SeaVoyageRenderer {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.modelPath = options.modelPath || './assets/models/sailboat_single.glb';
    this.skyPaths = options.skyPaths || {
      day: './assets/sky/day_sunset.png',
      dusk: './assets/sky/dusk_horizon.png',
      night: './assets/sky/night_moon.png',
      moonCrater: './assets/sky/moon_crater.webp',
      dayMoon: './assets/sky/day_moon.png',
      sunHorizon: './assets/sky/sun_horizon.jpg'
    };

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(0x1b334d, 0.0038);
    this.scene.fog = this.fog;

    this.camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.5, 750);
    this.camera.position.set(0, 5.8, 19);

    this.params = {
      timeOfDay: options.timeOfDay ?? 0.55,
      waveScale: options.waveScale ?? 0.35,
      rippleScale: options.rippleScale ?? 1.5,
      glitterScale: options.glitterScale ?? 1.2,
      buoyancy: options.buoyancy ?? 0.0,
      heelAngle: options.heelAngle ?? 0.0,
      skyBlend: options.skyBlend ?? 0.35
    };

    this.travelZ = 0;
    this.simTime = 0;
    this.shipX = 0;
    this.shipZ = 0;

    this.shipPivot = new THREE.Group();
    this.shipModelRoot = new THREE.Group();
    this.shipPivot.add(this.shipModelRoot);
    this.scene.add(this.shipPivot);

    this._initLights();
    this._initSky();
    this._initSea();
    this._initSprayParticles();
    this._loadShip();
  }

  _initLights() {
    this.hemi = new THREE.HemisphereLight(0x9ec8f0, 0x0b1a2a, 1.0);
    this.sunLight = new THREE.DirectionalLight(0xfff2d6, 2.3);
    this.sunLight.position.set(0, 46, -140);
    this.lantern = new THREE.PointLight(0xffae52, 1.5, 18, 1.5);
    this.lantern.position.set(0, 2.4, 0.5);
    this.scene.add(this.hemi, this.sunLight, this.lantern);
  }

  _initSky() {
    const loader = new THREE.TextureLoader();
    const loadTex = (p, fallbackPath = null, clampAll = false) => {
      const tex = loader.load(
        p,
        undefined,
        undefined,
        () => {
          if (fallbackPath) {
            loader.load(fallbackPath, (fbTex) => {
              tex.image = fbTex.image;
              tex.needsUpdate = true;
            });
          }
        }
      );
      tex.wrapS = clampAll ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };

    const skyGeo = new THREE.SphereGeometry(360, 64, 40);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uDayMix: { value: this.params.timeOfDay },
        uSkyBlend: { value: this.params.skyBlend },
        uTexDay: { value: loadTex(this.skyPaths.day) },
        uTexDusk: { value: loadTex(this.skyPaths.dusk) },
        uTexNight: { value: loadTex(this.skyPaths.night) },
        uTexMoonCrater: { value: loadTex(this.skyPaths.moonCrater, this.skyPaths.night, true) },
        uTexDayMoon: { value: loadTex(this.skyPaths.dayMoon, this.skyPaths.dusk, true) },
        uTexSunHorizon: { value: loadTex(this.skyPaths.sunHorizon, this.skyPaths.day, true) }
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime, uDayMix, uSkyBlend;
        uniform sampler2D uTexDay, uTexDusk, uTexNight;
        uniform sampler2D uTexMoonCrater, uTexDayMoon, uTexSunHorizon;
        varying vec3 vDir;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float noise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        float fbmCloud(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          mat2 m = mat2(0.8, -0.6, 0.6, 0.8);
          for (int i = 0; i < 5; i++) {
            v += a * noise2(p);
            p = m * p * 2.03 + vec2(13.1, 7.7);
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 d = normalize(vDir);
          float h = clamp(d.y, 0.0, 1.0);

          vec3 nightC = mix(vec3(0.05, 0.09, 0.18), vec3(0.01, 0.02, 0.05), pow(h, 0.7));
          vec3 duskC  = mix(vec3(0.55, 0.28, 0.24), vec3(0.08, 0.12, 0.24), pow(h, 0.65));
          vec3 dayC   = mix(vec3(0.56, 0.74, 0.88), vec3(0.18, 0.43, 0.70), pow(h, 0.55));
          float duskW = 1.0 - abs(uDayMix - 0.5) * 2.0;
          vec3 sky = mix(mix(nightC, dayC, uDayMix), duskC, duskW * 0.65);

          // 절차적 구름 레이어 (원근 투영 기반)
          if (d.y > 0.01) {
            vec2 cUv = d.xz / (d.y + 0.18) * 1.35 + vec2(uTime * 0.012, -uTime * 0.008);
            float c1 = fbmCloud(cUv);
            float c2 = fbmCloud(cUv * 2.3 - vec2(uTime * 0.02, 0.0));
            float cloudMask = smoothstep(0.52, 0.82, c1 * 0.75 + c2 * 0.25) * smoothstep(0.01, 0.22, d.y);
            vec3 cloudLight = mix(vec3(0.22, 0.28, 0.38), vec3(0.96, 0.97, 0.99), uDayMix);
            vec3 cloudShade = mix(vec3(0.06, 0.09, 0.16), vec3(0.45, 0.57, 0.70), uDayMix);
            vec3 cloudCol = mix(cloudShade, cloudLight, smoothstep(0.45, 0.85, c2));
            sky = mix(sky, cloudCol, cloudMask * 0.68);
          }

          // 선택적 배경 사진 블렌딩 (skyBlend 슬라이더가 0~1 전체에서 명확히 반영)
          vec2 pUv = vec2(atan(d.x, -d.z) / 6.2831853 + 0.5, clamp(h * 1.45, 0.02, 0.98));
          vec3 imgSky = mix(
            mix(texture2D(uTexNight, pUv).rgb, texture2D(uTexDay, pUv).rgb, uDayMix),
            texture2D(uTexDusk, pUv).rgb,
            duskW * 0.55
          );
          sky = mix(sky, imgSky, clamp(uSkyBlend, 0.0, 1.0) * 0.72 * smoothstep(0.0, 0.45, h));

          // 정중앙 상단 달(moon_crater.webp / 낮·박명 day_moon.png) -> 석양 태양(sun_horizon.jpg + 부드러운 글로우)
          vec3 bodyDir = normalize(vec3(0.0, 0.24, -1.0));
          vec3 bodyRight = normalize(cross(vec3(0.0, 1.0, 0.0), bodyDir));
          vec3 bodyUp = normalize(cross(bodyDir, bodyRight));
          float ang = acos(clamp(dot(d, bodyDir), -1.0, 1.0));
          float discRadius = 0.068;
          float discMask = smoothstep(discRadius, discRadius * 0.88, ang);

          vec2 discUv = clamp(
            vec2(dot(d, bodyRight), dot(d, bodyUp)) / (discRadius * 2.0) + 0.5,
            0.0, 1.0
          );

          // 달 크레이터 질감 (밤 moon_crater.webp, 낮/박명 day_moon.png 확대 크롭)
          vec2 nightMoonUv = (discUv - 0.5) * 0.88 + 0.5;
          vec2 dayMoonUv = (discUv - 0.5) * 0.39 + 0.5;
          vec3 moonNightTex = texture2D(uTexMoonCrater, nightMoonUv).rgb;
          vec3 moonDayTex = texture2D(uTexDayMoon, dayMoonUv).rgb;

          // 검은 배경 테두리 없이 크레이터 밝기만 살려 하늘에 자연스럽게 합성
          float nightLuma = dot(moonNightTex, vec3(0.299, 0.587, 0.114));
          float craterDetail = smoothstep(0.06, 0.88, nightLuma);
          vec3 moonNightLit = mix(sky * 0.45, moonNightTex * 1.35 + vec3(0.06, 0.08, 0.12), craterDetail);
          vec3 moonCol = mix(moonNightLit, moonDayTex * 1.06, smoothstep(0.22, 0.62, uDayMix));
          float moonHalo = exp(-ang * 16.0) * 0.22 * (1.0 - smoothstep(0.55, 0.9, uDayMix));

          // 태양 석양 수평선 톤 (sun_horizon.jpg 색감 + 부드러운 이중 글로우)
          vec3 sunHorizonSample = texture2D(uTexSunHorizon, vec2(0.5, 0.45)).rgb;
          vec3 sunHorizonTone = mix(vec3(1.0, 0.54, 0.22), vec3(1.0, 0.86, 0.56), smoothstep(0.45, 0.95, uDayMix));
          vec3 sunCoreCol = mix(sunHorizonSample * 1.5, sunHorizonTone, 0.55) * 1.35;
          float sunSoftGlow = exp(-ang * 9.0) * 0.58 + exp(-ang * 2.6) * 0.25;

          float sunMix = smoothstep(0.38, 0.72, uDayMix);
          vec3 finalBody = mix(moonCol, sunCoreCol, sunMix);
          vec3 finalGlow = mix(vec3(0.76, 0.86, 1.0) * moonHalo, sunHorizonTone * sunSoftGlow, sunMix);
          float bodyAlpha = discMask * mix(smoothstep(0.03, 0.16, nightLuma + smoothstep(0.22, 0.62, uDayMix)), 0.92, sunMix);
          sky = mix(sky, finalBody, bodyAlpha) + finalGlow;

          // 밤하늘 별
          if (uDayMix < 0.62 && h > 0.08) {
            vec2 g = floor(d.xz / (h + 0.42) * 230.0);
            float r = hash21(g);
            float tw = 0.6 + 0.4 * sin(uTime * 2.1 + r * 30.0);
            sky += vec3(step(0.995, r) * tw * (1.0 - uDayMix / 0.62) * 0.8);
          }

          gl_FragColor = vec4(sky, 1.0);
        }
      `
    });
    this.scene.add(new THREE.Mesh(skyGeo, this.skyMat));
  }

  _initSea() {
    const geo = new THREE.PlaneGeometry(460, 460, 220, 220);
    geo.rotateX(-Math.PI / 2);

    this.seaMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uBass: { value: 0 },
        uMid: { value: 0 },
        uTreble: { value: 0 },
        uDayMix: { value: this.params.timeOfDay },
        uWaveScale: { value: this.params.waveScale },
        uRippleScale: { value: this.params.rippleScale },
        uGlitterScale: { value: this.params.glitterScale },
        uShipPos: { value: new THREE.Vector2(0, 0) },
        uFogColor: { value: new THREE.Color(0x1b334d) }
      },
      vertexShader: `
        uniform float uTime, uBass, uWaveScale;
        varying vec3 vWorldPos;
        varying float vSwell;

        float swell(vec2 p, float t) {
          float s = 0.0;
          s += sin(p.x * 0.08 + p.y * 0.12 - t * 1.3) * 0.32;
          s += cos(p.x * 0.19 - p.y * 0.15 + t * 1.9) * 0.16;
          s += sin(p.y * 0.37 - t * 2.7) * 0.07;
          return s;
        }

        void main() {
          vec3 p = position;
          float h = swell(p.xz, uTime) * uWaveScale * (0.6 + uBass * 0.9);
          p.y += h;
          vSwell = h;
          vec4 wp = modelMatrix * vec4(p, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime, uBass, uMid, uTreble, uDayMix, uWaveScale, uRippleScale, uGlitterScale;
        uniform vec2 uShipPos;
        uniform vec3 uFogColor;
        varying vec3 vWorldPos;
        varying float vSwell;

        float hash21(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 34.5);
          return fract(p.x * p.y);
        }

        float noise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
            mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }

        float rippleField(vec2 p, float t) {
          mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
          float h = 0.0;
          float a = 0.55;
          vec2 q = p;
          for (int i = 0; i < 6; i++) {
            float n = noise2(q * 1.4 + vec2(t * 0.9, -t * 1.2));
            h += (sin(q.x * 2.1 + q.y * 1.7 - t * (2.0 + float(i) * 0.6) + n * 2.4)) * a;
            q = rot * q * 1.65;
            a *= 0.54;
          }
          return h;
        }

        // 실제 배 뒤 켈빈 항적(Kelvin V-Wake) 높이장 -> 수면 노멀 교란용
        float kelvinWakeHeight(vec2 r, float t) {
          float sternZ = r.y; // +Z가 선미 뒤
          if (sternZ < -0.5 || sternZ > 36.0) return 0.0;
          float env = smoothstep(-0.4, 2.0, sternZ) * (1.0 - smoothstep(14.0, 35.0, sternZ));
          // 19.5도 켈빈 V자 확산 파동 (A/V자 팔)
          float armPos = 0.42 + max(0.0, sternZ) * 0.34;
          float distToArm = abs(abs(r.x) - armPos);
          float armWave = sin(distToArm * 3.8 - t * 4.2) * exp(-distToArm * 1.15);
          // 선미 중앙 횡파(transverse wave)
          float centerEnv = exp(-pow(r.x / (0.8 + sternZ * 0.26), 2.0));
          float transWave = sin(sternZ * 2.6 - t * 4.8) * centerEnv * 0.45;
          return (armWave + transWave) * env;
        }

        float fbmFoam(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          mat2 m = mat2(0.8, -0.6, 0.6, 0.8);
          for (int i = 0; i < 4; i++) {
            v += a * noise2(p);
            p = m * p * 2.15 + vec2(7.3, 11.1);
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec2 rel = vWorldPos.xz - uShipPos;
          vec2 p = rel * 0.42;
          float e = 0.09;
          float h0 = rippleField(p, uTime);
          float hx = rippleField(p + vec2(e, 0.0), uTime);
          float hz = rippleField(p + vec2(0.0, e), uTime);

          // 켈빈 V자 항적 물결 노멀 추가 (실제 물결이 빛을 반사하도록)
          float wk0 = kelvinWakeHeight(rel, uTime);
          float wkx = kelvinWakeHeight(rel + vec2(0.14, 0.0), uTime);
          float wkz = kelvinWakeHeight(rel + vec2(0.0, 0.14), uTime);

          float rAmp = (0.35 + uWaveScale * 0.5) * uRippleScale * (0.85 + uMid * 0.45);
          vec3 n = normalize(vec3(
            (h0 - hx) * rAmp * 6.5 + (wk0 - wkx) * 1.85,
            1.0,
            (h0 - hz) * rAmp * 6.5 + (wk0 - wkz) * 1.85
          ));

          vec3 vDir = normalize(cameraPosition - vWorldPos);
          vec3 lDir = normalize(vec3(0.0, 0.30, -1.0));
          vec3 hDir = normalize(lDir + vDir);

          // 잉크 톤을 피하기 위해 깊은 수색 + 미세 노이즈 변조
          float texVar = noise2(rel * 0.14 + vec2(0.0, -uTime * 0.45));
          vec3 nightDeep = vec3(0.012, 0.045, 0.095) * (0.85 + texVar * 0.35);
          vec3 dayDeep   = vec3(0.018, 0.14, 0.24) * (0.85 + texVar * 0.35);
          vec3 col = mix(nightDeep, dayDeep, uDayMix);

          // 프레넬 반사 (과도한 하늘색 덮기 억제)
          float fresnel = pow(1.0 - max(dot(n, vDir), 0.0), 4.2);
          vec3 refl = mix(vec3(0.06, 0.14, 0.24), vec3(0.32, 0.52, 0.68), uDayMix);
          col = mix(col, refl, fresnel * 0.36);

          // 자잘한 윤슬 (수면 경로 중심)
          float pathMask = exp(-pow(rel.x * 0.09, 2.0));
          float specLine = pow(max(dot(n, hDir), 0.0), 70.0);
          float microSpark = pow(max(dot(n, hDir), 0.0), 260.0) * noise2(rel * 2.2 + uTime * 3.5);
          vec3 sunTint = mix(vec3(0.82, 0.92, 1.0), vec3(1.0, 0.92, 0.78), uDayMix);
          col += sunTint * (specLine * 0.35 + microSpark * (1.4 + pathMask * 2.4)) * uGlitterScale * (0.7 + uTreble * 0.8);

          // 사실적인 선미 뒤 A/V자 레이스 거품(wakeFoam)
          float sternZ = rel.y;
          float wakeEnv = smoothstep(0.4, 2.2, sternZ) * (1.0 - smoothstep(10.0, 32.0, sternZ));
          float vArmPos = 0.42 + max(0.0, sternZ) * 0.34;
          float vArmThin = exp(-pow((abs(rel.x) - vArmPos) * 2.3, 2.0));
          float propWash = exp(-pow(rel.x * 1.45, 2.0)) * (1.0 - smoothstep(2.5, 14.0, sternZ));

          // 고주파 레이스(lacy) 거품 패턴
          vec2 foamUv = vec2(rel.x * 2.4, sternZ * 1.6 - uTime * 3.2);
          float f1 = fbmFoam(foamUv);
          float f2 = fbmFoam(foamUv * 2.6 + vec2(3.1, -uTime * 1.5));
          float lacyFoam = smoothstep(0.46, 0.72, f1 * 0.65 + f2 * 0.35 + uBass * 0.08);
          float fineBubbles = smoothstep(0.58, 0.82, f2);

          float wakeShape = (vArmThin * 0.95 + propWash * 0.85) * wakeEnv;
          float wakeFoam = clamp(wakeShape * (lacyFoam * 0.85 + fineBubbles * 0.35), 0.0, 0.92);

          // 거품 주변 수면의 청록색 기포 산란 (수중 거품 느낌)
          float aeratedTint = clamp(wakeShape * 0.55 * (1.0 - wakeFoam), 0.0, 0.45);
          col = mix(col, mix(vec3(0.05, 0.22, 0.32), vec3(0.12, 0.44, 0.54), uDayMix), aeratedTint);

          // 잔잔한 파도 능선 거품
          float crestFoam = smoothstep(0.72, 1.35, h0 + uBass * 0.22) * 0.22;
          float totalFoam = clamp(wakeFoam + crestFoam, 0.0, 0.92);
          vec3 foamLit = mix(vec3(0.72, 0.82, 0.90), vec3(0.96, 0.98, 1.0), uDayMix * 0.7 + 0.3);
          col = mix(col, foamLit, totalFoam);

          float dist = length(cameraPosition - vWorldPos);
          float fogF = 1.0 - exp(-pow(dist * 0.004, 2.0));
          gl_FragColor = vec4(mix(col, uFogColor, clamp(fogF, 0.0, 1.0)), 1.0);
        }
      `
    });
    this.scene.add(new THREE.Mesh(geo, this.seaMat));
  }

  _initSprayParticles() {
    // 배 위 물보라는 최소화하고 선미 수면 뒤쪽에만 미세한 물보라 유지
    this.sprayCount = 48;
    const pos = new Float32Array(this.sprayCount * 3);
    this.sprayVel = new Float32Array(this.sprayCount * 3);
    this.sprayLife = new Float32Array(this.sprayCount);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.sprayMat = new THREE.PointsMaterial({
      color: 0xeef7ff,
      size: 0.10,
      transparent: true,
      opacity: 0.24,
      depthWrite: false
    });
    this.sprayPoints = new THREE.Points(geo, this.sprayMat);
    this.scene.add(this.sprayPoints);

    for (let i = 0; i < this.sprayCount; i++) {
      this._resetSpray(i, Math.random());
    }
  }

  _resetSpray(i, lifeInit = 0) {
    const side = Math.random() < 0.5 ? -1 : 1;
    // 선미 뒤 수면 근처(+Z)로 한정하여 배 위를 덮지 않도록 처리
    this.sprayPoints.geometry.attributes.position.array[i * 3] = this.shipX + side * (0.25 + Math.random() * 0.85);
    this.sprayPoints.geometry.attributes.position.array[i * 3 + 1] = this.sampleWaveHeight(this.shipX, this.shipZ) + 0.05;
    this.sprayPoints.geometry.attributes.position.array[i * 3 + 2] = this.shipZ + 2.2 + Math.random() * 2.5;

    this.sprayVel[i * 3] = side * (0.25 + Math.random() * 0.65);
    this.sprayVel[i * 3 + 1] = 0.25 + Math.random() * 0.55;
    this.sprayVel[i * 3 + 2] = 1.8 + Math.random() * 2.2;
    this.sprayLife[i] = lifeInit;
  }

  _loadShip() {
    new GLTFLoader().load(this.modelPath, (gltf) => {
      const model = gltf.scene;
      model.traverse((obj) => {
        if (obj.isMesh) {
          const isSail = /sail|object_6|object_7/i.test(obj.name);
          obj.material = new THREE.MeshStandardMaterial({
            color: isSail ? 0xf5f7fa : 0x2a231d,
            roughness: isSail ? 0.82 : 0.48,
            metalness: 0.06
          });
        }
      });

      // 바운딩 박스 기준 흘수선(바닥 기준) 보정
      const box = new THREE.Box3().setFromObject(model);
      model.position.y -= box.min.y;
      model.scale.setScalar(1.2);
      this.shipModelRoot.clear();
      this.shipModelRoot.add(model);
    });
  }

  sampleWaveHeight(x, z, bass = 0) {
    const t = this.simTime;
    const s =
      Math.sin(x * 0.08 + z * 0.12 - t * 1.3) * 0.32 +
      Math.cos(x * 0.19 - z * 0.15 + t * 1.9) * 0.16 +
      Math.sin(z * 0.37 - t * 2.7) * 0.07;
    return s * this.params.waveScale * (0.6 + bass * 0.9);
  }

  updateParams(next) {
    Object.assign(this.params, next);
    this.skyMat.uniforms.uDayMix.value = this.params.timeOfDay;
    this.skyMat.uniforms.uSkyBlend.value = this.params.skyBlend;
    this.seaMat.uniforms.uDayMix.value = this.params.timeOfDay;
    this.seaMat.uniforms.uWaveScale.value = this.params.waveScale;
    this.seaMat.uniforms.uRippleScale.value = this.params.rippleScale;
    this.seaMat.uniforms.uGlitterScale.value = this.params.glitterScale;

    // buoyancy·heelAngle 변경 시 즉시 선박 변환에도 반영되도록 상태 동기화
    if (this.shipPivot) {
      const baseH = this.sampleWaveHeight(this.shipX, this.shipZ, 0);
      this.shipPivot.position.y = baseH + this.params.buoyancy - 0.55;
      this.shipPivot.rotation.z = this.params.heelAngle;
    }

    const fogCol = new THREE.Color().lerpColors(
      new THREE.Color(0x0c192b),
      new THREE.Color(0x6d93b3),
      this.params.timeOfDay
    );
    this.fog.color.copy(fogCol);
    this.seaMat.uniforms.uFogColor.value.copy(fogCol);
    this.sunLight.intensity = 0.5 + this.params.timeOfDay * 2.1;
    this.lantern.intensity = (1.0 - this.params.timeOfDay) * 2.2;
  }

  resize(w, h) {
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
  }

  render(dt, audio) {
    const energy = audio.bass * 0.6 + audio.mid * 0.4;
    this.simTime += dt * (0.85 + energy * 1.35);
    this.travelZ += (4.0 + audio.bass * 10.0) * dt;

    // 1. 음악 분석 기반 배의 좌우·앞뒤 이동
    this.shipX = Math.sin(this.simTime * 0.55) * (0.65 + audio.mid * 1.1);
    this.shipZ = Math.cos(this.simTime * 0.42) * (0.45 + audio.bass * 0.9);

    // 2. 파도 높이 샘플링 + 흘수선(buoyancy) + 기울기(heelAngle) + waveScale 반영
    const hCenter = this.sampleWaveHeight(this.shipX, this.shipZ, audio.bass);
    const hAhead  = this.sampleWaveHeight(this.shipX, this.shipZ - 1.5, audio.bass);
    const hSide   = this.sampleWaveHeight(this.shipX + 1.2, this.shipZ, audio.bass);

    const wavePitch = Math.atan2(hAhead - hCenter, 1.5);
    const waveRoll  = Math.atan2(hSide - hCenter, 1.2);

    this.shipPivot.position.set(this.shipX, hCenter + this.params.buoyancy - 0.55, this.shipZ);
    this.shipPivot.rotation.set(
      wavePitch + Math.sin(this.simTime * 0.8) * 0.03,
      Math.sin(this.simTime * 0.35) * 0.06,
      this.params.heelAngle + waveRoll * 0.6 + Math.sin(this.simTime * 1.1) * (0.03 + audio.mid * 0.06)
    );

    this.lantern.position.set(this.shipX, this.shipPivot.position.y + 2.2, this.shipZ + 0.5);

    // 3. 바다·하늘 셰이더 업데이트 (waveScale, skyBlend 누락 없이 매 프레임 동기화)
    this.seaMat.uniforms.uTime.value = this.simTime;
    this.seaMat.uniforms.uBass.value = audio.bass;
    this.seaMat.uniforms.uMid.value = audio.mid;
    this.seaMat.uniforms.uTreble.value = audio.treble;
    this.seaMat.uniforms.uWaveScale.value = this.params.waveScale;
    this.seaMat.uniforms.uShipPos.value.set(this.shipX, this.shipZ);
    this.skyMat.uniforms.uTime.value = this.simTime;
    this.skyMat.uniforms.uSkyBlend.value = this.params.skyBlend;

    // 4. 선미 물보라 파티클 업데이트 (최소화)
    const pArr = this.sprayPoints.geometry.attributes.position.array;
    const burst = 0.25 + audio.bass * 0.75 + audio.treble * 0.45;
    for (let i = 0; i < this.sprayCount; i++) {
      this.sprayLife[i] += dt * (0.9 + burst * 0.4);
      pArr[i * 3]     += this.sprayVel[i * 3] * dt * burst;
      pArr[i * 3 + 1] += this.sprayVel[i * 3 + 1] * dt * burst;
      pArr[i * 3 + 2] += this.sprayVel[i * 3 + 2] * dt * burst;
      this.sprayVel[i * 3 + 1] -= 3.6 * dt;

      if (this.sprayLife[i] > 1.0 || pArr[i * 3 + 1] < hCenter - 0.3) {
        this._resetSpray(i, 0);
      }
    }
    this.sprayPoints.geometry.attributes.position.needsUpdate = true;
    this.sprayMat.size = 0.08 + audio.treble * 0.08;

    // 5. 카메라 추종
    this.camera.position.x = THREE.MathUtils.lerp(this.camera.position.x, this.shipX * 0.45, 0.08);
    this.camera.lookAt(this.shipX * 0.35, this.shipPivot.position.y + 2.3, -18);
    this.renderer.render(this.scene, this.camera);
  }
}
