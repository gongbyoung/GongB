import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export class SeaVoyageRenderer {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.modelPath = options.modelPath || './assets/models/sailboat_single.glb';
    this.skyPaths = options.skyPaths || {
      day: './assets/sky/day_sunset.png',
      dusk: './assets/sky/dusk_horizon.png',
      night: './assets/sky/night_moon.png'
    };

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(0x091321, 0.0042);
    this.scene.fog = this.fog;

    this.camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.5, 700);
    this.camera.position.set(0, 5.6, 18.5);

    this.params = {
      timeOfDay: 0.2,
      waveScale: 0.3,
      glitterScale: 1.25,
      buoyancy: 1.45,
      skyBlend: 0.25
    };
    this.travelZ = 0;

    this.shipPivot = new THREE.Group();
    this.scene.add(this.shipPivot);

    this._initLights();
    this._initSky();
    this._initSea();
    this._loadShip();
  }

  _initLights() {
    this.hemi = new THREE.HemisphereLight(0x8ec5fc, 0x071320, 0.9);
    this.sunLight = new THREE.DirectionalLight(0xfff0d4, 2.0);
    this.sunLight.position.set(0, 42, -140);
    this.lantern = new THREE.PointLight(0xffa94d, 2.2, 20, 1.5);
    this.lantern.position.set(0, 2.6, 0.4);
    this.scene.add(this.hemi, this.sunLight, this.lantern);
  }

  _initSky() {
    const loader = new THREE.TextureLoader();
    const loadTex = (p) => {
      const t = loader.load(p);
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.ClampToEdgeWrapping;
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };

    const skyGeo = new THREE.SphereGeometry(340, 64, 40);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uDayMix: { value: this.params.timeOfDay },
        uSkyBlend: { value: this.params.skyBlend },
        uTexDay: { value: loadTex(this.skyPaths.day) },
        uTexDusk: { value: loadTex(this.skyPaths.dusk) },
        uTexNight: { value: loadTex(this.skyPaths.night) }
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
        varying vec3 vDir;

        float hash21(vec2 p) {
          p = fract(p * vec2(234.34, 435.345));
          p += dot(p, p + 34.23);
          return fract(p.x * p.y);
        }

        void main() {
          vec3 d = normalize(vDir);
          float h = clamp(d.y, 0.0, 1.0);
          vec3 nightC = mix(vec3(0.04, 0.08, 0.16), vec3(0.01, 0.02, 0.05), pow(h, 0.7));
          vec3 duskC  = mix(vec3(0.45, 0.24, 0.22), vec3(0.07, 0.11, 0.22), pow(h, 0.65));
          vec3 dayC   = mix(vec3(0.55, 0.74, 0.89), vec3(0.15, 0.40, 0.70), pow(h, 0.55));
          float duskW = 1.0 - abs(uDayMix - 0.5) * 2.0;
          vec3 sky = mix(mix(nightC, dayC, uDayMix), duskC, duskW * 0.6);

          vec2 uv = vec2(atan(d.x, -d.z) / 6.2831853 + 0.5, clamp(h * 1.35, 0.02, 0.98));
          vec3 imgSky = mix(
            mix(texture2D(uTexNight, uv).rgb, texture2D(uTexDay, uv).rgb, uDayMix),
            texture2D(uTexDusk, uv).rgb,
            duskW * 0.55
          );
          sky = mix(sky, imgSky, uSkyBlend * smoothstep(0.02, 0.35, h));

          vec3 bodyDir = normalize(vec3(0.0, 0.23, -1.0));
          float ang = acos(clamp(dot(d, bodyDir), -1.0, 1.0));
          float disc = smoothstep(0.072, 0.054, ang);
          float halo = exp(-ang * 16.0) * 0.42;
          vec3 bodyCol = mix(vec3(0.9, 0.95, 1.0), vec3(1.0, 0.9, 0.72), uDayMix);
          sky += bodyCol * (disc * 1.2 + halo);

          if (uDayMix < 0.65 && h > 0.06) {
            vec2 g = floor(d.xz / (h + 0.38) * 240.0);
            float r = hash21(g);
            float tw = 0.6 + 0.4 * sin(uTime * 2.2 + r * 30.0);
            float st = step(0.9945, r) * tw * (1.0 - uDayMix / 0.65);
            sky += vec3(st * 0.85);
          }

          gl_FragColor = vec4(sky, 1.0);
        }
      `
    });
    this.scene.add(new THREE.Mesh(skyGeo, this.skyMat));
  }

  _initSea() {
    const geo = new THREE.PlaneGeometry(460, 460, 240, 240);
    geo.rotateX(-Math.PI / 2);

    this.seaMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uBass: { value: 0 },
        uMid: { value: 0 },
        uTreble: { value: 0 },
        uDayMix: { value: this.params.timeOfDay },
        uWaveScale: { value: this.params.waveScale },
        uGlitterScale: { value: this.params.glitterScale },
        uFogColor: { value: new THREE.Color(0x091321) }
      },
      vertexShader: `
        uniform float uTime, uBass, uWaveScale;
        varying vec3 vWorldPos;
        varying float vSwell;

        float swell(vec2 p, float t) {
          float s = 0.0;
          s += sin(p.x * 0.07 + p.y * 0.11 - t * 1.2) * 0.35;
          s += cos(p.x * 0.17 - p.y * 0.13 + t * 1.7) * 0.18;
          s += sin(p.y * 0.34 - t * 2.4) * 0.08;
          return s;
        }

        void main() {
          vec3 p = position;
          float amp = uWaveScale * (0.55 + uBass * 0.65);
          float h = swell(p.xz, uTime) * amp;
          p.y += h;
          vSwell = h;
          vec4 wp = modelMatrix * vec4(p, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime, uBass, uMid, uTreble, uDayMix, uWaveScale, uGlitterScale;
        uniform vec3 uFogColor;
        varying vec3 vWorldPos;
        varying float vSwell;

        float waveField(vec2 p, float t) {
          mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
          float f = 0.0;
          float a = 0.5;
          vec2 q = p;
          for (int i = 0; i < 5; i++) {
            q += vec2(sin(q.y * 0.7 + t * 1.1), cos(q.x * 0.7 - t * 1.3)) * 0.35;
            f += sin(q.x * 1.6 + q.y * 1.2 - t * (1.8 + float(i) * 0.55)) * a;
            q = rot * q * 1.58;
            a *= 0.56;
          }
          return f;
        }

        void main() {
          vec2 p = vWorldPos.xz * 0.38;
          float e = 0.08;
          float h0 = waveField(p, uTime);
          float hx = waveField(p + vec2(e, 0.0), uTime);
          float hz = waveField(p + vec2(0.0, e), uTime);
          float nAmp = (0.28 + uWaveScale * 0.45) * (0.85 + uMid * 0.35);
          vec3 n = normalize(vec3((h0 - hx) * nAmp * 6.0, 1.0, (h0 - hz) * nAmp * 6.0));

          vec3 vDir = normalize(cameraPosition - vWorldPos);
          vec3 lDir = normalize(vec3(0.0, 0.28, -1.0));
          vec3 hDir = normalize(lDir + vDir);

          vec3 deepNight = vec3(0.015, 0.05, 0.11);
          vec3 deepDay   = vec3(0.03, 0.21, 0.34);
          vec3 col = mix(deepNight, deepDay, uDayMix);

          float fresnel = pow(1.0 - max(dot(n, vDir), 0.0), 3.2);
          vec3 refl = mix(vec3(0.07, 0.15, 0.26), vec3(0.55, 0.78, 0.95), uDayMix);
          col = mix(col, refl, fresnel * 0.55);

          // 띠 형태로 흐르는 윤슬 (격자 점 제거)
          float pathMask = exp(-pow(vWorldPos.x * 0.085, 2.0));
          float specBand = pow(max(dot(n, hDir), 0.0), 42.0);
          float microRib = pow(max(dot(n, hDir), 0.0), 190.0) * (0.55 + 0.45 * sin(vWorldPos.z * 2.6 + uTime * 5.0));
          vec3 sunTint = mix(vec3(0.84, 0.92, 1.0), vec3(1.0, 0.90, 0.72), uDayMix);
          col += sunTint * (specBand * 0.55 + microRib * (1.2 + pathMask * 2.2)) * uGlitterScale * (0.8 + uTreble * 0.6);

          // 파도 능선 및 뱃머리 뒤 거품
          float crestFoam = smoothstep(0.42, 1.05, h0 + uBass * 0.18);
          float wakeDist = abs(vWorldPos.x) + max(0.0, vWorldPos.z) * 0.22;
          float wakeFoam = smoothstep(4.2, 0.3, wakeDist) * step(-24.0, vWorldPos.z) * step(vWorldPos.z, 3.0) * (0.45 + 0.55 * sin(vWorldPos.z * 3.0 + uTime * 6.0));
          col = mix(col, vec3(0.86, 0.93, 0.98), clamp((crestFoam * 0.35 + wakeFoam * 0.28) * (0.4 + uDayMix * 0.6), 0.0, 0.65));

          float dist = length(cameraPosition - vWorldPos);
          float fogF = 1.0 - exp(-pow(dist * 0.0044, 2.0));
          gl_FragColor = vec4(mix(col, uFogColor, clamp(fogF, 0.0, 1.0)), 1.0);
        }
      `
    });
    this.scene.add(new THREE.Mesh(geo, this.seaMat));
  }

  _loadShip() {
    new GLTFLoader().load(this.modelPath, (gltf) => {
      const model = gltf.scene;
      model.traverse((obj) => {
        if (obj.isMesh) {
          const isSail = /sail|object_6|object_7/i.test(obj.name);
          obj.material = new THREE.MeshStandardMaterial({
            color: isSail ? 0xf3f5f8 : 0x26201b,
            roughness: isSail ? 0.82 : 0.48,
            metalness: 0.06
          });
        }
      });
      model.scale.setScalar(1.2);
      this.shipPivot.add(model);
    });
  }

  updateParams(next) {
    Object.assign(this.params, next);
    this.skyMat.uniforms.uDayMix.value = this.params.timeOfDay;
    this.skyMat.uniforms.uSkyBlend.value = this.params.skyBlend;
    this.seaMat.uniforms.uDayMix.value = this.params.timeOfDay;
    this.seaMat.uniforms.uWaveScale.value = this.params.waveScale;
    this.seaMat.uniforms.uGlitterScale.value = this.params.glitterScale;

    const fogCol = new THREE.Color().lerpColors(
      new THREE.Color(0x070e1a),
      new THREE.Color(0x4b6e8e),
      this.params.timeOfDay
    );
    this.fog.color.copy(fogCol);
    this.seaMat.uniforms.uFogColor.value.copy(fogCol);
    this.sunLight.intensity = 0.45 + this.params.timeOfDay * 2.2;
    this.lantern.intensity = (1.0 - this.params.timeOfDay) * 2.5;
  }

  resize(w, h) {
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
  }

  render(dt, audio) {
    this.travelZ += (4.0 + audio.bass * 10) * dt;
    this.seaMat.uniforms.uTime.value = this.travelZ * 0.25;
    this.seaMat.uniforms.uBass.value = audio.bass;
    this.seaMat.uniforms.uMid.value = audio.mid;
    this.seaMat.uniforms.uTreble.value = audio.treble;
    this.skyMat.uniforms.uTime.value = this.travelZ * 0.06;

    const bobY = this.params.buoyancy + Math.sin(this.travelZ * 0.18) * (0.12 + audio.bass * 0.16);
    const heelZ = -0.14 + Math.sin(this.travelZ * 0.12) * 0.03 - audio.mid * 0.04;
    this.shipPivot.position.set(0, bobY, 0);
    this.shipPivot.rotation.set(0.02, 0, heelZ);

    this.camera.lookAt(0, bobY + 2.3, -18);
    this.renderer.render(this.scene, this.camera);
  }
}
