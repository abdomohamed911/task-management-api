export type BlockType = 'heading1' | 'heading2' | 'paragraph' | 'bulleted_list_item' | 'to_do';

export type Block = {
  id: string;
  type: BlockType;
  text: string;
  checked: boolean;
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

export type SearchHit = {
  id?: string;
  blockId?: string;
  pageId: string;
  pageTitle?: string;
  title?: string;
  type?: BlockType;
  checked?: boolean;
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
};

const BASE = '/api/workspace';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.message || `Request failed (${response.status})`);
  }
  return (await response.json()) as T;
}

export const api = {
  listPages: () => request<{ pages: PageMeta[] }>('/pages'),
  getPage: (id: string) => request<{ page: Page }>(`/pages/${id}`),
  createPage: (title: string) =>
    request<{ page: Page }>('/pages', { method: 'POST', body: JSON.stringify({ title }) }),
  renamePage: (id: string, title: string) =>
    request<{ page: Page }>(`/pages/${id}`, { method: 'PATCH', body: JSON.stringify({ title }) }),
  deletePage: (id: string) => request<{ deleted: boolean }>(`/pages/${id}`, { method: 'DELETE' }),
  addBlock: (pageId: string, type: BlockType, afterBlockId?: string) =>
    request<{ page: Page; block: Block }>(`/pages/${pageId}/blocks`, {
      method: 'POST',
      body: JSON.stringify({ type, text: '', afterBlockId }),
    }),
  updateBlock: (id: string, patch: { text?: string; checked?: boolean; type?: BlockType }) =>
    request<{ page: Page; block: Block }>(`/blocks/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  deleteBlock: (id: string) => request<{ deleted: boolean }>(`/blocks/${id}`, { method: 'DELETE' }),
  moveBlock: (id: string, direction: 'up' | 'down') =>
    request<{ page: Page; moved: boolean }>(`/blocks/${id}/move`, {
      method: 'POST',
      body: JSON.stringify({ direction }),
    }),
  search: (q: string) => request<SearchResult>(`/search?q=${encodeURIComponent(q)}`),
  todos: () => request<{ todos: TodoRow[]; counts: { total: number; open: number } }>('/todos'),
};
