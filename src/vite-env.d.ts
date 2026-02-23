/// <reference types="vite/client" />

interface ElectronAPI {
  translate: (params: unknown) => Promise<{ success: boolean; error?: string }>;
  onTranslateChunk: (callback: (content: string) => void) => () => void;
  onTranslateDone: (callback: () => void) => () => void;
  validateApi: (params: { apiKey: string; model: string; apiEndpoint: string }) => Promise<{ valid: boolean; error?: string }>;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}

export {};
