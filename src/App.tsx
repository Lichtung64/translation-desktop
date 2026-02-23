import { useState, useCallback } from 'react';
import { Config, Task } from '@/types';
import { useConfig } from '@/hooks/useConfig';
import { parseFile, splitSegments } from '@/lib/parser';
import { createTask, translateTask, pauseTranslation, cancelTranslation, resetPauseState } from '@/lib/translator';
import { getAllTasks } from '@/lib/db';
import { generatePureMD, downloadMD } from '@/lib/export';

export function App() {
  const { config, setConfig, loading: configLoading } = useConfig();
  const [inputText, setInputText] = useState('');
  const [currentTask, setCurrentTask] = useState<Task | null>(null);
  const [isTranslating, setIsTranslating] = useState(false);
  const [showSettings, setShowSettings] = useState(true);
  const [tasks, setTasks] = useState<Task[]>([]);

  const handleFileUpload = useCallback(async (file: File) => {
    try {
      const text = await parseFile(file);
      setInputText(text);
    } catch (error) {
      console.error('Failed to read file:', error);
    }
  }, []);

  const [apiError, setApiError] = useState<string | null>(null);

  const handleDownload = useCallback(() => {
    if (!currentTask) return;
    const content = generatePureMD(currentTask);
    const filename = `translation-${currentTask.name.replace(/[^a-z0-9]/gi, '-')}.md`;
    downloadMD(content, filename);
  }, [currentTask]);

  const handleStartTranslation = useCallback(async () => {
    if (!config || (!inputText.trim() && !currentTask)) return;

    resetPauseState();

    let task = currentTask;
    
    if (!task && inputText.trim()) {
      const segments = splitSegments(inputText, config.segmentCharLimit);
      task = createTask(
        `Translation ${new Date().toLocaleString()}`,
        segments,
        config.sourceLang,
        config.targetLang,
        config.systemPrompt
      );
      setCurrentTask(task);
    }

    if (!task) return;

    setIsTranslating(true);

    try {
      await translateTask(task, config, {
        onSegmentStart: (segmentId) => {
          setCurrentTask(prev => {
            if (!prev) return prev;
            const segments = prev.segments.map(s =>
              s.id === segmentId ? { ...s, status: 'translating' as const } : s
            );
            return { ...prev, segments };
          });
        },
        onSegmentProgress: (segmentId, translation) => {
          setCurrentTask(prev => {
            if (!prev) return prev;
            const segments = prev.segments.map(s =>
              s.id === segmentId ? { ...s, translation } : s
            );
            return { ...prev, segments };
          });
        },
        onSegmentComplete: (segmentId, translation) => {
          setCurrentTask(prev => {
            if (!prev) return prev;
            const segments = prev.segments.map(s =>
              s.id === segmentId ? { ...s, status: 'completed' as const, translation } : s
            );
            return { ...prev, segments };
          });
        },
        onSegmentError: (segmentId, error) => {
          setCurrentTask(prev => {
            if (!prev) return prev;
            const segments = prev.segments.map(s =>
              s.id === segmentId ? { ...s, status: 'failed' as const, error } : s
            );
            return { ...prev, segments };
          });
        },
        onTaskComplete: () => {
          setIsTranslating(false);
          setCurrentTask(prev => prev ? { ...prev, status: 'completed' } : null);
        },
        onTaskError: (error) => {
          setIsTranslating(false);
          console.error('Task error:', error);
        },
      });
    } catch (error) {
      setIsTranslating(false);
      console.error('Translation failed:', error);
    }
  }, [config, inputText, currentTask]);

  const handlePause = useCallback(() => {
    pauseTranslation();
    setIsTranslating(false);
    setCurrentTask(prev => prev ? { ...prev, status: 'paused' } : null);
  }, []);

  const handleCancel = useCallback(async () => {
    if (currentTask) {
      await cancelTranslation(currentTask.id);
    }
    setIsTranslating(false);
    setCurrentTask(null);
  }, [currentTask]);

  const loadTasks = useCallback(async () => {
    const allTasks = await getAllTasks();
    setTasks(allTasks);
  }, []);

  const completedSegments = currentTask?.segments.filter(s => s.status === 'completed').length || 0;
  const totalSegments = currentTask?.segments.length || 0;
  const progress = totalSegments > 0 ? (completedSegments / totalSegments) * 100 : 0;

  if (configLoading) {
    return <div className="flex items-center justify-center h-screen">Loading...</div>;
  }

  return (
    <div className="flex flex-col h-screen bg-gray-50">
      <SettingsPanel
        config={config}
        onConfigChange={setConfig}
        isExpanded={showSettings}
        onToggleExpand={() => setShowSettings(!showSettings)}
      />

      <InputPanel
        inputText={inputText}
        onInputChange={setInputText}
        onFileUpload={handleFileUpload}
        onStartTranslation={handleStartTranslation}
        isTranslating={isTranslating}
        disabled={!config?.apiKey}
      />

      {apiError && (
        <div className="mx-4 mt-2 p-3 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-sm text-red-600">{apiError}</p>
        </div>
      )}

      <ResultPanel
        task={currentTask}
        progress={progress}
        isTranslating={isTranslating}
        onPause={handlePause}
        onResume={handleStartTranslation}
        onCancel={handleCancel}
        onDownload={handleDownload}
      />
    </div>
  );
}

interface SettingsPanelProps {
  config: Config | null;
  onConfigChange: (config: Partial<Config>) => void;
  isExpanded: boolean;
  onToggleExpand: () => void;
}

function SettingsPanel({ config, onConfigChange, isExpanded, onToggleExpand }: SettingsPanelProps) {
  if (!config) return null;

  return (
    <div className="bg-white border-b border-gray-200 px-4 py-3">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Settings</h2>
        <button
          onClick={onToggleExpand}
          className="text-gray-500 hover:text-gray-700"
        >
          {isExpanded ? '▲' : '▼'}
        </button>
      </div>
      
      {isExpanded && (
        <div className="mt-3 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700">API Key</label>
            <input
              type="password"
              value={config.apiKey}
              onChange={(e) => onConfigChange({ apiKey: e.target.value })}
              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm px-3 py-2 border"
              placeholder="sk-..."
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700">Model</label>
            <input
              type="text"
              list="models"
              value={config.model}
              onChange={(e) => onConfigChange({ model: e.target.value })}
              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm px-3 py-2 border"
              placeholder="选择或输入模型..."
            />
            <datalist id="models">
              <option value="gpt-4o" />
              <option value="gpt-4o-mini" />
              <option value="gpt-4-turbo" />
              <option value="gpt-3.5-turbo" />
              <option value="o1" />
              <option value="o1-mini" />
              <option value="o3-mini" />
            </datalist>
          </div>

          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700">API Endpoint</label>
            <input
              type="text"
              value={config.apiEndpoint}
              onChange={(e) => onConfigChange({ apiEndpoint: e.target.value })}
              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm px-3 py-2 border"
              placeholder="https://api.openai.com/v1/chat/completions"
            />
            <p className="text-xs text-gray-500 mt-1">API 地址，支持 OpenAI 兼容接口</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">Temperature</label>
            <input
              type="number"
              min={0}
              max={2}
              step={0.1}
              value={config.temperature}
              onChange={(e) => onConfigChange({ temperature: parseFloat(e.target.value) || 0.3 })}
              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm px-3 py-2 border"
            />
            <p className="text-xs text-gray-500 mt-1">控制随机性 (0-2, 默认 0.3)</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">Max Tokens</label>
            <input
              type="number"
              min={1}
              max={128000}
              value={config.maxTokens}
              onChange={(e) => onConfigChange({ maxTokens: parseInt(e.target.value) || 4096 })}
              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm px-3 py-2 border"
            />
            <p className="text-xs text-gray-500 mt-1">单次响应最大 token 数</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">Top P</label>
            <input
              type="number"
              min={0}
              max={1}
              step={0.1}
              value={config.topP}
              onChange={(e) => onConfigChange({ topP: parseFloat(e.target.value) || 1 })}
              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm px-3 py-2 border"
            />
            <p className="text-xs text-gray-500 mt-1">核采样阈值 (0-1, 默认 1)</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">Frequency Penalty</label>
            <input
              type="number"
              min={-2}
              max={2}
              step={0.1}
              value={config.frequencyPenalty}
              onChange={(e) => onConfigChange({ frequencyPenalty: parseFloat(e.target.value) || 0 })}
              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm px-3 py-2 border"
            />
            <p className="text-xs text-gray-500 mt-1">重复惩罚 (-2 到 2)</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">Presence Penalty</label>
            <input
              type="number"
              min={-2}
              max={2}
              step={0.1}
              value={config.presencePenalty}
              onChange={(e) => onConfigChange({ presencePenalty: parseFloat(e.target.value) || 0 })}
              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm px-3 py-2 border"
            />
            <p className="text-xs text-gray-500 mt-1">出现惩罚 (-2 到 2)</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">Source Language</label>
            <select
              value={config.sourceLang}
              onChange={(e) => onConfigChange({ sourceLang: e.target.value as any })}
              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm px-3 py-2 border"
            >
              <option value="auto">Auto Detect</option>
              <option value="en">English</option>
              <option value="zh">Chinese</option>
              <option value="ja">Japanese</option>
              <option value="ko">Korean</option>
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700">Target Language</label>
            <select
              value={config.targetLang}
              onChange={(e) => onConfigChange({ targetLang: e.target.value as any })}
              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm px-3 py-2 border"
            >
              <option value="en">English</option>
              <option value="zh">Chinese</option>
              <option value="ja">Japanese</option>
              <option value="ko">Korean</option>
              <option value="fr">French</option>
              <option value="de">German</option>
              <option value="es">Spanish</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700">System Prompt</label>
            <textarea
              value={config.systemPrompt}
              onChange={(e) => onConfigChange({ systemPrompt: e.target.value })}
              rows={4}
              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm px-3 py-2 border resize-y min-h-[80px]"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">Context Window</label>
            <input
              type="number"
              min={1}
              max={10}
              value={config.contextWindow}
              onChange={(e) => onConfigChange({ contextWindow: parseInt(e.target.value) || 3 })}
              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm px-3 py-2 border"
            />
            <p className="text-xs text-gray-500 mt-1">翻译时保留的上下文片段数</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">分段字符数</label>
            <input
              type="number"
              min={500}
              max={10000}
              step={100}
              value={config.segmentCharLimit}
              onChange={(e) => onConfigChange({ segmentCharLimit: parseInt(e.target.value) || 4000 })}
              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm px-3 py-2 border"
            />
            <p className="text-xs text-gray-500 mt-1">每个分段的最大字符数 (默认 4000)</p>
          </div>
        </div>
      )}
    </div>
  );
}

interface InputPanelProps {
  inputText: string;
  onInputChange: (text: string) => void;
  onFileUpload: (file: File) => void;
  onStartTranslation: () => void;
  isTranslating: boolean;
  disabled: boolean;
}

function InputPanel({ inputText, onInputChange, onFileUpload, onStartTranslation, isTranslating, disabled }: InputPanelProps) {
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onFileUpload(file);
    }
  };

  return (
    <div className="p-4 flex flex-col">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-sm font-medium text-gray-700">Input Text</h3>
        <div className="flex gap-2">
          <label className="px-3 py-1 text-sm bg-gray-100 hover:bg-gray-200 rounded cursor-pointer">
            Upload File
            <input type="file" accept=".md,.txt" onChange={handleFileChange} className="hidden" />
          </label>
        </div>
      </div>
      
      <textarea
        value={inputText}
        onChange={(e) => onInputChange(e.target.value)}
        placeholder="Paste your text here or upload a file..."
        className="w-full h-48 p-3 border border-gray-300 rounded-lg resize-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
        disabled={isTranslating}
      />
      
      <div className="mt-2 flex justify-end">
        <button
          onClick={onStartTranslation}
          disabled={disabled || isTranslating || !inputText.trim()}
          className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:bg-gray-300 disabled:cursor-not-allowed"
        >
          {isTranslating ? 'Translating...' : 'Start Translation'}
        </button>
      </div>
    </div>
  );
}

interface ResultPanelProps {
  task: Task | null;
  progress: number;
  isTranslating: boolean;
  onPause: () => void;
  onResume: () => void;
  onCancel: () => void;
  onDownload?: () => void;
}

function ResultPanel({ task, progress, isTranslating, onPause, onResume, onCancel, onDownload }: ResultPanelProps) {
  if (!task) return null;

  return (
    <div className="border-t border-gray-200 bg-white flex flex-col max-h-[40vh]">
      <div className="px-4 py-2 border-b border-gray-200 flex items-center justify-between">
        <h3 className="text-sm font-medium text-gray-700">Translation Results</h3>
        
        {task && (
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <div className="w-32 h-2 bg-gray-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-indigo-600 transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <span className="text-xs text-gray-500">
                {task.segments.filter(s => s.status === 'completed').length}/{task.segments.length}
              </span>
            </div>
            
            <div className="flex gap-2">
              {isTranslating ? (
                <button
                  onClick={onPause}
                  className="px-3 py-1 text-sm bg-yellow-500 text-white rounded hover:bg-yellow-600"
                >
                  Pause
                </button>
              ) : task.status === 'paused' ? (
                <>
                  <button
                    onClick={onResume}
                    className="px-3 py-1 text-sm bg-green-500 text-white rounded hover:bg-green-600"
                  >
                    Resume
                  </button>
                  {onDownload && (
                    <button
                      onClick={onDownload}
                      className="px-3 py-1 text-sm bg-blue-500 text-white rounded hover:bg-blue-600"
                    >
                      Download
                    </button>
                  )}
                </>
              ) : task.status === 'completed' ? (
                onDownload && (
                  <button
                    onClick={onDownload}
                    className="px-3 py-1 text-sm bg-blue-500 text-white rounded hover:bg-blue-600"
                  >
                    Download
                  </button>
                )
              ) : null}
              
              {(isTranslating || task.status === 'paused') && (
                <button
                  onClick={onCancel}
                  className="px-3 py-1 text-sm bg-red-500 text-white rounded hover:bg-red-600"
                >
                  Cancel
                </button>
              )}
            </div>
          </div>
        )}
      </div>
      
      <div className="flex-1 overflow-y-auto p-4">
        {!task ? (
          <div className="text-center text-gray-400 py-8">
            No translation results yet. Start translating to see results here.
          </div>
        ) : (
          <div className="space-y-4">
            {task.segments.map((segment, index) => (
              <div key={segment.id} className="border rounded-lg overflow-hidden">
                <div className="bg-gray-50 px-3 py-2 text-xs text-gray-500 border-b">
                  Segment {index + 1}
                  {segment.status === 'completed' && <span className="text-green-600 ml-2">✓</span>}
                  {segment.status === 'translating' && <span className="text-blue-600 ml-2">...</span>}
                  {segment.status === 'failed' && <span className="text-red-600 ml-2">✗</span>}
                </div>
                <div className="p-3">
                  <div className="text-sm text-gray-800 mb-2">{segment.original}</div>
                  <div className="text-sm text-indigo-700 font-medium">
                    {segment.translation || (segment.status === 'translating' ? 'Translating...' : '')}
                    {segment.error && <span className="text-red-500 text-xs block mt-1">{segment.error}</span>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
