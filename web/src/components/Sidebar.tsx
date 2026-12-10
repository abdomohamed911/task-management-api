import { useEffect, useMemo, useRef, useState } from 'react';
import { api, PageMeta, SearchResult, User } from '../api';
import { useSortable } from '../lib/sortable';

export type View = 'page' | 'todos' | 'calendar';

type Props = {
  pages: PageMeta[];
  activePageId: string | null;
  view: View;
  openTodos: number;
  user: User | null;
  dark: boolean;
  onClose: () => void;
  onOpenPage: (id: string) => void;
  onNewPage: () => void;
  onRenamePage: (id: string, title: string) => void;
  onDeletePage: (id: string) => void;
  onReorder: (ids: string[]) => void;
  onView: (view: View) => void;
  onToggleDark: () => void;
  onLogout: () => void;
  onOpenBlock: (pageId: string, blockId?: string) => void;
};

export default function Sidebar(props: Props) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult | null>(null);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<{ id: string; value: string } | null>(null);
  const searchBox = useRef<HTMLInputElement | null>(null);

  const ids = useMemo(() => props.pages.map((page) => page.id), [props.pages]);
  const { order, draggingId, onPointerDown } = useSortable('pages', ids, props.onReorder);
  const byId = useMemo(() => new Map(props.pages.map((page) => [page.id, page])), [props.pages]);
  const orderedPages = order.map((id) => byId.get(id)).filter(Boolean) as PageMeta[];

  useEffect(() => {
    const text = query.trim();
    if (!text) {
      setResults(null);
      return;
    }
    const handle = window.setTimeout(async () => {
      try {
        setResults(await api.search(text));
      } catch (error) {
        setResults(null);
      }
    }, 220);
    return () => window.clearTimeout(handle);
  }, [query]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchBox.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <aside className="sidebar" aria-label="Pages">
      <div className="sidebar-head">
        <span className="workspace-name">Workspace</span>
        <div className="sidebar-head-actions">
          <button
            className="icon-btn"
            aria-label={props.dark ? 'Switch to light mode' : 'Switch to dark mode'}
            onClick={props.onToggleDark}
          >
            {props.dark ? '☀' : '☾'}
          </button>
          <button className="icon-btn close-sidebar" aria-label="Close sidebar" onClick={props.onClose}>
            ×
          </button>
        </div>
      </div>

      <input
        ref={searchBox}
        className="search"
        placeholder="Search pages and tasks"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        aria-label="Search pages and tasks"
      />

      {results ? (
        <div className="results">
          <p className="results-meta">
            {results.pages.length + results.blocks.length} results in {results.took} ms
          </p>
          {results.pages.map((hit) => (
            <button
              key={hit.id}
              className="result"
              onClick={() => {
                props.onOpenBlock(hit.id as string);
                setQuery('');
              }}
            >
              <span className="result-page">{hit.snippet}</span>
              <span className="result-kind">page</span>
            </button>
          ))}
          {results.blocks.map((hit) => (
            <button
              key={hit.blockId}
              className="result"
              onClick={() => {
                props.onOpenBlock(hit.pageId, hit.blockId);
                setQuery('');
              }}
            >
              <span className="result-page">{hit.pageTitle}</span>
              <span className="result-text">{hit.snippet}</span>
            </button>
          ))}
          {results.pages.length + results.blocks.length === 0 && <p className="empty">Nothing matches that yet.</p>}
        </div>
      ) : (
        <nav className="page-list" data-drag-scope="pages">
          <button className={`nav-row static ${props.view === 'todos' ? 'active' : ''}`} onClick={() => props.onView('todos')}>
            <span className="nav-icon">☑</span>
            <span className="nav-title">All tasks</span>
            <span className="badge">{props.openTodos}</span>
          </button>
          <button className={`nav-row static ${props.view === 'calendar' ? 'active' : ''}`} onClick={() => props.onView('calendar')}>
            <span className="nav-icon">▦</span>
            <span className="nav-title">Calendar</span>
          </button>
          <p className="nav-heading">Pages</p>
          {orderedPages.map((page) => (
            <div
              key={page.id}
              data-drag-id={page.id}
              className={`nav-row ${props.activePageId === page.id && props.view === 'page' ? 'active' : ''} ${
                draggingId === page.id ? 'dragging' : ''
              }`}
            >
              {renaming && renaming.id === page.id ? (
                <input
                  className="rename-input"
                  autoFocus
                  value={renaming.value}
                  onChange={(event) => setRenaming({ id: page.id, value: event.target.value })}
                  onBlur={() => {
                    props.onRenamePage(page.id, renaming.value);
                    setRenaming(null);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      props.onRenamePage(page.id, renaming.value);
                      setRenaming(null);
                    }
                    if (event.key === 'Escape') setRenaming(null);
                  }}
                />
              ) : (
                <>
                  <button
                    className="grip page-grip"
                    aria-label={`Drag ${page.title} to reorder`}
                    onPointerDown={onPointerDown(page.id)}
                  >
                    <span className="grip-dots" aria-hidden="true" />
                  </button>
                  <button className="nav-main" onClick={() => props.onOpenPage(page.id)}>
                    <span className="nav-icon">{page.icon || '▦'}</span>
                    <span className="nav-title">{page.title}</span>
                    {page.openTodos > 0 && <span className="badge">{page.openTodos}</span>}
                  </button>
                  <button
                    className="icon-btn menu-btn"
                    aria-label={`Actions for ${page.title}`}
                    onClick={() => setMenuFor(menuFor === page.id ? null : page.id)}
                  >
                    ⋯
                  </button>
                  {menuFor === page.id && (
                    <div className="menu">
                      <button
                        onClick={() => {
                          setRenaming({ id: page.id, value: page.title });
                          setMenuFor(null);
                        }}
                      >
                        Rename
                      </button>
                      <button
                        className="danger"
                        onClick={() => {
                          setMenuFor(null);
                          props.onDeletePage(page.id);
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          ))}
          {orderedPages.length === 0 && <p className="empty">No pages yet. Make one below.</p>}
        </nav>
      )}

      <button className="new-page" onClick={props.onNewPage}>
        + New page
      </button>

      {props.user && (
        <div className="account">
          <span className="account-name">{props.user.guest ? 'Guest workspace' : props.user.email}</span>
          <button className="account-logout" onClick={props.onLogout}>
            Log out
          </button>
        </div>
      )}
    </aside>
  );
}
