import { AspectRatioKey, KreaSlots } from '../types/krea';

export interface AspectRatioSpec {
  key: AspectRatioKey;
  label: string;
  width: number;
  height: number;
  noteKo: string;
}

export const ASPECT_RATIO_SPECS: Record<AspectRatioKey, AspectRatioSpec> = {
  '16:9': {
    key: '16:9',
    label: '16:9 와이드',
    width: 2048,
    height: 1152,
    noteKo: '레트로 애니메이션·시네마틱 풍경 추천',
  },
  '3:2': {
    key: '3:2',
    label: '3:2 사진 비율',
    width: 2048,
    height: 1368,
    noteKo: '매크로·35mm 필름 사진 추천',
  },
  '4:3': {
    key: '4:3',
    label: '4:3 회화·화첩',
    width: 1856,
    height: 1392,
    noteKo: '디지털 페인팅·일러스트 균형 구도',
  },
  '1:1': {
    key: '1:1',
    label: '1:1 정방형',
    width: 1536,
    height: 1536,
    noteKo: '피규어·앨범 커버·미니멀 구도',
  },
  '2:3': {
    key: '2:3',
    label: '2:3 세로 인물',
    width: 1368,
    height: 2048,
    noteKo: '시화집 표지·로우 앵글 인물 추천',
  },
};

export interface FeaturedStylePlate {
  key: string;
  nameKo: string;
  mediumPhrase: string;
  summaryKo: string;
  bestForKo: string;
  recommendedRatio: AspectRatioKey;
  imageUrl: string;
  samplePrompt: string;
  slots: KreaSlots;
}

export const FEATURED_STYLE_PLATES: FeaturedStylePlate[] = [
  {
    key: 'digital_painting',
    nameKo: '투박한 붓 터치의 디지털 페인팅',
    mediumPhrase: 'stylized digital painting with blocky brushstrokes',
    summaryKo: '강한 붓 자국과 따뜻한 역광이 어우러져 황혼이나 서정적인 산문에 깊은 회화적 울림을 줍니다.',
    bestForKo: '해 질 녘 정경 · 인물의 고독 · 등대와 바다',
    recommendedRatio: '4:3',
    imageUrl: '/src/assets/images/style_digital_painting_1795874098853.jpg',
    samplePrompt:
      'A stylized digital painting with blocky brushstrokes of a plump ginger cat sitting on the iron railing of a lighthouse gallery at dusk. The cat faces the sea, its tail curled around its front paws and its ears turned toward the wind. Below, dark waves break against black rocks, and the lighthouse beam sweeps a pale band across the violet sky. Warm lamplight from the lantern room behind the cat rims its fur in gold. Medium shot from a slight low angle, the horizon low in the frame.',
    slots: {
      subject: 'a plump ginger cat with its tail curled around its front paws and ears turned toward the wind',
      action: 'sitting on the iron railing of a lighthouse gallery, facing the sea',
      setting: 'at dusk above dark waves breaking against black rocks under a violet sky swept by a pale lighthouse beam',
      medium: 'stylized digital painting with blocky brushstrokes',
      light: 'warm lamplight from the lantern room behind the cat rimming its fur in gold',
      palette: 'deep violet, midnight blue, and warm lantern gold',
      framing: 'medium shot from a slight low angle, the horizon low in the frame',
    },
  },
  {
    key: 'ligne_claire',
    nameKo: '리뉴 클레르 플랫 컬러 일러스트',
    mediumPhrase: 'ligne claire flat-color illustration',
    summaryKo: '유럽 만화 전통의 균일한 검은 윤곽선과 평면적인 색채, 넓은 여백이 짧은 시의 담백한 정서를 살립니다.',
    bestForKo: '여백이 있는 산책 · 바다와 하늘 · 고요한 일상 시',
    recommendedRatio: '4:3',
    imageUrl: '/src/assets/images/style_ligne_claire_1795874097415.jpg',
    samplePrompt:
      'A minimalist flat-color illustration of a person wading through expansive shallow ocean waves beneath a pale peach sky. The dark-skinned figure, wearing an orange swim cap, a light blue top, and bright green shorts, steps carefully through knee-deep water. The ocean is muted mint green with thin black linework tracing the continuous ripples and gentle whitecaps, and soft pinkish-peach reflections echo the sky. A dark, jagged rock rests in the lower left foreground near a pale gray shoreline; the horizon holds a solid purplish-blue landmass and a stylized layered yellow and blue cloud. The high-angle wide perspective leaves vast negative space in the water, in a clean ligne claire style with a subtle paper texture.',
    slots: {
      subject: 'a solitary dark-skinned figure wearing an orange swim cap, a light blue top, and bright green shorts',
      action: 'stepping carefully through knee-deep shallow ocean waves',
      setting: 'expansive muted mint green ocean beneath a pale peach sky, a dark jagged rock in the lower left foreground near a pale gray shoreline, solid purplish-blue landmass on the horizon',
      medium: 'clean ligne claire flat-color illustration with thin black linework and subtle paper texture',
      light: 'soft pinkish-peach sky reflections across the water',
      palette: 'pale peach, muted mint green, burnt orange, and purplish-blue',
      framing: 'high-angle wide perspective leaving vast negative space in the water',
    },
  },
  {
    key: 'macro_photo',
    nameKo: '매크로 자연 사진과 크리미한 보케',
    mediumPhrase: 'macro photograph with an extremely shallow depth of field',
    summaryKo: '아주 작은 생명과 풀잎의 미세한 결에 날카롭게 초점을 맞추고 배경을 부드럽게 녹여 냅니다.',
    bestForKo: '이슬과 풀꽃 · 작은 동물 · 세밀한 감각 묘사',
    recommendedRatio: '3:2',
    imageUrl: '/src/assets/images/style_macro_photo_1795874099515.jpg',
    samplePrompt:
      "A tiny russet-brown harvest mouse clings to a slender diagonal branch amid vibrant green lobed leaves and small round buds. The mouse has soft textured fur, glossy black eyes, a pink nose, fine whiskers, and delicate pink paws firmly gripping the wood. In this macro photograph, an extremely shallow depth of field sharply focuses on the animal's face. The deep green background dissolves into a smooth, creamy bokeh, lit by soft, diffused natural light that brings out the fur and foliage.",
    slots: {
      subject: 'a tiny russet-brown harvest mouse with soft textured fur, glossy black eyes, a pink nose, fine whiskers, and delicate pink paws',
      action: 'clinging firmly to a slender diagonal branch',
      setting: 'amid vibrant green lobed leaves and small round buds against a deep green foliage background',
      medium: 'macro photograph with a macro lens',
      light: 'soft, diffused natural light bringing out the fur and foliage',
      palette: 'russet brown, vibrant leaf green, and deep emerald',
      framing: 'macro close-up with extremely shallow depth of field and smooth creamy bokeh',
    },
  },
  {
    key: 'retro_anime',
    nameKo: '1990년대 빈티지 셀 애니메이션',
    mediumPhrase: '1990s vintage anime style cel animation',
    summaryKo: '손으로 그린 윤곽선, 플랫 셰이딩, 차분한 레트로 색감이 청춘의 기억과 계절의 빛을 담아냅니다.',
    bestForKo: '여름 기차역 · 청춘의 기억 · 바람 부는 오후',
    recommendedRatio: '16:9',
    imageUrl: '/src/assets/images/style_retro_anime_1795874100949.jpg',
    samplePrompt:
      '1990s vintage anime style cel animation, densely packed crowd of teenagers in summer uniforms, central boy with short black hair raising a clenched right fist, squinting one eye with a determined expression, white short-sleeve shirt and solid green necktie, surrounding students looking in various directions, girls in white sailor blouses with green striped collars, light blue skirts and trousers, tightly framed medium shot, flat shading, soft muted retro palette',
    slots: {
      subject: 'central boy with short black hair in a white short-sleeve shirt and solid green necktie, surrounded by teenagers in summer uniforms and white sailor blouses with green striped collars',
      action: 'raising a clenched right fist and squinting one eye with a determined expression while surrounding students look in various directions',
      setting: 'densely packed sunlit school courtyard in summer',
      medium: '1990s vintage anime style cel animation with flat shading',
      light: 'crisp summer daylight with gentle cel shadow edges',
      palette: 'soft muted retro white, forest green, and light sky blue',
      framing: 'tightly framed medium shot',
    },
  },
];

export interface StyleOption {
  key: string;
  labelKo: string;
  mediumPhrase: string;
  category: string;
}

export const ALL_STYLE_OPTIONS: StyleOption[] = [
  {
    key: 'auto',
    labelKo: 'AI가 시·글에 맞춰 3종 자동 제안',
    mediumPhrase: '',
    category: '자동',
  },
  {
    key: 'digital_painting',
    labelKo: '투박한 붓 터치의 디지털 페인팅',
    mediumPhrase: 'stylized digital painting with blocky brushstrokes',
    category: '회화',
  },
  {
    key: 'ligne_claire',
    labelKo: '리뉴 클레르 플랫 컬러 일러스트',
    mediumPhrase: 'ligne claire flat-color illustration',
    category: '일러스트',
  },
  {
    key: 'retro_anime',
    labelKo: '1990년대 셀 애니메이션',
    mediumPhrase: '1990s vintage anime style cel animation',
    category: '애니메이션',
  },
  {
    key: 'macro_photo',
    labelKo: '매크로 사진 (얕은 심도)',
    mediumPhrase: 'macro photograph with a macro lens',
    category: '사진',
  },
  {
    key: 'film_photo',
    labelKo: '35mm 아날로그 필름 사진',
    mediumPhrase: '35mm analog documentary photograph with distinct film grain texture',
    category: '사진',
  },
  {
    key: 'watercolor',
    labelKo: '여백이 스며든 수채화',
    mediumPhrase: 'watercolor illustration with loose washes and white paper showing through',
    category: '회화',
  },
  {
    key: 'ink_hatching',
    labelKo: '흑백 펜화 (점묘·크로스해칭)',
    mediumPhrase: 'black-and-white ink illustration with stippling and cross-hatching',
    category: '드로잉',
  },
  {
    key: 'airbrush',
    labelKo: '1980년대 에어브러시 포스터',
    mediumPhrase: '1980s airbrush illustration with smooth gradients',
    category: '레트로',
  },
  {
    key: 'designer_toy',
    labelKo: '3D 매트 비닐 디자이너 토이',
    mediumPhrase: '3D rendered matte vinyl designer toy figure',
    category: '3D',
  },
];

export interface LexiconEntry {
  phrase: string;
  effectKo: string;
  slotTarget: keyof KreaSlots;
}

export const KREA_LEXICON: {
  groupTitleKo: string;
  ruleHintKo: string;
  items: LexiconEntry[];
}[] = [
  {
    groupTitleKo: '구도 및 렌즈',
    ruleHintKo: '한 프롬프트에 하나만 선택',
    items: [
      {
        phrase: 'extreme low-angle close-up',
        effectKo: '화면을 가득 채운 대상을 바짝 올려다보는 시점',
        slotTarget: 'framing',
      },
      {
        phrase: 'high-angle wide perspective',
        effectKo: '넓은 장면을 내려다보며 여백을 크게 두는 시점',
        slotTarget: 'framing',
      },
      {
        phrase: 'tightly framed medium shot',
        effectKo: '허리 위까지, 대상 주변 여백을 최소화한 구도',
        slotTarget: 'framing',
      },
      {
        phrase: 'macro lens',
        effectKo: '아주 작은 대상을 극도로 세밀하게 포착',
        slotTarget: 'framing',
      },
      {
        phrase: 'smooth creamy bokeh',
        effectKo: '또렷한 대상 뒤로 부드럽게 녹아내리는 배경',
        slotTarget: 'framing',
      },
      {
        phrase: 'low-angle portrait',
        effectKo: '인물을 아래에서 올려다보며 존재감을 강조',
        slotTarget: 'framing',
      },
    ],
  },
  {
    groupTitleKo: '조명 및 질감',
    ruleHintKo: '단일 광원 또는 대표 질감 하나',
    items: [
      {
        phrase: 'distinct film grain texture',
        effectKo: '아날로그 인화물처럼 입자가 살아있는 질감',
        slotTarget: 'light',
      },
      {
        phrase: 'bright high-key lighting',
        effectKo: '밝고 가벼우며 그림자가 적은 화사한 빛',
        slotTarget: 'light',
      },
      {
        phrase: 'cinematic shafts of light',
        effectKo: '안개나 먼지 사이를 가르는 극적인 빛줄기',
        slotTarget: 'light',
      },
      {
        phrase: 'soft diffused natural light',
        effectKo: '털·식물·피부의 결을 부드럽게 살리는 자연광',
        slotTarget: 'light',
      },
      {
        phrase: 'warm light from an open window behind him',
        effectKo: '등 뒤 창문에서 번져 나오는 따뜻한 역광',
        slotTarget: 'light',
      },
    ],
  },
  {
    groupTitleKo: '스타일 및 매체',
    ruleHintKo: '이미지 하나에는 오직 하나의 매체',
    items: [
      {
        phrase: 'stylized digital painting with blocky brushstrokes',
        effectKo: '투박한 붓 터치가 돋보이는 현대적 회화풍',
        slotTarget: 'medium',
      },
      {
        phrase: 'ligne claire flat-color illustration',
        effectKo: '균일한 검은 윤곽선과 플랫 컬러의 유럽 만화 스타일',
        slotTarget: 'medium',
      },
      {
        phrase: '1990s vintage anime style cel animation',
        effectKo: '플랫 셰이딩과 부드러운 복고 색감의 90년대 셀 애니',
        slotTarget: 'medium',
      },
      {
        phrase: 'black-and-white ink with stippling and cross-hatching',
        effectKo: '점과 빗금 선으로 밀도를 쌓는 펜·잉크 일러스트',
        slotTarget: 'medium',
      },
      {
        phrase: '1980s airbrush',
        effectKo: '레트로 포스터 아트의 매끄러운 그라데이션과 크롬 광택',
        slotTarget: 'medium',
      },
      {
        phrase: '3D rendered designer toy',
        effectKo: '수집용 비닐 피규어 같은 매끈하고 입체적인 질감',
        slotTarget: 'medium',
      },
    ],
  },
];

export interface LiterarySample {
  title: string;
  genre: string;
  text: string;
  quotedText?: string;
}

export const LITERARY_SAMPLES: LiterarySample[] = [
  {
    title: '등대지기의 고양이',
    genre: '짧은 산문',
    text: '해 질 녘, 등대 난간 위에 통통한 치즈색 고양이 한 마리가 앉아 바다를 바라본다. 꼬리는 앞발을 감싸고 귀는 바닷바람 쪽으로 기울어 있다. 아래쪽 검은 바위에 어두운 파도가 부서지고, 등 뒤 등실의 따뜻한 불빛이 고양이 털 가장자리를 금빛으로 물들인다.',
  },
  {
    title: '겨울 벽돌 아파트의 트럼펫',
    genre: '서정시',
    text: '겨자색 카디건을 걸친 흰 수염의 노인이\n해 질 녘 붉은 벽돌 아파트 비상계단에 앉아\n두 눈을 꼭 감고 오래된 트럼펫을 분다.\n열린 창문 너머 따뜻한 불빛이 그의 어깨를 비춘다.',
  },
  {
    title: '바다로 걸어 들어가는 오후',
    genre: '산문시',
    text: '복숭아빛 옅은 하늘 아래, 주황색 수영모를 쓴 사람이 무릎까지 차오르는 민트빛 얕은 파도 속으로 조심스레 걸어 들어간다. 왼쪽 아래에는 어두운 바위 하나, 수평선 끝에는 보랏빛 섬이 조용히 떠 있다.',
  },
  {
    title: '비 갠 간이역의 편지',
    genre: '짧은 글',
    text: '장마가 막 그친 낡은 시골 간이역 벤치에 흰 셔츠를 입은 소녀가 앉아 젖은 선로를 바라본다. 왼손은 낡은 나무 벤치 모서리에 얹혀 있고, 역 지붕 아래 낡은 나무 푯말에는 "여름 끝"이라고 적혀 있다.',
    quotedText: 'SUMMER END',
  },
];

export interface StarterExample {
  id: string;
  categoryKo: string;
  titleKo: string;
  ratio: AspectRatioKey;
  prompt: string;
  whyItWorksKo: string;
  slots: KreaSlots;
}

export const STARTER_EXAMPLES: StarterExample[] = [
  {
    id: 'short-rocket',
    categoryKo: '짧은 문구',
    titleKo: '로켓 발사 화염 (탐색용)',
    ratio: '16:9',
    prompt: 'immense rocket launch exhaust as seen from extremely close up',
    whyItWorksKo: 'Krea 2는 짧은 아이디어를 고유의 강한 미감으로 채워 줍니다. 본격적인 프롬프트 전에 방향을 탐색할 때 좋습니다.',
    slots: {
      subject: 'immense rocket launch exhaust plumes and glowing fire',
      action: 'erupting with overwhelming force',
      setting: 'at the launch pad at liftoff',
      medium: 'dramatic documentary photograph',
      light: 'blinding incandescent flame illumination',
      palette: 'white-hot gold, burnt orange, and smoke gray',
      framing: 'extreme low-angle close-up',
    },
  },
  {
    id: 'list-toy',
    categoryKo: '문구 나열',
    titleKo: '매트 블랙 디자이너 토이',
    ratio: '1:1',
    prompt:
      '3D rendered matte black designer toy figure, stylized round anthropomorphic shape, backward black baseball cap, oversized gold-rimmed aviator sunglasses, white traditional line-art tattoos of a tiger and a bird on the torso, black studded belt with a gold buckle, smooth vinyl texture, studio lighting, solid vibrant blue background, high contrast minimal composition',
    whyItWorksKo: '매체가 맨 앞에 오고 모든 속성이 하나의 피사체에 묶이며, 조명·배경·구도가 목록을 깔끔하게 마무리합니다.',
    slots: {
      subject: 'matte black designer toy figure with stylized round anthropomorphic shape, backward black baseball cap, oversized gold-rimmed aviator sunglasses, white traditional line-art tattoos of a tiger and a bird on the torso, black studded belt with a gold buckle',
      action: 'standing upright in a clean display pose',
      setting: 'solid vibrant blue studio backdrop',
      medium: '3D rendered designer toy with smooth vinyl texture',
      light: 'studio lighting',
      palette: 'matte black, metallic gold, white line-art, and vibrant blue',
      framing: 'high contrast minimal composition',
    },
  },
  {
    id: 'paragraph-mouse',
    categoryKo: '풍부한 단락',
    titleKo: '멧밭쥐 매크로 사진',
    ratio: '3:2',
    prompt:
      "A tiny russet-brown harvest mouse clings to a slender diagonal branch amid vibrant green lobed leaves and small round buds. The mouse has soft textured fur, glossy black eyes, a pink nose, fine whiskers, and delicate pink paws firmly gripping the wood. In this macro photograph, an extremely shallow depth of field sharply focuses on the animal's face. The deep green background dissolves into a smooth, creamy bokeh, lit by soft, diffused natural light that brings out the fur and foliage.",
    whyItWorksKo: '대상과 행동을 먼저 쓰고, 세부 묘사·매체·초점·조명 순서로 이어집니다. 3:2 비율이 가장 잘 어울립니다.',
    slots: FEATURED_STYLE_PLATES[2].slots,
  },
  {
    id: 'anime-crowd',
    categoryKo: '레트로 애니메이션',
    titleKo: '1990년대 여름 교복 군중',
    ratio: '16:9',
    prompt:
      '1990s vintage anime style cel animation, densely packed crowd of teenagers in summer uniforms, central boy with short black hair raising a clenched right fist, squinting one eye with a determined expression, white short-sleeve shirt and solid green necktie, surrounding students looking in various directions, girls in white sailor blouses with green striped collars, light blue skirts and trousers, tightly framed medium shot, flat shading, soft muted retro palette',
    whyItWorksKo: '하나의 스타일 이름, 세부 묘사가 한 번에 묶인 주인공, 간결하게 처리한 군중이 어우러집니다. 16:9 추천.',
    slots: FEATURED_STYLE_PLATES[3].slots,
  },
  {
    id: 'template-jazz',
    categoryKo: '채워 넣은 템플릿',
    titleKo: '은퇴한 재즈 트럼펫 연주자',
    ratio: '2:3',
    prompt:
      'a retired jazz trumpeter with a white beard and a mustard cardigan, playing with his eyes closed, on the fire escape of a brick apartment building at dusk, stylized digital painting with blocky brushstrokes, warm light from an open window behind him, burnt orange and deep blue palette, low-angle portrait',
    whyItWorksKo: '7개 슬롯(피사체·동작·배경·매체·조명·색상·구도)을 정확히 한 줄의 쉼표 나열로 완성한 모범 사례입니다.',
    slots: {
      subject: 'a retired jazz trumpeter with a white beard and a mustard cardigan',
      action: 'playing his trumpet with his eyes closed',
      setting: 'on the fire escape of a brick apartment building at dusk',
      medium: 'stylized digital painting with blocky brushstrokes',
      light: 'warm light from an open window behind him',
      palette: 'burnt orange and deep blue palette',
      framing: 'low-angle portrait',
    },
  },
];

export const CORE_RULES = [
  {
    num: '01',
    title: '스타일과 매체는 하나만 고르세요',
    body: '이미지 하나에는 하나의 룩만 씁니다. 수채화·유화·애니메이션·실사를 섞으면 모든 특성이 흐려집니다.',
  },
  {
    num: '02',
    title: '각 피사체에 고유한 디테일을 붙이세요',
    body: '사람이나 사물마다 옷·색상·동작을 바로 옆에 묶어 적어야 속성이 엉뚱한 대상으로 옮겨가지 않습니다.',
  },
  {
    num: '03',
    title: '위치는 쉬운 말로 구체적으로 표현하세요',
    body: '"그녀의 왼손은 난간 위에 놓여 있다", "왼쪽 아래 전경의 어두운 바위"처럼 자연스러운 공간 표현이 포즈와 배치를 고정합니다.',
  },
  {
    num: '04',
    title: '네거티브 대신 있는 상태를 묘사하세요',
    body: 'Krea 2 Turbo 기본 설정에서는 네거티브 프롬프트가 작동하지 않습니다. "사람 없음" 대신 "텅 빈 해변", "아무것도 없는 하얀 벽"으로 적으세요.',
  },
  {
    num: '05',
    title: '화면에 보여 줄 글자는 큰따옴표로 묶으세요',
    body: '간판·라벨·제목처럼 짧은 영문 글자만 큰따옴표("...") 안에 정확히 넣으세요.',
  },
];

export const COMMON_MISTAKES = [
  {
    avoid: '네거티브 프롬프트 나열 (no clouds, without people, --no blur)',
    instead: '원하는 상태를 긍정으로 묘사 ("a clear pale sky", "an empty beach")',
  },
  {
    avoid: '한 프롬프트에 여러 매체 혼합 (watercolor, oil painting, anime, photorealistic)',
    instead: '단 하나의 매체 선택 ("a watercolor portrait with loose washes, white paper showing through")',
  },
  {
    avoid: '글머리 기호, JSON 구조, 마크다운 제목 포함',
    instead: '하나로 매끄럽게 이어지는 단락 또는 쉼표 구문 목록 한 줄',
  },
  {
    avoid: 'ComfyUI에서 Krea 2 Turbo 스텝·가이던스를 과도하게 올리거나 프롬프트 자동 향상 켜기',
    instead: '기본 저스텝·가이던스 오프(CFG 1.0) 유지, Negative 비움, 최종 출력은 2K 해상도',
  },
];
