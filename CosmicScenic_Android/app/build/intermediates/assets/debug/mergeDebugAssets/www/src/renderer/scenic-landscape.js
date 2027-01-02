/**
 * src/renderer/scenic-landscape.js
 * [Ink Mountain & Sea — 수묵 산수화 + 하늘 구름 + 바다/호수 수면 반사 통합 풍경]
 * - 모바일(안드로이드)에서도 60fps로 가볍게 구동되도록 설계한 4계층 시네마틱 풍경 엔진:
 *   1) 하늘 & 흐르는 구름 안개 + 별빛/태양/보름달
 *   2) 5겹 원근 수묵 산맥 실루엣 (FBM 능선 + 산허리 안개)
 *   3) 오디오(Bass/Mid/Treble)에 실시간 반응하는 수면 파동 & 윤슬 반사 기둥
 *   4) 흩날리는 안개 입자/꽃잎/별가루
 */
import { BaseRenderer } from './base-renderer.js';

const SCENES = {
  inkMountain: {
    skyTop: '#d9d2c5',
    skyBot: '#f3ede2',
    sunColor: '#c83e37', // 동양화 붉은 해
    sunGlow: 'rgba(200, 62, 55, 0.28)',
    mountains: ['#8c877e', '#6d6962', '#4f4c47', '#32302d', '#181817'],
    mistColor: '243, 237, 226',
    waterTop: '#cfc8ba',
    waterBot: '#292724',
    rippleColor: 'rgba(255, 248, 236, 0.35)',
    starAlpha: 0.0,
    isDark: false,
  },
  sunsetSea: {
    skyTop: '#16112b',
    skyBot: '#f97316',
    sunColor: '#fde047',
    sunGlow: 'rgba(251, 146, 60, 0.45)',
    mountains: ['#5b2c4e', '#411d3f', '#2a122e', '#1a0b20', '#0d0612'],
    mistColor: '253, 186, 116',
    waterTop: '#9a3412',
    waterBot: '#090714',
    rippleColor: 'rgba(254, 240, 138, 0.48)',
    starAlpha: 0.25,
    isDark: true,
  },
  moonlitLake: {
    skyTop: '#020617',
    skyBot: '#0f294a',
    sunColor: '#f8fafc', // 보름달
    sunGlow: 'rgba(125, 211, 252, 0.35)',
    mountains: ['#1e3a5f', '#172c4a', '#102038', '#0a1426', '#040914'],
    mistColor: '148, 197, 238',
    waterTop: '#0c213d',
    waterBot: '#020612',
    rippleColor: 'rgba(224, 242, 254, 0.42)',
    starAlpha: 0.85,
    isDark: true,
  },
};

export class ScenicLandscapeRenderer extends BaseRenderer {
  static meta = {
    id: 'scenic-landscape',
    name: 'Ink Mountain & Sea',
    layer: 'base',
  };

  static getControlsSchema() {
    return [
      {
        key: 'sceneTheme',
        type: 'select',
        label: '풍경 테마 (Landscape)',
        default: 'inkMountain',
        options: [
          { value: 'inkMountain', label: '동양 수묵 산수화 (Ink Mountain)' },
          { value: 'sunsetSea', label: '노을 바다 & 섬 산맥 (Sunset Sea)' },
          { value: 'moonlitLake', label: '달빛 밤바다 & 호수 (Moonlit Lake)' },
        ],
      },
      { key: 'horizonRatio', type: 'range', label: '수면 위치 (Water Y %)', min: 0.45, max: 0.78, step: 0.02, default: 0.62 },
      { key: 'mistAmount', type: 'range', label: '산허리 구름 안개 (Mist)', min: 0.0, max: 1.5, step: 0.1, default: 0.9 },
      { key: 'wavePower', type: 'range', label: '수면 물결 강도 (Wave)', min: 0.2, max: 2.0, step: 0.1, default: 1.0 },
      { key: 'bgOpacity', type: 'range', label: '배경 이미지 투명도', min: 0.0, max: 0.8, step: 0.05, default: 0.25 },
    ];
  }

  init() {
    this.timeAcc = 0;
    this.smoothBass = 0;
    this.smoothMid = 0;
    this.smoothHigh = 0;

    // 5겹 산맥 능선 높이 프로파일 사전 생성 (고정 지형, 흔들림 없음)
    this.mountainProfiles = Array.from({ length: 5 }, (_, layer) => {
      const pts = [];
      const steps = 120;
      const seed = (layer + 1) * 3.71;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const h =
          Math.sin(t * Math.PI * (2.2 + layer * 0.7) + seed) * 0.35 +
          Math.sin(t * Math.PI * (5.4 + layer * 1.1) + seed * 1.9) * 0.22 +
          Math.cos(t * Math.PI * (11.2 + layer * 1.5) + seed * 0.7) * 0.10 +
          0.5;
        pts.push(Math.max(0.05, Math.min(1.0, h)));
      }
      return pts;
    });

    this.stars = Array.from({ length: 110 }, () => ({
      x: Math.random(),
      y: Math.random() * 0.55,
      r: 0.6 + Math.random() * 1.4,
      phase: Math.random() * Math.PI * 2,
    }));

    this.motes = Array.from({ length: 45 }, () => ({
      x: Math.random(),
      y: Math.random() * 0.7,
      vx: 0.008 + Math.random() * 0.015,
      vy: (Math.random() - 0.5) * 0.006,
      r: 1.0 + Math.random() * 2.2,
      phase: Math.random() * Math.PI * 2,
    }));
  }

  render(ctx, { width, height, dt, now, audio, sequence, storeState, params }) {
    const bass = audio?.bass || 0;
    const mid = audio?.mid || 0;
    const high = audio?.treble ?? audio?.high ?? 0;

    this.smoothBass += (bass - this.smoothBass) * 0.18;
    this.smoothMid += (mid - this.smoothMid) * 0.16;
    this.smoothHigh += (high - this.smoothHigh) * 0.22;
    this.timeAcc += dt * (0.65 + this.smoothMid * 0.8);

    const theme = SCENES[params.sceneTheme] || SCENES.inkMountain;
    const horizonY = height * (params.horizonRatio ?? 0.62);
    const mistAmt = params.mistAmount ?? 0.9;
    const wavePower = params.wavePower ?? 1.0;

    // 1. 하늘 그라데이션 + 시퀀스 배경 이미지
    const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
    skyGrad.addColorStop(0, theme.skyTop);
    skyGrad.addColorStop(1, theme.skyBot);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, horizonY + 2);

    const seqImg = sequence?.img || sequence?.image;
    if (seqImg && (params.bgOpacity ?? 0.25) > 0.01) {
      ctx.save();
      ctx.globalAlpha = params.bgOpacity ?? 0.25;
      this.drawImageFitted(ctx, seqImg, width, height, 'cover', 1.01);
      ctx.restore();
    }

    // 2. 밤하늘 별빛
    if (theme.starAlpha > 0.02) {
      ctx.save();
      for (const s of this.stars) {
        const tw = 0.4 + 0.6 * Math.sin(now * 2.0 + s.phase);
        ctx.globalAlpha = theme.starAlpha * tw * (0.7 + this.smoothHigh * 0.4);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(s.x * width, s.y * horizonY, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 3. 태양 / 보름달 (곡 진행에 따라 미세한 호흡)
    const sunX = width * (params.sceneTheme === 'inkMountain' ? 0.72 : 0.5);
    const sunY = horizonY * (params.sceneTheme === 'inkMountain' ? 0.34 : 0.42);
    const sunR = Math.min(width, height) * (0.055 + this.smoothBass * 0.008);

    ctx.save();
    const halo = ctx.createRadialGradient(sunX, sunY, sunR * 0.5, sunX, sunY, sunR * 4.2);
    halo.addColorStop(0, theme.sunGlow);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR * 4.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = theme.sunColor;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 4. 5겹 원근 수묵 산맥 + 산허리 안개 구름
    const maxMountainH = horizonY * 0.52;
    for (let layer = 0; layer < 5; layer++) {
      const profile = this.mountainProfiles[layer];
      const depthScale = 1.0 - layer * 0.14;
      const baseOffY = horizonY - (4 - layer) * (maxMountainH * 0.08);
      const peakAmp = maxMountainH * (0.36 + (4 - layer) * 0.12) * depthScale;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, horizonY + 2);
      for (let i = 0; i < profile.length; i++) {
        const x = (i / (profile.length - 1)) * width;
        const y = baseOffY - profile[i] * peakAmp;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width, horizonY + 2);
      ctx.closePath();

      const mGrad = ctx.createLinearGradient(0, baseOffY - peakAmp, 0, horizonY);
      mGrad.addColorStop(0, theme.mountains[layer]);
      mGrad.addColorStop(1, layer < 3 ? `rgba(${theme.mistColor}, 0.55)` : theme.mountains[layer]);
      ctx.fillStyle = mGrad;
      ctx.fill();
      ctx.restore();

      // 산 사이를 흐르는 구름 안개 띠 (Mid 반응)
      if (mistAmt > 0.05 && layer < 4) {
        const mistY = baseOffY - peakAmp * 0.25;
        const drift = ((this.timeAcc * (14 + layer * 6)) % (width * 0.5));
        ctx.save();
        const mistG = ctx.createLinearGradient(0, mistY - 35, 0, mistY + 45);
        mistG.addColorStop(0, `rgba(${theme.mistColor}, 0)`);
        mistG.addColorStop(0.5, `rgba(${theme.mistColor}, ${Math.min(0.45, 0.18 * mistAmt + this.smoothMid * 0.12)})`);
        mistG.addColorStop(1, `rgba(${theme.mistColor}, 0)`);
        ctx.fillStyle = mistG;
        ctx.beginPath();
        for (let x = 0; x <= width; x += 24) {
          const my = mistY + Math.sin((x + drift) * 0.008 + layer) * (10 + this.smoothMid * 14);
          if (x === 0) ctx.moveTo(x, my - 30);
          else ctx.lineTo(x, my - 30);
        }
        ctx.lineTo(width, mistY + 45);
        ctx.lineTo(0, mistY + 45);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // 5. 바다 / 호수 수면 & 산·달빛 반사 물결
    const waterH = height - horizonY;
    const wGrad = ctx.createLinearGradient(0, horizonY, 0, height);
    wGrad.addColorStop(0, theme.waterTop);
    wGrad.addColorStop(1, theme.waterBot);
    ctx.fillStyle = wGrad;
    ctx.fillRect(0, horizonY, width, waterH);

    // 반전된 산맥 그림자 수면 반사 (은은한 수묵 반사)
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, horizonY, width, waterH);
    ctx.clip();

    const frontProfile = this.mountainProfiles[4];
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = theme.mountains[4];
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    for (let i = 0; i < frontProfile.length; i++) {
      const x = (i / (frontProfile.length - 1)) * width;
      const y = horizonY + frontProfile[i] * maxMountainH * 0.32 + Math.sin(this.timeAcc * 2.5 + i * 0.4) * 5 * wavePower;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width, horizonY);
    ctx.closePath();
    ctx.fill();

    // 오디오 반응형 수면 물결 & 태양/달빛 윤슬 반사 기둥
    const rippleRows = 26;
    for (let r = 0; r < rippleRows; r++) {
      const depth = r / rippleRows;
      const ry = horizonY + depth * waterH;
      const shimmerW = width * (0.06 + depth * 0.20 + this.smoothBass * 0.12) * (0.65 + 0.35 * Math.sin(this.timeAcc * 3.0 + r * 1.3));
      const rx = sunX + Math.sin(this.timeAcc * 2.2 + r * 0.8) * (16 * wavePower * (0.3 + depth)) - shimmerW * 0.5;

      ctx.globalAlpha = (0.18 + this.smoothHigh * 0.45) * (1 - depth * 0.55);
      ctx.fillStyle = theme.rippleColor;
      ctx.fillRect(rx, ry, shimmerW, Math.max(1.5, 2 + depth * 3.5 * wavePower));

      // 전체 수평 잔물결 선
      ctx.globalAlpha = 0.08 + this.smoothBass * 0.1;
      ctx.fillRect(
        (Math.sin(this.timeAcc + r) * 0.5 + 0.5) * width * 0.3,
        ry + 3,
        width * (0.4 + 0.3 * Math.cos(r * 2.1 + this.timeAcc)),
        1.2
      );
    }
    ctx.restore();

    // 6. 공기 중 부유 안개 입자 / 낙엽·별가루
    ctx.save();
    for (const m of this.motes) {
      m.x += m.vx * dt * (1 + this.smoothMid);
      m.y += (m.vy + Math.sin(now * 1.5 + m.phase) * 0.005) * dt;
      if (m.x > 1.05) m.x = -0.05;

      ctx.globalAlpha = (0.25 + this.smoothHigh * 0.35) * (0.5 + 0.5 * Math.sin(now * 2 + m.phase));
      ctx.fillStyle = theme.isDark ? '#e0f2fe' : '#57534e';
      ctx.beginPath();
      ctx.arc(m.x * width, m.y * height, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  destroy() {}
}
