import React from 'react';

interface FormattedMessageProps {
  text: string;
  className?: string;
}

/**
 * Lightweight, dependency-free inline & block markdown formatter for AI responses.
 * Renders **bold**, *italic*, `inline code`, and bullet lists cleanly without
 * leaking raw asterisks or markdown punctuation into the UI.
 */
function renderInline(line: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const tokenRegex = /(\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(line.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={`${keyPrefix}-b-${idx++}`} className="font-semibold text-[#0F172A]">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={`${keyPrefix}-i-${idx++}`} className="italic">
          {token.slice(1, -1)}
        </em>,
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={`${keyPrefix}-c-${idx++}`}
          className="rounded bg-[#E2E8F0]/70 px-1 py-0.5 font-mono text-[10.5px] text-[#0F172A]"
        >
          {token.slice(1, -1)}
        </code>,
      );
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < line.length) {
    nodes.push(line.slice(lastIndex));
  }
  return nodes;
}

export const FormattedMessage: React.FC<FormattedMessageProps> = ({ text, className = '' }) => {
  const rawLines = (text || '').replace(/\r\n/g, '\n').split('\n');
  const blocks: Array<{ kind: 'paragraph' | 'bullets'; lines: string[] }> = [];

  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      if (blocks.length > 0 && blocks[blocks.length - 1].kind === 'paragraph') {
        blocks.push({ kind: 'paragraph', lines: [] });
      }
      continue;
    }

    const bulletMatch = /^(?:[-•*]|\d+\.)\s+(.*)$/.exec(trimmed);
    if (bulletMatch) {
      const content = bulletMatch[1].trim();
      const prev = blocks[blocks.length - 1];
      if (prev && prev.kind === 'bullets') {
        prev.lines.push(content);
      } else {
        blocks.push({ kind: 'bullets', lines: [content] });
      }
      continue;
    }

    const headingCleaned = trimmed.replace(/^#{1,4}\s+/, '');
    const prev = blocks[blocks.length - 1];
    if (prev && prev.kind === 'paragraph' && prev.lines.length > 0) {
      prev.lines.push(headingCleaned);
    } else if (prev && prev.kind === 'paragraph' && prev.lines.length === 0) {
      prev.lines.push(headingCleaned);
    } else {
      blocks.push({ kind: 'paragraph', lines: [headingCleaned] });
    }
  }

  const nonEmptyBlocks = blocks.filter((b) => b.lines.length > 0);

  return (
    <div className={`space-y-1.5 leading-relaxed ${className}`}>
      {nonEmptyBlocks.map((block, bIdx) => {
        if (block.kind === 'bullets') {
          return (
            <ul key={bIdx} className="space-y-1 pl-3.5">
              {block.lines.map((line, lIdx) => (
                <li key={lIdx} className="list-disc marker:text-[#64748B]">
                  {renderInline(line, `${bIdx}-${lIdx}`)}
                </li>
              ))}
            </ul>
          );
        }
        return (
          <p key={bIdx}>
            {block.lines.map((line, lIdx) => (
              <React.Fragment key={lIdx}>
                {lIdx > 0 && <br />}
                {renderInline(line, `${bIdx}-${lIdx}`)}
              </React.Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
};
