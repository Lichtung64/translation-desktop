import { Segment, MAX_TOKEN_PER_SEGMENT } from '@/types';

export function parseFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    
    reader.onload = (e) => {
      const content = e.target?.result as string;
      resolve(content);
    };
    
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsText(file);
  });
}

export function splitSegments(text: string, charLimit: number = 4000): Segment[] {
  const codeBlocks = extractCodeBlocks(text);
  
  const textWithoutCode = replaceCodeBlocks(text, codeBlocks);
  
  const segments: Segment[] = [];
  let segmentIndex = 0;
  
  for (const codeBlock of codeBlocks) {
    segments.push({
      id: `segment-${segmentIndex++}`,
      original: codeBlock.content,
      translation: codeBlock.content,
      status: 'completed',
    });
  }
  
  const CHARS_PER_SEGMENT = charLimit;
  
  const paragraphs = textWithoutCode
    .split(/\n\n+/)
    .map(p => p.trim())
    .filter(p => p.length > 0 && !isCodeBlockPlaceholder(p));
  
  let currentChunk = '';
  
  for (const para of paragraphs) {
    if (para.length > CHARS_PER_SEGMENT) {
      if (currentChunk.length > 0) {
        segments.push({
          id: `segment-${segmentIndex++}`,
          original: currentChunk.trim(),
          translation: '',
          status: 'pending',
        });
        currentChunk = '';
      }
      const subSegments = splitBySentences(para, segmentIndex, CHARS_PER_SEGMENT);
      segments.push(...subSegments);
      segmentIndex += subSegments.length;
    } 
    else if (currentChunk.length + para.length > CHARS_PER_SEGMENT) {
      if (currentChunk.length > 0) {
        segments.push({
          id: `segment-${segmentIndex++}`,
          original: currentChunk.trim(),
          translation: '',
          status: 'pending',
        });
      }
      currentChunk = para;
    } 
    else {
      currentChunk += (currentChunk ? '\n\n' : '') + para;
    }
  }
  
  if (currentChunk.length > 0) {
    segments.push({
      id: `segment-${segmentIndex++}`,
      original: currentChunk.trim(),
      translation: '',
      status: 'pending',
    });
  }
  
  return segments;
}

function splitBySentences(text: string, startIndex: number, maxChars: number): Segment[] {
  const segments: Segment[] = [];
  let currentIndex = startIndex;
  let currentChunk = '';
  
  const sentences = text.split(/(?<=[.!?。！？])\s+/);
  
  for (const sentence of sentences) {
    if ((currentChunk + sentence).length <= maxChars) {
      currentChunk += (currentChunk ? ' ' : '') + sentence;
    } else {
      if (currentChunk.length > 0) {
        segments.push({
          id: `segment-${currentIndex++}`,
          original: currentChunk.trim(),
          translation: '',
          status: 'pending',
        });
      }
      
      if (sentence.length > maxChars) {
        const wordChunks = splitByWords(sentence, currentIndex, maxChars);
        segments.push(...wordChunks);
        currentIndex += wordChunks.length;
        currentChunk = '';
      } else {
        currentChunk = sentence;
      }
    }
  }
  
  if (currentChunk.length > 0) {
    segments.push({
      id: `segment-${currentIndex++}`,
      original: currentChunk.trim(),
      translation: '',
      status: 'pending',
    });
  }
  
  return segments;
}

function splitByCharCount(text: string, startIndex: number, maxChars: number): Segment[] {
  return splitBySentences(text, startIndex, maxChars);
}

function splitByWords(text: string, startIndex: number, maxChars: number): Segment[] {
  const segments: Segment[] = [];
  let currentIndex = startIndex;
  let currentChunk = '';
  
  const words = text.split(/(\s+)/);
  
  for (const word of words) {
    if ((currentChunk + word).length <= maxChars) {
      currentChunk += word;
    } else {
      if (currentChunk.trim()) {
        segments.push({
          id: `segment-${currentIndex++}`,
          original: currentChunk.trim(),
          translation: '',
          status: 'pending',
        });
      }
      currentChunk = word;
    }
  }
  
  if (currentChunk.trim()) {
    segments.push({
      id: `segment-${currentIndex++}`,
      original: currentChunk.trim(),
      translation: '',
      status: 'pending',
    });
  }
  
  return segments;
}

interface CodeBlock {
  placeholder: string;
  content: string;
  language?: string;
}

function extractCodeBlocks(text: string): CodeBlock[] {
  const codeBlocks: CodeBlock[] = [];
  const regex = /```(\w*)\n([\s\S]*?)```/g;
  
  let match;
  while ((match = regex.exec(text)) !== null) {
    codeBlocks.push({
      language: match[1] || undefined,
      content: match[0],
      placeholder: `%%CODE_BLOCK_${codeBlocks.length}%%`,
    });
  }
  
  return codeBlocks;
}

function replaceCodeBlocks(text: string, codeBlocks: CodeBlock[]): string {
  let result = text;
  
  codeBlocks.forEach((block, index) => {
    result = result.replace(block.content, `%%CODE_BLOCK_${index}%%`);
  });
  
  return result;
}

function isCodeBlockPlaceholder(text: string): boolean {
  return /^%%CODE_BLOCK_\d+%%$/.test(text.trim());
}

function splitLongSegment(text: string, startIndex: number): Segment[] {
  const sentences = text.split(/(?<=[.!?])\s+/);
  
  const segments: Segment[] = [];
  let currentChunk = '';
  let currentIndex = startIndex;
  
  for (const sentence of sentences) {
    const testChunk = currentChunk + (currentChunk ? ' ' : '') + sentence;
    
    if (countTokens(testChunk) > MAX_TOKEN_PER_SEGMENT) {
      if (currentChunk) {
        segments.push({
          id: `segment-${currentIndex++}`,
          original: currentChunk.trim(),
          translation: '',
          status: 'pending',
        });
      }
      currentChunk = sentence;
    } else {
      currentChunk = testChunk;
    }
  }
  
  if (currentChunk.trim()) {
    segments.push({
      id: `segment-${currentIndex++}`,
      original: currentChunk.trim(),
      translation: '',
      status: 'pending',
    });
  }
  
  return segments;
}

function countTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

export function detectCodeBlocks(text: string): boolean {
  return /```[\s\S]*?```/.test(text);
}

export function preserveCodeBlocks(text: string): string {
  const codeBlocks = extractCodeBlocks(text);
  return replaceCodeBlocks(text, codeBlocks);
}

export function restoreCodeBlocks(text: string, originalText: string): string {
  const codeBlocks = extractCodeBlocks(originalText);
  let result = text;
  
  codeBlocks.forEach((block, index) => {
    result = result.replace(`%%CODE_BLOCK_${index}%%`, block.content);
  });
  
  return result;
}
