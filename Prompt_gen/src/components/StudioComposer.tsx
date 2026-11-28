import { useState } from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  Check,
  Copy,
  Download,
  FileJson,
  Lock,
  RefreshCw,
  SlidersHorizontal,
  Unlock,
} from 'lucide-react';
import {
  ALL_STYLE_OPTIONS,
  ASPECT_RATIO_SPECS,
  FEATURED_STYLE_PLATES,
  LITERARY_SAMPLES,
} from '../data/kreaReference';
import {
  AspectRatioKey,
  GeneratePromptsResponse,
  KreaSlots,
  PromptFormat,
  StyleProposal,
} from '../types/krea';
import {
  buildComfyUIWorkflow,
  downloadTextFile,
  inspectKreaPrompt,
  randomSeed,
} from '../utils/promptTools';

interface StudioComposerProps {
  sourceText: string;
  onSourceTextChange: (value: string) => void;
  format: PromptFormat;
  onFormatChange: (fmt: PromptFormat) => void;
  preferredStyle: string;
  onPreferredStyleChange: (styleKey: string) => void;
  aspectRatio: AspectRatioKey | 'auto';
  onAspectRatioChange: (ratio: AspectRatioKey | 'auto') => void;
  quotedText: string;
  onQuotedTextChange: (val: string) => void;
  lockedSubject: string;
  onLockedSubjectChange: (val: string) => void;
  seed: number;
  onSeedChange: (seed: number) => void;
  loading: boolean;
  error: string | null;
  result: GeneratePromptsResponse | null;
  activeProposalIndex: number;
  onActiveProposalIndexChange: (idx: number) => void;
  onGenerate: () => void;
  onLoadToBuilder: (proposal: StyleProposal, ratio: AspectRatioKey) => void;
  onSaveProposal: (proposal: StyleProposal, ratio: AspectRatioKey) => void;
  onNotify: (msg: string) => void;
}

const STYLE_KEY_TO_IMAGE: Record<string, string> = FEATURED_STYLE_PLATES.reduce(
  (acc, plate) => {
    acc[plate.key] = plate.imageUrl;
    return acc;
  },
  {} as Record<string, string>
);

export function StudioComposer({
  sourceText,
  onSourceTextChange,
  format,
  onFormatChange,
  preferredStyle,
  onPreferredStyleChange,
  aspectRatio,
  onAspectRatioChange,
  quotedText,
  onQuotedTextChange,
  lockedSubject,
  onLockedSubjectChange,
  seed,
  onSeedChange,
  loading,
  error,
  result,
  activeProposalIndex,
  onActiveProposalIndexChange,
  onGenerate,
  onLoadToBuilder,
  onSaveProposal,
  onNotify,
}: StudioComposerProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editedPrompts, setEditedPrompts] = useState<Record<string, string>>({});
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const activeProposal = result?.proposals?.[activeProposalIndex] ?? null;
  const activeRatio: AspectRatioKey =
    aspectRatio !== 'auto'
      ? aspectRatio
      : activeProposal?.recommendedRatio && ASPECT_RATIO_SPECS[activeProposal.recommendedRatio]
        ? activeProposal.recommendedRatio
        : result?.poemAnalysis?.suggestedAspectRatio &&
            ASPECT_RATIO_SPECS[result.poemAnalysis.suggestedAspectRatio]
          ? result.poemAnalysis.suggestedAspectRatio
          : '4:3';

  const currentSpec = ASPECT_RATIO_SPECS[activeRatio];
  const displayedPrompt = activeProposal
    ? editedPrompts[activeProposal.id] ?? activeProposal.prompt
    : '';
  const validationIssues = inspectKreaPrompt(displayedPrompt);

  const previewPlate = activeProposal
    ? FEATURED_STYLE_PLATES.find((p) => p.key === activeProposal.styleKey)
    : FEATURED_STYLE_PLATES[0];

  const handleCopyPrompt = async (textToCopy: string, id: string) => {
    if (!textToCopy.trim()) return;
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopiedId(id);
      onNotify('ComfyUI용 영문 프롬프트를 복사했습니다.');
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      onNotify('클립보드 복사에 실패했습니다. 텍스트를 직접 선택해 복사해 주세요.');
    }
  };

  const handleDownloadComfyJson = (promptText: string, ratio: AspectRatioKey) => {
    const workflow = buildComfyUIWorkflow({
      prompt: promptText,
      aspectRatio: ratio,
      seed,
    });
    downloadTextFile(
      `krea2-comfyui-${ratio.replace(':', 'x')}-${seed}.json`,
      JSON.stringify(workflow, null, 2),
      'application/json'
    );
    onNotify('Krea 2 2K ComfyUI 워크플로 JSON을 저장했습니다.');
  };

  const handleLockSubject = (slots: KreaSlots) => {
    onLockedSubjectChange(slots.subject);
    onNotify('피사체 묘사를 시리즈 고정값으로 등록했습니다. 같은 시드로 다음 연을 이어 보세요.');
  };

  return (
    <section id="studio" className="mx-auto max-w-[1200px] px-6 pt-10 pb-16">
      {/* Editorial Header */}
      <div className="mb-8 max-w-3xl">
        <p className="mb-2 text-xs font-medium text-[#71717A]">
          Krea 2 · ComfyUI 2K 프롬프트 작성기 · 단일 매체 규칙 준수
        </p>
        <h1 className="font-serif text-[clamp(2rem,3.6vw,3rem)] font-bold leading-[1.2] tracking-tight text-[#111113]">
          짧은 시나 글을 넣으면, 어울리는 스타일과 Krea 2 영문 프롬프트를 제안합니다
        </h1>
        <p className="mt-3 max-w-[65ch] text-[15px] leading-relaxed text-[#52525B]">
          피사체와 동작을 먼저 두고, 하나의 매체와 조명, 구체적인 위치, 긍정 상태 묘사만으로
          ComfyUI에 바로 붙여넣을 수 있는 영문 프롬프트 3종을 설계합니다.
        </p>
      </div>

      {/* Main 2-Column Studio Split */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        {/* Left Column: Poem / Prose Input & Configuration */}
        <div className="rounded-2xl border border-[#E4E4E7] bg-white p-6 lg:col-span-5">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="poem-source" className="text-sm font-semibold text-[#111113]">
              시 또는 짧은 글
            </label>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#71717A]">
              <span>예시:</span>
              {LITERARY_SAMPLES.map((sample, idx) => (
                <span key={sample.title} className="inline-flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onSourceTextChange(sample.text);
                      onQuotedTextChange(sample.quotedText ?? '');
                    }}
                    className="font-medium text-[#1D4ED8] hover:underline focus-visible:outline-2 focus-visible:outline-[#1D4ED8] cursor-pointer whitespace-nowrap"
                  >
                    {sample.title}
                  </button>
                  {idx < LITERARY_SAMPLES.length - 1 && <span aria-hidden="true">·</span>}
                </span>
              ))}
            </div>
          </div>

          <textarea
            id="poem-source"
            value={sourceText}
            onChange={(e) => onSourceTextChange(e.target.value)}
            rows={6}
            placeholder="예: 해 질 녘, 붉은 벽돌 아파트 비상계단에서 눈을 감고 트럼펫을 부는 흰 수염의 노인. 등 뒤 열린 창에서 따뜻한 빛이 흘러나온다."
            className="w-full resize-y rounded-xl border border-[#E4E4E7] bg-[#FCFCFB] p-4 font-serif text-[16px] leading-[1.8] text-[#111113] placeholder:text-[#A1A1AA] focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
          />

          {/* Locked Subject Banner (Series Consistency) */}
          {lockedSubject && (
            <div className="mt-4 border-t border-b border-[#E4E4E7] py-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#111113]">
                    <Lock className="h-3.5 w-3.5 text-[#1D4ED8]" aria-hidden="true" />
                    <span>시리즈 피사체 고정 중 (글자 그대로 유지)</span>
                  </div>
                  <p className="mt-1 truncate font-mono text-xs text-[#52525B]" title={lockedSubject}>
                    {lockedSubject}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onLockedSubjectChange('')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#52525B] hover:text-[#111113] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>해제</span>
                </button>
              </div>
            </div>
          )}

          {/* Prompt Format Segmented Control */}
          <div className="mt-5">
            <span className="mb-2 block text-xs font-semibold text-[#111113]">프롬프트 형식</span>
            <div
              role="group"
              aria-label="프롬프트 형식 선택"
              className="grid grid-cols-3 gap-1 rounded-xl bg-[#F4F4F5] p-1"
            >
              {(
                [
                  { id: 'paragraph', label: '풍부한 단락' },
                  { id: 'list', label: '문구 나열' },
                  { id: 'short', label: '짧은 탐색' },
                ] as { id: PromptFormat; label: string }[]
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onFormatChange(item.id)}
                  className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors duration-150 cursor-pointer ${
                    format === item.id
                      ? 'bg-white text-[#111113] shadow-xs'
                      : 'text-[#52525B] hover:text-[#111113]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-xs text-[#71717A]">
              {format === 'paragraph' && '여러 요소의 배치와 시적 분위기를 이야기하듯 자연스럽게 풀어냅니다.'}
              {format === 'list' && '7개 슬롯을 쉼표로 이어 써서 한 구절씩 빠르게 교체하기 좋습니다.'}
              {format === 'short' && '핵심 아이디어만 압축해 Krea 2 고유의 미감을 탐색할 때 적합합니다.'}
            </p>
          </div>

          {/* Style Direction & Aspect Ratio */}
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="preferred-style" className="mb-1.5 block text-xs font-semibold text-[#111113]">
                스타일 제안 방식
              </label>
              <select
                id="preferred-style"
                value={preferredStyle}
                onChange={(e) => onPreferredStyleChange(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-[#E4E4E7] bg-white px-3 py-2 text-xs font-medium text-[#111113] focus:border-[#1D4ED8] focus:outline-none"
              >
                {ALL_STYLE_OPTIONS.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.labelKo}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="aspect-ratio" className="mb-1.5 block text-xs font-semibold text-[#111113]">
                2K 화면 비율
              </label>
              <select
                id="aspect-ratio"
                value={aspectRatio}
                onChange={(e) => onAspectRatioChange(e.target.value as AspectRatioKey | 'auto')}
                className="min-h-[42px] w-full rounded-lg border border-[#E4E4E7] bg-white px-3 py-2 text-xs font-medium text-[#111113] tabular-nums focus:border-[#1D4ED8] focus:outline-none"
              >
                <option value="auto">자동 추천 (2K 기준)</option>
                {Object.values(ASPECT_RATIO_SPECS).map((spec) => (
                  <option key={spec.key} value={spec.key}>
                    {spec.label} ({spec.width}×{spec.height})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Optional Quoted Text & Seed */}
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="quoted-text" className="mb-1.5 block text-xs font-semibold text-[#111113]">
                화면에 넣을 짧은 문구 (선택)
              </label>
              <input
                id="quoted-text"
                type="text"
                value={quotedText}
                onChange={(e) => onQuotedTextChange(e.target.value)}
                placeholder='예: SUMMER END (큰따옴표 처리)'
                className="min-h-[42px] w-full rounded-lg border border-[#E4E4E7] bg-white px-3 py-2 text-xs text-[#111113] placeholder:text-[#A1A1AA] focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="seed-control" className="mb-1.5 block text-xs font-semibold text-[#111113]">
                ComfyUI 고정 시드
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  id="seed-control"
                  type="number"
                  value={seed}
                  onChange={(e) => onSeedChange(Number(e.target.value) || 0)}
                  className="min-h-[42px] w-full rounded-lg border border-[#E4E4E7] bg-white px-3 py-2 font-mono text-xs text-[#111113] tabular-nums focus:border-[#1D4ED8] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => onSeedChange(randomSeed())}
                  title="새 시드 생성"
                  aria-label="새 시드 생성"
                  className="inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-lg border border-[#E4E4E7] bg-white text-[#52525B] transition-colors hover:bg-[#F4F4F5] hover:text-[#111113] cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {/* Primary Focal CTA */}
          <div className="mt-6">
            <button
              type="button"
              disabled={loading || sourceText.trim().length < 2}
              onClick={() => {
                setEditedPrompts({});
                onGenerate();
              }}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-3 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:bg-[#93C5FD] cursor-pointer"
            >
              {loading ? '시적 이미지 분석 및 스타일 3종 작성 중...' : '스타일 3종 제안 및 프롬프트 생성'}
            </button>
          </div>
        </div>

        {/* Right Column: Curated Style Proposals & ComfyUI Output */}
        <div className="rounded-2xl border border-[#E4E4E7] bg-white p-6 lg:col-span-7">
          {loading ? (
            <div className="py-12">
              <p className="font-serif text-lg font-bold text-[#111113]">
                글의 정서와 공간 배치를 읽고 있습니다
              </p>
              <p className="mt-2 text-sm text-[#52525B]">
                각 피사체에 고유 디테일을 묶고, 서로 다른 단일 매체 3가지로 Krea 2 영문 프롬프트를 설계하는 중입니다.
              </p>
              <div className="mt-8 space-y-3" aria-hidden="true">
                <div className="h-4 w-2/3 animate-pulse rounded bg-[#F4F4F5]" />
                <div className="h-24 w-full animate-pulse rounded-xl bg-[#F4F4F5]" />
                <div className="h-4 w-1/2 animate-pulse rounded bg-[#F4F4F5]" />
              </div>
            </div>
          ) : activeProposal && result ? (
            <div>
              {/* Quiet unboxed literary analysis metadata */}
              <div className="border-b border-[#E4E4E7] pb-4">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#52525B]">
                  <span className="font-semibold text-[#111113]">{result.poemAnalysis.mood}</span>
                  <span aria-hidden="true">·</span>
                  <span>{result.poemAnalysis.coreImagery.join(', ')}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    추천 비율 {result.poemAnalysis.suggestedAspectRatio}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#71717A]">
                  {result.poemAnalysis.readingNote}
                </p>
              </div>

              {/* 3 Interactive Style Proposal Selector Buttons */}
              <div className="mt-5">
                <span className="mb-2 block text-xs font-semibold text-[#111113]">
                  제안된 단일 스타일 3종 (하나를 선택해 비교하세요)
                </span>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {result.proposals.map((prop, idx) => {
                    const isSelected = idx === activeProposalIndex;
                    return (
                      <button
                        key={prop.id}
                        type="button"
                        onClick={() => onActiveProposalIndexChange(idx)}
                        className={`rounded-xl border p-3.5 text-left transition-colors duration-150 cursor-pointer ${
                          isSelected
                            ? 'border-[#1D4ED8] bg-[#EFF6FF]/60'
                            : 'border-[#E4E4E7] bg-white hover:border-[#A1A1AA]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-[#71717A]">
                          <span className="tabular-nums">제안 0{idx + 1}</span>
                          <span className="font-mono tabular-nums">{prop.recommendedRatio}</span>
                        </div>
                        <div className="mt-1 text-xs font-semibold text-[#111113] leading-snug">
                          {prop.styleNameKo}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Selected Style Rationale + Reference Plate Thumbnail if matching */}
              <div className="mt-5 flex flex-col gap-4 border-t border-[#E4E4E7] pt-5 sm:flex-row sm:items-start">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#71717A]">
                    <span className="font-semibold text-[#111113]">{activeProposal.styleNameKo}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{activeProposal.mediumPhrase}</span>
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#52525B]">
                    {activeProposal.rationaleKo}
                  </p>
                </div>

                {STYLE_KEY_TO_IMAGE[activeProposal.styleKey] && !failedImages[activeProposal.styleKey] && (
                  <div className="w-full shrink-0 overflow-hidden rounded-lg border border-[#E4E4E7] sm:w-32">
                    <img
                      src={STYLE_KEY_TO_IMAGE[activeProposal.styleKey]}
                      alt={`${activeProposal.styleNameKo} 참고 화풍`}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedImages((prev) => ({ ...prev, [activeProposal.styleKey]: true }))
                      }
                      className="aspect-[4/3] w-full object-cover"
                    />
                  </div>
                )}
              </div>

              {/* Editable Copy-Ready English Prompt */}
              <div className="mt-5">
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label htmlFor="generated-prompt" className="text-xs font-semibold text-[#111113]">
                    ComfyUI 긍정 프롬프트 (직접 미세 수정 가능)
                  </label>
                  <span className="font-mono text-[11px] text-[#71717A] tabular-nums">
                    {displayedPrompt.split(/\s+/).filter(Boolean).length} words
                  </span>
                </div>
                <textarea
                  id="generated-prompt"
                  value={displayedPrompt}
                  onChange={(e) =>
                    setEditedPrompts((prev) => ({
                      ...prev,
                      [activeProposal.id]: e.target.value,
                    }))
                  }
                  rows={6}
                  className="w-full resize-y rounded-xl border border-[#E4E4E7] bg-[#F9FAFB] p-4 font-mono text-[13px] leading-[1.75] text-[#111113] focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                />

                {/* Krea 2 Rule Check Feedback (Icon + explicit text, never hue-only) */}
                <div className="mt-2.5">
                  {validationIssues.length === 0 ? (
                    <div className="flex items-center gap-2 text-xs text-emerald-800">
                      <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        Krea 2 규칙 점검 통과 — {activeProposal.whyItWorksKo}
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {validationIssues.map((issue) => (
                        <div
                          key={issue.ruleId}
                          className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900"
                        >
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            <strong>{issue.title}:</strong> {issue.detail}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Action Bar */}
              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => handleCopyPrompt(displayedPrompt, activeProposal.id)}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#111113] px-4 py-2 text-xs font-semibold text-white whitespace-nowrap transition-colors hover:bg-[#27272A] cursor-pointer"
                >
                  {copiedId === activeProposal.id ? (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{copiedId === activeProposal.id ? '복사 완료' : '프롬프트 복사'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDownloadComfyJson(displayedPrompt, activeRatio)}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#E4E4E7] bg-white px-4 py-2 text-xs font-semibold text-[#111113] whitespace-nowrap transition-colors hover:bg-[#F4F4F5] cursor-pointer"
                >
                  <FileJson className="h-3.5 w-3.5 text-[#1D4ED8]" aria-hidden="true" />
                  <span>ComfyUI JSON 저장</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onLoadToBuilder(
                      { ...activeProposal, prompt: displayedPrompt },
                      activeRatio
                    )
                  }
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#E4E4E7] bg-white px-3.5 py-2 text-xs font-medium text-[#111113] whitespace-nowrap transition-colors hover:bg-[#F4F4F5] cursor-pointer"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>7슬롯으로 편집</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleLockSubject(activeProposal.slots)}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#E4E4E7] bg-white px-3.5 py-2 text-xs font-medium text-[#111113] whitespace-nowrap transition-colors hover:bg-[#F4F4F5] cursor-pointer"
                >
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>피사체 고정</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onSaveProposal(
                      { ...activeProposal, prompt: displayedPrompt },
                      activeRatio
                    )
                  }
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#E4E4E7] bg-white px-3.5 py-2 text-xs font-medium text-[#111113] whitespace-nowrap transition-colors hover:bg-[#F4F4F5] cursor-pointer"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>보관함 저장</span>
                </button>
              </div>

              {/* ComfyUI Krea 2 Recommended Settings Footer Line */}
              <div className="mt-5 border-t border-[#E4E4E7] pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#52525B]">
                  <span className="font-semibold text-[#111113]">ComfyUI Krea 2 권장 설정</span>
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[11.5px] tabular-nums">
                    <span>2K {currentSpec.width}×{currentSpec.height}</span>
                    <span aria-hidden="true">·</span>
                    <span>Steps 8</span>
                    <span aria-hidden="true">·</span>
                    <span>CFG 1.0</span>
                    <span aria-hidden="true">·</span>
                    <span>Negative 비움</span>
                    <span aria-hidden="true">·</span>
                    <span>Seed {seed}</span>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* Rich Initial Preview Specimen before first generation */
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E4E7] pb-3">
                <span className="text-xs font-semibold text-[#111113]">
                  Krea 2 확장 예시 · {previewPlate?.nameKo}
                </span>
                <span className="font-mono text-xs text-[#71717A] tabular-nums">
                  {previewPlate?.recommendedRatio} · 2K 권장
                </span>
              </div>

              <div className="mt-4 overflow-hidden rounded-xl border border-[#E4E4E7] bg-[#F4F4F5]">
                {previewPlate && !failedImages[previewPlate.key] ? (
                  <img
                    src={previewPlate.imageUrl}
                    alt="등대지기의 고양이 Krea 2 디지털 페인팅 예시"
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setFailedImages((prev) => ({ ...prev, [previewPlate.key]: true }))
                    }
                    className="aspect-[16/9] w-full object-cover"
                  />
                ) : (
                  <div className="flex aspect-[16/9] items-center justify-center bg-[#E4E4E7] p-6 text-sm font-medium text-[#52525B]">
                    {previewPlate?.nameKo}
                  </div>
                )}
              </div>

              <div className="mt-4">
                <p className="text-xs font-semibold text-[#111113]">
                  "등대지기의 고양이, 회화풍"에서 확장된 Krea 2 영문 프롬프트
                </p>
                <p className="mt-2 rounded-xl border border-[#E4E4E7] bg-[#F9FAFB] p-3.5 font-mono text-xs leading-relaxed text-[#27272A]">
                  {previewPlate?.samplePrompt}
                </p>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-[#71717A]">
                    왼쪽에 시나 짧은 글을 입력하고 생성 버튼을 누르면 3가지 스타일이 제안됩니다.
                  </p>
                  {previewPlate && (
                    <button
                      type="button"
                      onClick={() => handleDownloadComfyJson(previewPlate.samplePrompt, previewPlate.recommendedRatio)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] hover:underline whitespace-nowrap cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>예시 ComfyUI JSON 받기</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
