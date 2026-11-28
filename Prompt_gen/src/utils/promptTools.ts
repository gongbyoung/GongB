import { ASPECT_RATIO_SPECS } from '../data/kreaReference';
import { AspectRatioKey, KreaSlots, PromptFormat, PromptValidationIssue } from '../types/krea';

const MEDIUM_GROUPS: { label: string; regex: RegExp }[] = [
  { label: '수채화', regex: /\bwatercolor\b/i },
  { label: '유화', regex: /\boil painting\b/i },
  { label: '디지털 페인팅', regex: /\bdigital painting\b/i },
  { label: '셀 애니메이션', regex: /\b(anime|cel animation)\b/i },
  { label: '사진/실사', regex: /\b(photograph|photorealistic|macro lens|35mm)\b/i },
  { label: '3D 렌더링', regex: /\b(3d rendered|designer toy|blender|octane)\b/i },
  { label: '리뉴 클레르/플랫 일러스트', regex: /\b(ligne claire|flat-color illustration)\b/i },
  { label: '펜·잉크 드로잉', regex: /\b(black-and-white ink|cross-hatching|stippling)\b/i },
  { label: '에어브러시', regex: /\bairbrush\b/i },
];

export function inspectKreaPrompt(prompt: string): PromptValidationIssue[] {
  const issues: PromptValidationIssue[] = [];
  const trimmed = prompt.trim();
  if (!trimmed) return issues;

  // 1. Negative prompt check
  if (/\b(no |without |don't |do not |avoid |never |not )\b|--no\b/i.test(trimmed)) {
    issues.push({
      ruleId: 'positive-only',
      severity: 'warn',
      title: '네거티브 표현 감지',
      detail: 'Krea 2 기본 가이던스에서는 부정어(no, without 등)가 잘 듣지 않습니다. "blank white wall", "empty beach"처럼 보이는 상태로 바꿔 보세요.',
    });
  }

  // 2. Multiple medium mixing check
  const matchedMediums = MEDIUM_GROUPS.filter((m) => m.regex.test(trimmed)).map((m) => m.label);
  if (matchedMediums.length > 1) {
    issues.push({
      ruleId: 'single-medium',
      severity: 'warn',
      title: `매체 혼용 주의 (${matchedMediums.join(' + ')})`,
      detail: '스타일과 매체는 하나만 골라야 선명한 룩이 나옵니다. 대표 매체 하나만 남기고 나머지를 정리해 보세요.',
    });
  }

  // 3. Formatting clutter check (bullets, markdown, JSON, multi-line)
  if (/^[\s]*[-*•#]|```|\{\s*"|\n\s*\n/.test(trimmed)) {
    issues.push({
      ruleId: 'continuous-prose',
      severity: 'warn',
      title: '단일 흐름 형식 권장',
      detail: '글머리 기호, 제목, JSON, 여러 문단 나눔 대신 하나로 이어진 단락 또는 쉼표 목록 한 줄로 작성하세요.',
    });
  }

  // 4. Unclosed quotation marks
  const quoteCount = (trimmed.match(/"/g) || []).length;
  if (quoteCount % 2 !== 0) {
    issues.push({
      ruleId: 'quotes',
      severity: 'info',
      title: '큰따옴표 짝 확인',
      detail: '화면에 표시할 글자는 큰따옴표("...")로 정확히 감싸 주세요.',
    });
  }

  return issues;
}

export function assemblePromptFromSlots(slots: KreaSlots, mode: Exclude<PromptFormat, 'short'>): string {
  const parts = [
    slots.subject,
    slots.action,
    slots.setting,
    slots.medium,
    slots.light,
    slots.palette,
    slots.framing,
  ]
    .map((v) => v.trim().replace(/[.,;]+$/, ''))
    .filter(Boolean);

  if (parts.length === 0) return '';

  if (mode === 'list') {
    return parts.join(', ');
  }

  // Clean cohesive paragraph assembly from slots
  const sentences: string[] = [];
  if (slots.subject.trim() && slots.action.trim()) {
    const subj = slots.subject.trim().replace(/\.$/, '');
    const act = slots.action.trim().replace(/\.$/, '');
    const set = slots.setting.trim().replace(/\.$/, '');
    const first = `${capitalizeFirst(subj)}, ${act}${set ? `, ${set}` : ''}.`;
    sentences.push(first);
  } else if (slots.subject.trim()) {
    const subj = slots.subject.trim().replace(/\.$/, '');
    const set = slots.setting.trim().replace(/\.$/, '');
    sentences.push(`${capitalizeFirst(subj)}${set ? ` ${set}` : ''}.`);
  }

  const styleBits = [
    slots.medium.trim() ? `Rendered as a ${slots.medium.trim().replace(/^(a |an )/i, '').replace(/\.$/, '')}` : '',
    slots.light.trim() ? `lit by ${slots.light.trim().replace(/\.$/, '')}` : '',
  ].filter(Boolean);
  if (styleBits.length > 0) {
    sentences.push(`${styleBits.join(', ')}.`);
  }

  const finishBits = [
    slots.palette.trim() ? `Featuring a ${slots.palette.trim().replace(/palette$/i, '').trim()} palette` : '',
    slots.framing.trim() ? `captured in a ${slots.framing.trim().replace(/^(a |an )/i, '').replace(/\.$/, '')}` : '',
  ].filter(Boolean);
  if (finishBits.length > 0) {
    sentences.push(`${finishBits.join(', ')}.`);
  }

  return sentences.join(' ');
}

function capitalizeFirst(str: string): string {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
}

export function buildComfyUIWorkflow(params: {
  prompt: string;
  aspectRatio: AspectRatioKey;
  seed: number;
  steps?: number;
  cfg?: number;
  filenamePrefix?: string;
}) {
  const spec = ASPECT_RATIO_SPECS[params.aspectRatio] || ASPECT_RATIO_SPECS['16:9'];
  const steps = params.steps ?? 8;
  const cfg = params.cfg ?? 1.0;
  const prefix = params.filenamePrefix ?? 'krea2_studio';

  return {
    last_node_id: 9,
    last_link_id: 9,
    nodes: [
      {
        id: 1,
        type: 'UNETLoader',
        pos: [40, 80],
        size: [320, 82],
        flags: {},
        order: 0,
        mode: 0,
        outputs: [{ name: 'MODEL', type: 'MODEL', links: [1], slot_index: 0 }],
        properties: { 'Node name for S&R': 'UNETLoader' },
        widgets_values: ['flux1-krea-dev.safetensors', 'default'],
        title: 'Load Krea 2 Diffusion Model',
      },
      {
        id: 2,
        type: 'DualCLIPLoader',
        pos: [40, 210],
        size: [320, 106],
        flags: {},
        order: 1,
        mode: 0,
        outputs: [{ name: 'CLIP', type: 'CLIP', links: [2, 3], slot_index: 0 }],
        properties: { 'Node name for S&R': 'DualCLIPLoader' },
        widgets_values: ['clip_l.safetensors', 't5xxl_fp8_e4m3fn.safetensors', 'flux'],
      },
      {
        id: 3,
        type: 'VAELoader',
        pos: [40, 370],
        size: [320, 58],
        flags: {},
        order: 2,
        mode: 0,
        outputs: [{ name: 'VAE', type: 'VAE', links: [8], slot_index: 0 }],
        properties: { 'Node name for S&R': 'VAELoader' },
        widgets_values: ['ae.safetensors'],
      },
      {
        id: 4,
        type: 'CLIPTextEncode',
        pos: [420, 80],
        size: [460, 220],
        flags: {},
        order: 3,
        mode: 0,
        inputs: [{ name: 'clip', type: 'CLIP', link: 2 }],
        outputs: [{ name: 'CONDITIONING', type: 'CONDITIONING', links: [4], slot_index: 0 }],
        title: 'Krea 2 Positive Prompt (English)',
        properties: { 'Node name for S&R': 'CLIPTextEncode' },
        widgets_values: [params.prompt],
      },
      {
        id: 5,
        type: 'CLIPTextEncode',
        pos: [420, 340],
        size: [460, 100],
        flags: {},
        order: 4,
        mode: 0,
        inputs: [{ name: 'clip', type: 'CLIP', link: 3 }],
        outputs: [{ name: 'CONDITIONING', type: 'CONDITIONING', links: [5], slot_index: 0 }],
        title: 'Negative Prompt (Keep Empty for Krea 2)',
        properties: { 'Node name for S&R': 'CLIPTextEncode' },
        widgets_values: [''],
      },
      {
        id: 6,
        type: 'EmptySD3LatentImage',
        pos: [420, 480],
        size: [315, 106],
        flags: {},
        order: 5,
        mode: 0,
        outputs: [{ name: 'LATENT', type: 'LATENT', links: [6], slot_index: 0 }],
        title: `2K Latent (${spec.key}: ${spec.width}x${spec.height})`,
        properties: { 'Node name for S&R': 'EmptySD3LatentImage' },
        widgets_values: [spec.width, spec.height, 1],
      },
      {
        id: 7,
        type: 'KSampler',
        pos: [940, 120],
        size: [320, 262],
        flags: {},
        order: 6,
        mode: 0,
        inputs: [
          { name: 'model', type: 'MODEL', link: 1 },
          { name: 'positive', type: 'CONDITIONING', link: 4 },
          { name: 'negative', type: 'CONDITIONING', link: 5 },
          { name: 'latent_image', type: 'LATENT', link: 6 },
        ],
        outputs: [{ name: 'LATENT', type: 'LATENT', links: [7], slot_index: 0 }],
        title: 'KSampler (Krea 2 Turbo Defaults)',
        properties: { 'Node name for S&R': 'KSampler' },
        widgets_values: [params.seed, 'fixed', steps, cfg, 'euler', 'simple', 1.0],
      },
      {
        id: 8,
        type: 'VAEDecode',
        pos: [1310, 120],
        size: [210, 46],
        flags: {},
        order: 7,
        mode: 0,
        inputs: [
          { name: 'samples', type: 'LATENT', link: 7 },
          { name: 'vae', type: 'VAE', link: 8 },
        ],
        outputs: [{ name: 'IMAGE', type: 'IMAGE', links: [9], slot_index: 0 }],
        properties: { 'Node name for S&R': 'VAEDecode' },
      },
      {
        id: 9,
        type: 'SaveImage',
        pos: [1310, 220],
        size: [315, 270],
        flags: {},
        order: 8,
        mode: 0,
        inputs: [{ name: 'images', type: 'IMAGE', link: 9 }],
        properties: {},
        widgets_values: [prefix],
      },
    ],
    links: [
      [1, 1, 0, 7, 0, 'MODEL'],
      [2, 2, 0, 4, 0, 'CLIP'],
      [3, 2, 0, 5, 0, 'CLIP'],
      [4, 4, 0, 7, 1, 'CONDITIONING'],
      [5, 5, 0, 7, 2, 'CONDITIONING'],
      [6, 6, 0, 7, 3, 'LATENT'],
      [7, 7, 0, 8, 0, 'LATENT'],
      [8, 3, 0, 8, 1, 'VAE'],
      [9, 8, 0, 9, 0, 'IMAGE'],
    ],
    groups: [],
    config: {},
    extra: {
      krea2_studio_meta: {
        aspectRatio: spec.key,
        resolution: `${spec.width}x${spec.height}`,
        guidanceNote: 'Krea 2 Turbo defaults: keep CFG 1.0, low steps, empty negative prompt, prompt enhancement OFF.',
      },
    },
    version: 0.4,
  };
}

export function downloadTextFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function randomSeed(): number {
  return Math.floor(10000000 + Math.random() * 89999999);
}
