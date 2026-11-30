/**
 * [모듈 4] js/musicMandalaMapper.js
 * 역할: 오디오 분석기에서 추출된 저음(Bass), 중음(Mid), 고음(Treble), 비트(Beat) 신호를
 *       만다라의 반경 팽창, 층별 회전 속도, 꽃잎 개화 각도, 외곽 입자 방출량 등 물리·시각 파라미터로 변환합니다.
 */
window.MandalaApp = window.MandalaApp || {};

class MusicMandalaMapper {
  constructor() {
    // 사용자 조절 민감도 가중치
    this.bassSensitivity = 1.3;
    this.midSensitivity = 1.0;
    this.trebleSensitivity = 1.2;
    this.beatPunchStrength = 1.0;

    // 누적 회전 각도 및 감쇠(Decay) 상태
    this.baseRotation = 0;
    this.beatShockwave = 0;
    this.smoothBass = 0;
    this.smoothMid = 0;
    this.smoothTreble = 0;
  }

  /**
   * 오디오 메트릭을 만다라 렌더링 제어값으로 매핑
   */
  mapAudioToVisuals(audioMetrics, dt = 0.016) {
    const { bass, mid, treble, isBeat, beatStrength } = audioMetrics;

    // 부드러운 스무딩 적용
    const attack = Math.min(1, dt * 18);
    this.smoothBass += (bass - this.smoothBass) * attack;
    this.smoothMid += (mid - this.smoothMid) * attack;
    this.smoothTreble += (treble - this.smoothTreble) * attack;

    // 비트 충격파 감쇠 계산
    if (isBeat) {
      this.beatShockwave = Math.min(1.8, this.beatShockwave + beatStrength * this.beatPunchStrength);
    } else {
      this.beatShockwave *= Math.pow(0.06, dt);
    }

    // 중음(Mid) 에너지에 비례한 기본 회전 누적
    const angularVelocity = 0.18 + this.smoothMid * this.midSensitivity * 1.35;
    this.baseRotation += angularVelocity * dt;

    return {
      // 저음 -> 전체 만다라 코어 및 반경 팽창 계수 (1.0 ~ 1.65)
      radiusScale: 1.0 + this.smoothBass * this.bassSensitivity * 0.48 + this.beatShockwave * 0.14,

      // 중음 -> 꽃잎 개화(퍼짐) 각도 및 층간 교차 회전 오프셋
      petalBloom: 0.85 + this.smoothMid * this.midSensitivity * 0.55,
      rotationAngle: this.baseRotation,

      // 고음 -> 외곽 세공 복잡도, 선명도, 꽃잎 끝 이슬/먹물 입자 방출 속도
      filigreeIntensity: Math.min(1.5, 0.3 + this.smoothTreble * this.trebleSensitivity * 1.2),
      particleSpawnRate: this.smoothTreble * this.trebleSensitivity,

      // 비트 -> 충격파 링 반경 및 투명도
      shockwavePulse: this.beatShockwave,
      isBeatTriggered: isBeat
    };
  }
}

window.MandalaApp.MusicMandalaMapper = MusicMandalaMapper;
