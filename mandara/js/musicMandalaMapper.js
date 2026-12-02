/**
 * [모듈 6] js/musicMandalaMapper.js
 * 역할: 저음(Bass), 중음(Mid), 고음(Treble), 비트(Beat Kick) 분석값을
 *       만다라 반경 팽창, 회전 속도, 개화 각도, 무한 생성/소멸 속도, 색상 이동,
 *       한 글자 자막 펄스 등 다차원 시각 파라미터로 매핑합니다.
 */
window.MandalaApp = window.MandalaApp || {};

class MusicMandalaMapper {
  constructor() {
    this.syncConfig = {
      bassGain: 1.4,
      bassThreshold: 0.20,
      midGain: 1.1,
      midSmoothing: 0.82,
      trebleGain: 1.3,
      trebleParticleGain: 1.2,
      beatGain: 1.2,
      beatSpawnLayer: true,
      beatCharPulse: true
    };

    this.baseRotation = 0;
    this.beatShockwave = 0;
    this.smoothBass = 0;
    this.smoothMid = 0;
    this.smoothTreble = 0;
  }

  mapAudioToVisuals(audioMetrics, dt = 0.016) {
    const { bass, mid, treble, isBeat, beatStrength } = audioMetrics;

    const attackBass = Math.min(1, dt * 18);
    const attackMid = Math.min(1, dt * (22 * (1 - this.syncConfig.midSmoothing * 0.7)));
    const attackTreble = Math.min(1, dt * 20);

    this.smoothBass += (bass - this.smoothBass) * attackBass;
    this.smoothMid += (mid - this.smoothMid) * attackMid;
    this.smoothTreble += (treble - this.smoothTreble) * attackTreble;

    if (isBeat) {
      this.beatShockwave = Math.min(2.0, this.beatShockwave + beatStrength * this.syncConfig.beatGain);
    } else {
      this.beatShockwave *= Math.pow(0.05, dt);
    }

    const angularVelocity = 0.14 + this.smoothMid * this.syncConfig.midGain * 1.25;
    this.baseRotation += angularVelocity * dt;

    return {
      radiusScale: 1.0 + this.smoothBass * this.syncConfig.bassGain * 0.42 + this.beatShockwave * 0.12,
      petalBloom: 0.85 + this.smoothMid * this.syncConfig.midGain * 0.50,
      rotationAngle: this.baseRotation,
      filigreeIntensity: Math.min(1.6, 0.25 + this.smoothTreble * this.syncConfig.trebleGain * 1.25),
      particleSpawnRate: this.smoothTreble * this.syncConfig.trebleParticleGain,
      colorShiftOffset: this.smoothMid * this.syncConfig.midGain * 0.12,
      shockwavePulse: this.beatShockwave,
      isBeatTriggered: isBeat,
      charPulseScale: (this.syncConfig.beatCharPulse && isBeat) ? 1.18 : (1.0 + this.beatShockwave * 0.06)
    };
  }
}

window.MandalaApp.MusicMandalaMapper = MusicMandalaMapper;
