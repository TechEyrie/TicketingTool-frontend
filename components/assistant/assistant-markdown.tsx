'use client';

import * as React from 'react';

type Block =
  | { kind: 'p'; lines: string[] }
  | { kind: 'ul'; items: string[] };

/** Short paragraphs and "-" bullets. Anything else stays plain text. */
function parseBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  let current: Block | null = null;

  for (const raw of text.replace(/\r\n/g, '\n').split('\n')) {
    const line = raw.trim();
    const bullet = /^[-*•]\s+(.*)$/.exec(line);

    if (bullet) {
      if (current?.kind !== 'ul') {
        current = { kind: 'ul', items: [] };
        blocks.push(current);
      }
      current.items.push(bullet[1]!);
    } else if (!line) {
      current = null;
    } else {
      if (current?.kind !== 'p') {
        current = { kind: 'p', lines: [] };
        blocks.push(current);
      }
      current.lines.push(line);
    }
  }
  return blocks;
}

/** **bold** inside one line. Plain text only, no HTML. */
function inline(text: string, keyPrefix: string): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  const pattern = /\*\*([^*]+)\*\*/g;
  let last = 0;
  let index = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > last) out.push(text.slice(last, match.index));
    out.push(
      <strong key={`${keyPrefix}-b${index}`} className="font-semibold text-foreground">
        {match[1]}
      </strong>,
    );
    last = match.index + match[0].length;
    index += 1;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** Formats an assistant reply: "-" bullets and bold references. */
export function AssistantMarkdown({ text }: { text: string }) {
  const blocks = React.useMemo(() => parseBlocks(text), [text]);

  return (
    <div className="space-y-1.5 break-words text-[13px] leading-5 text-foreground-soft">
      {blocks.map((block, blockIndex) => {
        if (block.kind === 'ul') {
          return (
            <ul key={blockIndex} className="list-disc space-y-0.5 pl-4 marker:text-muted-foreground">
              {block.items.map((item, itemIndex) => (
                <li key={itemIndex}>{inline(item, `${blockIndex}-${itemIndex}`)}</li>
              ))}
            </ul>
          );
        }
        return (
          <p key={blockIndex}>
            {block.lines.map((line, lineIndex) => (
              <React.Fragment key={lineIndex}>
                {lineIndex > 0 ? <br /> : null}
                {inline(line, `${blockIndex}-${lineIndex}`)}
              </React.Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}
