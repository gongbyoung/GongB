import { useState } from 'react';
import { ArrowUpRight, Plus } from 'lucide-react';
import { FEATURED_STYLE_PLATES, KREA_LEXICON } from '../data/kreaReference';
import { AspectRatioKey, KreaSlots } from '../types/krea';

interface StyleLexiconProps {
  onApplyStylePlate: (styleKey: string, slots: KreaSlots, ratio: AspectRatioKey) => void;
  onApplyLexiconPhrase: (slotKey: keyof KreaSlots, phrase: string) => void;
}

export function StyleLexicon({
  onApplyStylePlate,
  onApplyLexiconPhrase,
}: StyleLexiconProps) {
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  return (
    <section id="lexicon" className="border-t border-[#E4E4E7] bg-[#F8F8F7] py-16">
      <div className="mx-auto max-w-[1200px] px-6">
        {/* Visual Style Reference Gallery */}
        <div className="mb-8 max-w-2xl">
          <p className="mb-1.5 text-xs font-medium text-[#71717A]">
            대표 단일 매체 4선 · 클릭하여 스타일 적용
          </p>
          <h2 className="font-serif text-2xl font-bold text-[#111113] sm:text-3xl">
            Krea 2 대표 화풍 및 공식 표현 사전
          </h2>
          <p className="mt-2 text-sm text-[#52525B]">
            Krea 2는 여러 스타일을 섞기보다 하나의 화풍을 선명하게 지정할 때 가장 완성도가 높습니다.
            마음에 드는 화풍 카드나 아래 표현을 클릭하면 작성기와 7슬롯 편집기에 바로 반영됩니다.
          </p>
        </div>

        {/* 4 Visual Style Reference Plates */}
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURED_STYLE_PLATES.map((plate) => (
            <article
              key={plate.key}
              className="flex flex-col overflow-hidden rounded-2xl border border-[#E4E4E7] bg-white transition-colors hover:border-[#A1A1AA]"
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-[#ECECEA]">
                {!failedImages[plate.key] ? (
                  <img
                    src={plate.imageUrl}
                    alt={`${plate.nameKo} Krea 2 스타일 예시`}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setFailedImages((prev) => ({ ...prev, [plate.key]: true }))
                    }
                    className="h-full w-full object-cover transition-transform duration-300 hover:scale-[1.03]"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center p-4 text-center font-serif text-sm text-[#52525B]">
                    {plate.nameKo}
                  </div>
                )}
              </div>

              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#71717A]">
                    <span>{plate.bestForKo.split(' · ')[0]}</span>
                    <span className="font-mono tabular-nums">{plate.recommendedRatio}</span>
                  </div>
                  <h3 className="mt-1 font-serif text-[16px] font-bold text-[#111113]">
                    {plate.nameKo}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#52525B]">
                    {plate.summaryKo}
                  </p>
                </div>

                <div className="mt-4 border-t border-[#E4E4E7] pt-3">
                  <button
                    type="button"
                    onClick={() =>
                      onApplyStylePlate(plate.key, plate.slots, plate.recommendedRatio)
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer whitespace-nowrap"
                  >
                    <span>이 화풍으로 적용</span>
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>

        {/* 3-Column Official Krea 2 Lexicon */}
        <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {KREA_LEXICON.map((group) => (
            <div
              key={group.groupTitleKo}
              className="rounded-2xl border border-[#E4E4E7] bg-white p-5"
            >
              <div className="mb-4 border-b border-[#E4E4E7] pb-3">
                <h3 className="font-serif text-lg font-bold text-[#111113]">
                  {group.groupTitleKo}
                </h3>
                <p className="mt-0.5 text-xs text-[#71717A]">{group.ruleHintKo}</p>
              </div>

              <div className="divide-y divide-[#F4F4F5]">
                {group.items.map((item) => (
                  <button
                    key={item.phrase}
                    type="button"
                    onClick={() => onApplyLexiconPhrase(item.slotTarget, item.phrase)}
                    className="group flex w-full items-start justify-between gap-3 py-3 text-left transition-colors hover:bg-[#F8F8F7] px-2 -mx-2 rounded-lg cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="font-mono text-xs font-medium text-[#111113] group-hover:text-[#1D4ED8]">
                        {item.phrase}
                      </div>
                      <div className="mt-0.5 text-xs text-[#52525B]">{item.effectKo}</div>
                    </div>
                    <Plus
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#A1A1AA] group-hover:text-[#1D4ED8]"
                      aria-hidden="true"
                    />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
