<br>

mandala_studio_v2/
├── index.html                      # 상단 컨트롤 바 + 캔버스 스테이지 + 6개 설정 탭 도크
├── style.css                       # 16:9 / 9:16 반응형 스테이지 및 UI 스타일
├── img/
│   ├── shape_manifest.json         # Shape & 패턴 메타데이터 (키워드, 기하학 타입, 프롬프트 힌트)
│   ├── shape_*.svg                 # 기본 4종 기하학 Shape 에셋 (직접 만든 PNG/SVG로 교체·추가 가능)
│   └── patterns/
│       └── pat_*.svg               # 기본 3종 패턴 에셋 (창살 격자, 동심 물결선, 점묘 매트릭스)
└── js/
    ├── audioAnalyzer.js            # [1] 음악 분석 (저/중/고음, 비트 온셋, 구간 분위기 판별 + 내장 신스)
    ├── lyricsAnalyzer.js           # [2] 가사 & 초성·중성·종성(자음·모음) 기하학 축 분석 + 글자 타이밍
    ├── formAndColorPlanner.js      # [3] Shape·패턴·채색 테마·전개 모드 자동/수동 계획 수립
    ├── zImagePromptBuilder.js      # [4] 스타일 락 프롬프트 조립 및 전체 장면 JSON 내보내기
    ├── mandalaShapeConfig.js       # [5] 그라디언트 그래프 4스톱, 다중 노이즈, 여백, localStorage 저장
    ├── musicMandalaMapper.js       # [6] 음악 동조 매트릭스 (게인·임계값·스무딩·비트 레이어/글자 펄스)
    ├── mandalaGenerator.js         # [7] 그라디언트+노이즈 합성, 단일/확산/소멸 3모드, 한 글자 컷 렌더링
    ├── videoPlayerRecorder.js      # [8] 60FPS 렌더 루프, 비율 전환, 오디오+영상 MP4 녹화
    └── app.js                      # 8개 모듈 통합 및 웹 UI 양방향 바인딩
</br>
