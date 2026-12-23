/**
 * src/tools/comfy-prompt-tool.js
 * ComfyUI 10M+ 뷰 & JS 프로 알고리즘 프롬프트 디렉터 (COSMIC STUDIO 통합 모듈)
 * - store(MP3 파형/비트이벤트/SRT자막/곡길이/화면비)와 실시간 연동
 * - 기본 자동 모드 + ⚡ 자바스크립트 프로 알고리즘 모드(템플릿/콤보박스/슬라이더 풀 컨트롤) 지원
 * - Krea2(T2I) & Minimax H3(video_fastvideo_fasth3_i2v) 전용 순수 영문 300자+ 프롬프트 생성 (가사/한글 미포함)
 */
import { store } from '../core/store.js';
import { eventBus } from '../core/event-bus.js';
import { showToast } from '../core/utils.js';

const ART_STYLES = [
  {
    id: 'child_sketch',
    name: '1. 아이가 그린듯한 백지에 스케치',
    sub: 'Blank white paper childlike sketch',
    stylePrefix: 'Museum-curated childlike naive hand-drawn sketch on pure unbleached blank white drawing paper, innocent whimsical storybook charm, expressive wax crayon and colored pencil strokes with authentic waxy pressure buildup, delightfully uneven hand-drawn outlines, generous luminous blank white paper space',
    styleSuffix: 'authentic 2D tactile crayon and colored pencil texture on heavyweight cotton paper, soulful handmade warmth without any text, watermarks, or 3D CGI rendering',
    negative: 'photorealistic, 3d render, cgi, unreal engine, hyperdetailed skin, anime cel shading, glossy plastic, dark muddy background, text, watermark, signature, blurry'
  },
  {
    id: 'rough_drawing',
    name: '2. 거친 소묘',
    sub: 'Rough charcoal & graphite drawing',
    stylePrefix: 'Masterpiece fine-art raw charcoal and heavy graphite pencil drawing on coarse-tooth archival paper, virtuosic gestural cross-hatching and dynamic contour lines, velvety carbon-black charcoal smudges, dramatic chiaroscuro contrast between deep blacks and radiant raw paper highlights',
    styleSuffix: 'tactile academic croquis mastery, expressive raw pencil velocity and visible charcoal dust grain across the paper surface, strictly monochrome fine art without text or watermarks',
    negative: 'color, neon, 3d render, digital painting, smooth airbrushed skin, anime, photorealistic photography, text, watermark, frame, border'
  },
  {
    id: 'impressionism_gogh',
    name: '3. 인상파 (고흐) 스타일',
    sub: 'Van Gogh swirling impasto oil',
    stylePrefix: 'Museum-masterpiece Post-Impressionist oil painting in the passionate style of Vincent van Gogh, deeply sculpted thick impasto brushwork with hypnotic swirling directional strokes across sky and landscape, radiant complementary palette of deep Prussian cobalt, electric ultramarine, chrome yellow, and burning ochre',
    styleSuffix: 'heavy three-dimensional oil paint ridges catching directional gallery light on coarse woven linen canvas, vibrating emotional color energy, pure fine-art oil painting without text',
    negative: 'smooth digital art, flat vector, 3d cgi, photograph, blurry low-res, muddy desaturated gray, anime, text, watermark, modern plastic texture'
  },
  {
    id: 'dreamy_watercolor',
    name: '4. 몽환적인 수채화',
    sub: 'Dreamy wet-on-wet watercolor',
    stylePrefix: 'Breathtaking ethereal wet-on-wet watercolor masterpiece on cold-press 300gsm cotton rag paper, luminous translucent pigment washes bleeding effortlessly with organic water blooms, poetic pastel harmony of misty cerulean, soft lavender, and iridescent rose gold, delicate granulation',
    styleSuffix: 'radiant backlit watercolor luminosity, poetic feathered edges and subtle dried pigment rings on textured cotton paper, transcendent fine-art watercolor without text',
    negative: 'thick opaque acrylic, harsh black ink outlines, 3d render, photorealistic, harsh digital sharpness, flat vector, text, watermark, muddy overpainted colors'
  },
  {
    id: 'joseon_genre',
    name: '5. 한국(조선시대) 풍속화',
    sub: 'Joseon Dynasty genre painting',
    stylePrefix: 'National-treasure grade Korean Joseon Dynasty genre painting in the supreme lineage of Danwon Kim Hong-do and Hyewon Shin Yun-bok, painted with masterful calligraphic sumi-ink brushwork and subtle natural mineral pigments on aged warm Hanji mulberry paper, rhythmic flowing drapery lines',
    styleSuffix: 'authentic Korean Sumuk-damchae ink-and-wash poise, refined asymmetrical oriental composition with poetic negative Hanji paper space and subtle antique patina, pure artwork without stamps or text',
    negative: 'modern clothing, western oil painting, anime, 3d cgi, photorealistic, neon colors, japanese ukiyoe, chinese red lacquer excess, text, calligraphy, red seal stamp, watermark'
  },
  {
    id: 'joseon_landscape_dot',
    name: '6. 한국(조선시대) 풍경화(점묘)',
    sub: 'Joseon Mi-dot ink landscape',
    stylePrefix: 'Sublime Korean Joseon Dynasty true-view landscape masterpiece utilizing classical Mi-dot pointillism ink technique, thousands of rhythmic layered sumi-ink dots and atmospheric wet washes on textured Hanji paper forming towering craggy peaks, ancient pines, and drifting valley mist',
    styleSuffix: 'profound East Asian ink-wash spatial depth, dense stippled brush dots transitioning into luminous blank Hanji mist, timeless scholarly grandeur without any text or seal stamps',
    negative: 'western landscape photography, 3d render, bright neon saturation, modern buildings, anime, smooth vector, text, calligraphy, watermark, blurry'
  },
  {
    id: 'ukiyoe',
    name: '7. 일본 판화 (우키요에)',
    sub: 'Japanese Ukiyo-e woodblock print',
    stylePrefix: 'Museum-grade Japanese Edo-period Ukiyo-e woodblock print in the immortal style of Katsushika Hokusai and Utagawa Hiroshige, razor-crisp carved black sumi-ink keyblock outlines, bold asymmetrical perspective, rich Prussian blue, indigo, and vermilion mineral pigments',
    styleSuffix: 'exquisite hand-rubbed Bokashi tonal gradations, authentic woodgrain impression and warm textured Washi paper fibers, pure classical printmaking mastery without text or cartouches',
    negative: 'modern anime, 3d cgi, photorealistic, soft airbrush shading, western oil impasto, muddy colors, text, japanese kanji box, cartouche, watermark'
  },
  {
    id: 'hyper_oil',
    name: '8. 극사실주의 유화',
    sub: 'Hyper-realistic oil painting',
    stylePrefix: 'Breathtaking museum-grade hyper-realistic classical oil painting on fine Belgian linen canvas, extraordinary microscopic detail layered with luminous old-master oil glazing, rich tactile brushwork visible in highlights, dramatic Rembrandt chiaroscuro and cinematic volumetric light',
    styleSuffix: 'deep velvety oil shadows, lifelike subsurface luminosity on skin and fabric, timeless classical oil realism with subtle linen weave texture and zero text or artifacts',
    negative: 'cheap digital airbrush, plastic 3d render, flat cartoon, blurry, deformed anatomy, extra fingers, oversaturated HDR, text, watermark'
  },
  {
    id: 'renaissance_davinci',
    name: '9. 르네상스 레오나르도 다빈치 스타일',
    sub: 'Leonardo da Vinci Renaissance style',
    stylePrefix: 'High Renaissance oil and tempera masterpiece in the divine style of Leonardo da Vinci, sublime Sfumato technique with imperceptible smokey transitions between light and shadow, sacred golden-ratio composition and classical anatomical grace, mysterious serene expression',
    styleSuffix: 'warm aged sepia, burnt umber, and luminous golden varnish tones with authentic delicate craquelure on aged poplar wood panel, Louvre-grade Renaissance mastery without text',
    negative: 'modern fashion, neon, anime, 3d cgi, harsh digital edges, flat lighting, bright modern photography, text, watermark, deformed hands'
  },
  {
    id: 'fauvism',
    name: '10. 야수파 스타일',
    sub: 'Fauvism bold wild brushwork',
    stylePrefix: 'Electrifying Fauvism oil painting masterpiece in the fearless style of Henri Matisse and Andre Derain, explosive liberated non-naturalistic colors—fiery vermilion, electric emerald, radiant violet, and cadmium gold—applied with bold ecstatic brush strokes and raw emotional intensity',
    styleSuffix: 'expressive simplified sculptural forms, raw energetic canvas weave, and dazzling chromatic vibration straight from the paint tube, pure modernist masterpiece without text',
    negative: 'dull desaturated colors, muddy gray, photorealistic photography, 3d cgi, smooth airbrush, anime, text, watermark, blurry'
  }
];

const MASTER_TEMPLATES = {
  viral_10m: { bass: 'auto', treble: 'auto', midEmotion: 85, camera: 'auto', lens: 'auto', motion: 0.75, lighting: 'auto', continuity: 'progressive', vibrancy: 85, targetLength: 560 },
  ballad_poetic: { bass: 'none', treble: 'golden_dust', midEmotion: 95, camera: 'pull_back', lens: '85mm_portrait', motion: 0.35, lighting: 'golden_hour', continuity: 'locked_space', vibrancy: 60, targetLength: 520 },
  beat_edm: { bass: 'pulse_zoom', treble: 'embers_ash', midEmotion: 55, camera: 'orbital', lens: '14mm_wide', motion: 0.95, lighting: 'bioluminescent', continuity: 'montage', vibrancy: 100, targetLength: 560 },
  lofi_dreamy: { bass: 'none', treble: 'starlight_fireflies', midEmotion: 75, camera: 'dolly_pan', lens: '35mm_cinema', motion: 0.40, lighting: 'blue_hour', continuity: 'progressive', vibrancy: 50, targetLength: 500 },
  epic_fantasy: { bass: 'epic_crane', treble: 'morning_mist', midEmotion: 80, camera: 'crane_sweep', lens: '14mm_wide', motion: 0.85, lighting: 'god_rays', continuity: 'progressive', vibrancy: 90, targetLength: 600 }
};

const CINEMATIC_SHOTS = [
  {
    label: 'Opening Visual Hook (Extreme Depth)',
    shotEn: 'Arresting cinematic wide-establishing shot with dramatic foreground framing elements leading the eye directly toward',
    depthEn: 'layered foreground silhouettes, sharp mid-ground focal clarity, and sweeping atmospheric aerial perspective fading into the distant horizon'
  },
  {
    label: 'Intimate Emotional Close-Up',
    shotEn: 'Soulful medium close-up portrait capturing subtle emotional resonance and luminous eye-light on',
    depthEn: 'shallow artistic depth of field softly dissolving the background into expressive textural light blooms'
  },
  {
    label: 'Heroic Low-Angle Scale',
    shotEn: 'Breathtaking low-angle heroic perspective looking upward against towering dramatic skies behind',
    depthEn: 'monumental vertical scale with sweeping diagonal leading lines and radiant rim-lit contours'
  },
  {
    label: 'Poetic Over-The-Shoulder Vista',
    shotEn: 'Immersive over-the-shoulder cinematic composition sharing the intimate viewpoint of',
    depthEn: 'vast panoramic expanse unfolding ahead with rich atmospheric haze separating multiple mountain and cloud planes'
  },
  {
    label: 'Dynamic Tracking Profile',
    shotEn: 'Graceful side-profile tracking composition emphasizing rhythmic forward momentum and flowing silhouette of',
    depthEn: 'layered parallax scenery drifting past in front and behind with dynamic diagonal light shafts'
  },
  {
    label: 'Grand Aerial / High-Angle Finale',
    shotEn: 'Sweeping elevated high-angle composition revealing the poetic harmony between the lone figure and the vast world around',
    depthEn: 'breathtaking spatial grandeur with unbroken horizon lines and lingering atmospheric glow'
  }
];

const PARTICLE_MAP = {
  golden_dust: 'floating golden dust motes and warm sun-kissed pollen shimmering in slow air currents',
  rain_ripples: 'glistening silver rain droplets, falling mist streaks, and expanding concentric water ripples',
  starlight_fireflies: 'drifting luminous firefly sparks and twinkling celestial dust rising gently into the air',
  embers_ash: 'soaring glowing embers, swirling heat haze, and dramatic airborne sparks',
  drifting_petals: 'spiraling wind-borne flower petals and autumn leaves dancing across the foreground',
  morning_mist: 'slowly curling silver ground mist and layered translucent valley fog'
};

const LIGHTING_MAP = {
  golden_hour: 'rich golden-hour directional sunlight casting long poetic shadows and molten amber rim-light',
  blue_hour: 'serene blue-hour twilight illumination blending cool cobalt shadows with soft horizon glow',
  moonlight: 'ethereal silver-blue moonlight rim-lighting paired with deep velvety nocturnal contrast',
  god_rays: 'monumental volumetric crepuscular sunbeams piercing dramatic cloud layers with prismatic highlights',
  rembrandt: 'dramatic Rembrandt-inspired chiaroscuro lighting with sculpted highlights and deep atmospheric shadow',
  bioluminescent: 'surreal luminous atmospheric glow contrasting iridescent highlights against deep rich shadows'
};

const LENS_MAP = {
  '14mm_wide': '14mm ultra-wide-angle sweeping perspective with monumental environmental scale and deep foreground-to-horizon layering',
  '35mm_cinema': '35mm classic cinema framing balancing intimate character presence with rich environmental storytelling',
  '85mm_portrait': '85mm portrait focal compression with creamy shallow depth of field isolating emotional expression',
  '100mm_macro': '100mm intimate close-focus detail highlighting tactile micro-textures and subtle atmospheric reflections'
};

const CAMERA_MOTION_MAP = {
  push_in: 'captivating slow cinematic push-in camera movement smoothly drawing the viewer deeper into the scene',
  pull_back: 'ultra-smooth meditative pull-back camera drift gradually revealing the vast poetic surroundings',
  orbital: 'dynamic smooth orbital tracking arc circling gracefully around the subject with rich parallax',
  dolly_pan: 'fluid lateral dolly glide creating seamless foreground-to-background parallax depth',
  crane_sweep: 'majestic ascending crane sweep rising smoothly above the landscape toward the glowing sky'
};

const BASS_REACTION_MAP = {
  pulse_zoom: 'subtle rhythmic forward surge synced to deep low-frequency beats',
  kinetic_shake: 'organic kinetic micro-vibration amplifying raw physical impact and energy',
  epic_crane: 'expansive vertical elevation reacting to deep orchestral swells',
  none: 'rock-solid tripod-like compositional stability without camera jitter'
};

const SCENE_THEMES = [
  {
    keywords: ['바람', '들판', '갈대', '초원', '길', '발자국', '걸음', 'wind', 'field', 'path', 'walk'],
    setting: 'standing amidst a boundless wind-swept meadow where tall golden reeds and wild blossoms surge like ocean waves',
    action: 'walking slowly along a winding trail while turning gently toward a break in the distant clouds',
    defaultParticle: 'golden_dust',
    defaultLight: 'golden_hour'
  },
  {
    keywords: ['노을', '석양', '저녁', '기억', '따뜻', '그리움', '어제', 'sunset', 'dusk', 'memory', 'warm'],
    setting: 'perched upon an elevated ridge overlooking a vast misty valley drenched in blazing amber and crimson twilight',
    action: 'pausing in profound quietude as warm dusk light sculpts the silhouette against distant mountain layers',
    defaultParticle: 'embers_ash',
    defaultLight: 'golden_hour'
  },
  {
    keywords: ['밤', '별', '달', '어둠', '하늘', '우주', '조용', '꿈', 'night', 'star', 'moon', 'dark', 'dream'],
    setting: 'beneath an awe-inspiring celestial night sky ablaze with swirling starlight and a luminous crescent moon over silent waters',
    action: 'gazing upward in silent wonder as cool nocturnal breeze lifts the edges of the garment',
    defaultParticle: 'starlight_fireflies',
    defaultLight: 'moonlight'
  },
  {
    keywords: ['비', '폭풍', '눈물', '바다', '강', '물', '파도', '슬픔', '아픔', 'rain', 'storm', 'sea', 'river', 'tear', 'water'],
    setting: 'beside a mirror-like misty shoreline where rhythmic waves and silver rain droplets ripple across dark reflective water',
    action: 'standing resiliently amidst rising coastal mist as dramatic storm clouds part slightly in the distance',
    defaultParticle: 'rain_ripples',
    defaultLight: 'blue_hour'
  },
  {
    keywords: ['새벽', '아침', '태양', '빛', '희망', '피어나', '시작', '날개', '미래', 'dawn', 'morning', 'sun', 'light', 'hope', 'rise'],
    setting: 'at the summit of a dramatic cliff edge facing the eastern horizon where radiant rays of dawn shatter the night clouds',
    action: 'lifting the head toward the awakening sun as brilliant morning light sweeps across the valley below',
    defaultParticle: 'morning_mist',
    defaultLight: 'god_rays'
  },
  {
    keywords: ['숲', '나무', '꽃', '봄', '여름', '가을', '겨울', '계절', '낙엽', '눈', 'forest', 'tree', 'flower', 'season', 'snow'],
    setting: 'deep inside an ancient cathedral-like forest clearing framed by towering gnarled trees and carpets of drifting petals',
    action: 'extending one hand gently toward falling blossoms illuminated inside a single shaft of sunlight',
    defaultParticle: 'drifting_petals',
    defaultLight: 'god_rays'
  }
];

const FALLBACK_STORY_ARC = [
  { setting: 'in an expansive quiet highland where silver morning mist unveils layered mountain ridges', action: 'standing in poised stillness as the first breath of wind stirs the foreground', defaultParticle: 'morning_mist', defaultLight: 'blue_hour' },
  { setting: 'along an ancient winding stone path overlooking a shimmering river valley and sculpted clouds', action: 'striding steadily forward with graceful determination', defaultParticle: 'golden_dust', defaultLight: 'golden_hour' },
  { setting: 'upon a dramatic windswept plateau beneath colossal swirling clouds at peak emotional intensity', action: 'turning boldly toward breaking sky-beams as wind and light surge dramatically', defaultParticle: 'embers_ash', defaultLight: 'god_rays' },
  { setting: 'by a serene glass-calm lake reflecting the lingering twilight horizon in timeless stillness', action: 'coming to a peaceful pause, looking out across the tranquil water', defaultParticle: 'starlight_fireflies', defaultLight: 'moonlight' }
];

class ComfyPromptTool {
  constructor() {
    this.isOpen = false;
    this.isJsProMode = true;
    this.selectedStyle = ART_STYLES[0];
    this.generatedScenes = [];
  }

  init() {
    this.workspaceEl = document.getElementById('comfyPromptWorkspace');
    if (!this.workspaceEl) return;

    document.getElementById('btnOpenComfyPrompt')?.addEventListener('click', () => this.toggle());
    document.getElementById('btnComfyClose')?.addEventListener('click', () => this.close());
    document.getElementById('btnComfySyncStore')?.addEventListener('click', () => this.syncFromStore(true));
    document.getElementById('btnComfyGenerate')?.addEventListener('click', () => {
      this.renderPrompts();
      showToast(`총 ${this.generatedScenes.length}컷의 순수 영문 프롬프트(300자+) 생성 완료!`);
    });
    document.getElementById('btnComfyCopyAllKrea')?.addEventListener('click', () => this.copyAll('krea'));
    document.getElementById('btnComfyCopyAllH3')?.addEventListener('click', () => this.copyAll('h3'));
    document.getElementById('btnComfyCopyNeg')?.addEventListener('click', () => {
      navigator.clipboard.writeText(this.selectedStyle.negative);
      showToast('선택한 화풍의 Negative Prompt가 복사되었습니다.');
    });
    document.getElementById('btnComfyExportJson')?.addEventListener('click', () => this.exportJson());

    // 모드 전환
    const btnBasic = document.getElementById('comfyModeBasic');
    const btnPro = document.getElementById('comfyModePro');
    const proPanel = document.getElementById('comfyJsProControls');

    btnBasic?.addEventListener('click', () => {
      this.isJsProMode = false;
      btnBasic.classList.add('active');
      btnPro?.classList.remove('active');
      proPanel?.classList.add('hidden');
      this.renderPrompts();
      showToast('기본 자동 모드 (10M+ 시네마틱 엔진)');
    });

    btnPro?.addEventListener('click', () => {
      this.isJsProMode = true;
      btnPro.classList.add('active');
      btnBasic?.classList.remove('active');
      proPanel?.classList.remove('hidden');
      this.renderPrompts();
      showToast('⚡ 자바스크립트 프로 알고리즘 모드 활성화');
    });

    // 마스터 템플릿 선택 시 하위 콤보박스/슬라이더 자동 세팅
    document.getElementById('comfyMasterTemplate')?.addEventListener('change', (e) => {
      const preset = MASTER_TEMPLATES[e.target.value];
      if (!preset) return;
      document.getElementById('comfyBassReaction').value = preset.bass;
      document.getElementById('comfyTrebleParticle').value = preset.treble;
      document.getElementById('comfyMidEmotion').value = preset.midEmotion;
      document.getElementById('comfyCameraTemplate').value = preset.camera;
      document.getElementById('comfyLensTemplate').value = preset.lens;
      document.getElementById('comfyMotionIntensity').value = preset.motion;
      document.getElementById('comfyLightingTemplate').value = preset.lighting;
      document.getElementById('comfyContinuity').value = preset.continuity;
      document.getElementById('comfyVibrancy').value = preset.vibrancy;
      document.getElementById('comfyTargetLength').value = preset.targetLength;
      this.syncSliderLabels();
      this.renderPrompts();
    });

    // 프로 컨트롤 입력 시 실시간 반영
    const proIds = [
      'comfyBassReaction', 'comfyTrebleParticle', 'comfyMidEmotion',
      'comfyCameraTemplate', 'comfyLensTemplate', 'comfyMotionIntensity',
      'comfyLightingTemplate', 'comfyContinuity', 'comfyVibrancy', 'comfyTargetLength'
    ];
    proIds.forEach((id) => {
      document.getElementById(id)?.addEventListener('input', () => {
        this.syncSliderLabels();
        const masterSel = document.getElementById('comfyMasterTemplate');
        if (masterSel) masterSel.value = 'custom';
        this.renderPrompts();
      });
    });

    ['comfyOutputMode', 'comfyAspectRatio', 'comfySegmentSec'].forEach((id) => {
      document.getElementById(id)?.addEventListener('change', () => this.renderPrompts());
    });

    this.initStyleSelect();
    this.syncSliderLabels();

    // 오디오/자막 변경 시 자동 동기화
    eventBus.on('audio:loaded', () => { if (this.isOpen) this.syncFromStore(false); });
    eventBus.on('subtitles:updated', () => { if (this.isOpen) this.syncFromStore(false); });
  }

  initStyleSelect() {
    const sel = document.getElementById('comfyArtStyle');
    if (!sel) return;
    sel.innerHTML = ART_STYLES.map((s) => `<option value="${s.id}">${s.name}</option>`).join('');
    sel.addEventListener('change', () => {
      this.selectedStyle = ART_STYLES.find((s) => s.id === sel.value) || ART_STYLES[0];
      this.renderPrompts();
    });
  }

  syncSliderLabels() {
    const setTxt = (id, txt) => {
      const el = document.getElementById(id);
      if (el) el.textContent = txt;
    };
    setTxt('comfyMidEmotionVal', `${document.getElementById('comfyMidEmotion')?.value || 80}%`);
    setTxt('comfyMotionIntensityVal', Number(document.getElementById('comfyMotionIntensity')?.value || 0.7).toFixed(2));
    setTxt('comfyVibrancyVal', `${document.getElementById('comfyVibrancy')?.value || 75}%`);
    setTxt('comfyTargetLengthVal', `${document.getElementById('comfyTargetLength')?.value || 520}자+`);
  }

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }

  open() {
    this.isOpen = true;
    this.workspaceEl.style.display = 'flex';
    this.syncFromStore(false);
  }

  close() {
    this.isOpen = false;
    this.workspaceEl.style.display = 'none';
  }

  syncFromStore(notify = true) {
    const state = store.getState();
    const durEl = document.getElementById('comfyDuration');
    const ratioEl = document.getElementById('comfyAspectRatio');
    const lyricEl = document.getElementById('comfyLyrics');
    const statusEl = document.getElementById('comfyStoreStatus');

    if (state.duration > 0 && durEl) {
      durEl.value = Math.round(state.duration);
    }
    if (state.aspectRatio && ratioEl) {
      ratioEl.value = state.aspectRatio;
    }
    if (state.subtitles && state.subtitles.length > 0 && lyricEl) {
      lyricEl.value = state.subtitles.map((s) => s.text).join('\n');
    }
    if (statusEl) {
      const audioTxt = state.audioLoaded ? `🎵 ${state.audioName} (${Math.round(state.duration)}초)` : '🎵 오디오 미로드 (수동 길이 사용)';
      const subTxt = state.subtitles?.length ? `📝 자막 ${state.subtitles.length}줄 연동` : '📝 자막 없음';
      statusEl.textContent = `${audioTxt} | ${subTxt}`;
    }

    this.renderPrompts();
    if (notify) showToast('COSMIC STUDIO 현재 오디오·자막 상태를 동기화했습니다.');
  }

  formatTime(totalSec) {
    const m = Math.floor(totalSec / 60);
    const s = Math.floor(totalSec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  analyzeLyricSentiment(text) {
    if (!text) return { moodEn: 'serene and introspective emotional resonance' };
    const hopeWords = ['빛', '새벽', '희망', '피어나', '별', '아침', '꿈', '사랑', 'light', 'hope', 'dream', 'rise'];
    const sadWords = ['눈물', '비', '어둠', '혼자', '슬픔', '그리움', '바람', 'tear', 'rain', 'alone', 'dark'];
    const intenseWords = ['폭풍', '타오르', '외침', '거센', '심장', '파도', 'storm', 'fire', 'heart', 'wave'];

    let h = 0, s = 0, t = 0;
    hopeWords.forEach((w) => { if (text.includes(w)) h++; });
    sadWords.forEach((w) => { if (text.includes(w)) s++; });
    intenseWords.forEach((w) => { if (text.includes(w)) t++; });

    if (t > h && t >= s) return { moodEn: 'visceral, dramatic, and emotionally surging intensity' };
    if (h >= s) return { moodEn: 'transcendent, luminous, and uplifting emotional warmth' };
    return { moodEn: 'deeply poignant, wistful, and melancholic poetic solitude' };
  }

  extractVisualTheme(lyricLine, cutIdx, totalCuts) {
    if (lyricLine) {
      const lower = lyricLine.toLowerCase();
      for (const theme of SCENE_THEMES) {
        if (theme.keywords.some((kw) => lower.includes(kw))) return theme;
      }
    }
    const arcIdx = Math.min(
      FALLBACK_STORY_ARC.length - 1,
      Math.floor((cutIdx / Math.max(1, totalCuts)) * FALLBACK_STORY_ARC.length)
    );
    return FALLBACK_STORY_ARC[(arcIdx + cutIdx) % FALLBACK_STORY_ARC.length];
  }

  buildSegments() {
    const segInput = document.getElementById('comfySegmentSec');
    let segSec = parseInt(segInput?.value || '6', 10);
    if (isNaN(segSec)) segSec = 6;
    segSec = Math.min(10, Math.max(5, segSec));
    if (segInput) segInput.value = segSec;

    const state = store.getState();
    const rawLyrics = (document.getElementById('comfyLyrics')?.value || '').trim();
    const lines = rawLyrics
      ? rawLyrics.split(/\n+/).map((l) => l.replace(/^\[.*?\]\s*/, '').trim()).filter(Boolean)
      : [];

    let totalDuration = state.duration > 0
      ? Math.round(state.duration)
      : (parseInt(document.getElementById('comfyDuration')?.value || '48', 10) || 48);

    if (state.duration <= 0 && lines.length > 0) {
      totalDuration = Math.max(totalDuration, lines.length * segSec);
    }

    const numSegments = Math.max(1, Math.ceil(totalDuration / segSec));
    const beatEvents = state.beatEvents || [];
    const peaks = state.waveformPeaks || [];
    const segments = [];

    for (let i = 0; i < numSegments; i++) {
      const startSec = i * segSec;
      const endSec = Math.min(totalDuration, (i + 1) * segSec);

      // COSMIC STUDIO의 beatEvents (0:Low/Drum, 1:Bass, 2:Mid/Vocal, 3:High) 및 waveformPeaks 활용
      let bass = 0.45, mid = 0.5, treble = 0.45, hasDrop = false;
      const segBeats = beatEvents.filter((b) => b.time >= startSec && b.time < endSec);

      if (segBeats.length > 0) {
        let sb = 0, cb = 0, sm = 0, cm = 0, st = 0, ct = 0;
        segBeats.forEach((b) => {
          if (b.group === 0 || b.group === 1) { sb += b.energy; cb++; if (b.energy > 0.78) hasDrop = true; }
          else if (b.group === 2) { sm += b.energy; cm++; }
          else { st += b.energy; ct++; }
        });
        bass = cb ? Math.min(1, sb / cb) : 0.4;
        mid = cm ? Math.min(1, sm / cm) : 0.45;
        treble = ct ? Math.min(1, st / ct) : 0.4;
      } else if (peaks.length > 0 && totalDuration > 0) {
        const sIdx = Math.floor((startSec / totalDuration) * peaks.length);
        const eIdx = Math.min(peaks.length, Math.ceil((endSec / totalDuration) * peaks.length));
        let sum = 0, cnt = 0;
        for (let p = sIdx; p < eIdx; p++) { sum += peaks[p]; cnt++; }
        const avg = cnt ? Math.min(1, sum / cnt) : 0.5;
        bass = avg; mid = avg; treble = avg * 0.85;
        hasDrop = avg > 0.75;
      } else {
        const ratio = i / Math.max(1, numSegments - 1);
        bass = Math.sin(ratio * Math.PI) * 0.6 + 0.28;
        mid = Math.sin(ratio * Math.PI) * 0.5 + 0.35;
        treble = 0.3 + ratio * 0.45;
        hasDrop = bass > 0.76;
      }

      // 자막 매칭 (store.subtitles 시간 기반 우선, 없으면 줄 비례)
      let refLyric = '';
      if (state.subtitles && state.subtitles.length > 0) {
        const matched = state.subtitles.filter((s) => s.end > startSec && s.start < endSec);
        if (matched.length > 0) refLyric = matched.map((m) => m.text).join(' / ');
      }
      if (!refLyric && lines.length > 0) {
        const lineIdx = Math.min(lines.length - 1, Math.floor((i * lines.length) / numSegments));
        refLyric = lines[lineIdx];
      }

      segments.push({
        index: i + 1,
        startSec,
        endSec,
        duration: endSec - startSec,
        bass,
        mid,
        treble,
        total: bass * 0.4 + mid * 0.4 + treble * 0.2,
        brightness: treble / Math.max(0.05, bass + treble),
        hasDrop,
        refLyric
      });
    }
    return { segments, totalDuration, segSec };
  }

  buildScenePrompts(seg, totalCuts) {
    const style = this.selectedStyle;
    const ratio = document.getElementById('comfyAspectRatio')?.value || '16:9';
    const framingEn = ratio === '9:16'
      ? 'vertical 9:16 portrait composition tailored for immersive mobile storytelling'
      : 'widescreen 16:9 anamorphic cinematic framing with sweeping horizontal balance';

    const rawSubject = (document.getElementById('comfySubjectAnchor')?.value || '').trim();
    const hasKorean = /[ㄱ-ㅎ|ㅏ-ㅣ|가-힣]/.test(rawSubject);
    const subjectEn = (!rawSubject || hasKorean)
      ? 'a charismatic lone traveler in an intricately woven dark indigo coat with wind-tousled hair'
      : rawSubject;

    const theme = this.extractVisualTheme(seg.refLyric, seg.index - 1, totalCuts);
    const sentiment = this.analyzeLyricSentiment(seg.refLyric);

    // 기존 10M+ 시네마틱 샷 & 서사 단계
    let shotInfo;
    let arcLabel = '';
    if (seg.index === 1) {
      shotInfo = CINEMATIC_SHOTS[0];
      arcLabel = '🔥 OPENING HOOK';
    } else if (seg.index === totalCuts && totalCuts > 2) {
      shotInfo = CINEMATIC_SHOTS[5];
      arcLabel = '✨ FINALE AFTERGLOW';
    } else {
      shotInfo = CINEMATIC_SHOTS[1 + ((seg.index - 2) % (CINEMATIC_SHOTS.length - 2))];
      arcLabel = (seg.hasDrop || seg.total >= 0.68) ? '⚡ CLIMAX DROP' : '🎬 NARRATIVE BUILD';
    }

    const bassOpt = this.isJsProMode ? (document.getElementById('comfyBassReaction')?.value || 'auto') : 'auto';
    const trebleOpt = this.isJsProMode ? (document.getElementById('comfyTrebleParticle')?.value || 'auto') : 'auto';
    const camOpt = this.isJsProMode ? (document.getElementById('comfyCameraTemplate')?.value || 'auto') : 'auto';
    const lensOpt = this.isJsProMode ? (document.getElementById('comfyLensTemplate')?.value || 'auto') : 'auto';
    const lightOpt = this.isJsProMode ? (document.getElementById('comfyLightingTemplate')?.value || 'auto') : 'auto';
    const contOpt = this.isJsProMode ? (document.getElementById('comfyContinuity')?.value || 'progressive') : 'progressive';
    const midWeight = this.isJsProMode ? Number(document.getElementById('comfyMidEmotion')?.value || 80) / 100 : 0.8;
    const motionVal = this.isJsProMode ? Number(document.getElementById('comfyMotionIntensity')?.value || 0.7) : (0.35 + seg.total * 0.55);
    const vibrancyVal = this.isJsProMode ? Number(document.getElementById('comfyVibrancy')?.value || 75) : 75;
    const targetLen = this.isJsProMode ? Number(document.getElementById('comfyTargetLength')?.value || 520) : 480;

    let lensKey = lensOpt;
    if (lensKey === 'auto') {
      if (seg.index === 1 || seg.hasDrop) lensKey = '14mm_wide';
      else if (seg.mid > 0.65 && midWeight > 0.6) lensKey = '85mm_portrait';
      else lensKey = '35mm_cinema';
    }
    const lensEn = LENS_MAP[lensKey];

    let particleKey = trebleOpt;
    if (particleKey === 'auto') {
      particleKey = seg.treble > 0.65 ? theme.defaultParticle : (seg.brightness > 0.55 ? 'golden_dust' : 'morning_mist');
    }
    const particleEn = PARTICLE_MAP[particleKey];

    let lightKey = lightOpt;
    if (lightKey === 'auto') {
      lightKey = seg.brightness > 0.6 ? theme.defaultLight : (seg.bass > 0.7 ? 'rembrandt' : theme.defaultLight);
    }
    const lightEn = LIGHTING_MAP[lightKey];

    const colorEn = vibrancyVal >= 75
      ? 'rich high-contrast chromatic vibrancy and luminous tonal separation'
      : (vibrancyVal <= 40 ? 'restrained muted poetic color harmony and soft pastel tonal grading' : 'balanced gallery-grade color grading and rich atmospheric depth');

    let camKey = camOpt;
    if (camKey === 'auto') {
      if (seg.index === 1) camKey = 'push_in';
      else if (seg.hasDrop) camKey = 'orbital';
      else if (seg.index === totalCuts) camKey = 'pull_back';
      else camKey = seg.index % 2 === 0 ? 'dolly_pan' : 'crane_sweep';
    }
    let bassKey = bassOpt;
    if (bassKey === 'auto') {
      bassKey = seg.hasDrop ? 'pulse_zoom' : (seg.bass > 0.65 ? 'epic_crane' : 'none');
    }

    const motionPaceEn = motionVal >= 0.75
      ? 'energetic sweeping momentum and expressive wind-driven physical motion'
      : (motionVal <= 0.4 ? 'ultra-gentle contemplative pace with delicate micro-movements' : 'graceful fluid cinematic pacing');

    const continuityEn = contOpt === 'locked_space'
      ? 'maintaining consistent surrounding environmental landmarks across angles'
      : (contOpt === 'montage' ? 'boldly transitioning spatial vistas with rhythmic visual contrast' : 'smoothly progressing along a continuous visual journey');

    const emotionEn = midWeight >= 0.6 ? `evoking ${sentiment.moodEn}` : 'maintaining composed atmospheric storytelling';

    const shotPrefix = (this.isJsProMode && lensOpt !== 'auto') ? `${lensEn} in ${framingEn}, capturing` : `${shotInfo.shotEn}`;
    const depthClause = (this.isJsProMode && lensOpt !== 'auto') ? `with ${shotInfo.depthEn}` : `in ${framingEn}, featuring ${shotInfo.depthEn}`;

    let kreaImagePrompt =
      `${style.stylePrefix}. ${shotPrefix} ${subjectEn} ${theme.setting}, ${theme.action}, ${emotionEn} ${depthClause}. ` +
      `Enriched by ${particleEn} and ${continuityEn}. Masterfully illuminated by ${lightEn} with ${colorEn}, strictly preserving ${style.styleSuffix}.`;

    let minimaxVideoPrompt =
      `${style.stylePrefix}. Seamless ${seg.duration}-second animation in ${framingEn} depicting ${subjectEn} ${theme.setting}, ${theme.action}. ` +
      `Directed with ${CAMERA_MOTION_MAP[camKey]} paired with ${BASS_REACTION_MAP[bassKey]}, driven by ${motionPaceEn}. ` +
      `Evolving ${lightEn} animates ${particleEn}, ensuring flawless temporal coherence, zero flickering, and unbroken adherence to ${style.styleSuffix}.`;

    let combinedPrompt =
      `${style.stylePrefix}. ${shotPrefix} ${subjectEn} ${theme.setting}, ${theme.action}, ${emotionEn} ${depthClause}. ` +
      `Illuminated by ${lightEn} with ${colorEn} and ${particleEn}. Animated via ${CAMERA_MOTION_MAP[camKey]} and ${BASS_REACTION_MAP[bassKey]} at ${motionPaceEn}, preserving ${style.styleSuffix}.`;

    const extraDetails = [
      ' Multi-layered foreground silhouettes and distant aerial perspective enhance visual immersion.',
      ' Delicate textural interplay across every surface catches subtle ambient reflections without digital artifacts.',
      ' Balanced negative space guides viewer attention straight to the emotional focal point.'
    ];
    [
      () => kreaImagePrompt,
      () => minimaxVideoPrompt,
      () => combinedPrompt
    ].forEach((_, idx) => {
      let d = 0;
      while ((idx === 0 ? kreaImagePrompt : idx === 1 ? minimaxVideoPrompt : combinedPrompt).length < targetLen && d < extraDetails.length) {
        if (idx === 0) kreaImagePrompt += extraDetails[d++];
        else if (idx === 1) minimaxVideoPrompt += extraDetails[d++];
        else combinedPrompt += extraDetails[d++];
      }
    });

    return {
      ...seg,
      arcLabel,
      shotLabel: shotInfo.label,
      camKey,
      lensKey,
      particleKey,
      kreaImagePrompt,
      minimaxVideoPrompt,
      combinedPrompt
    };
  }

  renderPrompts() {
    const listEl = document.getElementById('comfyPromptList');
    const negEl = document.getElementById('comfyNegText');
    const statsEl = document.getElementById('comfyStatsBar');
    if (!listEl) return;

    const { segments, totalDuration, segSec } = this.buildSegments();
    this.generatedScenes = segments.map((seg) => this.buildScenePrompts(seg, segments.length));
    const mode = document.getElementById('comfyOutputMode')?.value || 'split';

    if (negEl) negEl.textContent = this.selectedStyle.negative;
    if (statsEl) {
      statsEl.textContent = `총 ${this.generatedScenes.length}컷 (${segSec}초/컷 · 전체 ${this.formatTime(totalDuration)}) | 화풍: ${this.selectedStyle.name} | 순수 영문 300자+ 보장`;
    }

    listEl.innerHTML = '';
    this.generatedScenes.forEach((scene) => {
      const card = document.createElement('div');
      card.className = 'comfy-card';

      const kreaHtml = `
        <div class="comfy-prompt-box">
          <div class="comfy-box-head">
            <span>[Krea2 Image Prompt] (${scene.kreaImagePrompt.length}자)</span>
            <button type="button" class="action-mini-btn" data-copy-idx="${scene.index - 1}" data-copy-type="krea" style="width:auto; padding:0 8px;">복사</button>
          </div>
          <div class="comfy-prompt-text">${this.escapeHtml(scene.kreaImagePrompt)}</div>
        </div>
      `;
      const h3Html = `
        <div class="comfy-prompt-box">
          <div class="comfy-box-head">
            <span>[Minimax H3 (video_fastvideo_fasth3_i2v) Motion Prompt] (${scene.minimaxVideoPrompt.length}자)</span>
            <button type="button" class="action-mini-btn" data-copy-idx="${scene.index - 1}" data-copy-type="h3" style="width:auto; padding:0 8px;">복사</button>
          </div>
          <div class="comfy-prompt-text">${this.escapeHtml(scene.minimaxVideoPrompt)}</div>
        </div>
      `;
      const combHtml = `
        <div class="comfy-prompt-box">
          <div class="comfy-box-head">
            <span>[Combined Pure EN - Krea2 & video_fastvideo_fasth3_i2v] (${scene.combinedPrompt.length}자)</span>
            <button type="button" class="action-mini-btn" data-copy-idx="${scene.index - 1}" data-copy-type="combined" style="width:auto; padding:0 8px;">복사</button>
          </div>
          <div class="comfy-prompt-text">${this.escapeHtml(scene.combinedPrompt)}</div>
        </div>
      `;

      const refTxt = scene.refLyric ? `참고 가사(프롬프트 미포함): "${this.escapeHtml(scene.refLyric)}"` : '오디오 비트/파형 기반 시네마틱 자동 연출';

      card.innerHTML = `
        <div class="comfy-card-head">
          <span class="comfy-cut-badge">CUT #${String(scene.index).padStart(2, '0')}</span>
          <span class="comfy-time-badge">${this.formatTime(scene.startSec)} ~ ${this.formatTime(scene.endSec)} (${scene.duration}s)</span>
          <span class="comfy-arc-badge">${scene.arcLabel}</span>
          <span class="comfy-shot-badge">🎥 ${scene.shotLabel}</span>
        </div>
        <div class="comfy-card-sub">
          <span>💡 ${refTxt}</span>
          <span>Bass ${Math.round(scene.bass * 100)}% · Mid ${Math.round(scene.mid * 100)}% · Treble ${Math.round(scene.treble * 100)}% · Cam: ${scene.camKey}</span>
        </div>
        ${mode === 'combined' ? combHtml : (kreaHtml + h3Html)}
      `;
      listEl.appendChild(card);
    });

    listEl.querySelectorAll('[data-copy-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.dataset.copyIdx, 10);
        const type = btn.dataset.copyType;
        const s = this.generatedScenes[idx];
        if (!s) return;
        const txt = type === 'krea' ? s.kreaImagePrompt : (type === 'h3' ? s.minimaxVideoPrompt : s.combinedPrompt);
        navigator.clipboard.writeText(txt);
        showToast(`Cut #${s.index} 프롬프트(${txt.length}자) 복사 완료!`);
      });
    });
  }

  copyAll(type) {
    if (!this.generatedScenes.length) return;
    const text = this.generatedScenes.map((s) => type === 'krea' ? s.kreaImagePrompt : s.minimaxVideoPrompt).join('\n\n');
    navigator.clipboard.writeText(text);
    showToast(type === 'krea' ? '전체 Krea2 이미지 프롬프트가 복사되었습니다.' : '전체 Minimax H3 모션 프롬프트가 복사되었습니다.');
  }

  exportJson() {
    if (!this.generatedScenes.length) return;
    const payload = {
      mode: this.isJsProMode ? 'js_pro_algorithm' : 'basic_auto',
      style_id: this.selectedStyle.id,
      negative_prompt: this.selectedStyle.negative,
      aspect_ratio: document.getElementById('comfyAspectRatio')?.value || '16:9',
      scenes: this.generatedScenes.map((s) => ({
        cut: s.index,
        start_sec: s.startSec,
        end_sec: s.endSec,
        duration_sec: s.duration,
        krea2_image_prompt: s.kreaImagePrompt,
        minimax_h3_i2v_prompt: s.minimaxVideoPrompt,
        combined_prompt: s.combinedPrompt
      }))
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cosmic_comfyui_${this.selectedStyle.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('ComfyUI JSON 파일 다운로드 완료!');
  }

  escapeHtml(str) {
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
}

export const comfyPromptTool = new ComfyPromptTool();
