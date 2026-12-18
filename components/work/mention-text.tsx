'use client';

import * as React from 'react';

import type { Person } from '@/lib/types';

function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Shows "@Name" in the accent colour when the name belongs to a workspace teammate. */
export function MentionText({ text, people }: { text: string; people: Person[] }) {
  if (people.length === 0) return <>{text}</>;
  const names = new Set<string>();
  for (const person of people) {
    const lower = person.name.toLowerCase();
    names.add(lower);
    const first = lower.split(/\s+/)[0] ?? '';
    if (first) names.add(first);
  }
  const sorted = [...names].sort((a, b) => b.length - a.length).map(escapeRegex);
  if (sorted.length === 0) return <>{text}</>;
  const pattern = new RegExp(`(@(?:${sorted.join('|')})(?![\\p{L}\\p{N}_]))`, 'giu');
  const parts = text.split(pattern);
  return (
    <>
      {parts.map((part, index) =>
        part.startsWith('@') && names.has(part.slice(1).toLowerCase()) ? (
          <span key={index} className="rounded-[4px] bg-accent-soft px-0.5 font-medium text-accent">
            {part}
          </span>
        ) : (
          <React.Fragment key={index}>{part}</React.Fragment>
        ),
      )}
    </>
  );
}
