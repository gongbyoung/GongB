/**
 * src/renderer/three-typo-motion.js
 * [Three.js 3D Typo & Motion]
 * - Three.js WebGL 기반 3D 키네틱 타이포그래피 & 모션 그래픽 통합 베이스 모드
 * - 콤보박스로 3D 타이포 레이아웃(터널/큐브/리본/궤도/글리치파편), 3D 코어 오브제,
 *   카메라 리그, 3D 파티클, 컬러 테마(가사 감정 연동), 폰트를 모두 선택·조합 가능
 */
import * as THREE from 'three';
import { BaseRenderer } from './base-renderer.js';
import { analyzePoemText } from '../tools/poem-analyzer.js';

const COLOR_THEMES = {
  'cyber-neon': { bg: '#050712', primary: '#00f0ff', secondary: '#ff2a85', text: '#ffffff' },
  'gold-luxury': { bg: '#090705', primary: '#fbbf24', secondary: '#f59e0b', text: '#fef3c7' },
  'mono-editorial': { bg: '#08080a', primary: '#f8fafc', secondary: '#94a3b8', text: '#ffffff' },
  'sunset-vapor': { bg: '#12061c', primary: '#fb7185', secondary: '#a855f7', text: '#fdf2f8' },
};

export class ThreeTypoMotionRenderer extends BaseRenderer {
  static meta = {
    id: 'three-typo-motion',
    name: '🧊 Three.js 3D Typo & Motion',
    layer: 'base',
  };

  static getControlsSchema() {
    return [
      {
        key: 'motionStyle',
        label: '1. 3D 타이포 모션 스타일',
        type: 'select',
        default: 'kinetic-3d-tunnel',
        options: [
          { value: 'kinetic-3d-tunnel', label: '3D 원통 터널 타이포 (Cylinder Tunnel)' },
          { value: 'floating-cubes', label: '3D 부유 모노리스 큐브 (Floating Cubes)' },
          { value: 'wave-ribbon', label: '3D 웨이브 리본 타이포 (Wave Ribbon)' },
          { value: 'orbit-rings', label: '3D 행성 궤도 링 타이포 (Orbital Rings)' },
          { value: 'glitch-shatter', label: '3D 글리치 & 다중 심도 (Glitch Depth)' },
        ],
      },
      {
        key: 'coreGeo',
        label: '2. 3D 중앙 기하학 오브제',
        type: 'select',
        default: 'icosahedron',
        options: [
          { value: 'icosahedron', label: '정20면체 크리스탈 (Icosahedron)' },
          { value: 'torus-knot', label: '토러스 매듭 (Torus Knot)' },
          { value: 'octahedron-swarm', label: '다중 8면체 군집 (Octahedron Swarm)' },
          { value: 'none', label: '오브제 끄기 (타이포만)' },
        ],
      },
      {
        key: 'cameraRig',
        label: '3. 3D 카메라 무빙',
        type: 'select',
        default: 'orbit-auto',
        options: [
          { value: 'orbit-auto', label: '부드러운 3D 공전 (Orbit)' },
          { value: 'dolly-breath', label: '호흡 줌 인/아웃 (Dolly Breath)' },
          { value: 'dutch-tilt', label: '역동적 더치 틸트 (Dutch Tilt)' },
          { value: 'spiral-dive', label: '나선형 다이브 (Spiral Dive)' },
        ],
      },
      {
        key: 'particleMode',
        label: '4. 3D 파티클 & 공간',
        type: 'select',
        default: 'starfield',
        options: [
          { value: 'starfield', label: '3D 워프 스타필드 (Warp Stars)' },
          { value: 'cyber-grid', label: '3D 원근 사이버 그리드 (Cyber Grid)' },
          { value: 'bokeh-dust', label: '부유하는 빛 입자 (Floating Dust)' },
          { value: 'none', label: '파티클 끄기' },
        ],
      },
      {
        key: 'colorTheme',
        label: '5. 컬러 테마 (가사 AI 연동 가능)',
        type: 'select',
        default: 'lyric-ai-sync',
        options: [
          { value: 'lyric-ai-sync', label: '가사 감정 분석 자동 컬러 (AI Sync)' },
          { value: 'cyber-neon', label: '사이버 네온 (Cyan & Magenta)' },
          { value: 'gold-luxury', label: '골드 럭셔리 (Amber & Gold)' },
          { value: 'sunset-vapor', label: '선셋 베이퍼 (Rose & Purple)' },
          { value: 'mono-editorial', label: '모노 에디토리얼 (Black & White)' },
        ],
      },
      {
        key: 'typoFont',
        label: '6. 3D 타이포 폰트',
        type: 'select',
        default: "'Black Han Sans', sans-serif",
        options: [
          { value: "'Black Han Sans', sans-serif", label: 'Black Han Sans (임팩트 고딕)' },
          { value: "'Do Hyeon', sans-serif", label: 'Do Hyeon (모던 스퀘어)' },
          { value: "'Nanum Brush Script', cursive", label: 'Nanum Brush (감성 손글씨)' },
          { value: "'East Sea Dokdo', cursive", label: 'East Sea Dokdo (거친 캘리)' },
          { value: "'Noto Sans KR', sans-serif", label: 'Noto Sans KR (깔끔한 표준)' },
        ],
      },
      {
        key: 'rotSpeed',
        label: '7. 3D 회전 속도',
        type: 'range',
        min: 0.1,
        max: 3.0,
        step: 0.1,
        default: 1.0,
      },
      {
        key: 'beatPunch',
        label: '8. 비트 줌 펀치 강도',
        type: 'range',
        min: 0.0,
        max: 2.0,
        step: 0.1,
        default: 1.0,
      },
      {
        key: 'typoScale',
        label: '9. 3D 타이포 크기',
        type: 'range',
        min: 0.5,
        max: 2.0,
        step: 0.1,
        default: 1.1,
      },
    ];
  }

  init(ctx, store) {
    this.store = store;
    const w = ctx.canvas.width || 1920;
    const h = ctx.canvas.height || 1080;

    this.glCanvas = document.createElement('canvas');
    this.glCanvas.width = w;
    this.glCanvas.height = h;

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.glCanvas,
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: true,
    });
    this.renderer.setSize(w, h, false);
    this.renderer.setPixelRatio(1);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(55, w / h, 0.1, 200);
    this.camera.position.set(0, 0, 14);

    // 조명
    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
    this.scene.add(this.ambientLight);

    this.pointLight1 = new THREE.PointLight(0x00f0ff, 3.0, 50);
    this.pointLight1.position.set(8, 6, 10);
    this.scene.add(this.pointLight1);

    this.pointLight2 = new THREE.PointLight(0xff2a85, 2.5, 50);
    this.pointLight2.position.set(-8, -6, 8);
    this.scene.add(this.pointLight2);

    // 그룹 컨테이너
    this.coreGroup = new THREE.Group();
    this.typoGroup = new THREE.Group();
    this.particleGroup = new THREE.Group();
    this.scene.add(this.coreGroup);
    this.scene.add(this.typoGroup);
    this.scene.add(this.particleGroup);

    // 타이포 텍스처 캔버스
    this.textCanvas = document.createElement('canvas');
    this.textCanvas.width = 1024;
    this.textCanvas.height = 256;
    this.textCtx = this.textCanvas.getContext('2d');
    this.textTexture = new THREE.CanvasTexture(this.textCanvas);
    this.textTexture.needsUpdate = true;

    this._lastTextKey = '';
    this._lastCoreType = '';
    this._lastParticleType = '';
    this._lastStyleType = '';
    this._time = 0;
  }

  onResize(width, height) {
    if (!this.renderer || !this.camera) return;
    this.glCanvas.width = width;
    this.glCanvas.height = height;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
  }

  _clearGroup(group) {
    while (group.children.length > 0) {
      const obj = group.children[0];
      group.remove(obj);
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    }
  }

  _updateTextTexture(text, fontFamily, primaryColor, secondaryColor) {
    const ctx = this.textCtx;
    const w = this.textCanvas.width;
    const h = this.textCanvas.height;
    ctx.clearRect(0, 0, w, h);

    // 네온 글로우 & 깔끔한 외곽선
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const len = text.length;
    const fontSize = len > 22 ? 52 : len > 12 ? 68 : 88;
    ctx.font = `900 ${fontSize}px ${fontFamily}`;

    ctx.shadowColor = primaryColor;
    ctx.shadowBlur = 24;
    ctx.lineWidth = 6;
    ctx.strokeStyle = secondaryColor;
    ctx.strokeText(text, w / 2, h / 2, w - 60);

    const grad = ctx.createLinearGradient(0, h * 0.2, w, h * 0.8);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.5, primaryColor);
    grad.addColorStop(1, '#ffffff');
    ctx.fillStyle = grad;
    ctx.fillText(text, w / 2, h / 2, w - 60);
    ctx.restore();

    this.textTexture.needsUpdate = true;
  }

  _rebuildCore(coreType, primaryColor, secondaryColor) {
    if (this._lastCoreType === coreType) return;
    this._lastCoreType = coreType;
    this._clearGroup(this.coreGroup);

    if (coreType === 'none') return;

    const wireMat = new THREE.MeshStandardMaterial({
      color: primaryColor,
      emissive: primaryColor,
      emissiveIntensity: 0.45,
      wireframe: true,
      roughness: 0.2,
      metalness: 0.8,
    });
    const solidMat = new THREE.MeshStandardMaterial({
      color: secondaryColor,
      emissive: secondaryColor,
      emissiveIntensity: 0.25,
      transparent: true,
      opacity: 0.35,
      roughness: 0.1,
      metalness: 0.9,
    });

    if (coreType === 'icosahedron') {
      const geo = new THREE.IcosahedronGeometry(2.6, 1);
      this.coreGroup.add(new THREE.Mesh(geo, wireMat));
      this.coreGroup.add(new THREE.Mesh(new THREE.IcosahedronGeometry(1.9, 0), solidMat));
    } else if (coreType === 'torus-knot') {
      const geo = new THREE.TorusKnotGeometry(2.1, 0.55, 110, 16);
      this.coreGroup.add(new THREE.Mesh(geo, wireMat));
    } else if (coreType === 'octahedron-swarm') {
      for (let i = 0; i < 14; i++) {
        const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), i % 2 === 0 ? wireMat : solidMat);
        const angle = (i / 14) * Math.PI * 2;
        const rad = 3.2 + (i % 3) * 1.1;
        m.position.set(Math.cos(angle) * rad, Math.sin(angle * 2) * 1.8, Math.sin(angle) * rad);
        this.coreGroup.add(m);
      }
    }
  }

  _rebuildParticles(particleType, primaryColor) {
    if (this._lastParticleType === particleType) return;
    this._lastParticleType = particleType;
    this._clearGroup(this.particleGroup);

    if (particleType === 'none') return;

    if (particleType === 'cyber-grid') {
      const grid = new THREE.GridHelper(60, 40, primaryColor, 0x1e293b);
      grid.position.y = -5.5;
      this.particleGroup.add(grid);
      const gridTop = new THREE.GridHelper(60, 40, primaryColor, 0x1e293b);
      gridTop.position.y = 5.5;
      this.particleGroup.add(gridTop);
    } else {
      const count = particleType === 'starfield' ? 900 : 450;
      const positions = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        positions[i * 3] = (Math.random() - 0.5) * 45;
        positions[i * 3 + 1] = (Math.random() - 0.5) * 35;
        positions[i * 3 + 2] = (Math.random() - 0.5) * 50;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const mat = new THREE.PointsMaterial({
        color: primaryColor,
        size: particleType === 'bokeh-dust' ? 0.28 : 0.14,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
      });
      this.particleGroup.add(new THREE.Points(geo, mat));
    }
  }

  _rebuildTypoMeshes(styleType) {
    if (this._lastStyleType === styleType) return;
    this._lastStyleType = styleType;
    this._clearGroup(this.typoGroup);

    const mat = new THREE.MeshBasicMaterial({
      map: this.textTexture,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    if (styleType === 'kinetic-3d-tunnel') {
      for (let i = 0; i < 4; i++) {
        const cyl = new THREE.Mesh(
          new THREE.CylinderGeometry(5.5, 5.5, 2.2, 32, 1, true),
          mat
        );
        cyl.position.z = -i * 3.8 + 2;
        cyl.rotation.y = i * 0.6;
        this.typoGroup.add(cyl);
      }
    } else if (styleType === 'floating-cubes') {
      const boxMat = new THREE.MeshStandardMaterial({
        map: this.textTexture,
        transparent: true,
        roughness: 0.2,
        metalness: 0.5,
      });
      for (let i = 0; i < 5; i++) {
        const box = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.5, 1.5), boxMat);
        box.position.set((i - 2) * 2.2, Math.sin(i * 1.4) * 2.4, -Math.abs(i - 2) * 2.2);
        this.typoGroup.add(box);
      }
    } else if (styleType === 'wave-ribbon') {
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(11, 2.8, 32, 4), mat);
      this.typoGroup.add(plane);
      const planeBack = new THREE.Mesh(new THREE.PlaneGeometry(11, 2.8, 32, 4), mat);
      planeBack.position.z = -3.5;
      planeBack.position.y = 1.8;
      this.typoGroup.add(planeBack);
    } else if (styleType === 'orbit-rings') {
      for (let i = 0; i < 3; i++) {
        const ring = new THREE.Mesh(new THREE.CylinderGeometry(4.6 + i * 1.3, 4.6 + i * 1.3, 1.6, 36, 1, true), mat);
        ring.rotation.x = (i - 1) * 0.35;
        this.typoGroup.add(ring);
      }
    } else {
      // glitch-shatter: 3중 심도 레이어
      for (let i = 0; i < 3; i++) {
        const p = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 2.4), mat);
        p.position.z = (1 - i) * 2.2;
        this.typoGroup.add(p);
      }
    }
  }

  render(ctx, state) {
    if (!this.renderer || !this.scene) return;
    const params = state.params || {};
    const dt = state.dt || 0.016;
    this._time += dt;

    const audio = state.audio || {};
    const bass = audio.bass || 0;
    const mid = audio.mid || 0;
    const high = audio.high || 0;
    const energy = audio.energy || 0;

    // 1) 컬러 테마 결정 (가사 감정 AI 연동 지원)
    let theme = COLOR_THEMES[params.colorTheme] || COLOR_THEMES['cyber-neon'];
    const lyricText = state.subtitle?.text || state.storeState?.audioName || 'COSMIC STUDIO 3D';

    if (params.colorTheme === 'lyric-ai-sync') {
      const mood = analyzePoemText(lyricText);
      theme = {
        bg: '#060812',
        primary: mood.accentColor || '#00f0ff',
        secondary: mood.secondaryColor || '#ff2a85',
        text: '#ffffff',
      };
    }

    // 2) 텍스트 텍스처 갱신 (가사/폰트/컬러 바뀔 때만)
    const activeFont = state.storeState?.customFontLoadedFamily || params.typoFont || "'Black Han Sans', sans-serif";
    const textKey = `${lyricText}|${activeFont}|${theme.primary}|${theme.secondary}`;
    if (this._lastTextKey !== textKey) {
      this._lastTextKey = textKey;
      this._updateTextTexture(lyricText, activeFont, theme.primary, theme.secondary);
    }

    // 3) 3D 씬 구성요소 동기화
    const styleType = params.motionStyle || 'kinetic-3d-tunnel';
    const coreType = params.coreGeo || 'icosahedron';
    const particleType = params.particleMode || 'starfield';

    this._rebuildTypoMeshes(styleType);
    this._rebuildCore(coreType, theme.primary, theme.secondary);
    this._rebuildParticles(particleType, theme.primary);

    // 조명 색상 업데이트
    this.pointLight1.color.set(theme.primary);
    this.pointLight2.color.set(theme.secondary);
    this.pointLight1.intensity = 2.2 + bass * 3.5;

    // 4) 오디오 리액티브 3D 애니메이션
    const rotSpeed = params.rotSpeed ?? 1.0;
    const beatPunch = params.beatPunch ?? 1.0;
    const typoScale = params.typoScale ?? 1.1;

    // 중앙 3D 오브제
    const corePulse = 1 + bass * 0.35 * beatPunch;
    this.coreGroup.scale.set(corePulse, corePulse, corePulse);
    this.coreGroup.rotation.y += dt * 0.7 * rotSpeed;
    this.coreGroup.rotation.x += dt * 0.4 * rotSpeed;

    // 타이포 그룹
    const tScale = typoScale * (1 + mid * 0.14 * beatPunch);
    this.typoGroup.scale.set(tScale, tScale, tScale);

    if (styleType === 'kinetic-3d-tunnel') {
      this.typoGroup.children.forEach((cyl, idx) => {
        cyl.rotation.y += dt * (idx % 2 === 0 ? 0.55 : -0.45) * rotSpeed;
        cyl.position.z = ((cyl.position.z + dt * (1.8 + bass * 4.0) * rotSpeed + 10) % 15) - 10;
      });
    } else if (styleType === 'floating-cubes') {
      this.typoGroup.children.forEach((box, idx) => {
        box.rotation.x += dt * 0.6 * rotSpeed;
        box.rotation.y += dt * 0.8 * rotSpeed;
        box.position.y = Math.sin(this._time * 1.5 + idx) * (1.6 + bass * 1.2);
      });
    } else if (styleType === 'wave-ribbon') {
      this.typoGroup.children.forEach((plane, pIdx) => {
        const pos = plane.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i);
          const wave = Math.sin(x * 0.6 + this._time * 3.0 * rotSpeed + pIdx) * (0.4 + bass * 0.9);
          pos.setZ(i, wave);
        }
        pos.needsUpdate = true;
      });
    } else if (styleType === 'orbit-rings') {
      this.typoGroup.children.forEach((ring, idx) => {
        ring.rotation.y += dt * (0.45 + idx * 0.25) * rotSpeed * (idx % 2 === 0 ? 1 : -1);
        ring.rotation.z = Math.sin(this._time * 0.7 + idx) * 0.22;
      });
    } else {
      // glitch-shatter
      this.typoGroup.children.forEach((p, idx) => {
        const j = high > 0.55 ? (Math.random() - 0.5) * 0.45 * beatPunch : 0;
        p.position.x = j * (idx + 1);
        p.position.y = Math.sin(this._time * 2 + idx) * 0.4 + j;
      });
    }

    // 파티클 애니메이션
    if (particleType === 'starfield' || particleType === 'bokeh-dust') {
      this.particleGroup.rotation.z += dt * 0.12 * rotSpeed;
      this.particleGroup.position.z = ((this._time * (2.5 + energy * 4)) % 12) - 6;
    } else if (particleType === 'cyber-grid') {
      this.particleGroup.position.z = (this._time * (3 + bass * 5)) % 3;
    }

    // 5) 3D 카메라 리그
    const camRig = params.cameraRig || 'orbit-auto';
    const zoomOffset = bass * 1.8 * beatPunch;
    if (camRig === 'orbit-auto') {
      this.camera.position.x = Math.sin(this._time * 0.5 * rotSpeed) * 4.5;
      this.camera.position.y = Math.cos(this._time * 0.35 * rotSpeed) * 1.8;
      this.camera.position.z = 13.5 - zoomOffset;
      this.camera.lookAt(0, 0, 0);
    } else if (camRig === 'dolly-breath') {
      this.camera.position.set(0, 0, 12.5 + Math.sin(this._time * 1.1) * 2.2 - zoomOffset);
      this.camera.lookAt(0, 0, 0);
    } else if (camRig === 'dutch-tilt') {
      this.camera.position.set(Math.sin(this._time * 0.7) * 2.5, 0.5, 13.0 - zoomOffset);
      this.camera.lookAt(0, 0, 0);
      this.camera.rotation.z = Math.sin(this._time * 0.8) * 0.22 + (bass > 0.7 ? 0.08 : 0);
    } else {
      // spiral-dive
      this.camera.position.x = Math.cos(this._time * rotSpeed) * 5.0;
      this.camera.position.y = Math.sin(this._time * rotSpeed) * 3.0;
      this.camera.position.z = 13.5 - zoomOffset;
      this.camera.lookAt(0, 0, 0);
    }

    // 6) 배경 채우기 & WebGL 렌더 결과를 메인 2D 캔버스로 합성
    ctx.save();
    ctx.fillStyle = state.storeState?.bgColor || theme.bg;
    ctx.fillRect(0, 0, state.width, state.height);
    this.renderer.render(this.scene, this.camera);
    ctx.drawImage(this.glCanvas, 0, 0, state.width, state.height);
    ctx.restore();
  }

  destroy() {
    this._clearGroup(this.coreGroup);
    this._clearGroup(this.typoGroup);
    this._clearGroup(this.particleGroup);
    this.textTexture?.dispose();
    this.renderer?.dispose();
    this.renderer = null;
  }
}
