import { useEffect, useState } from 'react';
import { Header } from './components/Header';
import { RulesAndExamples } from './components/RulesAndExamples';
import { SavedLibrary } from './components/SavedLibrary';
import { StudioComposer } from './components/StudioComposer';
import { StyleLexicon } from './components/StyleLexicon';
import { TemplateBuilder } from './components/TemplateBuilder';
import { ALL_STYLE_OPTIONS, LITERARY_SAMPLES, STARTER_EXAMPLES } from './data/kreaReference';
import {
  AspectRatioKey,
  GeneratePromptsResponse,
  KreaSlots,
  PromptFormat,
  SavedPromptItem,
  StyleProposal,
} from './types/krea';
import { downloadTextFile, randomSeed } from './utils/promptTools';
import { generateStandaloneGitHubHtml } from './utils/standaloneHtmlExporter';

const STORAGE_KEY = 'krea2_prompt_studio_saved_v1';

export default function App() {
  const [sourceText, setSourceText] = useState<string>(LITERARY_SAMPLES[0].text);
  const [format, setFormat] = useState<PromptFormat>('paragraph');
  const [preferredStyle, setPreferredStyle] = useState<string>('auto');
  const [aspectRatio, setAspectRatio] = useState<AspectRatioKey | 'auto'>('auto');
  const [quotedText, setQuotedText] = useState<string>('');
  const [lockedSubject, setLockedSubject] = useState<string>('');
  const [seed, setSeed] = useState<number>(() => randomSeed());

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<GeneratePromptsResponse | null>(null);
  const [activeProposalIndex, setActiveProposalIndex] = useState<number>(0);

  // 7-Slot Builder state initialized with the guide's Jazz Trumpeter example
  const [builderSlots, setBuilderSlots] = useState<KreaSlots>(STARTER_EXAMPLES[4].slots);
  const [builderRatio, setBuilderRatio] = useState<AspectRatioKey>('2:3');

  // Saved prompts library
  const [savedItems, setSavedItems] = useState<SavedPromptItem[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage read errors
    }
    return [];
  });

  // Clean unobtrusive toast notification
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedItems));
    } catch {
      // Ignore storage write errors
    }
  }, [savedItems]);

  const notify = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  const handleGenerate = async () => {
    if (sourceText.trim().length < 2) return;
    setLoading(true);
    setError(null);

    const styleOpt = ALL_STYLE_OPTIONS.find((s) => s.key === preferredStyle);
    const preferredMediumPhrase =
      preferredStyle !== 'auto' && styleOpt?.mediumPhrase ? styleOpt.mediumPhrase : 'auto';

    try {
      const res = await fetch('/api/generate-prompts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: sourceText,
          format,
          preferredStyle: preferredMediumPhrase,
          aspectRatio,
          quotedText,
          lockedSubject,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || '프롬프트 생성 중 오류가 발생했습니다.');
      }

      setResult(data as GeneratePromptsResponse);
      setActiveProposalIndex(0);

      if (data.proposals?.[0]?.slots) {
        setBuilderSlots(data.proposals[0].slots);
        if (data.proposals[0].recommendedRatio) {
          setBuilderRatio(data.proposals[0].recommendedRatio);
        }
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : '서버 연결에 실패했습니다. 잠시 후 다시 시도해 주세요.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleLoadProposalToBuilder = (proposal: StyleProposal, ratio: AspectRatioKey) => {
    setBuilderSlots(proposal.slots);
    setBuilderRatio(ratio);
    const el = document.getElementById('builder');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
    notify(`"${proposal.styleNameKo}" 구성을 7슬롯 편집기에 불러왔습니다.`);
  };

  const handleSaveProposal = (proposal: StyleProposal, ratio: AspectRatioKey) => {
    const now = new Date();
    const formattedDate = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`;
    const nextItem: SavedPromptItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: formattedDate,
      sourceText: sourceText.trim(),
      styleNameKo: proposal.styleNameKo,
      mediumPhrase: proposal.mediumPhrase,
      format,
      aspectRatio: ratio,
      seed,
      prompt: proposal.prompt,
      slots: proposal.slots,
    };
    setSavedItems((prev) => [nextItem, ...prev.slice(0, 29)]);
    notify('보관함에 저장했습니다. GitHub용 HTML 내보내기 시 함께 포함됩니다.');
  };

  const handleSaveBuiltPrompt = (prompt: string, slots: KreaSlots, ratio: AspectRatioKey) => {
    const now = new Date();
    const formattedDate = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`;
    const nextItem: SavedPromptItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: formattedDate,
      sourceText: '',
      styleNameKo: slots.medium ? slots.medium.slice(0, 32) : '7슬롯 조합 프롬프트',
      mediumPhrase: slots.medium,
      format: 'list',
      aspectRatio: ratio,
      seed,
      prompt,
      slots,
    };
    setSavedItems((prev) => [nextItem, ...prev.slice(0, 29)]);
    notify('7슬롯 프롬프트를 보관함에 저장했습니다.');
  };

  const handleApplyStylePlate = (styleKey: string, slots: KreaSlots, ratio: AspectRatioKey) => {
    setPreferredStyle(styleKey);
    setBuilderSlots((prev) => ({
      ...prev,
      medium: slots.medium,
      light: slots.light,
      palette: slots.palette,
      framing: slots.framing,
    }));
    setBuilderRatio(ratio);
    const el = document.getElementById('studio');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
    notify('선택한 단일 화풍을 작성기와 7슬롯 편집기에 적용했습니다.');
  };

  const handleApplyLexiconPhrase = (slotKey: keyof KreaSlots, phrase: string) => {
    setBuilderSlots((prev) => ({ ...prev, [slotKey]: phrase }));
    const el = document.getElementById('builder');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
    notify(`"${phrase}" 표현을 7슬롯 편집기에 반영했습니다.`);
  };

  const handleLoadStarter = (slots: KreaSlots, ratio: AspectRatioKey, titleKo: string) => {
    setBuilderSlots(slots);
    setBuilderRatio(ratio);
    const el = document.getElementById('builder');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
    notify(`"${titleKo}" 예시를 7슬롯 편집기에 불러왔습니다.`);
  };

  const handleExportGitHubHtml = () => {
    const htmlContent = generateStandaloneGitHubHtml(savedItems);
    downloadTextFile('index.html', htmlContent, 'text/html;charset=utf-8');
    notify('GitHub Pages에 바로 올릴 수 있는 단일 index.html 파일을 저장했습니다.');
  };

  return (
    <div className="min-h-screen bg-[#F8F8F7] text-[#111113]">
      <Header onExportHtml={handleExportGitHubHtml} />

      <main>
        <StudioComposer
          sourceText={sourceText}
          onSourceTextChange={setSourceText}
          format={format}
          onFormatChange={setFormat}
          preferredStyle={preferredStyle}
          onPreferredStyleChange={setPreferredStyle}
          aspectRatio={aspectRatio}
          onAspectRatioChange={setAspectRatio}
          quotedText={quotedText}
          onQuotedTextChange={setQuotedText}
          lockedSubject={lockedSubject}
          onLockedSubjectChange={setLockedSubject}
          seed={seed}
          onSeedChange={setSeed}
          loading={loading}
          error={error}
          result={result}
          activeProposalIndex={activeProposalIndex}
          onActiveProposalIndexChange={setActiveProposalIndex}
          onGenerate={handleGenerate}
          onLoadToBuilder={handleLoadProposalToBuilder}
          onSaveProposal={handleSaveProposal}
          onNotify={notify}
        />

        <TemplateBuilder
          slots={builderSlots}
          onSlotsChange={setBuilderSlots}
          aspectRatio={builderRatio}
          onAspectRatioChange={setBuilderRatio}
          seed={seed}
          onNotify={notify}
          onSaveBuiltPrompt={handleSaveBuiltPrompt}
        />

        <StyleLexicon
          onApplyStylePlate={handleApplyStylePlate}
          onApplyLexiconPhrase={handleApplyLexiconPhrase}
        />

        <RulesAndExamples onLoadStarter={handleLoadStarter} onNotify={notify} />

        <SavedLibrary
          items={savedItems}
          onDelete={(id) => {
            setSavedItems((prev) => prev.filter((it) => it.id !== id));
            notify('보관함 항목을 삭제했습니다.');
          }}
          onLoadItem={(item) => {
            setBuilderSlots(item.slots);
            setBuilderRatio(item.aspectRatio);
            setSeed(item.seed);
            const el = document.getElementById('builder');
            if (el) el.scrollIntoView({ behavior: 'smooth' });
            notify('보관함 항목을 7슬롯 편집기에 불러왔습니다.');
          }}
          onExportHtml={handleExportGitHubHtml}
          onNotify={notify}
        />
      </main>

      <footer className="border-t border-[#E4E4E7] bg-white py-8">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-6 text-xs text-[#71717A]">
          <p>
            Krea 2 Prompt Studio · ComfyUI 2K 워크플로 및 단일 매체 규칙 기반 프롬프트 작성기
          </p>
          <button
            type="button"
            onClick={handleExportGitHubHtml}
            className="font-medium text-[#111113] hover:text-[#1D4ED8] hover:underline cursor-pointer"
          >
            GitHub Pages용 index.html 다운로드
          </button>
        </div>
      </footer>

      {/* Quiet Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-6 bottom-6 z-50 rounded-xl bg-[#111113] px-4 py-2.5 text-xs font-medium text-white shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
