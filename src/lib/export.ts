import { Task } from '@/types';

export function generateParallelMD(task: Task): string {
  let md = '';
  
  md += `# ${task.name}\n\n`;
  md += `Source: ${task.sourceLang} → Target: ${task.targetLang}\n\n`;
  md += `---\n\n`;

  for (let i = 0; i < task.segments.length; i++) {
    const segment = task.segments[i];
    
    if (segment.status !== 'completed') continue;
    
    md += `## Segment ${i + 1}\n\n`;
    md += `### Original\n${segment.original}\n\n`;
    md += `### Translation\n${segment.translation}\n\n`;
    md += `---\n\n`;
  }

  return md;
}

export function generatePureMD(task: Task): string {
  let md = '';
  
  for (const segment of task.segments) {
    if (segment.status !== 'completed') continue;
    
    md += `${segment.translation}\n\n`;
  }

  return md.trim();
}

export function downloadMD(content: string, filename: string): void {
  const blob = new Blob([content], { type: 'text/markdown' });
  const url = URL.createObjectURL(blob);
  
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  
  URL.revokeObjectURL(url);
}
