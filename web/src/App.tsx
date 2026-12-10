import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ApiError,
  Block,
  BlockType,
  Page,
  PageMeta,
  Priority,
  TodoRow,
  User,
  api,
  setAuthToken,
} from './api';
import { useSortable } from './lib/sortable';
import AuthScreen from './components/AuthScreen';
import Sidebar, { View } from './components/Sidebar';
import BlockRow from './components/BlockRow';
import TimerBar, { TimerState } from './components/TimerBar';
import TodosView from './components/TodosView';
import CalendarView from './components/CalendarView';

const TOKEN_KEY = 'workspace.token';
const DARK_KEY = 'workspace.dark';
const FOCUS_MINUTES = 25;

const INSERT_TYPES: BlockType[] = ['paragraph', 'to_do', 'heading1', 'heading2', 'bulleted_list_item'];
const INSERT_LABEL: Record<BlockType, string> = {
  paragraph: 'Text',
  to_do: 'To-do',
  heading1: 'Heading',
  heading2: 'Subheading',
  bulleted_list_item: 'Bullet',
};

type Patch = { text?: string; checked?: boolean; priority?: Priority; dueDate?: string; tags?: string[] };

export default function App() {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [pages, setPages] = useState<PageMeta[]>([]);
  const [page, setPage] = useState<Page | null>(null);
  const [view, setView] = useState<View>('page');
  const [todos, setTodos] = useState<{ todos: TodoRow[]; counts: { total: number; open: number } } | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [dark, setDark] = useState(() => localStorage.getItem(DARK_KEY) === '1');
  const [timer, setTimer] = useState<TimerState | null>(null);
  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'error'>('saved');
  const [error, setError] = useState('');
  const [focusBlock, setFocusBlock] = useState<string | null>(null);
  const timers = useRef<Record<string, number>>({});

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    localStorage.setItem(DARK_KEY, dark ? '1' : '0');
  }, [dark]);

  const handleError = useCallback((err: unknown) => {
    const status = err instanceof ApiError ? err.status : 0;
    if (status === 401) {
      localStorage.removeItem(TOKEN_KEY);
      setAuthToken(null);
      setToken(null);
      setUser(null);
      setPages([]);
      setPage(null);
      setTimer(null);
      setError('Your session expired. Please log in again.');
      return;
    }
    setError((err as Error).message || 'Something went wrong.');
  }, []);

  const refreshPages = useCallback(async () => {
    const { pages: list } = await api.listPages();
    setPages(list);
    return list;
  }, []);

  const loadTodos = useCallback(async () => {
    setTodos(await api.todos());
  }, []);

  const openPage = useCallback(async (id: string) => {
    const { page: loaded } = await api.getPage(id);
    setPage(loaded);
    setView('page');
    setSidebarOpen(false);
  }, []);

  useEffect(() => {
    (async () => {
      if (!token) {
        setReady(true);
        return;
      }
      setAuthToken(token);
      try {
        const { user: me } = await api.me();
        setUser(me);
        const list = await refreshPages();
        if (list.length) await openPage(list[0].id);
      } catch (err) {
        handleError(err);
      } finally {
        setReady(true);
      }
    })();
  }, [token, refreshPages, openPage, handleError]);

  useEffect(() => {
    if (!user) return;
    loadTodos().catch(handleError);
  }, [user, loadTodos, handleError]);

  useEffect(() => {
    if (!focusBlock) return;
    const el = document.querySelector<HTMLTextAreaElement | HTMLInputElement>(`[data-block-id="${focusBlock}"]`);
    if (el) {
      el.focus();
      const end = el.value.length;
      el.setSelectionRange(end, end);
    }
    setFocusBlock(null);
  }, [focusBlock, page]);

  // The countdown runs off a deadline rather than counting ticks, so a phone
  // that sleeps mid session still shows the real time left.
  const running = timer ? timer.running : false;
  const timerKey = timer ? timer.blockId : '';
  useEffect(() => {
    if (!running) return;
    const deadline = Date.now() + timer!.remaining * 1000;
    const handle = window.setInterval(() => {
      setTimer((current) => {
        if (!current || !current.running) return current;
        const left = Math.max(0, Math.round((deadline - Date.now()) / 1000));
        if (left <= 0) return { ...current, remaining: 0, running: false };
        return { ...current, remaining: left };
      });
    }, 500);
    return () => window.clearInterval(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, timerKey]);

  const schedule = useCallback(
    (key: string, run: () => Promise<void>) => {
      setSaveState('saving');
      window.clearTimeout(timers.current[key]);
      timers.current[key] = window.setTimeout(async () => {
        try {
          await run();
          setSaveState('saved');
        } catch (err) {
          setSaveState('error');
          handleError(err);
        }
      }, 450);
    },
    [handleError]
  );

  const patchBlock = useCallback(
    (block: Block, patch: Patch) => {
      setPage((current) =>
        current
          ? { ...current, blocks: current.blocks.map((item) => (item.id === block.id ? { ...item, ...patch } : item)) }
          : current
      );
      setTodos((current) =>
        current
          ? {
              counts: current.counts,
              todos: current.todos.map((row) => (row.blockId === block.id ? { ...row, ...patch } : row)),
            }
          : current
      );
      schedule(`block-${block.id}`, async () => {
        await api.updateBlock(block.id, patch);
        if (patch.checked !== undefined || patch.priority || patch.dueDate !== undefined) {
          await loadTodos();
          await refreshPages();
        }
      });
    },
    [schedule, loadTodos, refreshPages]
  );

  const toggleRow = useCallback(
    async (row: TodoRow) => {
      const next = !row.checked;
      setTodos((current) =>
        current
          ? {
              counts: { total: current.counts.total, open: current.counts.open + (next ? -1 : 1) },
              todos: current.todos.map((item) => (item.blockId === row.blockId ? { ...item, checked: next } : item)),
            }
          : current
      );
      setPage((current) =>
        current && current.id === row.pageId
          ? { ...current, blocks: current.blocks.map((item) => (item.id === row.blockId ? { ...item, checked: next } : item)) }
          : current
      );
      try {
        await api.updateBlock(row.blockId, { checked: next });
        await refreshPages();
      } catch (err) {
        handleError(err);
      }
    },
    [refreshPages, handleError]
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
      try {
        const { page: updated, block } = await api.addBlock(page.id, type, afterBlockId);
        setPage(updated);
        setFocusBlock(block.id);
        await refreshPages();
      } catch (err) {
        handleError(err);
      }
    },
    [page, refreshPages, handleError]
  );

  const removeBlock = useCallback(
    async (block: Block, previous?: Block) => {
      if (!page) return;
      try {
        await api.deleteBlock(block.id);
        setPage({ ...page, blocks: page.blocks.filter((item) => item.id !== block.id) });
        if (previous) setFocusBlock(previous.id);
        await loadTodos();
        await refreshPages();
      } catch (err) {
        handleError(err);
      }
    },
    [page, loadTodos, refreshPages, handleError]
  );

  const moveBlock = useCallback(
    async (block: Block, direction: 'up' | 'down') => {
      try {
        const { page: updated } = await api.moveBlock(block.id, direction);
        setPage(updated);
      } catch (err) {
        handleError(err);
      }
    },
    [handleError]
  );

  const blockIds = useMemo(() => (page ? page.blocks.map((block) => block.id) : []), [page]);
  const commitBlockOrder = useCallback(
    async (orderedIds: string[]) => {
      if (!page) return;
      try {
        const { page: updated } = await api.reorderBlocks(page.id, orderedIds);
        setPage(updated);
      } catch (err) {
        handleError(err);
      }
    },
    [page, handleError]
  );
  const blockSortable = useSortable(page ? `blocks-${page.id}` : 'blocks', blockIds, commitBlockOrder);

  const commitPageOrder = useCallback(
    async (orderedIds: string[]) => {
      try {
        const { pages: list } = await api.reorderPages(orderedIds);
        setPages(list);
      } catch (err) {
        handleError(err);
      }
    },
    [handleError]
  );

  const newPage = useCallback(async () => {
    try {
      const { page: created } = await api.createPage('Untitled');
      await refreshPages();
      setPage(created);
      setView('page');
      setSidebarOpen(false);
    } catch (err) {
      handleError(err);
    }
  }, [refreshPages, handleError]);

  const renamePage = useCallback(
    async (id: string, title: string) => {
      const clean = title.trim() || 'Untitled';
      setPage((current) => (current && current.id === id ? { ...current, title: clean } : current));
      try {
        await api.renamePage(id, clean);
        await refreshPages();
      } catch (err) {
        handleError(err);
      }
    },
    [refreshPages, handleError]
  );

  const deletePage = useCallback(
    async (id: string) => {
      if (!window.confirm('Delete this page and its blocks?')) return;
      try {
        await api.deletePage(id);
        const list = await refreshPages();
        await loadTodos();
        if (page && page.id === id) {
          if (list.length) await openPage(list[0].id);
          else setPage(null);
        }
      } catch (err) {
        handleError(err);
      }
    },
    [page, refreshPages, openPage, loadTodos, handleError]
  );

  const openTask = useCallback(
    async (row: TodoRow) => {
      await openPage(row.pageId);
      setFocusBlock(row.blockId);
    },
    [openPage]
  );

  const startTimer = useCallback((blockId: string, label: string, pageId: string) => {
    setTimer({ blockId, label, pageId, total: FOCUS_MINUTES * 60, remaining: FOCUS_MINUTES * 60, running: true });
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setAuthToken(null);
    setToken(null);
    setUser(null);
    setPages([]);
    setPage(null);
    setTimer(null);
    setReady(true);
  }, []);

  const onAuthed = useCallback((nextToken: string, nextUser: User) => {
    localStorage.setItem(TOKEN_KEY, nextToken);
    setToken(nextToken);
    setUser(nextUser);
    setError('');
  }, []);

  useEffect(() => {
    if (!user) return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = !!target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);
      if (event.key === 'Escape' && timer) setTimer(null);
      if (!typing && event.key.toLowerCase() === 'n' && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault();
        newPage();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [user, timer, newPage]);

  if (!ready) return <div className="boot">Loading your workspace...</div>;

  if (!token || !user) {
    return (
      <div className="app-root">
        {error && <div className="error global">{error}</div>}
        <AuthScreen onAuthed={onAuthed} />
      </div>
    );
  }

  const openCount = todos ? todos.counts.open : pages.reduce((sum, item) => sum + item.openTodos, 0);
  const byId = new Map(page ? page.blocks.map((block) => [block.id, block]) : []);
  const orderedBlocks = blockSortable.order.map((id) => byId.get(id)).filter(Boolean) as Block[];
  const list = orderedBlocks.length === blockIds.length ? orderedBlocks : page ? page.blocks : [];

  return (
    <div className={`shell ${sidebarOpen ? 'sidebar-open' : ''}`}>
      <Sidebar
        pages={pages}
        activePageId={page ? page.id : null}
        view={view}
        openTodos={openCount}
        user={user}
        dark={dark}
        onClose={() => setSidebarOpen(false)}
        onOpenPage={(id) => {
          openPage(id).catch(handleError);
        }}
        onNewPage={() => {
          newPage();
        }}
        onRenamePage={(id, title) => {
          renamePage(id, title);
        }}
        onDeletePage={(id) => {
          deletePage(id);
        }}
        onReorder={(ids) => {
          commitPageOrder(ids);
        }}
        onView={(next) => {
          setView(next);
          setSidebarOpen(false);
        }}
        onToggleDark={() => setDark((value) => !value)}
        onLogout={logout}
        onOpenBlock={(pageId, blockId) => {
          openPage(pageId)
            .then(() => {
              if (blockId) setFocusBlock(blockId);
            })
            .catch(handleError);
        }}
      />

      <main className="main">
        <header className="topbar">
          <button className="icon-btn burger" aria-label="Open sidebar" onClick={() => setSidebarOpen(true)}>
            ☰
          </button>
          <span className={`save-state ${saveState}`}>
            {saveState === 'saving' ? 'Saving...' : saveState === 'error' ? 'Not saved' : 'Saved'}
          </span>
        </header>

        {error && (
          <div className="error" role="alert">
            <span>{error}</span>
            <button className="icon-btn" onClick={() => setError('')} aria-label="Dismiss">
              ×
            </button>
          </div>
        )}

        {view === 'todos' && todos && (
          <TodosView
            todos={todos.todos}
            counts={todos.counts}
            onToggle={(row) => {
              toggleRow(row);
            }}
            onOpen={(row) => {
              openTask(row).catch(handleError);
            }}
            onFocus={(row) => startTimer(row.blockId, row.text, row.pageId)}
          />
        )}

        {view === 'calendar' && todos && (
          <CalendarView
            todos={todos.todos}
            onToggle={(row) => {
              toggleRow(row);
            }}
            onOpen={(row) => {
              openTask(row).catch(handleError);
            }}
          />
        )}

        {view === 'page' && page && (
          <section className="page">
            <input
              className="page-title"
              value={page.title}
              onChange={(event) => onTitle(event.target.value)}
              aria-label="Page title"
            />
            <p className="page-meta">
              {page.blocks.filter((block) => block.type === 'to_do').length} tasks,{' '}
              {page.blocks.filter((block) => block.type === 'to_do' && block.checked).length} done
            </p>
            <div className="blocks" data-drag-scope={`blocks-${page.id}`}>
              {list.map((block, index) => (
                <BlockRow
                  key={block.id}
                  block={block}
                  dragging={blockSortable.draggingId === block.id}
                  dragHandlers={{ onPointerDown: blockSortable.onPointerDown(block.id) }}
                  onPatch={(patch) => patchBlock(block, patch)}
                  onEnter={() => {
                    addBlock(block.type === 'to_do' || block.type === 'bulleted_list_item' ? block.type : 'paragraph', block.id);
                  }}
                  onEmptyBackspace={() => {
                    removeBlock(block, list[index - 1]);
                  }}
                  onDelete={() => {
                    removeBlock(block, list[index - 1]);
                  }}
                  onMove={(direction) => {
                    moveBlock(block, direction);
                  }}
                  canMoveUp={index > 0}
                  canMoveDown={index < list.length - 1}
                  onFocusTask={() => startTimer(block.id, block.text, page.id)}
                />
              ))}
            </div>
            {page.blocks.length === 0 && (
              <p className="empty-state-small">This page is empty. Add a block below and start writing.</p>
            )}
            <div className="insert-row">
              {INSERT_TYPES.map((type) => (
                <button key={type} className="insert-btn" onClick={() => addBlock(type)}>
                  + {INSERT_LABEL[type]}
                </button>
              ))}
            </div>
          </section>
        )}

        {view === 'page' && !page && (
          <section className="empty-state">
            <h1>No page open</h1>
            <p>Create a page to start writing.</p>
            <button className="new-page" onClick={newPage}>
              + New page
            </button>
          </section>
        )}
      </main>

      {timer && (
        <TimerBar
          timer={timer}
          onToggle={() => setTimer({ ...timer, running: !timer.running })}
          onReset={() => setTimer({ ...timer, remaining: timer.total, running: false })}
          onExtend={() => setTimer({ ...timer, total: timer.total + 300, remaining: 300, running: true })}
          onClose={() => setTimer(null)}
        />
      )}

      {sidebarOpen && <div className="scrim" onClick={() => setSidebarOpen(false)} />}
    </div>
  );
}
