'use client';

import { Mic, MicOff, Sparkles } from 'lucide-react';
import * as React from 'react';

import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/field';
import { useToast } from '@/components/ui/toast';
import { apiFetch, ApiError } from '@/lib/api';
import type { CommandApplyResult, VoiceExtraction } from '@/lib/types';

type SpeechRecognitionLike = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  onresult: ((event: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
};

function getRecognition(): SpeechRecognitionLike | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  if (!Ctor) return null;
  const recognition = new Ctor();
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.lang = 'en-US';
  return recognition;
}

/** Long voice note or pasted call notes → AI extracts summary, decisions and work items. */
export function VoiceMemoDialog({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [text, setText] = React.useState('');
  const [listening, setListening] = React.useState(false);
  const [supported, setSupported] = React.useState(false);
  const recognitionRef = React.useRef<SpeechRecognitionLike | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [applying, setApplying] = React.useState(false);
  const [extraction, setExtraction] = React.useState<VoiceExtraction | null>(null);
  const [picked, setPicked] = React.useState<Set<number>>(new Set());

  React.useEffect(() => {
    setSupported(Boolean(getRecognition()));
    if (!open) {
      recognitionRef.current?.stop();
      recognitionRef.current = null;
      setListening(false);
      setText('');
      setExtraction(null);
      setPicked(new Set());
      setBusy(false);
    }
  }, [open]);

  function toggleListen() {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const recognition = getRecognition();
    if (!recognition) {
      toast.error('This browser cannot record speech. Paste the notes as text instead.');
      return;
    }
    recognitionRef.current = recognition;
    recognition.onresult = (event) => {
      let chunk = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const alternative = result?.[0];
        if (alternative) chunk += alternative.transcript;
      }
      if (chunk.trim()) setText((current) => `${current}${current ? ' ' : ''}${chunk.trim()}`);
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    try {
      recognition.start();
      setListening(true);
    } catch {
      setListening(false);
    }
  }

  async function extract() {
    const transcript = text.trim();
    if (transcript.length < 10) {
      toast.error('Add or record at least a few sentences first.');
      return;
    }
    setBusy(true);
    setExtraction(null);
    try {
      const result = await apiFetch<VoiceExtraction>('/api/assistant/voice-extract', {
        method: 'POST',
        body: { text: transcript },
      });
      setExtraction(result);
      setPicked(new Set(result.items.map((item) => item.index)));
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'The assistant could not read the notes.');
    } finally {
      setBusy(false);
    }
  }

  async function createItems() {
    if (!extraction) return;
    const indexes = [...picked];
    if (indexes.length === 0) {
      toast.error('Pick at least one item to create.');
      return;
    }
    setApplying(true);
    try {
      const result = await apiFetch<CommandApplyResult>('/api/assistant/voice-apply', {
        method: 'POST',
        body: { planId: extraction.planId, indexes },
      });
      toast.success(`${result.applied} work item${result.applied === 1 ? '' : 's'} created.`);
      onDone();
      onClose();
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'The items did not save.');
    } finally {
      setApplying(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Voice memo to work items"
      description="Record or paste a voice note, stand-up or call summary. The assistant finds new tasks and tickets."
      size="lg"
    >
      <div className="space-y-3">
        <div className="space-y-1.5">
          <Textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Press Start recording, then talk. Or paste the call notes here…"
            className="min-h-28"
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="secondary" onClick={toggleListen} disabled={busy}>
              {listening ? <MicOff className="size-3.5" aria-hidden /> : <Mic className="size-3.5" aria-hidden />}
              {listening ? 'Stop recording' : 'Start recording'}
            </Button>
            {!supported ? (
              <span className="text-[11.5px] text-muted-foreground">Speech recording is not ready in this browser. Typing or pasting works.</span>
            ) : listening ? (
              <span className="text-[11.5px] text-accent">Listening… text appears below as you talk.</span>
            ) : null}
            <Button size="sm" className="ml-auto" loading={busy} disabled={text.trim().length < 10} onClick={() => void extract()}>
              <Sparkles className="size-3.5" aria-hidden />
              Find work items
            </Button>
          </div>
        </div>
        {extraction ? (
          <div className="space-y-2 rounded-[8px] border border-border bg-surface-muted/30 p-3">
            <p className="whitespace-pre-wrap text-[12.5px] leading-5 text-foreground-soft">{extraction.summary}</p>
            {extraction.decisions.length > 0 ? (
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Decisions</p>
                <ul className="mt-1 list-disc pl-4 text-[12px] text-foreground-soft">
                  {extraction.decisions.map((row, index) => (
                    <li key={index}>{row}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              New items ({extraction.items.length})
            </p>
            {extraction.items.length === 0 ? (
              <p className="text-[12px] text-muted-foreground">No new items found in these notes.</p>
            ) : (
              <ul className="space-y-1.5">
                {extraction.items.map((item) => (
                  <li key={item.index} className="flex items-start gap-2 rounded-[8px] border border-border bg-surface p-2">
                    <input
                      type="checkbox"
                      checked={picked.has(item.index)}
                      onChange={(event) =>
                        setPicked((current) => {
                          const next = new Set(current);
                          if (event.target.checked) next.add(item.index);
                          else next.delete(item.index);
                          return next;
                        })
                      }
                      className="mt-0.5 size-3.5 accent-[var(--accent)]"
                      aria-label={`Create ${item.title}`}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[12.5px] font-medium">
                        <span className="mr-1.5 rounded-full bg-surface-muted px-1.5 py-0.5 text-[10px] uppercase text-muted-foreground">
                          {item.type}
                        </span>
                        {item.title}
                      </span>
                      {item.description ? (
                        <span className="mt-0.5 block text-[11.5px] leading-4 text-muted-foreground">{item.description}</span>
                      ) : null}
                      <span className="mt-0.5 block text-[11px] text-muted-foreground">
                        {item.priority}
                        {item.assignee ? ` · ${item.assignee}` : ''}
                        {item.dueDate ? ` · due ${item.dueDate}` : ''}
                        {item.project ? ` · ${item.project}` : ''}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {extraction.items.length > 0 ? (
              <div className="flex items-center justify-end gap-2">
                <Button size="sm" variant="ghost" onClick={() => setExtraction(null)}>
                  Back
                </Button>
                <Button size="sm" loading={applying} disabled={picked.size === 0} onClick={() => void createItems()}>
                  Create {picked.size} selected
                </Button>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </Dialog>
  );
}
