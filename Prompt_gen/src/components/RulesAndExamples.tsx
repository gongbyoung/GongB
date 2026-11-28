import { useState } from 'react';
import { Check, Copy, SlidersHorizontal } from 'lucide-react';
import { COMMON_MISTAKES, CORE_RULES, STARTER_EXAMPLES } from '../data/kreaReference';
import { AspectRatioKey, KreaSlots } from '../types/krea';

interface RulesAndExamplesProps {
  onLoadStarter: (slots: KreaSlots, ratio: AspectRatioKey, titleKo: string) => void;
  onNotify: (msg: string) => void;
}

export function RulesAndExamples({ onLoadStarter, onNotify }: RulesAndExamplesProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = async (id: string, prompt: string) => {
    await navigator.clipboard.writeText(prompt);
    setCopiedId(id);
    onNotify('시작용 프롬프트를 복사했습니다.');
    setTimeout(() => setCopiedId(null), 1800);
  };

  return (
    <section id="guide" className="border-t border-[#E4E4E7] bg-white py-16">
      <div className="mx-auto max-w-[1200px] px-6">
        <div className="mb-10 max-w-2xl">
          <p className="mb-1.5 text-xs font-medium text-[#71717A]">
            Krea 2 레퍼런스 요약 · 시작용 프롬프트 5선
          </p>
          <h2 className="font-serif text-2xl font-bold text-[#111113] sm:text-3xl">
            핵심 규칙과 바로 쓰는 예시
          </h2>
          <p className="mt-2 text-sm text-[#52525B]">
            ComfyUI에서 Krea 2 Turbo를 돌릴 때는 기본 저스텝과 가이던스 오프를 유지하고,
            네거티브 프롬프트 칸을 비운 채 긍정 묘사만으로 완성도를 높이세요.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          {/* Left: 5 Core Rules + Common Mistakes */}
          <div className="lg:col-span-5">
            <h3 className="mb-4 font-serif text-lg font-bold text-[#111113]">
              가장 중요한 5가지 규칙
            </h3>
            <ol className="divide-y divide-[#E4E4E7] border-t border-b border-[#E4E4E7]">
              {CORE_RULES.map((rule) => (
                <li key={rule.num} className="py-4">
                  <div className="flex items-baseline gap-3">
                    <span className="font-mono text-xs font-semibold text-[#1D4ED8] tabular-nums">
                      {rule.num}.
                    </span>
                    <div>
                      <h4 className="text-sm font-semibold text-[#111113]">{rule.title}</h4>
                      <p className="mt-1 text-xs leading-relaxed text-[#52525B]">{rule.body}</p>
                    </div>
                  </div>
                </li>
              ))}
            </ol>

            <h3 className="mt-8 mb-4 font-serif text-lg font-bold text-[#111113]">
              흔한 실수 바로잡기
            </h3>
            <div className="divide-y divide-[#E4E4E7] border-t border-b border-[#E4E4E7]">
              {COMMON_MISTAKES.map((item, idx) => (
                <div key={idx} className="py-3.5 text-xs leading-relaxed">
                  <p className="text-[#71717A]">
                    <span className="mr-1.5 font-semibold text-red-700">피할 것</span>
                    {item.avoid}
                  </p>
                  <p className="mt-1.5 text-[#111113]">
                    <span className="mr-1.5 font-semibold text-emerald-800">권장</span>
                    {item.instead}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Right: 5 Starter Copy-Ready Examples */}
          <div className="lg:col-span-7">
            <h3 className="mb-4 font-serif text-lg font-bold text-[#111113]">
              바로 복사해 쓰는 시작용 프롬프트
            </h3>
            <div className="divide-y divide-[#E4E4E7] rounded-2xl border border-[#E4E4E7] bg-[#F8F8F7] px-5">
              {STARTER_EXAMPLES.map((ex) => (
                <article key={ex.id} className="py-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#71717A]">
                      <span className="font-semibold text-[#111113]">{ex.titleKo}</span>
                      <span aria-hidden="true">·</span>
                      <span>{ex.categoryKo}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{ex.ratio}</span>
                    </div>

                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => handleCopy(ex.id, ex.prompt)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#111113] hover:text-[#1D4ED8] whitespace-nowrap cursor-pointer"
                      >
                        {copiedId === ex.id ? (
                          <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>{copiedId === ex.id ? '복사됨' : '복사'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onLoadStarter(ex.slots, ex.ratio, ex.titleKo)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline whitespace-nowrap cursor-pointer"
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>7슬롯으로 불러오기</span>
                      </button>
                    </div>
                  </div>

                  <p className="mt-2.5 rounded-lg border border-[#E4E4E7] bg-white p-3 font-mono text-xs leading-relaxed text-[#27272A]">
                    {ex.prompt}
                  </p>
                  <p className="mt-2 text-xs text-[#52525B]">{ex.whyItWorksKo}</p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
