export type PromptFormat = 'paragraph' | 'list' | 'short';

export type AspectRatioKey = '16:9' | '3:2' | '4:3' | '1:1' | '2:3';

export interface KreaSlots {
  subject: string;
  action: string;
  setting: string;
  medium: string;
  light: string;
  palette: string;
  framing: string;
}

export interface StyleProposal {
  id: string;
  styleNameKo: string;
  styleKey: string;
  mediumPhrase: string;
  rationaleKo: string;
  recommendedRatio: AspectRatioKey;
  prompt: string;
  whyItWorksKo: string;
  slots: KreaSlots;
}

export interface PoemAnalysis {
  mood: string;
  coreImagery: string[];
  suggestedAspectRatio: AspectRatioKey;
  readingNote: string;
}

export interface GeneratePromptsResponse {
  poemAnalysis: PoemAnalysis;
  proposals: StyleProposal[];
}

export interface SavedPromptItem {
  id: string;
  createdAt: string;
  sourceText: string;
  styleNameKo: string;
  mediumPhrase: string;
  format: PromptFormat;
  aspectRatio: AspectRatioKey;
  seed: number;
  prompt: string;
  slots: KreaSlots;
}

export interface PromptValidationIssue {
  ruleId: string;
  severity: 'warn' | 'info';
  title: string;
  detail: string;
}
