import { Check, Copy, Download, FileJson, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { SavedPromptItem } from '../types/krea';
import { buildComfyUIWorkflow, downloadTextFile } from '../utils/promptTools';

interface SavedLibraryProps {
  items: SavedPromptItem[];
  onDelete: (id: string) => void;
  onLoadItem: (item: SavedPromptItem) => void;
  onExportHtml: () => void;
  onNotify: (msg: string) => void;
}

export function SavedLibrary({
  items,
  onDelete,
  onLoadItem,
  onExportHtml,
  onNotify,
}: SavedLibraryProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = async (item: SavedPromptItem) => {
    await navigator.clipboard.writeText(item.prompt);
    setCopiedId(item.id);
    onNotify('보관함 프롬프트를 복사했습니다.');
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleJson = (item: SavedPromptItem) => {
    const workflow = buildComfyUIWorkflow({
      prompt: item.prompt,
      aspectRatio: item.aspectRatio,
      seed: item.seed,
    });
    downloadTextFile(
      `krea2-${item.aspectRatio.replace(':', 'x')}-${item.seed}.json`,
      JSON.stringify(workflow, null, 2),
      'application/json'
    );
    onNotify('ComfyUI JSON을 저장했습니다.');
  };

  return (
    <section className="border-t border-[#E4E4E7] bg-[#F8F8F7] py-14">
      <div className="mx-auto max-w-[1200px] px-6">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-1 text-xs font-medium text-[#71717A]">
              로컬 보관함 · GitHub Pages 단일 HTML 내보내기 포함
            </p>
            <h2 className="font-serif text-2xl font-bold text-[#111113]">
              내 프롬프트 보관함 ({items.length})
            </h2>
          </div>

          <button
            type="button"
            onClick={onExportHtml}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#E4E4E7] bg-white px-4 py-2 text-xs font-semibold text-[#111113] whitespace-nowrap transition-colors hover:bg-[#F4F4F5] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-[#1D4ED8]" aria-hidden="true" />
            <span>보관함 포함 index.html 다운로드</span>
          </button>
        </div>

        {items.length === 0 ? (
          <div className="rounded-2xl border border-[#E4E4E7] bg-white p-8 text-center">
            <p className="text-sm font-medium text-[#111113]">아직 저장된 프롬프트가 없습니다</p>
            <p className="mt-1.5 text-xs text-[#71717A]">
              위 작성기에서 생성한 프롬프트를 보관함에 저장해 두면, GitHub용 단일 HTML 파일을
              다운로드할 때 함께 담겨 언제든 오프라인이나 GitHub Pages에서 꺼내 쓸 수 있습니다.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#E4E4E7] rounded-2xl border border-[#E4E4E7] bg-white px-6">
            {items.map((item) => (
              <div key={item.id} className="py-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#71717A]">
                    <span className="font-semibold text-[#111113]">{item.styleNameKo}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{item.aspectRatio}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">Seed {item.seed}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.createdAt}</span>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleCopy(item)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#111113] hover:text-[#1D4ED8] whitespace-nowrap cursor-pointer"
                    >
                      {copiedId === item.id ? (
                        <Check className="h-3.5 w-3.5 text-emerald-700" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>{copiedId === item.id ? '복사됨' : '복사'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleJson(item)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline whitespace-nowrap cursor-pointer"
                    >
                      <FileJson className="h-3.5 w-3.5" />
                      <span>JSON</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onLoadItem(item)}
                      className="text-xs font-medium text-[#52525B] hover:text-[#111113] whitespace-nowrap cursor-pointer"
                    >
                      편집기로 불러오기
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(item.id)}
                      aria-label="보관함 항목 삭제"
                      className="text-[#A1A1AA] hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {item.sourceText && (
                  <p className="mt-2 font-serif text-xs text-[#52525B] line-clamp-2">
                    원문: {item.sourceText}
                  </p>
                )}
                <p className="mt-2 font-mono text-xs leading-relaxed text-[#27272A]">
                  {item.prompt}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
