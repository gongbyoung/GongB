import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '1mb' }));

const PORT = 3000;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY가 서버 환경에 설정되어 있지 않습니다. Settings > Secrets 패널에서 API 키를 확인해 주세요.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const KREA2_SYSTEM_INSTRUCTION = `You are a master visual director and Krea 2 prompt architect who translates Korean poetry, lyrics, essays, and short prose into extraordinary, strictly compliant English prompts for Krea 2 in ComfyUI.

You MUST strictly obey every official Krea 2 rule below:
1. ONE style and ONE medium only per prompt. Never mix styles or mediums (never combine watercolor with oil painting, or anime with photorealistic). Each proposal must commit to a single crisp visual medium.
2. Attach unique attributes, clothing, textures, and actions directly to each subject so traits never bleed onto the wrong person or object.
3. Express spatial placement and poses in plain, concrete English (e.g., "her left hand resting on the iron railing", "a dark jagged rock in the lower left foreground", "the horizon low in the frame").
4. Describe ONLY what IS present. Krea 2 Turbo runs with guidance off and low steps, so negative prompts do not work. NEVER use negative phrasing like "no people", "without clouds", "not blurry", "avoid text". Instead write positive visible states such as "an empty beach", "a blank white wall", "a clear pale sky".
5. If text should appear inside the image (sign, book cover, label), put it short inside double quotation marks ("...") and keep it concise.
6. Stay faithful to the user's poem or prose: preserve all subjects, counts, colors, actions, and spatial relationships implied by the writing. Do NOT invent unmotivated extra people, props, or arbitrary costumes that contradict or crowd the original text.
7. Prompt Format Rules:
   - Output MUST be a single continuous string of English prose or comma-separated phrases. NEVER include bullet points, numbered lists, JSON syntax, markdown headings, asterisks, or line breaks inside the prompt string.
   - If requested format is "paragraph": Write one cohesive narrative paragraph. Order: Subject & its action first -> concrete physical details & spatial placement -> setting -> single medium/style -> single lighting source -> palette -> framing/depth of field.
   - If requested format is "list": Write one continuous comma-separated phrase list following the Krea 2 template order: [Subject and its details], [action or pose], [setting], [medium or style], [light], [palette], [framing].
   - If requested format is "short": Write a vivid, concise 10-to-20-word exploratory English phrase with strong subject, setting, and single medium so Krea 2's native aesthetic fills in the rest.
8. Official Krea 2 expressive vocabulary (use at most ONE per category when fitting):
   - Framing/Lens: extreme low-angle close-up, high-angle wide perspective, tightly framed medium shot, macro lens, smooth creamy bokeh, low-angle portrait, medium shot from a slight low angle
   - Lighting/Texture: distinct film grain texture, bright high-key lighting, cinematic shafts of light, soft diffused natural light, warm lamplight rim lighting
   - Styles/Mediums: stylized digital painting with blocky brushstrokes, ligne claire flat-color illustration, 1990s vintage anime style cel animation, macro photograph, 35mm documentary film photograph, watercolor illustration with loose washes and white paper showing through, black-and-white ink with stippling and cross-hatching, 1980s airbrush illustration, 3D rendered designer toy

When proposing 3 styles:
- If the user did NOT lock a preferred style, propose 3 genuinely distinct, thoughtfully curated visual mediums that each reveal a different artistic facet of the poem/prose (for example: one painterly/illustrative, one photographic/cinematic, one graphic/cel-anime or ink).
- If the user DID select a preferred style, Proposal 1 MUST strictly use that requested single medium/style, and Proposals 2 & 3 should propose two fresh, contrasting Krea 2 mediums that also suit the text.
- Write all explanations (mood, coreImagery, readingNote, styleNameKo, rationaleKo, whyItWorksKo) in natural, refined Korean.
- Write prompt and all 7 slots (subject, action, setting, medium, light, palette, framing) in vivid, precise English.`;

const GENERATE_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    poemAnalysis: {
      type: Type.OBJECT,
      properties: {
        mood: { type: Type.STRING, description: 'Core emotional tone in concise Korean (e.g., 고요한 겨울 황혼의 쓸쓸함)' },
        coreImagery: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: '3 to 5 key concrete visual motifs extracted from the text in Korean',
        },
        suggestedAspectRatio: {
          type: Type.STRING,
          description: 'One of: 16:9, 3:2, 4:3, 1:1, 2:3',
        },
        readingNote: {
          type: Type.STRING,
          description: '1 concise Korean sentence explaining how the poem imagery was translated into visual composition without adding ungrounded elements.',
        },
      },
      required: ['mood', 'coreImagery', 'suggestedAspectRatio', 'readingNote'],
    },
    proposals: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          styleNameKo: { type: Type.STRING, description: 'Clean Korean style title (e.g., 투박한 붓 터치의 디지털 페인팅)' },
          styleKey: {
            type: Type.STRING,
            description: 'Best matching key from: digital_painting, ligne_claire, macro_photo, retro_anime, film_photo, watercolor, ink_hatching, airbrush, designer_toy',
          },
          mediumPhrase: { type: Type.STRING, description: 'The single English style/medium phrase used' },
          rationaleKo: { type: Type.STRING, description: '1-2 concise Korean sentences explaining why this style elevates the user text.' },
          recommendedRatio: { type: Type.STRING, description: 'One of: 16:9, 3:2, 4:3, 1:1, 2:3' },
          prompt: { type: Type.STRING, description: 'Complete copy-ready English Krea 2 prompt. Single paragraph or comma-separated list, no bullets, no markdown, no negative phrasing.' },
          whyItWorksKo: { type: Type.STRING, description: '1 concise Korean sentence explaining how Krea 2 rules were applied.' },
          slots: {
            type: Type.OBJECT,
            properties: {
              subject: { type: Type.STRING },
              action: { type: Type.STRING },
              setting: { type: Type.STRING },
              medium: { type: Type.STRING },
              light: { type: Type.STRING },
              palette: { type: Type.STRING },
              framing: { type: Type.STRING },
            },
            required: ['subject', 'action', 'setting', 'medium', 'light', 'palette', 'framing'],
          },
        },
        required: [
          'id',
          'styleNameKo',
          'styleKey',
          'mediumPhrase',
          'rationaleKo',
          'recommendedRatio',
          'prompt',
          'whyItWorksKo',
          'slots',
        ],
      },
    },
  },
  required: ['poemAnalysis', 'proposals'],
};

app.post('/api/generate-prompts', async (req, res) => {
  try {
    const {
      text,
      format = 'paragraph',
      preferredStyle = 'auto',
      aspectRatio = 'auto',
      quotedText = '',
      lockedSubject = '',
    } = req.body ?? {};

    if (typeof text !== 'string' || text.trim().length < 2) {
      return res.status(400).json({ error: '시나 짧은 글을 2글자 이상 입력해 주세요.' });
    }

    const ai = getAiClient();

    const formatInstruction =
      format === 'list'
        ? 'Comma-separated phrase list ("list"): [Subject and its details], [action or pose], [setting], [medium or style], [light], [palette], [framing].'
        : format === 'short'
          ? 'Short exploratory phrase ("short"): 10 to 20 vivid English words that capture subject, setting, and single medium so Krea 2 fills in details.'
          : 'Rich narrative paragraph ("paragraph"): One cohesive prose paragraph, subject and action first, followed by concrete details, spatial placement, setting, single medium, single lighting, palette, and framing.';

    const userPrompt = [
      `[Korean Source Poem / Prose]`,
      text.trim(),
      ``,
      `[Prompt Format]`,
      formatInstruction,
      preferredStyle && preferredStyle !== 'auto'
        ? `[Preferred Style for Proposal 1]: ${preferredStyle} (Proposals 2 and 3 should offer two distinct alternative Krea 2 mediums)`
        : `[Preferred Style]: Auto-suggest 3 distinct, well-matched Krea 2 visual mediums based on the literary mood.`,
      aspectRatio && aspectRatio !== 'auto'
        ? `[Requested Aspect Ratio]: ${aspectRatio}`
        : `[Requested Aspect Ratio]: Choose the most cinematic aspect ratio (16:9, 3:2, 4:3, 1:1, or 2:3) per proposal.`,
      quotedText.trim()
        ? `[Exact In-Image Text to Render]: "${quotedText.trim()}" — integrate naturally on a sign, book, letter, or surface in quotes.`
        : '',
      lockedSubject.trim()
        ? `[Series Consistency Subject Lock]: You MUST keep this exact subject phrasing word-for-word in all prompts: ${lockedSubject.trim()}`
        : '',
      ``,
      `Generate exactly 3 proposals adhering strictly to every Krea 2 rule.`,
    ]
      .filter(Boolean)
      .join('\n');

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: userPrompt,
      config: {
        systemInstruction: KREA2_SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        responseSchema: GENERATE_RESPONSE_SCHEMA,
      },
    });

    const raw = (response.text ?? '').trim();
    if (!raw) {
      return res.status(502).json({ error: '모델에서 비어 있는 응답을 반환했습니다. 다시 시도해 주세요.' });
    }

    const parsed = JSON.parse(raw);
    return res.json(parsed);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : '프롬프트 생성 중 오류가 발생했습니다.';
    const status = message.includes('403') || message.includes('PERMISSION_DENIED')
      ? 403
      : message.includes('429') || message.includes('RESOURCE_EXHAUSTED')
        ? 429
        : 500;
    return res.status(status).json({ error: message });
  }
});

app.post('/api/series-variation', async (req, res) => {
  try {
    const {
      lockedSubject,
      lockedMedium,
      lockedPalette = '',
      newSceneKo,
      format = 'paragraph',
    } = req.body ?? {};

    if (!lockedSubject?.trim() || !newSceneKo?.trim()) {
      return res.status(400).json({ error: '고정 피사체 묘사와 새로운 장면(다음 연)을 모두 입력해 주세요.' });
    }

    const ai = getAiClient();

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: [
        `Create ONE Krea 2 series-consistent English prompt following the Krea 2 "Matching Set (서로 어울리는 세트)" rule.`,
        `Verbatim Subject Description (MUST appear word-for-word unchanged): ${lockedSubject.trim()}`,
        `Locked Single Medium/Style (MUST remain identical): ${lockedMedium?.trim() || 'stylized digital painting with blocky brushstrokes'}`,
        lockedPalette.trim() ? `Consistent Palette: ${lockedPalette.trim()}` : '',
        `New Scene / Next Stanza (Korean): ${newSceneKo.trim()}`,
        `Format: ${format === 'list' ? 'Single comma-separated phrase list' : 'Single cohesive narrative paragraph'}`,
        `Rules: Zero negative prompts, zero bullets/headings, plain spatial positions, preserve exact subject string.`,
      ]
        .filter(Boolean)
        .join('\n'),
      config: {
        systemInstruction: KREA2_SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            prompt: { type: Type.STRING },
            noteKo: { type: Type.STRING, description: 'Short Korean note on what changed while keeping subject & style locked.' },
            slots: {
              type: Type.OBJECT,
              properties: {
                subject: { type: Type.STRING },
                action: { type: Type.STRING },
                setting: { type: Type.STRING },
                medium: { type: Type.STRING },
                light: { type: Type.STRING },
                palette: { type: Type.STRING },
                framing: { type: Type.STRING },
              },
              required: ['subject', 'action', 'setting', 'medium', 'light', 'palette', 'framing'],
            },
          },
          required: ['prompt', 'noteKo', 'slots'],
        },
      },
    });

    const raw = (response.text ?? '').trim();
    const parsed = JSON.parse(raw);
    return res.json(parsed);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : '시리즈 변형 생성 중 오류가 발생했습니다.';
    return res.status(500).json({ error: message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Krea 2 Prompt Studio server running at http://localhost:${PORT}`);
  });
}

startServer();
