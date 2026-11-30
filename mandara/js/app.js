/**
 * [메인 컨트롤러] js/app.js
 * 역할: 6개의 분리된 기능 모듈을 초기화하고 상단 컨트롤 바 및 하단 도크 UI 이벤트와 연결합니다.
 */
document.addEventListener('DOMContentLoaded', () => {
  const {
    AudioAnalyzer,
    LyricsAnalyzer,
    MandalaShapeConfig,
    MusicMandalaMapper,
    MandalaGenerator,
    VideoPlayerRecorder
  } = window.MandalaApp;

  const canvas = document.getElementById('mandalaCanvas');

  // 1. 6개 핵심 모듈 인스턴스 생성
  const audioAnalyzer = new AudioAnalyzer();
  const lyricsAnalyzer = new LyricsAnalyzer();
  const shapeConfig = new MandalaShapeConfig();
  const musicMapper = new MusicMandalaMapper();
  const mandalaGenerator = new MandalaGenerator(canvas);

  const formatTime = (sec) => {
    if (!isFinite(sec) || sec < 0) return '00:00';
    const m = Math.floor(sec / 60).toString().padStart(2, '0');
    const s = Math.floor(sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  // HUD 및 타임라인 실시간 갱신 콜백
  const playerRecorder = new VideoPlayerRecorder({
    canvas,
    audioAnalyzer,
    lyricsAnalyzer,
    shapeConfig,
    musicMapper,
    mandalaGenerator,
    onFrameUpdate: ({ currentTime, duration, audioMetrics, lyricState, currentSymmetry }) => {
      document.getElementById('currentTimeLabel').textContent = formatTime(currentTime);
      document.getElementById('durationLabel').textContent = formatTime(duration);
      const slider = document.getElementById('timelineSlider');
      if (duration > 0 && document.activeElement !== slider) {
        slider.max = duration;
        slider.value = currentTime;
      }

      // 상단 HUD 업데이트
      document.getElementById('hudBass').textContent = `${Math.round(audioMetrics.bass * 100)}%`;
      document.getElementById('hudMid').textContent = `${Math.round(audioMetrics.mid * 100)}%`;
      document.getElementById('hudTreble').textContent = `${Math.round(audioMetrics.treble * 100)}%`;
      document.getElementById('hudMood').textContent = lyricState.mood.label;
      document.getElementById('hudSymmetry').textContent = `${currentSymmetry}각`;

      // 가사 탭 미리보기 갱신
      document.getElementById('previewCurrentLyric').textContent = lyricState.text || '-';
      const kws = lyricState.mood.matchedKeywords || [];
      document.getElementById('previewKeywords').textContent = kws.length ? kws.join(', ') : '기본 조화';
    },
    onRecordStateChange: (isRec, statusMsg) => {
      const btn = document.getElementById('recordMp4Btn');
      const badge = document.getElementById('recordingIndicator');
      const statusText = document.getElementById('exportStatusText');

      if (isRec) {
        btn.textContent = '⏹ 녹화 중지 및 저장';
        btn.classList.add('recording');
        badge.classList.remove('hidden');
      } else {
        btn.textContent = '⏺ MP4 영상 저장';
        btn.classList.remove('recording');
        badge.classList.add('hidden');
      }
      statusText.textContent = statusMsg;
    }
  });

  // 초기 샘플 가사 세팅 및 렌더 루프 시작
  const sampleLyrics = `[00:00.00] 고요한 달빛 아래 수묵처럼 번지는 밤
[00:06.50] 봄바람 꽃잎 흩날리며 사랑이 피어나네
[00:13.00] 붉은 불꽃처럼 뜨겁게 타오르는 심장 소리
[00:19.50] 빗방울 떨어지는 창가에서 그리움을 노래해
[00:25.00] 밤하늘 은하수 별빛 속으로 영원히 춤추네`;

  const lyricsInput = document.getElementById('lyricsInput');
  lyricsInput.value = sampleLyrics;
  lyricsAnalyzer.parseLyrics(sampleLyrics, 30);
  playerRecorder.startRenderLoop();

  // --- 상단 컨트롤 바 이벤트 ---
  document.getElementById('audioFileInput').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    document.getElementById('synthPresetSelect').value = 'none';
    document.getElementById('trackTitle').textContent = '로딩 중...';
    const dur = await audioAnalyzer.loadAudioFile(file);
    document.getElementById('trackTitle').textContent = file.name;
    document.getElementById('playPauseBtn').textContent = '▶';
    lyricsAnalyzer.parseLyrics(lyricsInput.value, dur);
  });

  document.getElementById('synthPresetSelect').addEventListener('change', (e) => {
    const preset = e.target.value;
    const dur = audioAnalyzer.loadSynthPreset(preset);
    if (preset === 'none') {
      document.getElementById('trackTitle').textContent = '오디오를 불러오거나 내장 음원을 선택하세요';
    } else {
      const label = e.target.options[e.target.selectedIndex].text;
      document.getElementById('trackTitle').textContent = label;
      lyricsAnalyzer.parseLyrics(lyricsInput.value, dur);
      audioAnalyzer.play();
      document.getElementById('playPauseBtn').textContent = '❚❚';
    }
  });

  document.getElementById('playPauseBtn').addEventListener('click', () => {
    if (audioAnalyzer.duration <= 0) {
      // 음원 미선택 시 기본 피아노 신스 자동 로드 후 재생
      document.getElementById('synthPresetSelect').value = 'piano';
      const dur = audioAnalyzer.loadSynthPreset('piano');
      document.getElementById('trackTitle').textContent = '🎹 몽환적 피아노 아르페지오';
      lyricsAnalyzer.parseLyrics(lyricsInput.value, dur);
    }

    if (audioAnalyzer.isPlaying) {
      audioAnalyzer.pause();
      document.getElementById('playPauseBtn').textContent = '▶';
    } else {
      audioAnalyzer.play();
      document.getElementById('playPauseBtn').textContent = '❚❚';
    }
  });

  document.getElementById('stopBtn').addEventListener('click', () => {
    audioAnalyzer.stop();
    document.getElementById('playPauseBtn').textContent = '▶';
  });

  document.getElementById('timelineSlider').addEventListener('input', (e) => {
    audioAnalyzer.seek(parseFloat(e.target.value));
  });

  // 16:9 / 9:16 비율 전환
  document.querySelectorAll('#aspectRatioGroup .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#aspectRatioGroup .seg-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      playerRecorder.setAspectRatio(btn.dataset.ratio);
    });
  });

  // MP4 저장 버튼
  document.getElementById('recordMp4Btn').addEventListener('click', () => {
    const fromStart = document.getElementById('recordFromStartChk').checked;
    playerRecorder.startRecording(fromStart);
    if (audioAnalyzer.isPlaying) {
      document.getElementById('playPauseBtn').textContent = '❚❚';
    }
  });

  // --- 하단 도크 탭 전환 ---
  document.querySelectorAll('.dock-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.dock-tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.dock-panel').forEach(p => p.classList.remove('active'));
      tab.classList.add('active');
      document.getElementById(tab.dataset.tab).classList.add('active');
    });
  });

  // --- 탭 1: 가사 분석 이벤트 ---
  lyricsInput.addEventListener('input', () => {
    lyricsAnalyzer.parseLyrics(lyricsInput.value, audioAnalyzer.duration || 30);
  });

  document.getElementById('loadSampleLyricsBtn').addEventListener('click', () => {
    lyricsInput.value = sampleLyrics;
    lyricsAnalyzer.parseLyrics(sampleLyrics, audioAnalyzer.duration || 30);
  });

  document.getElementById('showSubtitleChk').addEventListener('change', (e) => {
    shapeConfig.showSubtitle = e.target.checked;
  });

  document.getElementById('subtitleSizeRange').addEventListener('input', (e) => {
    shapeConfig.subtitleSize = parseInt(e.target.value, 10);
  });

  // --- 탭 2: 만다라 형태 설정 이벤트 ---
  document.getElementById('artStyleSelect').addEventListener('change', (e) => {
    shapeConfig.artStyleMode = e.target.value;
  });

  document.getElementById('symmetryRange').addEventListener('input', (e) => {
    shapeConfig.baseSymmetry = parseInt(e.target.value, 10);
    document.getElementById('symmetryVal').textContent = e.target.value;
  });

  document.getElementById('autoSymmetryChk').addEventListener('change', (e) => {
    shapeConfig.autoSymmetry = e.target.checked;
  });

  document.getElementById('layersRange').addEventListener('input', (e) => {
    shapeConfig.layers = parseInt(e.target.value, 10);
    document.getElementById('layersVal').textContent = e.target.value;
  });

  document.getElementById('petalCurveRange').addEventListener('input', (e) => {
    shapeConfig.petalCurve = parseFloat(e.target.value);
    document.getElementById('petalCurveVal').textContent = e.target.value;
  });

  document.getElementById('strokeRange').addEventListener('input', (e) => {
    shapeConfig.strokeWidth = parseFloat(e.target.value);
    document.getElementById('strokeVal').textContent = e.target.value;
  });

  document.getElementById('showParticlesChk').addEventListener('change', (e) => {
    shapeConfig.showParticles = e.target.checked;
  });

  // --- 탭 3: 만다라와 음악의 관계성 이벤트 ---
  document.getElementById('bassSensRange').addEventListener('input', (e) => {
    musicMapper.bassSensitivity = parseFloat(e.target.value);
    document.getElementById('bassSensVal').textContent = e.target.value;
  });

  document.getElementById('midSensRange').addEventListener('input', (e) => {
    musicMapper.midSensitivity = parseFloat(e.target.value);
    document.getElementById('midSensVal').textContent = e.target.value;
  });

  document.getElementById('trebleSensRange').addEventListener('input', (e) => {
    musicMapper.trebleSensitivity = parseFloat(e.target.value);
    document.getElementById('trebleSensVal').textContent = e.target.value;
  });

  document.getElementById('beatPunchRange').addEventListener('input', (e) => {
    musicMapper.beatPunchStrength = parseFloat(e.target.value);
    document.getElementById('beatPunchVal').textContent = e.target.value;
  });

  // --- 탭 4: 영상 출력 설정 이벤트 ---
  document.getElementById('fpsSelect').addEventListener('change', (e) => {
    playerRecorder.fps = parseInt(e.target.value, 10);
  });

  document.getElementById('qualitySelect').addEventListener('change', (e) => {
    playerRecorder.videoBitsPerSecond = parseInt(e.target.value, 10);
  });
});
