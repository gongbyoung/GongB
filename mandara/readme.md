  
mandala_visualizer_modular/
├── index.html                  # 상단 한 줄 컨트롤 바 + 중앙 캔버스 + 하단 고정 도크 UI
├── style.css                   # 다크 스튜디오 UI 스타일시트
└── js/
    ├── audioAnalyzer.js        # [1. 음악 분석] Web Audio API 주파수(저음/중음/고음)·비트 추출 및 내장 신스
    ├── lyricsAnalyzer.js       # [2. 가사 분석] LRC 시간 태그/일반 가사 파싱 및 감정 키워드→테마 추출
    ├── mandalaShapeConfig.js   # [3. 만다라 문양 형태 설정] 대칭 수, 레이어 깊이, 곡률, 화풍(파스텔/수묵) 보간
    ├── musicMandalaMapper.js   # [4. 만다라와 음악의 관계성 적용] 주파수/비트 신호를 반경·회전·개화·충격파로 매핑
    ├── mandalaGenerator.js     # [5. 만다라 문양 생성] HTML5 Canvas 다층 문양, 이슬/먹물 입자, 가사 자막 렌더링
    ├── videoPlayerRecorder.js  # [6. 영상 재생 및 저장] 60FPS 렌더 루프, 9:16/16:9 전환, 오디오+영상 MP4 녹화
    └── app.js                  # 분리된 6개 모듈 초기화 및 상·하단 UI 이벤트 바인딩


    로컬 file:// 직접 실행 호환: ES Module(import/export) 사용 시 로컬 파일에서 발생하는 브라우저 CORS 차단을 피하기 위해 window.MandalaApp 네임스페이스 패턴과 순차 스크립트 로드로 구현하여 별도의 웹 서버 없이 index.html 더블클릭만으로 즉시 작동합니다.

단일 책임 파이프라인: 매 프레임마다 AudioAnalyzer(음향 추출) → LyricsAnalyzer(가사 감정) → MandalaShapeConfig(형태 보간) → MusicMandalaMapper(물리·시각 변환) → MandalaGenerator(캔버스 드로잉) → VideoPlayerRecorder(재생 및 MP4 인코딩) 순으로 데이터가 흘러가므로, 특정 모듈만 수정하거나 확장
