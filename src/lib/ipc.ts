import { ContextItem } from '@/types';

export interface TranslateParams {
  text: string;
  systemPrompt: string;
  sourceLang: string;
  targetLang: string;
  context?: ContextItem[];
  apiKey: string;
  model: string;
  apiEndpoint: string;
  temperature: number;
  maxTokens: number;
  topP: number;
  frequencyPenalty: number;
  presencePenalty: number;
}

export async function translateStream(
  params: TranslateParams,
  onChunk: (content: string) => void,
  onDone: () => void,
  onError: (error: string) => void
): Promise<() => void> {
  const unsubscribeChunk = window.electronAPI.onTranslateChunk(onChunk);
  const unsubscribeDone = window.electronAPI.onTranslateDone(() => {
    unsubscribeChunk();
    unsubscribeDone();
    onDone();
  });

  try {
    const result = await window.electronAPI.translate(params);
    
    if (!result.success) {
      unsubscribeChunk();
      unsubscribeDone();
      onError(result.error || 'Translation failed');
    }
  } catch (error) {
    unsubscribeChunk();
    unsubscribeDone();
    onError((error as Error).message);
  }

  return () => {
    unsubscribeChunk();
    unsubscribeDone();
  };
}

export async function validateApi(
  apiKey: string,
  model: string,
  apiEndpoint: string
): Promise<{ valid: boolean; error?: string }> {
  return window.electronAPI.validateApi({ apiKey, model, apiEndpoint });
}
