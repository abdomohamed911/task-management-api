import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, Block, BlockType, Page, PageMeta, SearchResult, TodoRow } from './api';

const TYPE_LABEL: Record<BlockType, string> = {
  heading1: 'Heading',
  heading2: 'Subheading',
  paragraph: 'Text',
  bulleted_list_item: 'Bullet',
  to_do: 'To-do',
};

const INSERT_TYPES: BlockType[] = ['paragraph', 'heading1', 'heading2', 'bulleted_list_item', 'to_do'];

type Todos = { todos: TodoRow[]; counts: { total: number; open: number } };

export default function App() {
  const [pages, setPages] = useState<PageMeta[]>([]);
  const [page, setPage] = useState<Page | null>(null);
  const [view, setView] = useState<'page' | 'todos'>('page');
  const [todos, setTodos] = useState<Todos | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<{ id: string; value: string } | null>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult | null>(null);
  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'error'>('saved');
  const [error, setError] = useState('');
  const [focusBlock, setFocusBlock] = useState<string | null>(null);
  const timers = useRef<Record<string, number>>({});

  const refreshPages = useCallback(async () => {
    const { pages: list } = await api.listPages();
    setPages(list);
    return list;
  }, []);

  const openPage = useCallback(async (id: string) => {
    const { page: loaded } = await api.getPage(id);
    setPage(loaded);
    setView('page');
    setSidebarOpen(false);
    setResults(null);
    setQuery('');
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const list = await refreshPages();
        if (list.length) await openPage(list[0].id);
      } catch (err) {
        setError((err as Error).message);
      }
    })();
  }, [refreshPages, openPage]);

  useEffect(() => {
    if (view !== 'todos') return;
    (async () => {
      try {
        setTodos(await api.todos());
      } catch (err) {
        setError((err as Error).message);
      }
    })();
  }, [view]);

  useEffect(() => {
    const text = query.trim();
    if (!text) {
      setResults(null);
      return;
    }
    const handle = window.setTimeout(async () => {
      try {
        setResults(await api.search(text));
      } catch (err) {
        setError((err as Error).message);
      }
    }, 250);
    return () => window.clearTimeout(handle);
  }, [query]);

  useEffect(() => {
    if (!focusBlock) return;
    const el = document.querySelector<HTMLTextAreaElement | HTMLInputElement>(
      `[data-block-id="${focusBlock}"]`
    );
    if (el) {
      el.focus();
      const end = el.value.length;
      el.setSelectionRange(end, end);
    }
    setFocusBlock(null);
  }, [focusBlock, page]);

  const schedule = useCallback((key: string, run: () => Promise<void>) => {
    setSaveState('saving');
    window.clearTimeout(timers.current[key]);
    timers.current[key] = window.setTimeout(async () => {
      try {
        await run();
        setSaveState('saved');
      } catch (err) {
        setSaveState('error');
        setError((err as Error).message);
      }
    }, 450);
  }, []);

  const onBlockText = useCallback(
    (block: Block, text: string) => {
      setPage((current) =>
        current
          ? { ...current, blocks: current.blocks.map((item) => (item.id === block.id ? { ...item, text } : item)) }
          : current
      );
      schedule(`block-${block.id}`, async () => {
        await api.updateBlock(block.id, { text });
      });
    },
    [schedule]
  );

  const onTitle = useCallback(
    (title: string) => {
      if (!page) return;
      setPage({ ...page, title });
      schedule(`page-${page.id}`, async () => {
        await api.renamePage(page.id, title);
        await refreshPages();
      });
    },
    [page, refreshPages, schedule]
  );

  const addBlock = useCallback(
    async (type: BlockType, afterBlockId?: string) => {
      if (!page) return;
      const { page: updated, block } = await api.addBlock(page.id, type, afterBlockId);
      setPage(updated);
      setFocusBlock(block.id);
    },
    [page]
  );

  const removeBlock = useCallback(
    async (block: Block, previous?: Block) => {
      if (!page) return;
      await api.deleteBlock(block.id);
      setPage({ ...page, blocks: page.blocks.filter((item) => item.id !== block.id) });
      if (previous) setFocusBlock(previous.id);
    },
    [page]
  );

  const move = useCallback(async (block: Block, direction: 'up' | 'down') => {
    const { page: updated } = await api.moveBlock(block.id, direction);
    setPage(updated);
  }, []);

  const toggleTodo = useCallback(
    async (block: Block, checked: boolean) => {
      setPage((current) =>
        current
          ? { ...current, blocks: current.blocks.map((item) => (item.id === block.id ? { ...item, checked } : item)) }
          : current
      );
      await api.updateBlock(block.id, { checked });
      await refreshPages();
    },
    [refreshPages]
  );

  const toggleTodoFromList = useCallback(
    async (row: TodoRow) => {
      setTodos((current) =>
        current
          ? {
              counts: {
                total: current.counts.total,
                open: current.counts.open + (row.checked ? 1 : -1),
              },
              todos: current.todos.map((item) =>
                item.blockId === row.blockId ? { ...item, checked: !item.checked } : item
              ),
            }
          : current
      );
      await api.updateBlock(row.blockId, { checked: !row.checked });
      setPage((current) =>
        current && current.id === row.pageId
          ? {
              ...current,
              blocks: current.blocks.map((item) =>
                item.id === row.blockId ? { ...item, checked: !row.checked } : item
              ),
            }
          : current
      );
      await refreshPages();
    },
    [refreshPages]
  );

  const createPage = useCallback(async () => {
    const { page: created } = await api.createPage('Untitled');
    await refreshPages();
    setPage(created);
    setView('page');
    setSidebarOpen(false);
    setResults(null);
    setQuery('');
    setRenaming({ id: created.id, value: created.title });
  }, [refreshPages]);

  const saveRename = useCallback(
    async (id: string, title: string) => {
      const clean = title.trim() || 'Untitled';
      setRenaming(null);
      setPage((current) => (current && current.id === id ? { ...current, title: clean } : current));
      await api.renamePage(id, clean);
      await refreshPages();
    },
    [refreshPages]
  );

  const removePage = useCallback(
    async (id: string) => {
      setMenuFor(null);
      if (!window.confirm('Delete this page and its blocks?')) return;
      await api.deletePage(id);
      const list = await refreshPages();
      if (page && page.id === id) {
        if (list.length) await openPage(list[0].id);
        else setPage(null);
      }
    },
    [openPage, page, refreshPages]
  );

  const openHit = useCallback(
    async (pageId: string, blockId?: string) => {
      await openPage(pageId);
      if (blockId) setFocusBlock(blockId);
    },
    [openPage]
  );

  const grouped = useMemo(() => {
    const groups = new Map<string, { title: string; rows: TodoRow[] }>();
    for (const row of todos?.todos || []) {
      const entry = groups.get(row.pageId) || { title: row.pageTitle, rows: [] };
      entry.rows.push(row);
      groups.set(row.pageId, entry);
    }
    return [...groups.entries()];
  }, [todos]);

  const totalOpen = pages.reduce((sum, item) => sum + item.openTodos, 0);

  return (
    <div className={`shell ${sidebarOpen ? 'sidebar-open' : ''}`}>
      <aside className="sidebar">
        <div className="sidebar-head">
          <span className="workspace-name">Workspace</span>
          <button className="icon-btn" aria-label="Close sidebar" onClick={() => setSidebarOpen(false)}>
            ×
          </button>
        </div>
        <input
          className="search"
          placeholder="Search pages and blocks"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label="Search pages and blocks"
        />
        {results ? (
          <div className="results">
            <p className="results-meta">
              {results.pages.length + results.blocks.length} results in {results.took} ms · {results.engine}
            </p>
            {results.pages.map((hit) => (
              <button key={hit.id} className="result" onClick={() => openHit(hit.id as string)}>
                <span className="result-page">{hit.snippet}</span>
                <span className="result-kind">page</span>
              </button>
            ))}
            {results.blocks.map((hit) => (
              <button key={hit.blockId} className="result" onClick={() => openHit(hit.pageId, hit.blockId)}>
                <span className="result-page">{hit.pageTitle}</span>
                <span className="result-text">{hit.snippet}</span>
              </button>
            ))}
            {results.pages.length + results.blocks.length === 0 && (
              <p className="empty">Nothing matches that yet.</p>
            )}
          </div>
        ) : (
          <nav className="page-list">
            <button
              className={`nav-row ${view === 'todos' ? 'active' : ''}`}
              onClick={() => {
                setView('todos');
                setSidebarOpen(false);
              }}
            >
              <span className="nav-icon">☑</span>
              <span className="nav-title">All to-dos</span>
              <span className="badge">{totalOpen}</span>
            </button>
            {pages.map((item) => (
              <div key={item.id} className={`nav-row ${page?.id === item.id && view === 'page' ? 'active' : ''}`}>
                {renaming && renaming.id === item.id ? (
                  <input
                    className="rename-input"
                    autoFocus
                    value={renaming.value}
                    onChange={(event) => setRenaming({ id: item.id, value: event.target.value })}
                    onBlur={() => saveRename(item.id, renaming.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') saveRename(item.id, renaming.value);
                      if (event.key === 'Escape') setRenaming(null);
                    }}
                  />
                ) : (
                  <>
                    <button className="nav-main" onClick={() => openPage(item.id)}>
                      <span className="nav-icon">{item.icon || '▦'}</span>
                      <span className="nav-title">{item.title}</span>
                      {item.openTodos > 0 && <span className="badge">{item.openTodos}</span>}
                    </button>
                    <button
                      className="icon-btn menu-btn"
                      aria-label={`Actions for ${item.title}`}
                      onClick={() => setMenuFor(menuFor === item.id ? null : item.id)}
                    >
                      ⋯
                    </button>
                    {menuFor === item.id && (
                      <div className="menu">
                        <button
                          onClick={() => {
                            setRenaming({ id: item.id, value: item.title });
                            setMenuFor(null);
                          }}
                        >
                          Rename
                        </button>
                        <button className="danger" onClick={() => removePage(item.id)}>
                          Delete
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            ))}
          </nav>
        )}
        <button className="new-page" onClick={createPage}>
          + New page
        </button>
      </aside>

      <main className="main">
        <header className="topbar">
          <button className="icon-btn burger" aria-label="Open sidebar" onClick={() => setSidebarOpen(true)}>
            ☰
          </button>
          <span className="save-state">
            {saveState === 'saving' ? 'Saving' : saveState === 'error' ? 'Not saved' : 'Saved'}
          </span>
          <a className="topbar-link" href="/original">
            Original API
          </a>
        </header>

        {error && (
          <div className="error" role="alert">
            {error}
            <button className="icon-btn" onClick={() => setError('')} aria-label="Dismiss">
              ×
            </button>
          </div>
        )}

        {view === 'todos' ? (
          <section className="todos">
            <h1>All to-dos</h1>
            <p className="muted">
              {todos ? `${todos.counts.open} open of ${todos.counts.total} across ${pages.length} pages` : 'Loading'}
            </p>
            {grouped.map(([pageId, group]) => (
              <div key={pageId} className="todo-group">
                <button className="todo-group-title" onClick={() => openPage(pageId)}>
                  {group.title}
                </button>
                {group.rows.map((row) => (
                  <label key={row.blockId} className={`todo-row ${row.checked ? 'done' : ''}`}>
                    <input type="checkbox" checked={row.checked} onChange={() => toggleTodoFromList(row)} />
                    <span>{row.text || 'Untitled to-do'}</span>
                  </label>
                ))}
              </div>
            ))}
            {todos && todos.todos.length === 0 && <p className="empty">No to-dos yet. Add one on any page.</p>}
          </section>
        ) : page ? (
          <section className="page">
            <input
              className="page-title"
              value={page.title}
              onChange={(event) => onTitle(event.target.value)}
              aria-label="Page title"
            />
            <div className="blocks">
              {page.blocks.map((block, index) => (
                <BlockRow
                  key={block.id}
                  block={block}
                  onText={(text) => onBlockText(block, text)}
                  onToggle={(checked) => toggleTodo(block, checked)}
                  onEnter={() =>
                    addBlock(
                      block.type === 'bulleted_list_item' || block.type === 'to_do' ? block.type : 'paragraph',
                      block.id
                    )
                  }
                  onEmptyBackspace={() => removeBlock(block, page.blocks[index - 1])}
                  onMove={(direction) => move(block, direction)}
                  canMoveUp={index > 0}
                  canMoveDown={index < page.blocks.length - 1}
                  onDelete={() => removeBlock(block, page.blocks[index - 1])}
                />
              ))}
            </div>
            <div className="insert-row">
              {INSERT_TYPES.map((type) => (
                <button key={type} className="insert-btn" onClick={() => addBlock(type)}>
                  + {TYPE_LABEL[type]}
                </button>
              ))}
            </div>
          </section>
        ) : (
          <section className="empty-state">
            <h1>No page open</h1>
            <p>Create a page to start writing.</p>
            <button className="new-page" onClick={createPage}>
              + New page
            </button>
          </section>
        )}
      </main>
      {sidebarOpen && <div className="scrim" onClick={() => setSidebarOpen(false)} />}
    </div>
  );
}

type BlockRowProps = {
  block: Block;
  onText: (text: string) => void;
  onToggle: (checked: boolean) => void;
  onEnter: () => void;
  onEmptyBackspace: () => void;
  onMove: (direction: 'up' | 'down') => void;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onDelete: () => void;
};

function BlockRow(props: BlockRowProps) {
  const { block } = props;
  const isHeading = block.type === 'heading1' || block.type === 'heading2';
  const shared = {
    value: block.text,
    placeholder: isHeading ? 'Heading' : block.type === 'to_do' ? 'To-do' : 'Write something',
    onChange: (event: { target: { value: string } }) => props.onText(event.target.value),
    onKeyDown: (event: React.KeyboardEvent<HTMLTextAreaElement | HTMLInputElement>) => {
      if (event.key === 'Enter' && !event.shiftKey && !isHeading) {
        event.preventDefault();
        props.onEnter();
      }
      if (event.key === 'Backspace' && !block.text) {
        event.preventDefault();
        props.onEmptyBackspace();
      }
    },
  };

  return (
    <div className={`block block-${block.type}`} data-block-row={block.id}>
      <div className="block-grip">
        <button
          className="icon-btn tiny"
          aria-label="Move up"
          disabled={!props.canMoveUp}
          onClick={() => props.onMove('up')}
        >
          ↑
        </button>
        <button
          className="icon-btn tiny"
          aria-label="Move down"
          disabled={!props.canMoveDown}
          onClick={() => props.onMove('down')}
        >
          ↓
        </button>
        <button className="icon-btn tiny" aria-label="Delete block" onClick={props.onDelete}>
          ×
        </button>
      </div>
      {block.type === 'to_do' && (
        <input
          type="checkbox"
          className="todo-check"
          checked={block.checked}
          onChange={(event) => props.onToggle(event.target.checked)}
          aria-label={`Done: ${block.text || 'to-do'}`}
        />
      )}
      {block.type === 'bulleted_list_item' && <span className="bullet">•</span>}
      {isHeading ? (
        <input
          className={`block-input ${block.type}`}
          data-block-id={block.id}
          {...shared}
          aria-label={TYPE_LABEL[block.type]}
        />
      ) : (
        <AutoTextarea
          className={`block-input ${block.type} ${block.checked ? 'done' : ''}`}
          data-block-id={block.id}
          {...shared}
          aria-label={TYPE_LABEL[block.type]}
        />
      )}
    </div>
  );
}

function AutoTextarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { value: string }) {
  const ref = useRef<HTMLTextAreaElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [props.value]);
  return <textarea ref={ref} rows={1} {...props} />;
}
