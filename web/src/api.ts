export type BlockType = 'heading1' | 'heading2' | 'paragraph' | 'bulleted_list_item' | 'to_do';
export type Priority = 'low' | 'medium' | 'high';

export type Block = {
  id: string;
  type: BlockType;
  text: string;
  checked: boolean;
  priority: Priority;
  dueDate: string;
  tags: string[];
};

export type PageMeta = {
  id: string;
  title: string;
  icon: string;
  updatedAt: string;
  blockCount: number;
  openTodos: number;
};

export type Page = PageMeta & { blocks: Block[] };

export type User = { id: string; email: string; guest: boolean; createdAt: string };

export type SearchHit = {
  id?: string;
  blockId?: string;
  pageId: string;
  pageTitle?: string;
  title?: string;
  type?: BlockType;
  checked?: boolean;
  priority?: Priority;
  dueDate?: string;
  text?: string;
  snippet: string;
  score: number;
};

export type SearchResult = {
  query: string;
  terms: string[];
  engine: string;
  took: number;
  pages: SearchHit[];
  blocks: SearchHit[];
};

export type TodoRow = {
  blockId: string;
  pageId: string;
  pageTitle: string;
  text: string;
  checked: boolean;
  priority: Priority;
  dueDate: string;
  tags: string[];
};

const BASE = '/api';

let authToken: string | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      ...(init?.headers || {}),
    },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new ApiError(response.status, body.message || `Request failed (${response.status})`);
  }
  return (await response.json()) as T;
}

export const api = {
  signup: (email: string, password: string) =>
    request<{ token: string; user: User }>('/auth/signup', { method: 'POST', body: JSON.stringify({ email, password }) }),
  login: (email: string, password: string) =>
    request<{ token: string; user: User }>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  guest: () => request<{ token: string; user: User }>('/auth/guest', { method: 'POST' }),
  me: () => request<{ user: User }>('/auth/me'),

  listPages: () => request<{ pages: PageMeta[] }>('/workspace/pages'),
  getPage: (id: string) => request<{ page: Page }>(`/workspace/pages/${id}`),
  createPage: (title: string) =>
    request<{ page: Page }>('/workspace/pages', { method: 'POST', body: JSON.stringify({ title }) }),
  renamePage: (id: string, title: string) =>
    request<{ page: Page }>(`/workspace/pages/${id}`, { method: 'PATCH', body: JSON.stringify({ title }) }),
  deletePage: (id: string) => request<{ deleted: boolean }>(`/workspace/pages/${id}`, { method: 'DELETE' }),
  reorderPages: (orderedIds: string[]) =>
    request<{ pages: PageMeta[] }>('/workspace/pages/reorder', {
      method: 'POST',
      body: JSON.stringify({ orderedIds }),
    }),

  addBlock: (pageId: string, type: BlockType, afterBlockId?: string) =>
    request<{ page: Page; block: Block }>(`/workspace/pages/${pageId}/blocks`, {
      method: 'POST',
      body: JSON.stringify({ type, text: '', afterBlockId }),
    }),
  updateBlock: (
    id: string,
    patch: { text?: string; checked?: boolean; type?: BlockType; priority?: Priority; dueDate?: string; tags?: string[] }
  ) =>
    request<{ page: Page; block: Block }>(`/workspace/blocks/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  deleteBlock: (id: string) => request<{ deleted: boolean }>(`/workspace/blocks/${id}`, { method: 'DELETE' }),
  moveBlock: (id: string, direction: 'up' | 'down') =>
    request<{ page: Page; moved: boolean }>(`/workspace/blocks/${id}/move`, {
      method: 'POST',
      body: JSON.stringify({ direction }),
    }),
  reorderBlocks: (pageId: string, orderedIds: string[]) =>
    request<{ page: Page }>(`/workspace/pages/${pageId}/blocks/reorder`, {
      method: 'POST',
      body: JSON.stringify({ orderedIds }),
    }),

  search: (q: string) => request<SearchResult>(`/workspace/search?q=${encodeURIComponent(q)}`),
  todos: () => request<{ todos: TodoRow[]; counts: { total: number; open: number } }>('/workspace/todos'),
};

export const PRIORITY_LABEL: Record<Priority, string> = { low: 'Low', medium: 'Medium', high: 'High' };
export const PRIORITY_ORDER: Priority[] = ['low', 'medium', 'high'];

export function today(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function dueState(dueDate: string): 'none' | 'overdue' | 'today' | 'soon' | 'later' {
  if (!dueDate) return 'none';
  const now = today();
  if (dueDate < now) return 'overdue';
  if (dueDate === now) return 'today';
  const days = (new Date(`${dueDate}T00:00:00`).getTime() - new Date(`${now}T00:00:00`).getTime()) / 86400000;
  return days <= 3 ? 'soon' : 'later';
}

export function formatDue(dueDate: string): string {
  if (!dueDate) return '';
  const state = dueState(dueDate);
  if (state === 'today') return 'Today';
  if (state === 'overdue') return `Overdue ${dueDate.slice(5)}`;
  return new Date(`${dueDate}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
