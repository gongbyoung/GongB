/**
 * [모듈 6] js/videoPlayerRecorder.js
 * 역할: 60FPS 애니메이션 루프 제어, 화면 비율(9:16 / 16:9) 리사이즈,
 *       그리고 HTML5 Canvas 스트림 + Web Audio 오디오 스트림을 결합하여
 *       브라우저에서 직접 MP4(또는 지원 코덱) 영상 파일로 인코딩·다운로드합니다.
 */
window.MandalaApp = window.MandalaApp || {};

class VideoPlayerRecorder {
  constructor(options) {
    this.canvas = options.canvas;
    this.audioAnalyzer = options.audioAnalyzer;
    this.lyricsAnalyzer = options.lyricsAnalyzer;
    this.shapeConfig = options.shapeConfig;
    this.musicMapper = options.musicMapper;
    this.mandalaGenerator = options.mandalaGenerator;
    this.onFrameUpdate = options.onFrameUpdate || (() => {});
    this.onRecordStateChange = options.onRecordStateChange || (() => {});

    this.rafId = null;
    this.lastTimestamp = 0;

    // 녹화 상태
    this.mediaRecorder = null;
    this.recordedChunks = [];
    this.isRecording = false;
    this.fps = 60;
    this.videoBitsPerSecond = 10000000;
  }

  startRenderLoop() {
    if (this.rafId) return;
    this.lastTimestamp = performance.now();

    const loop = (now) => {
      const dt = Math.min(0.05, (now - this.lastTimestamp) / 1000);
      this.lastTimestamp = now;

      const currentTime = this.audioAnalyzer.getCurrentTime();
      const audioMetrics = this.audioAnalyzer.getMetrics();
      const lyricState = this.lyricsAnalyzer.getCurrentState(currentTime);

      // 모듈 3 -> 모듈 4 -> 모듈 5 파이프라인 실행
      this.shapeConfig.updateFromMood(lyricState.mood, dt);
      const mappedVisuals = this.musicMapper.mapAudioToVisuals(audioMetrics, dt);
      this.mandalaGenerator.render(this.shapeConfig, mappedVisuals, lyricState, dt);

      this.onFrameUpdate({
        currentTime,
        duration: this.audioAnalyzer.duration,
        audioMetrics,
        lyricState,
        currentSymmetry: Math.round(this.shapeConfig.currentSymmetry)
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

  /**
   * 캔버스 비디오 트랙 + Web Audio 오디오 트랙을 합성하여 MP4/WebM 파일로 렌더링 저장
   */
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

    // 브라우저가 지원하는 최적의 MP4 / H.264 / WebM MIME 타입 탐색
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
      if (e.data && e.data.size > 0) {
        this.recordedChunks.push(e.data);
      }
    };

    this.mediaRecorder.onstop = () => {
      const actualMime = this.mediaRecorder.mimeType || 'video/mp4';
      const blob = new Blob(this.recordedChunks, { type: actualMime });
      const url = URL.createObjectURL(blob);

      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      const ratioTag = this.shapeConfig.aspectRatio === '9:16' ? 'shorts_9x16' : 'landscape_16x9';
      a.download = `mandala_visualizer_${ratioTag}_${Date.now()}.mp4`;
      document.body.appendChild(a);
      a.click();

      setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }, 500);

      this.isRecording = false;
      this.onRecordStateChange(false, 'MP4 영상 렌더링 및 다운로드 완료!');
    };

    if (fromStart) {
      this.audioAnalyzer.seek(0);
      this.audioAnalyzer.play();
      // 곡이 끝나면 자동으로 녹화 종료
      this.audioAnalyzer.onEndedCallback = () => {
        if (this.isRecording) this.stopRecording();
      };
    } else if (!this.audioAnalyzer.isPlaying) {
      this.audioAnalyzer.play();
    }

    this.mediaRecorder.start(250);
    this.isRecording = true;
    this.onRecordStateChange(true, '실시간 MP4 영상 인코딩 중... (곡 종료 시 자동 저장)');
  }

  stopRecording() {
    if (this.mediaRecorder && this.isRecording) {
      this.mediaRecorder.stop();
      this.audioAnalyzer.onEndedCallback = null;
    }
  }
}

window.MandalaApp.VideoPlayerRecorder = VideoPlayerRecorder;
