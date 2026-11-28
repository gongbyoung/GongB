import { useState } from 'react';
import { AlertTriangle, Check, Copy, FileJson, Layers, RefreshCw } from 'lucide-react';
import { ASPECT_RATIO_SPECS } from '../data/kreaReference';
import { AspectRatioKey, KreaSlots } from '../types/krea';
import {
  assemblePromptFromSlots,
  buildComfyUIWorkflow,
  downloadTextFile,
  inspectKreaPrompt,
} from '../utils/promptTools';

interface TemplateBuilderProps {
  slots: KreaSlots;
  onSlotsChange: (next: KreaSlots) => void;
  aspectRatio: AspectRatioKey;
  onAspectRatioChange: (ratio: AspectRatioKey) => void;
  seed: number;
  onNotify: (msg: string) => void;
  onSaveBuiltPrompt: (prompt: string, slots: KreaSlots, ratio: AspectRatioKey) => void;
}

const SLOT_FIELDS: {
  key: keyof KreaSlots;
  bracket: string;
  labelKo: string;
  hintKo: string;
  placeholder: string;
}[] = [
  {
    key: 'subject',
    bracket: '[Subject and its details]',
    labelKo: '피사체와 고유 특징',
    hintKo: '누구 또는 무엇인지, 의상·표정·질감을 한 번에 묶어 쓰세요.',
    placeholder: 'a retired jazz trumpeter with a white beard and a mustard cardigan',
  },
  {
    key: 'action',
    bracket: '[action or pose]',
    labelKo: '동작과 포즈',
    hintKo: '대상이 하고 있는 행동이나 손·시선의 위치.',
    placeholder: 'playing his trumpet with his eyes closed',
  },
  {
    key: 'setting',
    bracket: '[setting]',
    labelKo: '배경과 시간·위치',
    hintKo: '장소, 시간대, 전경/배경의 구체적 배치.',
    placeholder: 'on the fire escape of a brick apartment building at dusk',
  },
  {
    key: 'medium',
    bracket: '[medium or style]',
    labelKo: '단일 스타일과 매체',
    hintKo: '반드시 하나만 선택하세요.',
    placeholder: 'stylized digital painting with blocky brushstrokes',
  },
  {
    key: 'light',
    bracket: '[light]',
    labelKo: '단일 조명',
    hintKo: '빛의 방향과 온도 하나만 지정합니다.',
    placeholder: 'warm light from an open window behind him',
  },
  {
    key: 'palette',
    bracket: '[palette]',
    labelKo: '핵심 색상 팔레트',
    hintKo: '두세 가지 대표 색으로 정리하세요.',
    placeholder: 'burnt orange and deep blue palette',
  },
  {
    key: 'framing',
    bracket: '[framing]',
    labelKo: '구도와 카메라 시점',
    hintKo: '샷 크기, 앵글, 심도.',
    placeholder: 'low-angle portrait',
  },
];

export function TemplateBuilder({
  slots,
  onSlotsChange,
  aspectRatio,
  onAspectRatioChange,
  seed,
  onNotify,
  onSaveBuiltPrompt,
}: TemplateBuilderProps) {
  const [assemblyMode, setAssemblyMode] = useState<'list' | 'paragraph'>('list');
  const [copied, setCopied] = useState(false);

  // Series consistency variation state
  const [nextStanzaKo, setNextStanzaKo] = useState('');
  const [seriesLoading, setSeriesLoading] = useState(false);
  const [seriesError, setSeriesError] = useState<string | null>(null);
  const [seriesNote, setSeriesNote] = useState<string | null>(null);

  const assembledPrompt = assemblePromptFromSlots(slots, assemblyMode);
  const issues = inspectKreaPrompt(assembledPrompt);
  const spec = ASPECT_RATIO_SPECS[aspectRatio];

  const handleCopy = async () => {
    if (!assembledPrompt) return;
    await navigator.clipboard.writeText(assembledPrompt);
    setCopied(true);
    onNotify('7슬롯 조합 프롬프트를 복사했습니다.');
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadJson = () => {
    if (!assembledPrompt) return;
    const workflow = buildComfyUIWorkflow({
      prompt: assembledPrompt,
      aspectRatio,
      seed,
      filenamePrefix: 'krea2_series',
    });
    downloadTextFile(
      `krea2-template-${aspectRatio.replace(':', 'x')}-${seed}.json`,
      JSON.stringify(workflow, null, 2),
      'application/json'
    );
    onNotify('7슬롯 ComfyUI 워크플로 JSON을 저장했습니다.');
  };

  const handleGenerateSeriesStep = async () => {
    if (!slots.subject.trim() || !nextStanzaKo.trim()) {
      setSeriesError('피사체 슬롯과 다음 연(새로운 장면) 설명을 모두 입력해 주세요.');
      return;
    }
    setSeriesLoading(true);
    setSeriesError(null);
    setSeriesNote(null);
    try {
      const res = await fetch('/api/series-variation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lockedSubject: slots.subject,
          lockedMedium: slots.medium,
          lockedPalette: slots.palette,
          newSceneKo: nextStanzaKo,
          format: assemblyMode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || '시리즈 장면 생성에 실패했습니다.');
      }
      if (data.slots) {
        onSlotsChange({
          ...data.slots,
          // Guarantee verbatim subject lock
          subject: slots.subject,
          medium: slots.medium || data.slots.medium,
        });
      }
      setSeriesNote(data.noteKo || '피사체와 스타일을 고정한 채 새로운 장면을 적용했습니다.');
      setNextStanzaKo('');
      onNotify('피사체를 유지한 다음 시리즈 장면을 생성했습니다.');
    } catch (err: unknown) {
      setSeriesError(err instanceof Error ? err.message : '요청 중 오류가 발생했습니다.');
    } finally {
      setSeriesLoading(false);
    }
  };

  return (
    <section id="builder" className="border-t border-[#E4E4E7] bg-white py-16">
      <div className="mx-auto max-w-[1200px] px-6">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="mb-1.5 text-xs font-medium text-[#71717A]">
              채워 넣는 템플릿 · 서로 어울리는 세트 (시리즈 일관성)
            </p>
            <h2 className="font-serif text-2xl font-bold text-[#111113] sm:text-3xl">
              7슬롯 템플릿 정밀 편집기
            </h2>
            <p className="mt-2 text-sm text-[#52525B]">
              대괄호 안의 각 요소를 원하는 대로 다듬고 필요 없는 칸은 비워 두세요. 피사체와 시드를
              고정한 채 한 구절씩 바꾸면 Krea 2에서도 일관된 연작(시리즈)을 만들 수 있습니다.
            </p>
          </div>

          <div
            role="group"
            aria-label="템플릿 조합 형식"
            className="inline-flex rounded-xl bg-[#F4F4F5] p-1"
          >
            <button
              type="button"
              onClick={() => setAssemblyMode('list')}
              className={`min-h-[36px] rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                assemblyMode === 'list'
                  ? 'bg-white text-[#111113] shadow-xs'
                  : 'text-[#52525B] hover:text-[#111113]'
              }`}
            >
              문구 나열 (쉼표)
            </button>
            <button
              type="button"
              onClick={() => setAssemblyMode('paragraph')}
              className={`min-h-[36px] rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                assemblyMode === 'paragraph'
                  ? 'bg-white text-[#111113] shadow-xs'
                  : 'text-[#52525B] hover:text-[#111113]'
              }`}
            >
              자연스러운 단락
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* 7-Slot Inputs */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
            {SLOT_FIELDS.map((field, index) => (
              <div
                key={field.key}
                className={index === SLOT_FIELDS.length - 1 ? 'sm:col-span-2' : ''}
              >
                <div className="mb-1 flex items-baseline justify-between gap-2">
                  <label htmlFor={`slot-${field.key}`} className="text-xs font-semibold text-[#111113]">
                    {field.labelKo}
                  </label>
                  <span className="font-mono text-[11px] text-[#71717A]">{field.bracket}</span>
                </div>
                <input
                  id={`slot-${field.key}`}
                  type="text"
                  value={slots[field.key]}
                  onChange={(e) => onSlotsChange({ ...slots, [field.key]: e.target.value })}
                  placeholder={field.placeholder}
                  className="min-h-[42px] w-full rounded-lg border border-[#E4E4E7] bg-[#FCFCFB] px-3.5 py-2 font-mono text-xs text-[#111113] placeholder:text-[#A1A1AA] focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-[#71717A]">{field.hintKo}</p>
              </div>
            ))}
          </div>

          {/* Live Assembled Output + Series Consistency Generator */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#E4E4E7] bg-[#F8F8F7] p-6 lg:col-span-5">
            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#111113]">실시간 조합 결과</span>
                <select
                  aria-label="템플릿 비율 선택"
                  value={aspectRatio}
                  onChange={(e) => onAspectRatioChange(e.target.value as AspectRatioKey)}
                  className="rounded-md border border-[#E4E4E7] bg-white px-2.5 py-1 font-mono text-[11px] text-[#111113] tabular-nums"
                >
                  {Object.values(ASPECT_RATIO_SPECS).map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.key} ({s.width}×{s.height})
                    </option>
                  ))}
                </select>
              </div>

              <div className="min-h-[148px] rounded-xl border border-[#E4E4E7] bg-white p-4 font-mono text-xs leading-[1.75] text-[#111113]">
                {assembledPrompt || (
                  <span className="text-[#A1A1AA]">
                    왼쪽 슬롯을 입력하거나 표현 사전에서 구절을 클릭하면 이곳에 즉시 조합됩니다.
                  </span>
                )}
              </div>

              <div className="mt-2.5">
                {issues.length === 0 ? (
                  <p className="flex items-center gap-1.5 text-xs text-emerald-800">
                    <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Krea 2 규칙 점검 이상 없음 · 2K {spec.width}×{spec.height}</span>
                  </p>
                ) : (
                  <p className="flex items-start gap-1.5 text-xs text-amber-900">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{issues[0].title}: {issues[0].detail}</span>
                  </p>
                )}
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  disabled={!assembledPrompt}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#111113] px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap transition-colors hover:bg-[#27272A] disabled:opacity-40 cursor-pointer"
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copied ? '복사됨' : '프롬프트 복사'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadJson}
                  disabled={!assembledPrompt}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-white px-3.5 py-2 text-xs font-semibold text-[#111113] whitespace-nowrap hover:bg-[#F4F4F5] disabled:opacity-40 cursor-pointer"
                >
                  <FileJson className="h-3.5 w-3.5 text-[#1D4ED8]" />
                  <span>ComfyUI JSON</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSaveBuiltPrompt(assembledPrompt, slots, aspectRatio)}
                  disabled={!assembledPrompt}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-white px-3.5 py-2 text-xs font-medium text-[#111113] whitespace-nowrap hover:bg-[#F4F4F5] disabled:opacity-40 cursor-pointer"
                >
                  <span>보관함 저장</span>
                </button>
              </div>
            </div>

            {/* Series Consistency Panel */}
            <div className="mt-6 border-t border-[#E4E4E7] pt-5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#111113]">
                <Layers className="h-3.5 w-3.5 text-[#1D4ED8]" aria-hidden="true" />
                <span>시리즈 일관성 · 같은 피사체로 다음 장면 만들기</span>
              </div>
              <p className="mt-1 text-xs text-[#71717A]">
                피사체 묘사와 매체는 한 글자도 바꾸지 않고, 배경·동작·조명만 다음 연으로 바꿉니다 (Seed {seed} 유지).
              </p>

              <div className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={nextStanzaKo}
                  onChange={(e) => setNextStanzaKo(e.target.value)}
                  placeholder="예: 이제 비가 내리기 시작하고, 노인이 창 안쪽으로 들어가는 장면"
                  className="min-h-[40px] flex-1 rounded-lg border border-[#E4E4E7] bg-white px-3 py-2 text-xs text-[#111113] placeholder:text-[#A1A1AA] focus:border-[#1D4ED8] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleGenerateSeriesStep}
                  disabled={seriesLoading}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap hover:bg-[#1E40AF] disabled:bg-[#93C5FD] cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${seriesLoading ? 'animate-spin' : ''}`} />
                  <span>{seriesLoading ? '변환 중' : '다음 장면'}</span>
                </button>
              </div>

              {seriesError && <p className="mt-2 text-xs text-red-700">{seriesError}</p>}
              {seriesNote && <p className="mt-2 text-xs text-[#1D4ED8]">{seriesNote}</p>}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
