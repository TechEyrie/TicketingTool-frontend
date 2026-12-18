'use client';

import { Mic, MicOff, Wand2 } from 'lucide-react';
import * as React from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tooltip } from '@/components/ui/tooltip';
import { parseQuickAdd, type QuickAddPreset } from '@/lib/quick-add';
import { useClients, usePeople, useProjects } from '@/lib/queries';
import { cn } from '@/lib/utils';
import type { ItemType } from '@/lib/types';

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
};

/**
 * One line in plain words. It reads what it can (project, person, priority, due date)
 * and opens the normal form filled in. Nothing is saved without a check.
 * The mic button uses the browser's Web Speech API when it is available.
 */
export function QuickAdd({ type, onParsed }: { type: ItemType; onParsed: (preset: QuickAddPreset) => void }) {
  const [line, setLine] = React.useState('');
  const [listening, setListening] = React.useState(false);
  const [voiceNote, setVoiceNote] = React.useState<string | null>(null);
  const [hint, setHint] = React.useState<{ text: string; error?: boolean } | null>(null);
  const recognitionRef = React.useRef<SpeechRecognitionLike | null>(null);
  const { data: projectData } = useProjects();
  const { data: peopleData } = usePeople();
  const { data: clientData } = useClients();
  const noun = type === 'ticket' ? 'ticket' : 'task';

  const speechAvailable = React.useMemo(() => {
    if (typeof window === 'undefined') return false;
    const w = window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
    return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
  }, []);

  React.useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // The browser stopped it already.
      }
    };
  }, []);

  function toggleVoice() {
    if (!speechAvailable) {
      setVoiceNote('Voice input is not available in this browser.');
      return;
    }
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) return;
    const recognition = new Ctor();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.continuous = false;
    recognition.onresult = (event) => {
      let transcript = '';
      for (let i = 0; i < event.results.length; i += 1) {
        const result = event.results[i];
        if (result?.[0]?.transcript) transcript += `${result[0].transcript} `;
      }
      const spoken = transcript.trim();
      if (spoken) {
        setLine((current) => (current.trim() ? `${current.trim()} ${spoken}` : spoken));
        setHint(null);
      }
    };
    recognition.onerror = () => {
      setListening(false);
      setVoiceNote('We could not hear that. Check the microphone permission, then try again.');
    };
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    setVoiceNote(null);
    try {
      recognition.start();
      setListening(true);
    } catch {
      setVoiceNote('Voice input could not start. Try again.');
    }
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const preset = parseQuickAdd(line, {
      projects: projectData?.projects ?? [],
      clients: clientData?.clients ?? [],
      people: peopleData?.people ?? [],
    });
    if (!preset.title) {
      setHint({
        text: 'Type a title first. For example: “Fix footer for Northwind, high, due Friday”.',
        error: true,
      });
      return;
    }
    setHint(
      preset.found.length === 0
        ? { text: 'We only found a title. Add the project, person, priority or due date in the form.' }
        : null,
    );
    setLine('');
    onParsed(preset);
  }

  return (
    <form onSubmit={submit} className="space-y-1" noValidate>
      <div className="flex items-center gap-2">
        <Tooltip label={`Quick add: type one line, and we open the new ${noun} form filled in for you to check.`}>
          <span className="flex size-7 items-center justify-center text-accent" aria-hidden>
            <Wand2 className="size-3.5" />
          </span>
        </Tooltip>
        <Input
          value={line}
          onChange={(event) => {
            setLine(event.target.value);
            setHint(null);
          }}
          placeholder={type === 'ticket' ? 'Quick add: Fix login page for Northwind, high, due Friday' : 'Quick add: Fix footer for Northwind, high, due Friday'}
          aria-label={`Quick add a ${noun}`}
          className="h-8 flex-1 bg-surface text-[12.5px]"
        />
        <Tooltip label={listening ? 'Stop listening' : 'Speak the line instead of typing it'}>
          <button
            type="button"
            onClick={toggleVoice}
            aria-label={listening ? 'Stop voice input' : 'Start voice input'}
            aria-pressed={listening}
            className={cn(
              'flex size-8 items-center justify-center rounded-[7px] border text-muted-foreground transition-colors',
              listening
                ? 'border-danger/40 bg-danger-soft text-danger'
                : 'border-border bg-surface hover:bg-surface-muted hover:text-foreground',
            )}
          >
            {listening ? <MicOff className="size-3.5" /> : <Mic className="size-3.5" />}
          </button>
        </Tooltip>
        <Button type="submit" size="sm" variant="secondary" className="h-8" disabled={!line.trim()} title={`Open the new ${noun} form with what this line means`}>
          Read line
        </Button>
      </div>
      <p className={cn('pl-9 text-[11px] leading-4', hint?.error ? 'text-danger' : 'text-muted-foreground')}>
        {hint?.text ?? voiceNote ?? 'Add a project, @person, priority or “due Friday”. Use the mic to speak it. We never save without showing you the form first.'}
      </p>
    </form>
  );
}
