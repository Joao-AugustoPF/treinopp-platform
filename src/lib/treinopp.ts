import type { components } from '../../backend/clientes/api';

export type Api = components['schemas'];
export type Page<T> = { items: T[]; total: number };
export type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  body?: unknown;
  idempotencyKey?: string;
  signal?: AbortSignal;
};

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function academyPath(id: number | string, path = '') {
  if (!/^[1-9]\d*$/.test(String(id))) throw new Error('Selecione uma academia válida.');
  return `/academias/${id}${path}`;
}

export function apiUrl(path: string) {
  const [resource] = path.split('?', 1);
  if (!/^\/(?:[\w-]+\/)*[\w-]+$/.test(resource) || path.includes('#')) {
    throw new Error('Rota inválida.');
  }
  return `/api/v1${resource}/${path.slice(resource.length)}`;
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const url = apiUrl(path);
  const { body, idempotencyKey, signal, method = 'GET' } = options;
  const headers = new Headers({ Accept: 'application/json' });
  if (idempotencyKey) headers.set('Idempotency-Key', idempotencyKey);
  if (body !== undefined && !(body instanceof Blob))
    headers.set('Content-Type', 'application/json');

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      signal,
      headers,
      credentials: 'same-origin',
      cache: 'no-store',
      redirect: 'error',
      body: body instanceof Blob ? body : JSON.stringify(body),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ApiError(0, 'conexao', 'Falha de conexão. Tente novamente.');
  }
  if (response.status === 204) return undefined as T;
  const json = response.headers.get('content-type')?.includes('application/json');
  const data = json ? await response.json() : undefined;
  if (!response.ok) {
    if (response.status === 401 && path !== '/me' && typeof window !== 'undefined') {
      window.dispatchEvent(new Event('treinopp:expired'));
    }
    throw new ApiError(
      response.status,
      data?.code ?? 'erro_http',
      data?.message ?? 'Falha ao concluir a operação.'
    );
  }
  if (!json)
    throw new ApiError(502, 'resposta_invalida', 'A API retornou uma resposta inesperada.');
  return data as T;
}

export async function pages<T>(path: string, signal?: AbortSignal) {
  const rows: T[] = [];
  const prefix = path + (path.includes('?') ? '&' : '?') + 'pageSize=100&page=';
  for (let page = 0; ; page += 1) {
    const result = await request<Page<T>>(prefix + page, { signal });
    rows.push(...result.items);
    if (!result.items.length || rows.length >= result.total) return rows;
  }
}

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Não foi possível concluir a operação.';
}
