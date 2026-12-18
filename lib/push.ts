'use client';

import { apiFetch } from '@/lib/api';

export type PushKeyResponse = { enabled: boolean; publicKey: string | null };

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) output[i] = raw.charCodeAt(i);
  return output;
}

export function pushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export async function enablePush(): Promise<'enabled' | 'denied' | 'unsupported' | 'off'> {
  if (!pushSupported()) return 'unsupported';
  const key = await apiFetch<PushKeyResponse>('/api/push/key', { noWorkspace: true });
  if (!key.enabled || !key.publicKey) return 'off';
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return 'denied';
  const registration = await navigator.serviceWorker.ready;
  const existing = await registration.pushManager.getSubscription();
  const subscription =
    existing ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(key.publicKey).buffer as ArrayBuffer,
    }));
  const json = subscription.toJSON();
  await apiFetch('/api/push/subscribe', {
    method: 'POST',
    noWorkspace: true,
    body: { subscription: { endpoint: json.endpoint, keys: json.keys } },
  });
  return 'enabled';
}

export async function disablePush(): Promise<void> {
  if (!pushSupported()) return;
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription();
  if (!subscription) return;
  const endpoint = subscription.endpoint;
  try {
    await subscription.unsubscribe();
  } finally {
    await apiFetch('/api/push/unsubscribe', {
      method: 'POST',
      noWorkspace: true,
      body: { endpoint },
    });
  }
}

export async function pushIsOn(): Promise<boolean> {
  if (!pushSupported()) return false;
  if (Notification.permission !== 'granted') return false;
  const registration = await navigator.serviceWorker.ready;
  return Boolean(await registration.pushManager.getSubscription());
}
