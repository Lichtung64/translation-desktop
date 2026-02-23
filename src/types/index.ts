export interface Segment {
  id: string;
  original: string;
  translation: string;
  status: SegmentStatus;
  error?: string;
  retryCount?: number;
}

export type SegmentStatus = 'pending' | 'translating' | 'completed' | 'failed' | 'skipped' | 'paused' | 'cancelled';

export interface Task {
  id: string;
  name: string;
  sourceLang: Language;
  targetLang: Language;
  segments: Segment[];
  status: TaskStatus;
  createdAt: number;
  updatedAt: number;
  currentSegmentIndex: number;
  systemPrompt: string;
}

export type TaskStatus = 'pending' | 'translating' | 'paused' | 'completed' | 'cancelled';

export interface Config {
  apiKey: string;
  model: string;
  contextWindow: number;
  systemPrompt: string;
  sourceLang: Language;
  targetLang: Language;
  apiEndpoint: string;
  segmentCharLimit: number;
  temperature: number;
  maxTokens: number;
  topP: number;
  frequencyPenalty: number;
  presencePenalty: number;
}

export type Language = 'en' | 'zh' | 'ja' | 'ko' | 'fr' | 'de' | 'es' | 'ru' | 'auto';

export interface TranslationState {
  taskId: string | null;
  isTranslating: boolean;
  isPaused: boolean;
  currentSegmentIndex: number;
  totalSegments: number;
  completedSegments: number;
  failedSegments: number;
  retrySegments: string[];
}

export interface TranslateRequest {
  text: string;
  systemPrompt: string;
  sourceLang: Language;
  targetLang: Language;
  context?: ContextItem[];
}

export interface TranslateResponse {
  translation: string;
  done: boolean;
}

export interface ContextItem {
  original: string;
  translation: string;
}

export const MAX_TOKEN_PER_SEGMENT = 2000;
export const DEFAULT_CONTEXT_WINDOW = 3;
export const DEFAULT_SYSTEM_PROMPT = `You are a professional translator. Translate the following text accurately and naturally. 
- Preserve the original formatting and structure
- Keep code blocks, formulas, and technical terms unchanged
- Maintain consistency with previous translations if context is provided`;

export const SUPPORTED_LANGUAGES: { value: Language; label: string }[] = [
  { value: 'en', label: 'English' },
  { value: 'zh', label: '简体中文' },
  { value: 'ja', label: '日本語' },
  { value: 'ko', label: '한국어' },
  { value: 'fr', label: 'Français' },
  { value: 'de', label: 'Deutsch' },
  { value: 'es', label: 'Español' },
  { value: 'ru', label: 'Русский' },
  { value: 'auto', label: 'Auto Detect' },
];

export const DEFAULT_MODELS = [
  'gpt-4o',
  'gpt-4o-mini',
  'gpt-4-turbo',
  'gpt-3.5-turbo',
  'o1',
  'o1-mini',
  'o3-mini',
];

export const DB_NAME = 'llm-translation-tool';
export const DB_VERSION = 1;
export const TASKS_STORE = 'tasks';
export const CONFIG_STORE = 'config';
