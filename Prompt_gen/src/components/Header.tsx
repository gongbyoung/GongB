import { Download } from 'lucide-react';

interface HeaderProps {
  onExportHtml: () => void;
}

export function Header({ onExportHtml }: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#E4E4E7] bg-[#F8F8F7]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-8 px-6 py-3.5">
        {/* Zone 1: Single-element brand wordmark */}
        <a
          href="#studio"
          className="font-serif text-lg font-bold tracking-tight text-[#111113] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1D4ED8]"
        >
          Krea 2 Studio
        </a>

        {/* Zone 2: 4 concise single-line text nav links */}
        <nav
          aria-label="주요 섹션"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#52525B]"
        >
          <a
            href="#studio"
            className="whitespace-nowrap shrink-0 transition-colors hover:text-[#111113] hover:underline hover:underline-offset-4"
          >
            작성기
          </a>
          <a
            href="#builder"
            className="whitespace-nowrap shrink-0 transition-colors hover:text-[#111113] hover:underline hover:underline-offset-4"
          >
            7슬롯 편집
          </a>
          <a
            href="#lexicon"
            className="whitespace-nowrap shrink-0 transition-colors hover:text-[#111113] hover:underline hover:underline-offset-4"
          >
            표현 사전
          </a>
          <a
            href="#guide"
            className="whitespace-nowrap shrink-0 transition-colors hover:text-[#111113] hover:underline hover:underline-offset-4"
          >
            규칙 가이드
          </a>
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onExportHtml}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors duration-150 hover:bg-[#1E40AF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>GitHub용 HTML 저장</span>
          </button>
        </div>
      </div>
    </header>
  );
}
