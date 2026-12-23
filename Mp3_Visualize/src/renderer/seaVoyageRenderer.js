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

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: "high-performance"
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;

    this.scene = new THREE.Scene();
    
    // 안개 추가 (수평선과 바다 경계를 부드럽게 결합)
    this.scene.fog = new THREE.FogExp2(0x0a111e, 0.007);

    this.camera = new THREE.PerspectiveCamera(52, 16 / 9, 0.5, 600);
    this.camera.position.set(0, 5.8, 17);

    this.timeOfDay = 0.2; // 0 = 밤, 0.5 = 노을, 1 = 낮
    this.travelZ = 0;
    this.shipPivot = new THREE.Group();
    this.scene.add(this.shipPivot);

    this._initLights();
    this._initSkyAndCelestials();
    this._initSeaShader();
    this._loadShip();
  }

  _initLights() {
    // 환경광 & 반사광
    this.hemi = new THREE.HemisphereLight(0x6080a0, 0x050a12, 0.6);
    this.scene.add(this.hemi);

    // 주 광원 (해/달)
    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 3.0);
    this.sunLight.position.set(0, 45, -120);
    this.scene.add(this.sunLight);

    // 후방/측면 림 라이트 (배의 실루엣 입체감 부여)
    this.rimLight = new THREE.DirectionalLight(0xa5d8ff, 1.2);
    this.rimLight.position.set(20, 15, 30);
    this.scene.add(this.rimLight);

    // 따뜻한 랜턴 포인트 라이트 (배 위치)
    this.lanternLight = new THREE.PointLight(0xff9d3b, 4.0, 25, 1.2);
    this.lanternLight.position.set(0, 2.5, 1);
    this.scene.add(this.lanternLight);
  }

  _initSkyAndCelestials() {
    const loader = new THREE.TextureLoader();
    const texDay = loader.load(this.skyPaths.day);
    const texDusk = loader.load(this.skyPaths.dusk);
    const texNight = loader.load(this.skyPaths.night);

    // 하늘 돔 (대기 셰이더)
    const skyGeo = new THREE.SphereGeometry(300, 64, 40);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uDayMix: { value: this.timeOfDay },
        uTexDay: { value: texDay },
        uTexDusk: { value: texDusk },
        uTexNight: { value: texNight },
        uTime: { value: 0 }
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uDayMix;
        uniform float uTime;
        uniform sampler2D uTexDay;
        uniform sampler2D uTexDusk;
        uniform sampler2D uTexNight;
        varying vec2 vUv;
        varying vec3 vWorldPos;

        // 단순 노이즈로 은은한 별 깜빡임 생성
        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }

        void main() {
          vec3 d = texture2D(uTexDay, vUv).rgb;
          vec3 k = texture2D(uTexDusk, vUv).rgb;
          vec3 n = texture2D(uTexNight, vUv).rgb;

          // 시간대에 따른 하늘 혼합
          float duskW = 1.0 - abs(uDayMix - 0.5) * 2.0;
          vec3 baseSky = mix(n, d, clamp(uDayMix, 0.0, 1.0));
          vec3 col = mix(baseSky, k, clamp(duskW * 0.75, 0.0, 1.0));

          // 수평선 부드러운 대기 안개 효과 (바다 경계선 자연스럽게)
          float horizonFactor = smoothstep(-20.0, 45.0, vWorldPos.y);
          vec3 horizonGlow = mix(vec3(0.04, 0.08, 0.16), vec3(0.12, 0.15, 0.22), uDayMix);
          col = mix(horizonGlow, col, horizonFactor);

          // 밤하늘 미세한 별 반짝임 레이어 추가
          if (uDayMix < 0.5) {
            float starMask = smoothstep(0.985, 1.0, hash(vUv * 450.0));
            float twinkle = 0.5 + 0.5 * sin(uTime * 3.0 + hash(vUv * 100.0) * 6.28);
            vec3 stars = vec3(starMask * twinkle * (1.0 - uDayMix * 2.0));
            col += stars * 0.8;
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    this.scene.add(new THREE.Mesh(skyGeo, this.skyMat));

    // 천체 앵커 (광륜/글로우가 있는 태양과 달)
    this.celestialAnchor = new THREE.Group();
    this.celestialAnchor.position.set(0, 36, -150);

    // 태양 + 코로나 글로우
    const sunGeo = new THREE.CircleGeometry(11, 48);
    this.sunMat = new THREE.ShaderMaterial({
      transparent: true,
      blending: THREE.AdditiveBlending,
      uniforms: { uColor: { value: new THREE.Color(0xfff3d1) } },
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        varying vec2 vUv;
        uniform vec3 uColor;
        void main() {
          float dist = length(vUv - 0.5) * 2.0;
          float alpha = smoothstep(1.0, 0.0, dist) + smoothstep(0.3, 0.0, dist) * 2.0;
          gl_FragColor = vec4(uColor, alpha * 0.9);
        }
      `
    });
    this.sunDisc = new THREE.Mesh(sunGeo, this.sunMat);
    this.celestialAnchor.add(this.sunDisc);

    // 달 + 은은한 광륜 글로우
    const moonGeo = new THREE.CircleGeometry(9.5, 48);
    this.moonMat = new THREE.ShaderMaterial({
      transparent: true,
      blending: THREE.AdditiveBlending,
      uniforms: { uColor: { value: new THREE.Color(0xe6f2ff) } },
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        varying vec2 vUv;
        uniform vec3 uColor;
        void main() {
          float dist = length(vUv - 0.5) * 2.0;
          float core = smoothstep(0.72, 0.68, dist);
          float glow = smoothstep(1.0, 0.0, dist) * 0.5;
          gl_FragColor = vec4(uColor, clamp(core + glow, 0.0, 1.0) * 0.95);
        }
      `
    });
    this.moonDisc = new THREE.Mesh(moonGeo, this.moonMat);
    this.celestialAnchor.add(this.moonDisc);

    this.scene.add(this.celestialAnchor);
  }

  _initSeaShader() {
    const geo = new THREE.PlaneGeometry(360, 360, 200, 200);
    geo.rotateX(-Math.PI / 2);

    this.seaMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uBass: { value: 0 },
        uMid: { value: 0 },
        uTreble: { value: 0 },
        uDayMix: { value: this.timeOfDay },
        uSunDir: { value: new THREE.Vector3(0, 0.35, -1).normalize() },
        uFogColor: { value: new THREE.Color(0x0a111e) }
      },
      vertexShader: `
        uniform float uTime;
        uniform float uBass;
        varying vec3 vWorldPos;
        varying vec3 vNormal;
        varying float vWaveHeight;

        // Gerstner Wave 근사 연산
        vec3 gerstner(vec3 p, float k, float amp, float speed, vec2 dir, float time) {
          float phase = dot(dir, p.xz) * k - time * speed;
          float c = cos(phase);
          float s = sin(phase);
          return vec3(dir.x * amp * c, amp * s, dir.y * amp * c);
        }

        void main() {
          vec3 p = position;
          
          float t = uTime;
          float bAmp = 1.0 + uBass * 2.8;

          // 3중 Gerstner Waves
          vec3 w1 = gerstner(p, 0.055, 1.4 * bAmp, 1.1, vec2(0.3, 0.95), t);
          vec3 w2 = gerstner(p, 0.11, 0.6 * bAmp, 1.9, vec2(-0.4, 0.9), t);
          vec3 w3 = gerstner(p, 0.22, 0.25 * (1.0 + uBass), 2.8, vec2(0.8, -0.6), t);

          p += w1 + w2 + w3;

          // 노멀 계산용 유도
          vec3 tangent = vec3(1.0, 0.0, 0.0);
          vec3 binormal = vec3(0.0, 0.0, 1.0);
          tangent.y += cos(p.x * 0.12 - t * 1.5) * 0.35 * bAmp;
          binormal.y += cos(p.z * 0.12 - t * 1.5) * 0.35 * bAmp;
          vNormal = normalize(cross(binormal, tangent));

          vWaveHeight = p.y;
          vec4 wp = modelMatrix * vec4(p, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uBass;
        uniform float uMid;
        uniform float uTreble;
        uniform float uDayMix;
        uniform vec3 uSunDir;
        uniform vec3 uFogColor;

        varying vec3 vWorldPos;
        varying vec3 vNormal;
        varying float vWaveHeight;

        void main() {
          vec3 viewDir = normalize(cameraPosition - vWorldPos);
          vec3 n = normalize(vNormal);

          // 1. 낮/밤 바다 기본 색상 (Subsurface Scattering 감안)
          vec3 nightDeep = vec3(0.015, 0.04, 0.09);
          vec3 nightShallow = vec3(0.03, 0.11, 0.18);
          vec3 dayDeep = vec3(0.02, 0.14, 0.28);
          vec3 dayShallow = vec3(0.06, 0.34, 0.44);

          vec3 baseDeep = mix(nightDeep, dayDeep, uDayMix);
          vec3 baseShallow = mix(nightShallow, dayShallow, uDayMix);

          // 파도 높이에 따른 색상 그라데이션
          float depthFactor = clamp((vWaveHeight + 2.0) / 4.5, 0.0, 1.0);
          vec3 seaColor = mix(baseDeep, baseShallow, depthFactor);

          // 2. 프레넬 반사 (Fresnel Effect) - 비스듬히 볼수록 하늘색을 반사
          float fresnel = pow(1.0 - max(dot(n, viewDir), 0.0), 4.5);
          vec3 skyReflectColor = mix(vec3(0.05, 0.08, 0.18), vec3(0.55, 0.75, 0.95), uDayMix);
          seaColor = mix(seaColor, skyReflectColor, fresnel * 0.48);

          // 3. 윤슬 & 스펙큘러 하이라이트 (Specular Highlight)
          vec3 halfDir = normalize(uSunDir + viewDir);
          float spec = pow(max(dot(n, halfDir), 0.0), 64.0);
          vec3 specColor = mix(vec3(0.9, 0.95, 1.0) * 1.5, vec3(1.0, 0.88, 0.7) * 3.5, uDayMix);
          seaColor += specColor * spec * (0.4 + uMid * 0.6);

          // 미세 윤슬 (Glitter) 효과
          float microGlitter = pow(max(dot(n, halfDir), 0.0), 180.0) * sin(vWorldPos.x * 20.0 + uTime * 4.0);
          seaColor += vec3(0.8, 0.95, 1.0) * max(0.0, microGlitter) * 0.6;

          // 4. 파도 거품 (Foam) 및 생체발광 (Bioluminescence)
          float foamMask = smoothstep(1.3 + uBass * 0.5, 3.2, vWaveHeight + uMid * 1.2);
          vec3 foamColor = mix(vec3(0.1, 0.65, 0.6) * (1.2 + uBass * 2.0), vec3(0.9, 0.96, 1.0), uDayMix);
          seaColor = mix(seaColor, foamColor, foamMask * 0.65);

          // 5. 배 주변 웨이크(물보라) 가상 흔적
          float boatWake = smoothstep(12.0, 1.5, length(vWorldPos.xz - vec2(0.0, 0.0)));
          seaColor += vec3(0.5, 0.8, 1.0) * boatWake * foamMask * 0.25;

          // 6. 안개 처리 (지평선 경계 부드럽게)
          float dist = length(cameraPosition - vWorldPos);
          float fogFactor = exp(-0.007 * dist);
          vec3 finalColor = mix(uFogColor, seaColor, clamp(fogFactor, 0.0, 1.0));

          gl_FragColor = vec4(finalColor, 1.0);
        }
      `
    });
    this.seaMat.transparent = false;
    this.scene.add(new THREE.Mesh(geo, this.seaMat));
  }

  _loadShip() {
    const loader = new GLTFLoader();
    loader.load(this.modelPath, (gltf) => {
      const model = gltf.scene;

      model.traverse((obj) => {
        if (obj.isMesh && obj.material) {
          obj.material = new THREE.MeshStandardMaterial({
            color: obj.material.color || new THREE.Color(0xdddedf),
            roughness: 0.35,
            metalness: 0.15,
            flatShading: false
          });

          // 돛(Sails)은 빛이 투과되는 부드러운 느낌
          if (/sail|cloth/i.test(obj.name)) {
            obj.material.roughness = 0.8;
            obj.material.metalness = 0.0;
            obj.material.color.setHex(0xfbfaf2);
          }
          // 선체(Hull / Wood)는 약간 광택 있는 나무/페인트 느낌
          if (/hull|wood|deck/i.test(obj.name)) {
            obj.material.roughness = 0.4;
            obj.material.color.setHex(0x1f1812);
          }
        }
      });

      model.scale.setScalar(1.4);
      this.shipPivot.add(model);
    });
  }

  setTimeOfDay(v) {
    this.timeOfDay = Math.max(0, Math.min(1, v));
    this.skyMat.uniforms.uDayMix.value = this.timeOfDay;
    this.seaMat.uniforms.uDayMix.value = this.timeOfDay;

    // 태양/달 가시성 및 안개 색상 부드럽게 연동
    const nightFog = new THREE.Color(0x060b14);
    const duskFog = new THREE.Color(0x241620);
    const dayFog = new THREE.Color(0x354e6b);

    let fogCol = nightFog;
    if (this.timeOfDay < 0.5) {
      fogCol = new THREE.Color().lerpColors(nightFog, duskFog, this.timeOfDay * 2);
    } else {
      fogCol = new THREE.Color().lerpColors(duskFog, dayFog, (this.timeOfDay - 0.5) * 2);
    }
    this.scene.fog.color.copy(fogCol);
    this.seaMat.uniforms.uFogColor.value.copy(fogCol);

    // 태양/달 각도 및 가시성 설정
    this.sunDisc.visible = this.timeOfDay > 0.32;
    this.moonDisc.visible = this.timeOfDay < 0.68;

    this.sunLight.intensity = Math.max(0, (this.timeOfDay - 0.25) * 4.0);
    this.hemi.intensity = 0.2 + this.timeOfDay * 0.8;
    this.rimLight.intensity = 0.3 + (1.0 - this.timeOfDay) * 1.2;
    this.lanternLight.intensity = (1.0 - this.timeOfDay) * 4.5;
  }

  resize(width, height) {
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
  }

  render(dt, audio) {
    this.travelZ += (6.5 + audio.bass * 22) * dt;

    this.seaMat.uniforms.uTime.value = this.travelZ * 0.15;
    this.seaMat.uniforms.uBass.value = audio.bass;
    this.seaMat.uniforms.uMid.value = audio.mid;
    this.seaMat.uniforms.uTreble.value = audio.treble;
    this.skyMat.uniforms.uTime.value = this.travelZ * 0.1;

    // 배의 피칭 & 힐링 역동성
    const bobY = Math.sin(this.travelZ * 0.16) * (0.35 + audio.bass * 0.7);
    const heelZ = -0.14 + Math.sin(this.travelZ * 0.1) * 0.07 - audio.mid * 0.12;
    const pitchX = Math.cos(this.travelZ * 0.13) * 0.05 + audio.bass * 0.04;
    this.shipPivot.position.set(0, bobY, 0);
    this.shipPivot.rotation.set(pitchX, 0, heelZ);

    // 카메라도 배를 자연스럽게 추종
    this.camera.lookAt(0, bobY + 1.8, -14);
    this.renderer.render(this.scene, this.camera);
  }
}
