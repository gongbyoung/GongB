/**
 * [모듈 8] js/videoPlayerRecorder.js
 * 역할: FHD(1920x1080 / 1080x1920) 고정 해상도 렌더 루프, 스튜디오 프리뷰 캔버스 동기화, MP4 저장
 */
window.MandalaApp = window.MandalaApp || {};

class VideoPlayerRecorder {
  constructor(options) {
    this.canvas = options.canvas;
    this.studioCanvas = options.studioCanvas;
    this.audioAnalyzer = options.audioAnalyzer;
    this.lyricsAnalyzer = options.lyricsAnalyzer;
    this.planner = options.planner;
    this.promptBuilder = options.promptBuilder;
    this.shapeConfig = options.shapeConfig;
    this.musicMapper = options.musicMapper;
    this.mandalaGenerator = options.mandalaGenerator;
    this.onFrameUpdate = options.onFrameUpdate || (() => {});
    this.onRecordStateChange = options.onRecordStateChange || (() => {});

    this.rafId = null;
    this.lastTimestamp = 0;
    this.isStudioOpen = false;

    this.mediaRecorder = null;
    this.recordedChunks = [];
    this.isRecording = false;
    this.fps = 60;
    this.videoBitsPerSecond = 20000000;
  }

  startRenderLoop() {
    if (this.rafId) return;
    this.lastTimestamp = performance.now();

    const loop = (now) => {
      const dt = Math.min(0.05, (now - this.lastTimestamp) / 1000);
      this.lastTimestamp = now;

      const currentTime = this.audioAnalyzer.getCurrentTime();
      const audioMetrics = this.audioAnalyzer.getMetrics(this.musicMapper.syncConfig);
      const lyricData = this.lyricsAnalyzer.getSceneAtTime(currentTime);
      const activeScene = lyricData ? lyricData.scene : null;

      const plan = this.planner.planScene(activeScene, audioMetrics, this.shapeConfig);
      this.shapeConfig.updateColorInterpolation(plan, dt);
      const mappedVisuals = this.musicMapper.mapAudioToVisuals(audioMetrics, dt);

      if (this.isStudioOpen && this.studioCanvas) {
        // 2번 조형·자모 스튜디오가 열려 있을 때는 스튜디오 대형 캔버스만 집중 렌더링
        this.mandalaGenerator.renderToTarget(
          this.studioCanvas,
          this.shapeConfig,
          mappedVisuals,
          lyricData,
          plan,
          this.planner,
          this.musicMapper,
          dt,
          true
        );
      } else {
        this.mandalaGenerator.render(
          this.shapeConfig,
          mappedVisuals,
          lyricData,
          plan,
          this.planner,
          this.musicMapper,
          dt
        );
      }

      this.onFrameUpdate({
        currentTime,
        duration: this.audioAnalyzer.duration,
        audioMetrics,
        lyricData,
        plan
      });

      this.rafId = requestAnimationFrame(loop);
    };

    this.rafId = requestAnimationFrame(loop);
  }

  setAspectRatio(ratio) {
    this.shapeConfig.aspectRatio = ratio;
    const dims = this.shapeConfig.getCanvasDimensions();
    this.canvas.width = dims.width;
    this.canvas.height = dims.height;
  }

  startRecording(fromStart = true) {
    if (this.isRecording) {
      this.stopRecording();
      return;
    }

    if (this.audioAnalyzer.duration <= 0) {
      alert('먼저 MP3 오디오 파일을 불러오거나 상단에서 내장 테스트 음원을 선택해주세요.');
      return;
    }

    const canvasStream = this.canvas.captureStream(this.fps);
    const audioStream = this.audioAnalyzer.getAudioStream();
    const combinedStream = new MediaStream([
      ...canvasStream.getVideoTracks(),
      ...audioStream.getAudioTracks()
    ]);

    const candidateTypes = [
      'video/mp4;codecs=avc1,mp4a.40.2',
      'video/mp4',
      'video/webm;codecs=vp9,opus',
      'video/webm'
    ];
    let selectedMime = '';
    for (const mime of candidateTypes) {
      if (MediaRecorder.isTypeSupported(mime)) {
        selectedMime = mime;
        break;
      }
    }

    this.recordedChunks = [];
    const recorderOptions = { videoBitsPerSecond: this.videoBitsPerSecond };
    if (selectedMime) recorderOptions.mimeType = selectedMime;

    this.mediaRecorder = new MediaRecorder(combinedStream, recorderOptions);
    this.mediaRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) this.recordedChunks.push(e.data);
    };

    this.mediaRecorder.onstop = () => {
      const actualMime = this.mediaRecorder.mimeType || 'video/mp4';
      const blob = new Blob(this.recordedChunks, { type: actualMime });
      const url = URL.createObjectURL(blob);

      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      const ratioTag = this.shapeConfig.aspectRatio === '9:16' ? 'FHD_9x16' : 'FHD_16x9';
      a.download = `geom_mandala_${ratioTag}_${Date.now()}.mp4`;
      document.body.appendChild(a);
      a.click();

      setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }, 500);

      this.isRecording = false;
      this.onRecordStateChange(false, 'FHD MP4 영상 렌더링 및 다운로드 완료!');
    };

    if (fromStart) {
      this.audioAnalyzer.seek(0);
      this.audioAnalyzer.play();
      this.audioAnalyzer.onEndedCallback = () => {
        if (this.isRecording) this.stopRecording();
      };
    } else if (!this.audioAnalyzer.isPlaying) {
      this.audioAnalyzer.play();
    }

    this.mediaRecorder.start(250);
    this.isRecording = true;
    this.onRecordStateChange(true, 'FHD 실시간 MP4 인코딩 중... (곡 종료 시 자동 저장)');
  }

  stopRecording() {
    if (this.mediaRecorder && this.isRecording) {
      this.mediaRecorder.stop();
      this.audioAnalyzer.onEndedCallback = null;
    }
  }
}

window.MandalaApp.VideoPlayerRecorder = VideoPlayerRecorder;
