import { app, BrowserWindow, ipcMain } from 'electron';
import { join } from 'path';

let mainWindow: BrowserWindow | null = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    webPreferences: {
      preload: join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    title: 'Translation Desktop',
    show: false,
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  if (process.env.NODE_ENV === 'development' || !app.isPackaged) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(join(__dirname, '../dist/index.html'));
  }
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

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

function buildMessages(
  text: string,
  systemPrompt: string,
  sourceLang: string,
  targetLang: string,
  context?: { original: string; translation: string }[]
): { role: string; content: string }[] {
  const messages: { role: string; content: string }[] = [];

  let fullSystemPrompt = systemPrompt;
  
  if (sourceLang !== 'auto') {
    fullSystemPrompt += `\n\nSource language: ${sourceLang.toUpperCase()}`;
  }
  fullSystemPrompt += `\nTarget language: ${targetLang.toUpperCase()}`;
  
  messages.push({ role: 'system', content: fullSystemPrompt });

  if (context && context.length > 0) {
    const contextText = context
      .map((c, i) => `## Context ${i + 1}\nOriginal: ${c.original}\nTranslation: ${c.translation}`)
      .join('\n\n');
    
    messages.push({
      role: 'system',
      content: `Here is the translation context from previous segments:\n\n${contextText}`,
    });
  }

  messages.push({
    role: 'user',
    content: text,
  });

  return messages;
}

ipcMain.handle('translate', async (event, params: TranslateParams) => {
  const messages = buildMessages(
    params.text,
    params.systemPrompt,
    params.sourceLang,
    params.targetLang,
    params.context
  );

  try {
    const response = await fetch(params.apiEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${params.apiKey}`,
      },
      body: JSON.stringify({
        model: params.model,
        messages,
        stream: true,
        temperature: params.temperature,
        max_tokens: params.maxTokens,
        top_p: params.topP,
        frequency_penalty: params.frequencyPenalty,
        presence_penalty: params.presencePenalty,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      return { success: false, error };
    }

    if (!response.body) {
      return { success: false, error: 'No response body' };
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      
      if (done) break;
      
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || !trimmed.startsWith('data: ')) continue;
        
        const data = trimmed.slice(6);
        if (data === '[DONE]') {
          event.sender.send('translate:done');
          return { success: true };
        }

        try {
          const parsed = JSON.parse(data);
          const content = parsed.choices?.[0]?.delta?.content || '';
          
          if (content) {
            event.sender.send('translate:chunk', content);
          }
        } catch {
          // Skip invalid JSON
        }
      }
    }

    event.sender.send('translate:done');
    return { success: true };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
});

ipcMain.handle('validate-api', async (_event, params: { apiKey: string; model: string; apiEndpoint: string }) => {
  const { apiKey, model, apiEndpoint } = params;

  if (!apiKey) {
    return { valid: false, error: 'API key is required' };
  }

  try {
    const response = await fetch(apiEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [{ role: 'user', content: 'Hi' }],
        max_tokens: 5,
      }),
    });

    if (response.ok) {
      return { valid: true };
    } else {
      const error = await response.text();
      let errorMessage = 'Invalid API key';
      try {
        const parsed = JSON.parse(error);
        errorMessage = parsed.error?.message || errorMessage;
      } catch {
        // Use default error message
      }
      return { valid: false, error: errorMessage };
    }
  } catch (error) {
    return { 
      valid: false, 
      error: error instanceof Error ? error.message : 'Validation failed' 
    };
  }
});
