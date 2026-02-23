import { Segment, Task, Config, ContextItem } from '@/types';
import { saveTask, getTask } from './db';
import { translateStream, validateApi } from './ipc';

const MAX_RETRIES = 5;

export interface TranslationCallbacks {
  onSegmentStart?: (segmentId: string) => void;
  onSegmentProgress?: (segmentId: string, translation: string) => void;
  onSegmentComplete?: (segmentId: string, translation: string) => void;
  onSegmentError?: (segmentId: string, error: string) => void;
  onTaskComplete?: () => void;
  onTaskError?: (error: string) => void;
}

let isPaused = false;
let isCancelled = false;

export function createTask(
  name: string,
  segments: Segment[],
  sourceLang: string,
  targetLang: string,
  systemPrompt: string
): Task {
  return {
    id: crypto.randomUUID(),
    name,
    sourceLang: sourceLang as any,
    targetLang: targetLang as any,
    segments,
    status: 'pending',
    createdAt: Date.now(),
    updatedAt: Date.now(),
    currentSegmentIndex: 0,
    systemPrompt,
  };
}

export async function translateSegment(
  segment: Segment,
  config: Config,
  context: ContextItem[],
  callbacks: TranslationCallbacks
): Promise<string> {
  callbacks.onSegmentStart?.(segment.id);

  return new Promise((resolve, reject) => {
    let translation = '';

    const cleanup = translateStream(
      {
        text: segment.original,
        systemPrompt: config.systemPrompt,
        sourceLang: config.sourceLang,
        targetLang: config.targetLang,
        context,
        apiKey: config.apiKey,
        model: config.model,
        apiEndpoint: config.apiEndpoint,
        temperature: config.temperature,
        maxTokens: config.maxTokens,
        topP: config.topP,
        frequencyPenalty: config.frequencyPenalty,
        presencePenalty: config.presencePenalty,
      },
      (content) => {
        translation += content;
        callbacks.onSegmentProgress?.(segment.id, translation);
      },
      () => {
        resolve(translation);
      },
      (error) => {
        reject(new Error(error));
      }
    );
  });
}

export async function translateTask(
  task: Task,
  config: Config,
  callbacks: TranslationCallbacks
): Promise<void> {
  task.status = 'translating';
  await saveTask(task);

  const context: ContextItem[] = [];

  for (let i = 0; i < task.segments.length; i++) {
    const segment = task.segments[i];

    if (segment.status === 'completed') {
      context.push({
        original: segment.original,
        translation: segment.translation,
      });
      if (context.length > config.contextWindow) {
        context.shift();
      }
      continue;
    }

    if (segment.status === 'skipped') continue;

    if (isPaused || isCancelled) {
      return;
    }

    task.currentSegmentIndex = i;
    await saveTask(task);

    let attempts = 0;
    let success = false;
    let lastError = '';

    while (attempts < MAX_RETRIES && !success) {
      if (isPaused || isCancelled) {
        return;
      }

      try {
        segment.status = 'translating';
        const translation = await translateSegment(segment, config, context, callbacks);
        
        segment.translation = translation;
        segment.status = 'completed';
        segment.retryCount = attempts;
        success = true;

        context.push({
          original: segment.original,
          translation: segment.translation,
        });

        if (context.length > config.contextWindow) {
          context.shift();
        }

        callbacks.onSegmentComplete?.(segment.id, translation);
        task.updatedAt = Date.now();
        await saveTask(task);
      } catch (error) {
        if (isPaused || isCancelled) {
          return;
        }

        attempts++;
        lastError = (error as Error).message;
        segment.retryCount = attempts;
        segment.error = lastError;

        if (attempts >= MAX_RETRIES) {
          segment.status = 'failed';
          callbacks.onSegmentError?.(segment.id, lastError);
          task.updatedAt = Date.now();
          await saveTask(task);
          throw error;
        }

        await new Promise(resolve => setTimeout(resolve, 1000 * attempts));
      }
    }
  }

  task.status = 'completed';
  await saveTask(task);
  callbacks.onTaskComplete?.();
}

export function pauseTranslation(): void {
  isPaused = true;
}

export function resetPauseState(): void {
  isPaused = false;
  isCancelled = false;
}

export async function cancelTranslation(taskId: string): Promise<void> {
  isCancelled = true;
  
  const task = await getTask(taskId);
  if (task) {
    task.status = 'cancelled';
    await saveTask(task);
  }
}

export async function resumeTask(taskId: string): Promise<Task | undefined> {
  return getTask(taskId);
}

export { validateApi };
