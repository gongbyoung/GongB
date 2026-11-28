import { ASPECT_RATIO_SPECS, CORE_RULES, KREA_LEXICON, STARTER_EXAMPLES } from '../data/kreaReference';
import { SavedPromptItem } from '../types/krea';

function escapeForScriptTag(json: string): string {
  return json.replace(/<\/script/gi, '<\\/script');
}

/**
 * Generates a completely self-contained, zero-dependency single HTML file
 * ready to upload directly to a GitHub repository / GitHub Pages (index.html).
 * Includes an offline Korean literary mood & imagery style recommender,
 * 7-slot Krea 2 prompt builder, live Krea 2 rule checker, ComfyUI 2K JSON exporter,
 * official Krea 2 lexicon, and all prompts saved in the current session.
 */
export function generateStandaloneGitHubHtml(savedPrompts: SavedPromptItem[]): string {
  const embeddedData = escapeForScriptTag(
    JSON.stringify({
      aspectSpecs: ASPECT_RATIO_SPECS,
      lexicon: KREA_LEXICON,
      starters: STARTER_EXAMPLES,
      rules: CORE_RULES,
      savedPrompts,
    })
  );

  return `<!doctype html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Krea 2 Prompt Studio — ComfyUI 영문 프롬프트 작성기</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Gowun+Batang:wght@400;700&family=IBM+Plex+Sans+KR:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet" />
  <style>
    :root {
      --bg: #F8F8F7;
      --surface: #FFFFFF;
      --ink: #111113;
      --muted: #52525B;
      --subtle: #71717A;
      --line: #E4E4E7;
      --accent: #1D4ED8;
      --accent-hover: #1E40AF;
      --warn-bg: #FFFBEB;
      --warn-ink: #92400E;
      --ok-ink: #166534;
    }
    * { box-sizing: border-box; }
    html { scroll-behavior: smooth; }
    body {
      margin: 0;
      background: var(--bg);
      color: var(--ink);
      font-family: "IBM Plex Sans KR", -apple-system, BlinkMacSystemFont, sans-serif;
      line-height: 1.6;
      -webkit-font-smoothing: antialiased;
    }
    .serif { font-family: "Gowun Batang", Georgia, serif; }
    .mono { font-family: "JetBrains Mono", ui-monospace, monospace; font-variant-numeric: tabular-nums; }
    header {
      position: sticky; top: 0; z-index: 30;
      background: rgba(248, 248, 247, 0.94);
      backdrop-filter: blur(8px);
      border-bottom: 1px solid var(--line);
    }
    .header-inner {
      max-width: 1200px; margin: 0 auto; padding: 14px 24px;
      display: flex; align-items: center; justify-content: space-between; gap: 32px;
    }
    .brand { font-family: "Gowun Batang", serif; font-size: 18px; font-weight: 700; color: var(--ink); text-decoration: none; white-space: nowrap; }
    nav { display: flex; gap: 24px; font-size: 14px; font-weight: 500; }
    nav a { color: var(--muted); text-decoration: none; white-space: nowrap; }
    nav a:hover { color: var(--ink); text-decoration: underline; text-underline-offset: 4px; }
    .btn {
      display: inline-flex; align-items: center; justify-content: center; gap: 8px;
      border-radius: 8px; padding: 9px 16px; font-size: 13px; font-weight: 600;
      cursor: pointer; border: 1px solid transparent; transition: all .15s ease;
      white-space: nowrap; font-family: inherit;
    }
    .btn-primary { background: var(--accent); color: #fff; }
    .btn-primary:hover { background: var(--accent-hover); }
    .btn-secondary { background: var(--surface); color: var(--ink); border-color: var(--line); }
    .btn-secondary:hover { background: #F4F4F5; }
    main { max-width: 1200px; margin: 0 auto; padding: 40px 24px 80px; }
    h1 { font-family: "Gowun Batang", serif; font-size: clamp(28px, 3.2vw, 40px); line-height: 1.25; margin: 0 0 12px; text-wrap: balance; }
    h2 { font-family: "Gowun Batang", serif; font-size: 24px; margin: 0 0 8px; }
    .lead { color: var(--muted); font-size: 15px; margin: 0 0 28px; max-width: 64ch; }
    .grid-2 { display: grid; grid-template-columns: 1fr 1.08fr; gap: 32px; align-items: start; }
    .panel { background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 24px; }
    label { display: block; font-size: 13px; font-weight: 600; color: var(--ink); margin-bottom: 6px; }
    textarea, input, select {
      width: 100%; border: 1px solid var(--line); border-radius: 10px; padding: 12px 14px;
      font-size: 14px; color: var(--ink); background: #fff; font-family: inherit;
      transition: border-color .15s ease;
    }
    textarea:focus, input:focus, select:focus { outline: none; border-color: var(--accent); }
    .poem-box { min-height: 150px; font-family: "Gowun Batang", serif; font-size: 16px; line-height: 1.75; resize: vertical; }
    .row { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
    .seg { display: inline-flex; background: #F4F4F5; padding: 4px; border-radius: 10px; gap: 4px; }
    .seg button {
      border: 0; background: transparent; padding: 7px 12px; border-radius: 7px;
      font-size: 13px; font-weight: 500; color: var(--muted); cursor: pointer; font-family: inherit;
    }
    .seg button.active { background: #fff; color: var(--ink); box-shadow: 0 1px 2px rgba(0,0,0,.06); }
    .meta-line { font-size: 12px; color: var(--subtle); display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .style-tabs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin: 16px 0; }
    .style-tab {
      text-align: left; padding: 12px; border-radius: 10px; border: 1px solid var(--line);
      background: #fff; cursor: pointer; font-family: inherit; transition: border-color .15s ease;
    }
    .style-tab.active { border-color: var(--accent); background: #EFF6FF; }
    .style-tab .t-title { font-size: 13px; font-weight: 600; color: var(--ink); display: block; }
    .style-tab .t-sub { font-size: 11px; color: var(--subtle); display: block; margin-top: 2px; }
    .prompt-out {
      font-family: "JetBrains Mono", monospace; font-size: 13.5px; line-height: 1.75;
      background: #F9FAFB; border: 1px solid var(--line); border-radius: 10px; padding: 16px;
      white-space: pre-wrap; word-break: break-word; min-height: 120px;
    }
    .section { margin-top: 56px; padding-top: 40px; border-top: 1px solid var(--line); }
    .slots-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px; }
    .lex-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; }
    .lex-item {
      width: 100%; text-align: left; background: #fff; border: 1px solid var(--line);
      border-radius: 10px; padding: 10px 12px; cursor: pointer; margin-bottom: 8px;
      font-family: inherit;
    }
    .lex-item:hover { border-color: var(--accent); }
    .notice { font-size: 12.5px; padding: 10px 12px; border-radius: 8px; margin-top: 10px; }
    .notice.ok { background: #F0FDF4; color: var(--ok-ink); }
    .notice.warn { background: var(--warn-bg); color: var(--warn-ink); }
    .sample-link { background: none; border: 0; padding: 0; color: var(--accent); cursor: pointer; font-size: 12.5px; font-family: inherit; }
    .sample-link:hover { text-decoration: underline; }
    .saved-card { padding: 16px 0; border-bottom: 1px solid var(--line); }
    .saved-card:last-child { border-bottom: 0; }
    .toast {
      position: fixed; bottom: 24px; right: 24px; background: var(--ink); color: #fff;
      padding: 10px 16px; border-radius: 10px; font-size: 13px; opacity: 0; pointer-events: none;
      transition: opacity .2s ease;
    }
    .toast.show { opacity: 1; }
    @media (max-width: 900px) {
      .grid-2, .slots-grid, .lex-grid, .style-tabs { grid-template-columns: 1fr; }
      nav { display: none; }
    }
  </style>
</head>
<body>
  <header>
    <div class="header-inner">
      <a href="#studio" class="brand">Krea 2 Studio</a>
      <nav>
        <a href="#studio">작성기</a>
        <a href="#builder">7슬롯 편집</a>
        <a href="#lexicon">표현 사전</a>
        <a href="#library">보관함</a>
      </nav>
      <button class="btn btn-primary" onclick="downloadCurrentComfyJson()">ComfyUI JSON 저장</button>
    </div>
  </header>

  <main>
    <section id="studio">
      <h1>시와 짧은 글로 빚는 Krea 2 ComfyUI 프롬프트</h1>
      <p class="lead">
        GitHub Pages에서 별도 서버 없이 바로 실행되는 단일 HTML 버전입니다. 시나 산문을 넣으면 정서를 분석해 어울리는 Krea 2 단일 스타일 3종을 제안하고, 7개 슬롯을 다듬어 ComfyUI 2K 워크플로 JSON으로 내보낼 수 있습니다.
      </p>

      <div class="grid-2">
        <div class="panel">
          <div class="row" style="justify-content: space-between; margin-bottom: 8px;">
            <label for="poemInput" style="margin:0;">시 또는 짧은 글 입력</label>
            <div class="meta-line">
              <button class="sample-link" onclick="loadSample(0)">등대 고양이</button>
              <span>·</span>
              <button class="sample-link" onclick="loadSample(1)">재즈 트럼펫</button>
              <span>·</span>
              <button class="sample-link" onclick="loadSample(2)">바다 산책</button>
            </div>
          </div>
          <textarea id="poemInput" class="poem-box" placeholder="예: 해 질 녘, 붉은 벽돌 아파트 비상계단에서 눈을 감고 트럼펫을 부는 흰 수염의 노인..."></textarea>

          <div style="margin-top: 14px;">
            <label for="englishSubjectHint">핵심 피사체·장면 영문 보강 (선택 — 한글만 써도 자동 변환)</label>
            <input id="englishSubjectHint" type="text" placeholder="예: a retired jazz trumpeter with a white beard in a mustard cardigan" />
          </div>

          <div style="margin-top: 14px;" class="row" >
            <div style="flex:1; min-width:160px;">
              <label>프롬프트 형식</label>
              <div class="seg" id="formatSeg">
                <button class="active" data-val="paragraph" onclick="setFormat('paragraph')">풍부한 단락</button>
                <button data-val="list" onclick="setFormat('list')">문구 나열</button>
                <button data-val="short" onclick="setFormat('short')">짧은 문구</button>
              </div>
            </div>
            <div style="width:150px;">
              <label for="ratioSelect">2K 화면 비율</label>
              <select id="ratioSelect" onchange="updateComfyMeta()">
                <option value="16:9">16:9 (2048×1152)</option>
                <option value="3:2">3:2 (2048×1368)</option>
                <option value="4:3" selected>4:3 (1856×1392)</option>
                <option value="1:1">1:1 (1536×1536)</option>
                <option value="2:3">2:3 (1368×2048)</option>
              </select>
            </div>
          </div>

          <div style="margin-top: 14px;" class="row">
            <div style="flex:1;">
              <label for="quotedText">이미지에 넣을 짧은 글자 (선택)</label>
              <input id="quotedText" type="text" placeholder='예: SUMMER END (자동으로 큰따옴표 적용)' />
            </div>
            <div style="width:140px;">
              <label for="seedInput">고정 시드 (Seed)</label>
              <input id="seedInput" type="number" class="mono" value="48291034" />
            </div>
          </div>

          <div style="margin-top: 18px;" class="row">
            <button class="btn btn-primary" style="flex:1;" onclick="suggestStylesAndBuild()">스타일 3종 제안 및 프롬프트 생성</button>
            <button class="btn btn-secondary" onclick="randomizeSeed()">시드 변경</button>
          </div>
        </div>

        <div class="panel">
          <div class="meta-line" id="analysisLine">추천 스타일 3종 · Krea 2 단일 매체 규칙 적용</div>
          <div class="style-tabs" id="styleTabs"></div>
          <p id="styleRationale" style="font-size:13.5px; color:var(--muted); margin:0 0 12px;"></p>

          <label for="finalPrompt">ComfyUI용 Krea 2 영문 프롬프트 (직접 수정 가능)</label>
          <textarea id="finalPrompt" class="prompt-out" rows="6" oninput="runRuleCheck()"></textarea>
          <div id="ruleNotice" class="notice ok">Krea 2 규칙 점검 통과 · 단일 매체, 긍정 묘사, 연속 문장</div>

          <div class="row" style="margin-top: 14px;">
            <button class="btn btn-primary" onclick="copyPrompt()">프롬프트 복사</button>
            <button class="btn btn-secondary" onclick="downloadCurrentComfyJson()">ComfyUI JSON 저장</button>
            <button class="btn btn-secondary" onclick="saveCurrentToLibrary()">보관함에 저장</button>
          </div>

          <div class="meta-line mono" id="comfyMeta" style="margin-top:14px; padding-top:12px; border-top:1px solid var(--line);">
            2K 1856×1392 · Steps 8 · CFG 1.0 · Negative 비움 · Prompt Enhancement OFF
          </div>
        </div>
      </div>
    </section>

    <section id="builder" class="section">
      <h2>7슬롯 템플릿 정밀 편집</h2>
      <p class="lead">Krea 2 공식 7개 구성요소를 한 칸씩 다듬으면 위 영문 프롬프트에 즉시 반영됩니다.</p>
      <div class="panel">
        <div class="slots-grid">
          <div><label>[Subject and its details] 피사체와 고유 특징</label><input id="slot_subject" oninput="syncFromSlots()" /></div>
          <div><label>[action or pose] 동작과 포즈</label><input id="slot_action" oninput="syncFromSlots()" /></div>
          <div><label>[setting] 장소·시간·구체적 위치</label><input id="slot_setting" oninput="syncFromSlots()" /></div>
          <div><label>[medium or style] 단일 스타일·매체</label><input id="slot_medium" oninput="syncFromSlots()" /></div>
          <div><label>[light] 단일 조명·질감</label><input id="slot_light" oninput="syncFromSlots()" /></div>
          <div><label>[palette] 두세 가지 핵심 색상</label><input id="slot_palette" oninput="syncFromSlots()" /></div>
          <div style="grid-column: 1 / -1;"><label>[framing] 구도·렌즈·심도</label><input id="slot_framing" oninput="syncFromSlots()" /></div>
        </div>
      </div>
    </section>

    <section id="lexicon" class="section">
      <h2>Krea 2 공식 스타일·조명·구도 표현 사전</h2>
      <p class="lead">각 그룹에서 하나만 클릭하면 해당 슬롯에 깔끔하게 교체 적용됩니다.</p>
      <div class="lex-grid" id="lexiconGrid"></div>
    </section>

    <section id="library" class="section">
      <h2>내 프롬프트 보관함 및 시작용 예제</h2>
      <p class="lead">저장된 프롬프트는 브라우저 로컬스토리지에 보존되며 클릭 한 번으로 복사하거나 불러올 수 있습니다.</p>
      <div class="grid-2">
        <div class="panel">
          <h3 style="margin-top:0; font-size:16px;">보관된 프롬프트</h3>
          <div id="savedList"></div>
        </div>
        <div class="panel">
          <h3 style="margin-top:0; font-size:16px;">바로 쓰는 Krea 2 시작용 예제</h3>
          <div id="starterList"></div>
        </div>
      </div>
    </section>
  </main>

  <div class="toast" id="toast">복사되었습니다.</div>

  <script>
    const DATA = ${embeddedData};
    const STORAGE_KEY = 'krea2_standalone_library_v1';
    let currentFormat = 'paragraph';
    let currentProposals = [];
    let activeProposalIdx = 0;

    const SAMPLES = [
      {
        text: '해 질 녘, 등대 난간 위에 통통한 치즈색 고양이 한 마리가 앉아 바다를 바라본다. 꼬리는 앞발을 감싸고 귀는 바닷바람 쪽으로 기울어 있다. 등 뒤 등실의 따뜻한 불빛이 고양이 털 가장자리를 금빛으로 물들인다.',
        en: 'a plump ginger cat with its tail curled around its front paws and ears turned toward the wind',
        action: 'sitting on the iron railing of a stone lighthouse gallery facing the sea',
        setting: 'above dark waves breaking against black rocks under a violet dusk sky'
      },
      {
        text: '겨자색 카디건을 걸친 흰 수염의 은퇴한 재즈 트럼펫 연주자가 해 질 녘 벽돌 아파트 비상계단에서 눈을 감고 연주한다. 뒤쪽 열린 창에서 따뜻한 빛이 번져 나온다.',
        en: 'a retired jazz trumpeter with a white beard and a mustard cardigan',
        action: 'playing his brass trumpet with his eyes closed',
        setting: 'on the iron fire escape of a brick apartment building at dusk'
      },
      {
        text: '복숭아빛 하늘 아래 주황색 수영모를 쓴 사람이 민트빛 얕은 파도 속으로 걸어 들어간다. 왼쪽 아래에는 어두운 바위 하나, 수평선에는 보랏빛 섬이 떠 있다.',
        en: 'a solitary figure wearing an orange swim cap, light blue top, and green shorts',
        action: 'wading carefully through knee-deep shallow ocean waves',
        setting: 'expansive muted mint green sea beneath a pale peach sky, dark jagged rock in the lower left foreground'
      }
    ];

    const STYLE_RECIPES = [
      {
        key: 'digital_painting',
        nameKo: '투박한 붓 터치의 디지털 페인팅',
        medium: 'stylized digital painting with blocky brushstrokes',
        light: 'warm golden lamplight rimming the edges against cool twilight shadows',
        palette: 'burnt orange, deep indigo, and muted ochre',
        framing: 'medium shot from a slight low angle, the horizon low in the frame',
        ratio: '4:3',
        rationale: '황혼의 정서와 서정적 밀도를 굵은 붓 자국과 따뜻한 대비로 살려 줍니다.',
        keywords: ['밤', '저녁', '황혼', '노을', '등대', '트럼펫', '고양이', '벽돌', '겨울', '불빛', '고독']
      },
      {
        key: 'ligne_claire',
        nameKo: '리뉴 클레르 플랫 컬러 일러스트',
        medium: 'clean ligne claire flat-color illustration with thin black linework and subtle paper texture',
        light: 'soft evenly diffused sky reflections across calm surfaces',
        palette: 'pale peach, muted mint green, and slate blue',
        framing: 'high-angle wide perspective leaving vast negative space',
        ratio: '4:3',
        rationale: '균일한 선과 넓은 여백이 짧은 시의 담백한 호흡을 맑게 보여 줍니다.',
        keywords: ['바다', '파도', '하늘', '산책', '구름', '여백', '바람', '섬', '걷', '오후']
      },
      {
        key: 'retro_anime',
        nameKo: '1990년대 빈티지 셀 애니메이션',
        medium: '1990s vintage anime style cel animation with flat shading',
        light: 'nostalgic late-afternoon sunlight casting crisp cel shadow edges',
        palette: 'soft muted sky blue, warm cream, and forest green',
        framing: 'tightly framed medium shot',
        ratio: '16:9',
        rationale: '계절의 공기와 인물의 표정을 90년대 수작업 셀화의 아련한 색감으로 담아냅니다.',
        keywords: ['여름', '기차', '역', '소녀', '소년', '교복', '청춘', '비', '장마', '창가', '편지']
      },
      {
        key: 'macro_photo',
        nameKo: '매크로 자연 사진과 크리미 보케',
        medium: 'macro photograph captured with a macro lens',
        light: 'soft diffused natural daylight highlighting fine organic textures',
        palette: 'russet brown, deep leaf green, and soft ivory',
        framing: 'macro close-up with extremely shallow depth of field and smooth creamy bokeh',
        ratio: '3:2',
        rationale: '작은 생명과 미세한 질감에 초점을 모으고 배경을 부드럽게 흐려 시적 집중도를 높입니다.',
        keywords: ['꽃', '풀', '이슬', '나뭇잎', '벌레', '쥐', '새', '손끝', '작은', '눈송이', '숲']
      },
      {
        key: 'film_photo',
        nameKo: '35mm 아날로그 필름 다큐멘터리',
        medium: '35mm analog documentary photograph with distinct film grain texture',
        light: 'cinematic shafts of natural window light',
        palette: 'muted charcoal, warm tungsten amber, and desaturated slate',
        framing: 'low-angle portrait with natural depth',
        ratio: '3:2',
        rationale: '입자가 살아 있는 아날로그 필름 질감이 현실적인 산문과 일상의 순간에 진정성을 더합니다.',
        keywords: ['거리', '도시', '창문', '카페', '노인', '비상계단', '안개', '골목', '새벽']
      },
      {
        key: 'ink_hatching',
        nameKo: '흑백 펜화 (점묘·크로스해칭)',
        medium: 'black-and-white ink illustration with stippling and cross-hatching on textured paper',
        light: 'dramatic high-contrast directional shadow work',
        palette: 'deep india ink black and raw archival off-white paper',
        framing: 'extreme low-angle close-up',
        ratio: '2:3',
        rationale: '색을 덜어내고 점과 선의 밀도만으로 시의 고요하고 단단한 내면을 드러냅니다.',
        keywords: ['달', '그림자', '침묵', '나무', '겨울', '별', '시', '흑백', '어둠', '돌']
      }
    ];

    const KO_MOTIF_DICT = [
      ['고양이', 'a quiet cat'], ['등대', 'a coastal stone lighthouse'], ['바다', 'expansive ocean waves'],
      ['트럼펫', 'a brass trumpet'], ['노인', 'an elderly man with a white beard'], ['소녀', 'a young woman in a simple white shirt'],
      ['소년', 'a lone boy'], ['기차역', 'a quiet rural train platform'], ['간이역', 'a weathered wooden train station bench'],
      ['비상계단', 'the iron fire escape of a brick apartment building'], ['해 질 녘', 'at dusk'], ['노을', 'under a glowing dusk sky'],
      ['밤', 'at quiet night'], ['겨울', 'on a crisp winter evening'], ['여름', 'on a quiet late-summer afternoon'],
      ['눈', 'fresh fallen snow'], ['비', 'wet rain-slicked surfaces after a shower'], ['창문', 'by an open window'],
      ['꽃', 'delicate wild blossoms'], ['숲', 'deep quiet forest foliage'], ['바위', 'a dark jagged rock in the lower left foreground'],
      ['하늘', 'beneath an expansive pale sky'], ['가로등', 'under a lone warm streetlamp']
    ];

    function showToast(msg) {
      const el = document.getElementById('toast');
      el.textContent = msg;
      el.classList.add('show');
      setTimeout(() => el.classList.remove('show'), 2200);
    }

    function setFormat(fmt) {
      currentFormat = fmt;
      document.querySelectorAll('#formatSeg button').forEach(b => {
        b.classList.toggle('active', b.dataset.val === fmt);
      });
      syncFromSlots();
    }

    function randomizeSeed() {
      document.getElementById('seedInput').value = Math.floor(10000000 + Math.random() * 89999999);
    }

    function updateComfyMeta() {
      const ratio = document.getElementById('ratioSelect').value;
      const spec = DATA.aspectSpecs[ratio];
      document.getElementById('comfyMeta').textContent =
        '2K ' + spec.width + '×' + spec.height + ' · Steps 8 · CFG 1.0 · Negative 비움 · Prompt Enhancement OFF';
    }

    function loadSample(idx) {
      const s = SAMPLES[idx];
      document.getElementById('poemInput').value = s.text;
      document.getElementById('englishSubjectHint').value = s.en;
      suggestStylesAndBuild(s);
    }

    function extractEnglishMotifs(koText, hint) {
      const found = [];
      KO_MOTIF_DICT.forEach(([k, en]) => {
        if (koText.includes(k)) found.push(en);
      });
      const subject = hint.trim() || found[0] || 'a solitary poetic figure with distinct quiet details';
      const setting = found.slice(hint.trim() ? 0 : 1).join(', ') || 'in a still atmospheric landscape with clean negative space';
      return { subject, setting };
    }

    function assemblePrompt(slots, fmt, quoted) {
      const q = quoted ? ' with a small weathered sign reading "' + quoted + '"' : '';
      if (fmt === 'short') {
        return [slots.subject, slots.setting, slots.medium].filter(Boolean).join(', ') + q;
      }
      if (fmt === 'list') {
        return [slots.subject + q, slots.action, slots.setting, slots.medium, slots.light, slots.palette, slots.framing]
          .map(s => (s || '').trim().replace(/[.,]+$/, ''))
          .filter(Boolean)
          .join(', ');
      }
      const s1 = (slots.subject.charAt(0).toUpperCase() + slots.subject.slice(1)) + (slots.action ? ', ' + slots.action : '') + (slots.setting ? ', ' + slots.setting : '') + q + '.';
      const s2 = 'Rendered as a ' + slots.medium.replace(/^(a |an )/i, '') + ', lit by ' + slots.light + '.';
      const s3 = 'A ' + slots.palette + ' palette, captured in a ' + slots.framing + '.';
      return s1 + ' ' + s2 + ' ' + s3;
    }

    function suggestStylesAndBuild(sampleObj) {
      const koText = document.getElementById('poemInput').value.trim();
      const hint = document.getElementById('englishSubjectHint').value.trim();
      const quoted = document.getElementById('quotedText').value.trim();
      if (!koText && !hint) {
        showToast('시나 짧은 글을 먼저 입력해 주세요.');
        return;
      }
      const scored = STYLE_RECIPES.map(r => {
        const score = r.keywords.reduce((acc, kw) => acc + (koText.includes(kw) ? 2 : 0), 0);
        return { ...r, score };
      }).sort((a, b) => b.score - a.score);

      const top3 = scored.slice(0, 3);
      const extracted = sampleObj
        ? { subject: sampleObj.en, action: sampleObj.action, setting: sampleObj.setting }
        : { ...extractEnglishMotifs(koText, hint), action: 'paused in a quiet expressive posture' };

      currentProposals = top3.map(r => {
        const slots = {
          subject: extracted.subject,
          action: extracted.action,
          setting: extracted.setting,
          medium: r.medium,
          light: r.light,
          palette: r.palette,
          framing: r.framing
        };
        return {
          ...r,
          slots,
          prompt: assemblePrompt(slots, currentFormat, quoted)
        };
      });

      activeProposalIdx = 0;
      renderProposalTabs();
      applyProposal(0);
    }

    function renderProposalTabs() {
      const wrap = document.getElementById('styleTabs');
      wrap.innerHTML = currentProposals.map((p, idx) =>
        '<button class="style-tab ' + (idx === activeProposalIdx ? 'active' : '') + '" onclick="applyProposal(' + idx + ')">' +
          '<span class="t-title">' + (idx + 1) + '. ' + p.nameKo + '</span>' +
          '<span class="t-sub">' + p.ratio + ' 추천</span>' +
        '</button>'
      ).join('');
    }

    function applyProposal(idx) {
      activeProposalIdx = idx;
      const p = currentProposals[idx];
      if (!p) return;
      renderProposalTabs();
      document.getElementById('styleRationale').textContent = p.rationale;
      document.getElementById('ratioSelect').value = p.ratio;
      updateComfyMeta();
      Object.keys(p.slots).forEach(k => {
        const el = document.getElementById('slot_' + k);
        if (el) el.value = p.slots[k];
      });
      document.getElementById('finalPrompt').value = p.prompt;
      runRuleCheck();
    }

    function syncFromSlots() {
      const slots = {
        subject: document.getElementById('slot_subject').value,
        action: document.getElementById('slot_action').value,
        setting: document.getElementById('slot_setting').value,
        medium: document.getElementById('slot_medium').value,
        light: document.getElementById('slot_light').value,
        palette: document.getElementById('slot_palette').value,
        framing: document.getElementById('slot_framing').value
      };
      if (!slots.subject && !slots.medium) return;
      const quoted = document.getElementById('quotedText').value.trim();
      document.getElementById('finalPrompt').value = assemblePrompt(slots, currentFormat, quoted);
      runRuleCheck();
    }

    function runRuleCheck() {
      const txt = document.getElementById('finalPrompt').value;
      const notice = document.getElementById('ruleNotice');
      const warns = [];
      if (/\\b(no |without |don't |avoid |not )\\b|--no\\b/i.test(txt)) warns.push('부정어 대신 긍정 상태 묘사를 사용하세요');
      if (/^[\\s]*[-*•#]|\\{\\s*"/.test(txt)) warns.push('글머리 기호나 JSON 없이 이어진 문장으로 작성하세요');
      if (warns.length) {
        notice.className = 'notice warn';
        notice.textContent = '주의: ' + warns.join(' · ');
      } else {
        notice.className = 'notice ok';
        notice.textContent = 'Krea 2 규칙 점검 통과 · 단일 매체, 긍정 묘사, 연속 문장';
      }
    }

    function copyPrompt() {
      const txt = document.getElementById('finalPrompt').value.trim();
      if (!txt) return;
      navigator.clipboard.writeText(txt).then(() => showToast('영문 프롬프트를 복사했습니다.'));
    }

    function downloadCurrentComfyJson() {
      const prompt = document.getElementById('finalPrompt').value.trim();
      if (!prompt) { showToast('먼저 프롬프트를 생성해 주세요.'); return; }
      const ratio = document.getElementById('ratioSelect').value;
      const spec = DATA.aspectSpecs[ratio];
      const seed = Number(document.getElementById('seedInput').value) || 48291034;
      const workflow = {
        last_node_id: 9, last_link_id: 9,
        nodes: [
          { id: 1, type: 'UNETLoader', pos: [40, 80], size: [320, 82], outputs: [{ name: 'MODEL', type: 'MODEL', links: [1] }], widgets_values: ['flux1-krea-dev.safetensors', 'default'] },
          { id: 2, type: 'DualCLIPLoader', pos: [40, 210], size: [320, 106], outputs: [{ name: 'CLIP', type: 'CLIP', links: [2, 3] }], widgets_values: ['clip_l.safetensors', 't5xxl_fp8_e4m3fn.safetensors', 'flux'] },
          { id: 3, type: 'VAELoader', pos: [40, 370], size: [320, 58], outputs: [{ name: 'VAE', type: 'VAE', links: [8] }], widgets_values: ['ae.safetensors'] },
          { id: 4, type: 'CLIPTextEncode', pos: [420, 80], size: [460, 220], inputs: [{ name: 'clip', type: 'CLIP', link: 2 }], outputs: [{ name: 'CONDITIONING', type: 'CONDITIONING', links: [4] }], title: 'Krea 2 Positive Prompt', widgets_values: [prompt] },
          { id: 5, type: 'CLIPTextEncode', pos: [420, 340], size: [460, 100], inputs: [{ name: 'clip', type: 'CLIP', link: 3 }], outputs: [{ name: 'CONDITIONING', type: 'CONDITIONING', links: [5] }], title: 'Negative (Keep Empty)', widgets_values: [''] },
          { id: 6, type: 'EmptySD3LatentImage', pos: [420, 480], size: [315, 106], outputs: [{ name: 'LATENT', type: 'LATENT', links: [6] }], widgets_values: [spec.width, spec.height, 1] },
          { id: 7, type: 'KSampler', pos: [940, 120], size: [320, 262], inputs: [{ name: 'model', type: 'MODEL', link: 1 }, { name: 'positive', type: 'CONDITIONING', link: 4 }, { name: 'negative', type: 'CONDITIONING', link: 5 }, { name: 'latent_image', type: 'LATENT', link: 6 }], outputs: [{ name: 'LATENT', type: 'LATENT', links: [7] }], widgets_values: [seed, 'fixed', 8, 1.0, 'euler', 'simple', 1.0] },
          { id: 8, type: 'VAEDecode', pos: [1310, 120], size: [210, 46], inputs: [{ name: 'samples', type: 'LATENT', link: 7 }, { name: 'vae', type: 'VAE', link: 8 }], outputs: [{ name: 'IMAGE', type: 'IMAGE', links: [9] }] },
          { id: 9, type: 'SaveImage', pos: [1310, 220], size: [315, 270], inputs: [{ name: 'images', type: 'IMAGE', link: 9 }], widgets_values: ['krea2_studio'] }
        ],
        links: [[1,1,0,7,0,'MODEL'],[2,2,0,4,0,'CLIP'],[3,2,0,5,0,'CLIP'],[4,4,0,7,1,'CONDITIONING'],[5,5,0,7,2,'CONDITIONING'],[6,6,0,7,3,'LATENT'],[7,7,0,8,0,'LATENT'],[8,3,0,8,1,'VAE'],[9,8,0,9,0,'IMAGE']],
        version: 0.4
      };
      const blob = new Blob([JSON.stringify(workflow, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'krea2-comfyui-' + seed + '.json';
      a.click(); URL.revokeObjectURL(url);
      showToast('ComfyUI 2K 워크플로 JSON을 저장했습니다.');
    }

    function getLibrary() {
      try {
        const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
        if (Array.isArray(stored)) return stored;
      } catch {}
      return DATA.savedPrompts || [];
    }

    function saveCurrentToLibrary() {
      const prompt = document.getElementById('finalPrompt').value.trim();
      if (!prompt) return;
      const list = getLibrary();
      list.unshift({
        id: String(Date.now()),
        styleNameKo: (currentProposals[activeProposalIdx] && currentProposals[activeProposalIdx].nameKo) || '직접 편집',
        aspectRatio: document.getElementById('ratioSelect').value,
        seed: Number(document.getElementById('seedInput').value) || 48291034,
        prompt
      });
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, 30)));
      renderLibrary();
      showToast('보관함에 저장했습니다.');
    }

    function renderLibrary() {
      const list = getLibrary();
      const wrap = document.getElementById('savedList');
      if (!list.length) {
        wrap.innerHTML = '<p style="font-size:13px; color:var(--subtle);">아직 저장된 프롬프트가 없습니다.</p>';
        return;
      }
      wrap.innerHTML = list.map((item, i) =>
        '<div class="saved-card">' +
          '<div class="meta-line" style="margin-bottom:6px;"><strong>' + item.styleNameKo + '</strong><span>·</span><span class="mono">' + item.aspectRatio + '</span><span>·</span><span class="mono">Seed ' + item.seed + '</span></div>' +
          '<div class="mono" style="font-size:12.5px; color:var(--muted); margin-bottom:8px;">' + item.prompt.replace(/</g, '&lt;') + '</div>' +
          '<button class="sample-link" onclick="copyTextIdx(' + i + ')">복사하기</button>' +
        '</div>'
      ).join('');
    }

    function copyTextIdx(i) {
      const item = getLibrary()[i];
      if (item) navigator.clipboard.writeText(item.prompt).then(() => showToast('복사되었습니다.'));
    }

    function renderLexicon() {
      const wrap = document.getElementById('lexiconGrid');
      wrap.innerHTML = DATA.lexicon.map(group =>
        '<div class="panel">' +
          '<h3 style="margin:0 0 4px; font-size:16px;">' + group.groupTitleKo + '</h3>' +
          '<p style="margin:0 0 14px; font-size:12px; color:var(--subtle);">' + group.ruleHintKo + '</p>' +
          group.items.map(it =>
            '<button class="lex-item" onclick="insertLexicon(\\'' + it.slotTarget + '\\', \\'' + it.phrase.replace(/'/g, "\\\\'") + '\\')">' +
              '<div class="mono" style="font-size:12.5px; font-weight:600; color:var(--ink);">' + it.phrase + '</div>' +
              '<div style="font-size:12px; color:var(--muted); margin-top:2px;">' + it.effectKo + '</div>' +
            '</button>'
          ).join('') +
        '</div>'
      ).join('');
    }

    function insertLexicon(slot, phrase) {
      const el = document.getElementById('slot_' + slot);
      if (el) {
        el.value = phrase;
        syncFromSlots();
        showToast('"' + phrase + '" 표현을 슬롯에 적용했습니다.');
      }
    }

    function renderStarters() {
      const wrap = document.getElementById('starterList');
      wrap.innerHTML = DATA.starters.map((ex, i) =>
        '<div class="saved-card">' +
          '<div class="meta-line" style="margin-bottom:4px;"><strong>' + ex.titleKo + '</strong><span>·</span><span>' + ex.categoryKo + '</span><span>·</span><span class="mono">' + ex.ratio + '</span></div>' +
          '<div class="mono" style="font-size:12px; color:var(--muted); margin-bottom:6px;">' + ex.prompt + '</div>' +
          '<button class="sample-link" onclick="loadStarter(' + i + ')">편집기로 불러오기</button>' +
        '</div>'
      ).join('');
    }

    function loadStarter(i) {
      const ex = DATA.starters[i];
      if (!ex) return;
      Object.keys(ex.slots).forEach(k => {
        const el = document.getElementById('slot_' + k);
        if (el) el.value = ex.slots[k];
      });
      document.getElementById('ratioSelect').value = ex.ratio;
      document.getElementById('finalPrompt').value = ex.prompt;
      updateComfyMeta();
      runRuleCheck();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      showToast('예제 프롬프트를 불러왔습니다.');
    }

    renderLexicon();
    renderStarters();
    renderLibrary();
    loadSample(0);
  </script>
</body>
</html>`;
}
