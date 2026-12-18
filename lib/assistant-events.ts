'use client';

export const ASSISTANT_EVENT = 'saqrih:assistant';
export const NEW_WORKSPACE_EVENT = 'saqrih:new-workspace';
/** detail: { type: 'task' | 'ticket' } — open the new item dialog on a list page. */
export const NEW_ITEM_EVENT = 'saqrih:new-item';

/** Open the assistant panel. With a prompt, it sends that message at once. */
export function askAssistant(prompt?: string): void {
  window.dispatchEvent(new CustomEvent(ASSISTANT_EVENT, { detail: { prompt } }));
}

/** Open the "New workspace" dialog from anywhere (the command palette uses this). */
export function openNewWorkspace(): void {
  window.dispatchEvent(new Event(NEW_WORKSPACE_EVENT));
}
