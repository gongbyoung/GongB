import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export class SeaVoyageRenderer {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.modelPath = options.modelPath || './assets/models/sailboat_single.glb';
    this.skyPaths = options.skyPaths || {
      day: './assets/sky/day_sunset.jpg',
      dusk: './assets/sky/dusk_horizon.jpg',
      night: './assets/sky/night_moon.jpg'
    };

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.1, 500);
    this.camera.position.set(0, 5.2, 16);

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
    this.hemi = new THREE.HemisphereLight(0x9bd0ff, 0x0b1626, 1.2);
    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 2.2);
    this.sunLight.position.set(0, 28, -80);
    this.scene.add(this.hemi, this.sunLight);
  }

  _initSkyAndCelestials() {
    const loader = new THREE.TextureLoader();
    const texDay = loader.load(this.skyPaths.day);
    const texDusk = loader.load(this.skyPaths.dusk);
    const texNight = loader.load(this.skyPaths.night);

    const skyGeo = new THREE.SphereGeometry(260, 48, 32);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uDayMix: { value: this.timeOfDay },
        uTexDay: { value: texDay },
        uTexDusk: { value: texDusk },
        uTexNight: { value: texNight }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uDayMix;
        uniform sampler2D uTexDay;
        uniform sampler2D uTexDusk;
        uniform sampler2D uTexNight;
        varying vec2 vUv;
        void main() {
          vec3 d = texture2D(uTexDay, vUv).rgb;
          vec3 k = texture2D(uTexDusk, vUv).rgb;
          vec3 n = texture2D(uTexNight, vUv).rgb;
          float duskW = 1.0 - abs(uDayMix - 0.5) * 2.0;
          vec3 base = mix(n, d, clamp(uDayMix, 0.0, 1.0));
          vec3 col = mix(base, k, clamp(duskW * 0.65, 0.0, 1.0));
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    this.scene.add(new THREE.Mesh(skyGeo, this.skyMat));

    // 정중앙 상단 태양 / 달
    const centerAnchor = new THREE.Group();
    centerAnchor.position.set(0, 34, -140);
    this.sunDisc = new THREE.Mesh(
      new THREE.CircleGeometry(10, 48),
      new THREE.MeshBasicMaterial({ color: 0xffe4a3, fog: false })
    );
    this.moonDisc = new THREE.Mesh(
      new THREE.CircleGeometry(8.5, 48),
      new THREE.MeshBasicMaterial({ color: 0xe6f0ff, fog: false })
    );
    centerAnchor.add(this.sunDisc, this.moonDisc);
    this.scene.add(centerAnchor);

    // 별 필드
    const count = 1200;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.45;
      const r = 210;
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.cos(phi) + 12;
      pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta) - 40;
    }
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.starsMat = new THREE.PointsMaterial({ color: 0xffffff, size: 1.2, transparent: true, opacity: 0.8 });
    this.scene.add(new THREE.Points(sGeo, this.starsMat));
  }

  _initSeaShader() {
    const geo = new THREE.PlaneGeometry(340, 340, 160, 160);
    geo.rotateX(-Math.PI / 2);

    this.seaMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uBass: { value: 0 },
        uMid: { value: 0 },
        uDayMix: { value: this.timeOfDay }
      },
      vertexShader: `
        uniform float uTime;
        uniform float uBass;
        varying float vWave;
        varying vec3 vWorldPos;
        void main() {
          vec3 p = position;
          float w1 = sin(p.x * 0.08 + uTime * 1.2) * cos(p.z * 0.07 - uTime * 1.5);
          float w2 = sin((p.x + p.z) * 0.16 - uTime * 2.1) * 0.45;
          float h = (w1 + w2) * (1.2 + uBass * 3.8);
          p.y += h;
          vWave = h;
          vec4 wp = modelMatrix * vec4(p, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uMid;
        uniform float uDayMix;
        varying float vWave;
        varying vec3 vWorldPos;
        void main() {
          vec3 nightDeep = vec3(0.02, 0.05, 0.11);
          vec3 dayDeep = vec3(0.03, 0.24, 0.38);
          vec3 deep = mix(nightDeep, dayDeep, uDayMix);
          float crest = smoothstep(0.6, 3.2, vWave + uMid * 0.7);
          vec3 foam = mix(vec3(0.65, 0.78, 0.95), vec3(0.95, 0.98, 1.0), uDayMix);
          float distFade = smoothstep(170.0, 20.0, length(vWorldPos.xz));
          vec3 col = mix(deep, foam, crest * 0.55);
          gl_FragColor = vec4(col * (0.55 + 0.45 * distFade), 1.0);
        }
      `
    });
    this.scene.add(new THREE.Mesh(geo, this.seaMat));
  }

  _loadShip() {
    const loader = new GLTFLoader();
    loader.load(this.modelPath, (gltf) => {
      const model = gltf.scene;
      // 흰 돛단배 톤으로 머티리얼 보정
      model.traverse((obj) => {
        if (obj.isMesh && obj.material) {
          const isSail = /sail|object_6|object_7/i.test(obj.name);
          obj.material = obj.material.clone();
          obj.material.color = new THREE.Color(isSail ? 0xf7f9fc : 0xdbe5ef);
          obj.material.roughness = isSail ? 0.85 : 0.45;
        }
      });
      // GLTF 축 보정 후 피벗에 장착
      model.scale.setScalar(1.35);
      this.shipPivot.add(model);
    });
  }

  setTimeOfDay(v) {
    this.timeOfDay = Math.max(0, Math.min(1, v));
    this.skyMat.uniforms.uDayMix.value = this.timeOfDay;
    this.seaMat.uniforms.uDayMix.value = this.timeOfDay;
    this.sunDisc.visible = this.timeOfDay > 0.35;
    this.moonDisc.visible = this.timeOfDay < 0.65;
    this.sunDisc.material.opacity = Math.max(0, (this.timeOfDay - 0.35) / 0.65);
    this.moonDisc.material.opacity = Math.max(0, (0.65 - this.timeOfDay) / 0.65);
    this.starsMat.opacity = Math.max(0, (0.55 - this.timeOfDay) * 1.6);
  }

  resize(width, height) {
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
  }

  render(dt, audio) {
    this.travelZ += (6 + audio.bass * 18) * dt;
    this.seaMat.uniforms.uTime.value = this.travelZ * 0.14;
    this.seaMat.uniforms.uBass.value = audio.bass;
    this.seaMat.uniforms.uMid.value = audio.mid;

    // 배가 파도를 타며 살짝 기울어진 항해 자세 유지
    const bobY = Math.sin(this.travelZ * 0.18) * (0.35 + audio.bass * 0.6);
    const heelZ = -0.16 + Math.sin(this.travelZ * 0.11) * 0.08 - audio.mid * 0.12;
    const pitchX = Math.cos(this.travelZ * 0.15) * 0.06;
    this.shipPivot.position.set(0, bobY, 0);
    this.shipPivot.rotation.set(pitchX, 0, heelZ);

    this.camera.lookAt(0, bobY + 2.2, -18);
    this.renderer.render(this.scene, this.camera);
  }
}
