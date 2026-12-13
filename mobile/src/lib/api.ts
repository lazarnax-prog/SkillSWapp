import type { ApiErrorPayload } from '@skillswap/shared';
import { API_URL } from './env';
import { tokenStore } from './storage';

export class ApiError extends Error {
  code: string;
  status: number;
  issues?: Array<{ path: string; message: string }>;

  constructor(
    message: string,
    options: { code?: string; status?: number; issues?: ApiErrorPayload['error']['issues'] } = {},
  ) {
    super(message);
    this.name = 'ApiError';
    this.code = options.code ?? 'UNKNOWN_ERROR';
    this.status = options.status ?? 0;
    this.issues = options.issues;
  }
}

type AuthFailureHandler = () => void;
let authFailureHandler: AuthFailureHandler | null = null;

export function setAuthFailureHandler(handler: AuthFailureHandler | null): void {
  authFailureHandler = handler;
}

let refreshInFlight: Promise<boolean> | null = null;

async function refreshTokens(): Promise<boolean> {
  const refreshToken = tokenStore.getRefreshToken();
  if (!refreshToken) return false;

  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        const response = await fetch(`${API_URL}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken }),
        });
        if (!response.ok) return false;
        const data = (await response.json()) as {
          accessToken: string;
          refreshToken: string;
          user: unknown;
        };
        await tokenStore.save({ accessToken: data.accessToken, refreshToken: data.refreshToken });
        await tokenStore.saveUser(data.user);
        return true;
      } catch {
        return false;
      } finally {
        setTimeout(() => {
          refreshInFlight = null;
        }, 0);
      }
    })();
  }

  return refreshInFlight;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  auth?: boolean;
  signal?: AbortSignal;
  formData?: FormData;
}

async function parsePayload(response: Response): Promise<unknown> {
  if (response.status === 204) return undefined;
  const text = await response.text();
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, auth = true, signal, formData } = options;
  const url = path.startsWith('http') ? path : `${API_URL}${path}`;

  const execute = async (): Promise<Response> => {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (!formData && body !== undefined) headers['Content-Type'] = 'application/json';
    if (auth) {
      const token = tokenStore.getAccessToken();
      if (token) headers.Authorization = `Bearer ${token}`;
    }

    return fetch(url, {
      method,
      headers,
      body: formData ?? (body !== undefined ? JSON.stringify(body) : undefined),
      signal,
    });
  };

  let response: Response;
  try {
    response = await execute();
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError(
      'Impossible de joindre le serveur SkillSwap. Vérifie que l’API est lancée et que l’adresse est correcte.',
      { code: 'NETWORK_ERROR' },
    );
  }

  if (response.status === 401 && auth) {
    const refreshed = await refreshTokens();
    if (refreshed) {
      try {
        response = await execute();
      } catch {
        throw new ApiError('Connexion interrompue. Réessaie dans un instant.', {
          code: 'NETWORK_ERROR',
        });
      }
    } else {
      authFailureHandler?.();
      throw new ApiError('Ta session a expiré. Reconnecte-toi.', {
        code: 'SESSION_EXPIRED',
        status: 401,
      });
    }
  }

  const payload = await parsePayload(response);

  if (!response.ok) {
    const errorPayload = payload as ApiErrorPayload | undefined;
    const apiError = errorPayload?.error;
    throw new ApiError(apiError?.message ?? 'Une erreur est survenue. Réessaie.', {
      code: apiError?.code ?? `HTTP_${response.status}`,
      status: response.status,
      issues: apiError?.issues,
    });
  }

  return payload as T;
}

export const api = {
  get: <T>(path: string, options?: Omit<RequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(path, { ...options, method: 'GET' }),
  post: <T>(path: string, body?: unknown, options?: Omit<RequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(path, { ...options, method: 'POST', body }),
  patch: <T>(path: string, body?: unknown, options?: Omit<RequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(path, { ...options, method: 'PATCH', body }),
  put: <T>(path: string, body?: unknown, options?: Omit<RequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(path, { ...options, method: 'PUT', body }),
  delete: <T>(path: string, options?: Omit<RequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(path, { ...options, method: 'DELETE' }),
  upload: <T>(path: string, formData: FormData) =>
    apiRequest<T>(path, { method: 'POST', formData }),
};

export function buildQuery(params: Record<string, string | number | boolean | undefined | null>): string {
  const entries = Object.entries(params).filter(
    ([, value]) => value !== undefined && value !== null && value !== '',
  );
  if (entries.length === 0) return '';
  return `?${entries
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join('&')}`;
}
