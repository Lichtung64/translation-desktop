import { Config, DEFAULT_CONTEXT_WINDOW, DEFAULT_SYSTEM_PROMPT, DEFAULT_MODELS } from '@/types';
import { getConfig as getDBConfig, saveConfig as saveDBConfig } from './db';

const CONFIG_KEY = 'llm-translation-config';

export function getDefaultConfig(): Config {
  return {
    apiKey: '',
    model: DEFAULT_MODELS[0],
    contextWindow: DEFAULT_CONTEXT_WINDOW,
    systemPrompt: DEFAULT_SYSTEM_PROMPT,
    sourceLang: 'en',
    targetLang: 'zh',
    apiEndpoint: 'https://api.openai.com/v1/chat/completions',
    segmentCharLimit: 4000,
    temperature: 0.3,
    maxTokens: 4096,
    topP: 1,
    frequencyPenalty: 0,
    presencePenalty: 0,
  };
}

export function loadConfig(): Config {
  if (typeof window === 'undefined') {
    return getDefaultConfig();
  }

  try {
    const stored = localStorage.getItem(CONFIG_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      return { ...getDefaultConfig(), ...parsed };
    }
  } catch {
    // Ignore parse errors
  }

  return getDefaultConfig();
}

export function saveConfig(config: Config): void {
  if (typeof window === 'undefined') return;

  try {
    localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage errors
  }
}

export async function loadConfigFromDB(): Promise<Config> {
  try {
    const dbConfig = await getDBConfig();
    if (dbConfig) {
      return { ...getDefaultConfig(), ...dbConfig };
    }
  } catch {
    // Ignore DB errors
  }

  return loadConfig();
}

export async function saveConfigToDB(config: Config): Promise<void> {
  try {
    await saveDBConfig(config);
    saveConfig(config);
  } catch {
    saveConfig(config);
  }
}
