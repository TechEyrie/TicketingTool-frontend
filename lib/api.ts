/**
 * Thin wrapper around fetch for the Express API.
 * Cookies travel with every request, so the server session works.
 * The active workspace goes in a header, so one login can hold several workspaces.
 */
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4100';

const WORKSPACE_KEY = 'saqrih-workspace';

let activeWorkspaceId: string | null = null;

export function setActiveWorkspace(id: string | null): void {
  activeWorkspaceId = id;
  try {
    if (id) localStorage.setItem(WORKSPACE_KEY, id);
    else localStorage.removeItem(WORKSPACE_KEY);
  } catch {
    // Private mode can block storage. The session still works for this visit.
  }
}

export function readStoredWorkspace(): string | null {
  if (activeWorkspaceId) return activeWorkspaceId;
  try {
    return localStorage.getItem(WORKSPACE_KEY);
  } catch {
    return null;
  }
}

export function currentWorkspaceId(): string | null {
  return activeWorkspaceId;
}

export type ApiErrorBody = {
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
    requestId?: string;
    detail?: string;
  };
};

/** Error we can show to a person. The message is already in plain language. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, message: string, code = 'error', details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }

  get isOffline(): boolean {
    return this.status === 0;
  }

  get isAuth(): boolean {
    return this.status === 401;
  }

  /** Field that caused a 400, when the server says which one. */
  get field(): string | null {
    const details = this.details as { field?: string } | undefined;
    return details?.field ?? null;
  }
}

type RequestOptions = Omit<RequestInit, 'body'> & {
  body?: unknown;
  /** Query string values. Undefined and empty values are dropped. */
  query?: Record<string, string | number | boolean | undefined | null>;
  /** Send no workspace header (auth and health calls). */
  noWorkspace?: boolean;
};

export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, query, headers, noWorkspace, ...rest } = options;

  const url = new URL(path.startsWith('/') ? path : `/${path}`, API_URL);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === '') continue;
      url.searchParams.set(key, String(value));
    }
  }

  let response: Response;
  try {
    response = await fetch(url.toString(), {
      ...rest,
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(!noWorkspace && activeWorkspaceId ? { 'x-workspace-id': activeWorkspaceId } : {}),
        ...(headers as Record<string, string> | undefined),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch {
    throw new ApiError(
      0,
      'We could not reach the server. Check your connection, then try again.',
      'network_error',
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  const payload = text ? safeJson(text) : null;

  if (!response.ok) {
    const errorBody = (payload ?? {}) as ApiErrorBody;
    throw new ApiError(
      response.status,
      errorBody.error?.message ?? 'The server could not finish that request. Try again.',
      errorBody.error?.code ?? 'error',
      errorBody.error?.details,
    );
  }

  return payload as T;
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/**
 * Downloads a CSV from the API with the session cookie and workspace header.
 * The file lands in the browser's downloads folder.
 */
export async function downloadCsv(
  path: string,
  query: Record<string, string | number | boolean | undefined | null> = {},
): Promise<void> {
  const url = new URL(path.startsWith('/') ? path : `/${path}`, API_URL);
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue;
    url.searchParams.set(key, String(value));
  }

  let response: Response;
  try {
    response = await fetch(url.toString(), {
      credentials: 'include',
      headers: {
        ...(activeWorkspaceId ? { 'x-workspace-id': activeWorkspaceId } : {}),
      },
    });
  } catch {
    throw new ApiError(0, 'We could not reach the server. Check your connection, then try again.', 'network_error');
  }

  if (!response.ok) {
    const text = await response.text();
    const payload = text ? (safeJson(text) as ApiErrorBody | null) : null;
    throw new ApiError(
      response.status,
      payload?.error?.message ?? 'The export did not start. Try again in a moment.',
      payload?.error?.code ?? 'error',
    );
  }

  const blob = await response.blob();
  const match = /filename="([^"]+)"/.exec(response.headers.get('Content-Disposition') ?? '');
  const name = match?.[1] ?? 'saqrih-export.csv';

  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 2000);
}

/**
 * Uploads one image to ImageKit with a signature from our API.
 * Images only. The private key stays on the server.
 */
export async function uploadImage(
  file: File,
  options: { folder?: string; signal?: AbortSignal } = {},
): Promise<{ url: string; fileId: string; name: string; thumbnailUrl: string; size: number; mime: string }> {
  const auth = await apiFetch<{
    token: string;
    expire: number;
    signature: string;
    publicKey: string;
    urlEndpoint: string;
    folder: string;
    maxBytes: number;
    allowedTypes: readonly string[];
  }>('/api/uploads/auth', { query: { folder: options.folder } });

  if (!auth.allowedTypes.includes(file.type)) {
    throw new ApiError(400, 'Choose a JPG, PNG, WebP, GIF or AVIF image.', 'bad_file');
  }
  if (file.size > auth.maxBytes) {
    throw new ApiError(
      400,
      `That image is ${Math.round(file.size / 1024 / 1024)} MB. The limit is ${Math.round(auth.maxBytes / 1024 / 1024)} MB.`,
      'file_too_large',
    );
  }

  const form = new FormData();
  form.append('file', file);
  form.append('fileName', file.name.replace(/[^\w.-]+/g, '-'));
  form.append('publicKey', auth.publicKey);
  form.append('signature', auth.signature);
  form.append('expire', String(auth.expire));
  form.append('token', auth.token);
  form.append('folder', auth.folder);
  form.append('useUniqueFileName', 'true');

  let response: Response;
  try {
    response = await fetch('https://upload.imagekit.io/api/v1/files/upload', {
      method: 'POST',
      body: form,
      signal: options.signal,
    });
  } catch {
    throw new ApiError(0, 'The upload did not reach ImageKit. Check your connection and try again.');
  }

  const payload = (await response.json().catch(() => null)) as
    | { url?: string; fileId?: string; name?: string; thumbnailUrl?: string; size?: number; message?: string }
    | null;

  if (!response.ok || !payload?.url) {
    throw new ApiError(
      response.status || 500,
      payload?.message ?? 'ImageKit refused that upload. Try a smaller image or another file.',
    );
  }

  return {
    url: payload.url,
    fileId: payload.fileId ?? '',
    name: payload.name ?? file.name,
    thumbnailUrl: payload.thumbnailUrl ?? payload.url,
    size: payload.size ?? file.size,
    mime: file.type,
  };
}
