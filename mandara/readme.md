# GEOM-MANDALA v8.0 · 3D & Config-Driven Audio-Reactive Mandala Studio

가사/SRT 분석, 한글 초성·중성·종성 아티스트 벡터 조형, `img/` Shape 4축 심층 알고리즘 연동, v10 기반 3D 입체 셰이딩 성전 만다라, 그리고 **중심 생성·소멸 세대(Generation) 전환**을 통합한 모듈형 FHD(1920×1080 / 1080×1920) 비주얼라이저입니다.

---

## 1. 핵심 설계 원칙

1. **즉시 컷 교체 방지 (세대 전환 Wave & Overlap)**
   - 가사나 시간 구간이 바뀔 때 기존 만다라가 뚝 끊기며 교체되지 않습니다.
   - 전환 시점이 오면 기존 만다라 세대는 외곽으로 계속 자라나거나 중심 소실점으로 수렴하고, 새 가사·감정·Shape가 담긴 새 만다라 세대가 **중심 코어에서 피어나거나 소멸 흐름을 이어받으며** `transitionOverlapSec` 동안 겹쳐서 전환됩니다.
2. **Shape 4축 심층 적용 (단순 오버레이 탈피)**
   - `img/` 폴더의 Shape 이미지가 단순 배경 그림에 그치지 않고 만다라 생성 알고리즘 자체에 4가지 축으로 개입합니다.
   - ① **대칭 각수(`N`) 연동**, ② **링 모티프 가중치 연동**, ③ **방위각 실루엣/밝기 형태 변조**, ④ **문양 조각 반복(Stamp)** 비중을 모두 웹 UI에서 실시간 조절합니다.
3. **Config-Driven Schema 기반 제어 (`PARAM_SCHEMA`)**
   - 모든 수치 파라미터가 `js/mandalaShapeConfig.js`의 단일 명세표(`PARAM_SCHEMA`)로 관리되며, 웹 UI 슬라이더·셀렉트 변경 시 자동 바인딩되고 브라우저 `localStorage` 및 프로젝트 JSON 파일로 저장·복원됩니다.

---

## 2. 업데이트된 모듈 구조

```text
mandala_v8_updated/
├── README.md                    # 전체 파라미터 명세표 및 아키텍처 가이드
├── index.html                   # 6개 전문 탭 + 2번 전체화면 3D·Shape·자모 스튜디오 UI
└── js/
    ├── mandalaShapeConfig.js    # [모듈 5] PARAM_SCHEMA 기반 전역 상태, 전환·Shape 4축·3D·채색 설정
    ├── formAndColorPlanner.js   # [모듈 3] GitHub Shape/패턴 매칭 + Shape 형상 특성(모티프 가중치·대칭각) 분석
    ├── mandalaGenerator.js      # [모듈 7] 세대 전환(중심 생성/소멸), Shape 4축 변조/스탬프, 3D 셰이딩 렌더링
    ├── zImagePromptBuilder.js   # [모듈 4] Shape 4축·전환 설정이 반영된 Z-Image Turbo 프롬프트 & JSON 빌더
    └── app.js                   # [메인] PARAM_SCHEMA 자동 바인딩 및 실시간 프리뷰/녹화 컨트롤러
```

---

## 3. 웹 UI 전체 조절 항목 및 기본값 명세표

### A. 장면 전환 (생성하기 · 소멸하기 병행)
| 파라미터 Key | UI 표시 이름 | 범위 / 옵션 | 기본값 | 설명 |
| :--- | :--- | :--- | :--- | :--- |
| `flowModePolicy` | 전개 모드 정책 | `auto` / `single` / `expand` / `vanish` | `auto` | 자동(가사·음악 기반 생성/소멸 판단) 또는 수동 고정 |
| `transitionMode` | 장면 전환 방식 | `dual_wave` / `center_emerge` / `center_vanish` | `dual_wave` | 가사 변경 시 중심 생성·소멸 병행 전환 |
| `transitionOverlapSec` | 전환 겹침 시간 | `0.4 ~ 4.0` 초 | `1.8` | 이전 세대와 새 세대 만다라가 공존하는 시간 |
| `flowSpeed` | 전개 속도 | `0.2 ~ 3.0` x | `1.0` | 확산 및 수렴 진행 속도 |
| `spawnInterval` | 파동 방출 간격 | `0.2 ~ 2.0` 초 | `0.65` | 연속 생성/소멸 파동 주기 |
| `spiralTwist` | 소용돌이 비틀림 | `0.0 ~ 1.5` | `0.35` | 수렴·확산 시 회전 꼬임 강도 |

### B. Shape 4축 심층 적용 (`img/` 에셋 알고리즘 결합)
| 파라미터 Key | UI 표시 이름 | 범위 / 옵션 | 기본값 | 설명 |
| :--- | :--- | :--- | :--- | :--- |
| `shapeSymmetrySync` | 대칭 각수(`N`) 연동 강도 | `0 ~ 100` % | `70` | Shape의 기하학 특성(방사형/원형/아치)에 맞춰 대칭 각수 자동 조율 |
| `shapeMotifWeight` | 링 모티프 가중치 반영도 | `0 ~ 100` % | `75` | Shape 성격에 따라 연꽃·다이아·관문·불꽃·별 링 비율 재구성 |
| `shapeRadialModulation` | 방위각 형태 변조 강도 | `0 ~ 100` % | `45` | Shape 이미지의 각도별 밝기/윤곽 샘플링으로 링 반경을 돌출·수축 |
| `shapeStampRepeat` | 문양 조각 반복(Stamp) 비중 | `0 ~ 100` % | `40` | Shape를 링 슬롯마다 대칭 반복 조각으로 배치 |
| `shapeWeight` | 중앙 Shape 알파 | `0 ~ 100` % | `55` | 중앙 기준 Shape 레이어 투명도 |
| `shapeGamma` | Shape 감마(세선화) | `0.4 ~ 3.2` | `1.35` | 높일수록 두꺼운 선과 중간 회색을 억제하여 정교한 세선만 유지 |
| `shapeContrast` | Shape 대비 | `50 ~ 220` % | `115` | Shape 명암 대비 보정 |

### C. 3D 입체 셰이딩 & 성전 만다라 골격
| 파라미터 Key | UI 표시 이름 | 범위 / 옵션 | 기본값 | 설명 |
| :--- | :--- | :--- | :--- | :--- |
| `skeletonStyle` | 3D 만다라 조형 조합 | `sacred_3d_temple` / `multi_mandala_mix` / `lotus_petal` / `diamond_mandala` / `concentric_rings` / `none` | `sacred_3d_temple` | 연꽃·사각관문·구슬·가리비·불꽃·삼각성전 조합 |
| `depth3D` | 3D 입체 깊이(Z-셰이딩) | `0.0 ~ 1.5` | `0.85` | 법선 광원 명암 셰이딩 및 Z축 시차 돌출 강도 |
| `tilt3D` | 원근 틸트 각도 | `0.0 ~ 1.0` | `0.35` | 3D 카메라 기울기 원근감 |
| `skeletonOpacity` | 만다라 3D 채움 선명도 | `0 ~ 100` % | `90` | 기하학 링 전체 불투명도 |
| `symmetry` | 기준 대칭 각수 | `4 ~ 24` 각 | `12` | 기본 분할 각수 |
| `layers` | 만다라 중첩 층수 | `2 ~ 9` 겹 | `6` | 동심원 레이어 수 |
| `petalCurvature` | 쉐이프 곡률 | `0.1 ~ 1.2` | `0.68` | 꽃잎·다이아몬드 곡선 팽창도 |

### D. 아티스트 자모(Jamo) 동기화 · 변형 · 자체 회전
| 파라미터 Key | UI 표시 이름 | 범위 / 옵션 | 기본값 | 설명 |
| :--- | :--- | :--- | :--- | :--- |
| `jamoSyncTarget` | 자모 동기화 기준 | `active_char_first` / `sentence_exact` / `consonants_only` | `active_char_first` | 현재 자막 음절 초·중·종성 및 문장 자음 100% 일치 |
| `jamoArtStyle` | 자모 예술 변형 스타일 | `seal_abstract` / `arch_monoline` / `calligraphy_taper` / `hanok_lattice` / `constellation_node` / `deconstructed_shard` | `seal_abstract` | 전서체 추상 곡선·건축 모노라인·붓끝 테이퍼 등 |
| `jamoDeformAmount` | 예술 변형률 | `0 ~ 100` % | `50` | 직선의 곡선화 및 종횡·전단 변형 정도 |
| `jamoWeight` | 자모 레이어 비중 | `0 ~ 100` % | `35` | 만다라 문양과 어우러지는 자모 투명도 |
| `jamoSelfSpinSpeed` | 자모 자체 회전 속도 | `-3.0 ~ 3.0` rad/s | `0.70` | 각 자모가 자기 중심축으로 회전하는 속도 |
| `jamoShadowBlur` | 자모 그림자 깊이 | `0 ~ 36` px | `12` | 은은한 그림자/잔상 발광 깊이 |

### E. 예술 채색 · 노이즈 · 자막 연출
| 파라미터 Key | UI 표시 이름 | 범위 / 옵션 | 기본값 | 설명 |
| :--- | :--- | :--- | :--- | :--- |
| `colorThemePreset` | 채색 테마 | `auto` / `sumi_gold` / `pastel_mist` / `cinnabar_ink` / `midnight_brass` / `custom` | `auto` | 가사 정서 자동 또는 4스톱 그라디언트 그래프 |
| `noiseLayers.filmGrain` | 필름 그레인 | `0 ~ 80` % | `22` | 미세 입자 질감 |
| `noiseLayers.organicFlow` | 유기적 흐름 노이즈 | `0 ~ 80` % | `28` | 수묵·안개 결 변조 |
| `noiseLayers.paperFiber` | 한지·캔버스 섬유결 | `0 ~ 80` % | `18` | 화지 텍스처 |
| `subtitleMode` | 자막 연출 모드 | `none` / `single_char_cut` / `typewriter_line` / `full_line` | `single_char_cut` | 무자막(`none`) 또는 한 글자 컷 |
