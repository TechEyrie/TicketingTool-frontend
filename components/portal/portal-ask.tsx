'use client';

import { AskBox } from '@/components/work/ask-box';
import { apiFetch } from '@/lib/api';

/** Ask a question about your own requests and projects (portal-safe AI answer). */
export function PortalAsk() {
  return (
    <AskBox
      title="Ask about your work"
      description="Ask in plain words, for example “What is waiting on me?” or “When is the next deliverable due?”"
      placeholder="Type your question…"
      ask={async (question) => {
        const result = await apiFetch<{ answer: string }>('/api/portal/ask', {
          method: 'POST',
          body: { question },
        });
        return result.answer;
      }}
    />
  );
}
