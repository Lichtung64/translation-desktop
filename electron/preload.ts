import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  translate: (params: unknown) => ipcRenderer.invoke('translate', params),
  
  onTranslateChunk: (callback: (content: string) => void) => {
    const handler = (_event: unknown, content: string) => callback(content);
    ipcRenderer.on('translate:chunk', handler);
    return () => ipcRenderer.removeListener('translate:chunk', handler);
  },
  
  onTranslateDone: (callback: () => void) => {
    const handler = () => callback();
    ipcRenderer.on('translate:done', handler);
    return () => ipcRenderer.removeListener('translate:done', handler);
  },
  
  validateApi: (params: unknown) => ipcRenderer.invoke('validate-api', params),
});

export interface ElectronAPI {
  translate: (params: TranslateParams) => Promise<{ success: boolean; error?: string }>;
  onTranslateChunk: (callback: (content: string) => void) => () => void;
  onTranslateDone: (callback: () => void) => () => void;
  validateApi: (params: { apiKey: string; model: string; apiEndpoint: string }) => Promise<{ valid: boolean; error?: string }>;
}

interface TranslateParams {
  text: string;
  systemPrompt: string;
  sourceLang: string;
  targetLang: string;
  context?: { original: string; translation: string }[];
  apiKey: string;
  model: string;
  apiEndpoint: string;
  temperature: number;
  maxTokens: number;
  topP: number;
  frequencyPenalty: number;
  presencePenalty: number;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}
