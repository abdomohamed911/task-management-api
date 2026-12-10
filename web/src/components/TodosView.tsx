import { useMemo, useState } from 'react';
import { PRIORITY_LABEL, PRIORITY_ORDER, Priority, TodoRow, dueState, formatDue } from '../api';

type Props = {
  todos: TodoRow[];
  counts: { total: number; open: number };
  onToggle: (row: TodoRow) => void;
  onOpen: (row: TodoRow) => void;
  onFocus: (row: TodoRow) => void;
};

type Sort = 'due' | 'priority' | 'page';

const PRIORITY_RANK: Record<Priority, number> = { high: 0, medium: 1, low: 2 };

export default function TodosView({ todos, counts, onToggle, onOpen, onFocus }: Props) {
  const [status, setStatus] = useState<'open' | 'done' | 'all'>('open');
  const [priority, setPriority] = useState<'all' | Priority>('all');
  const [sort, setSort] = useState<Sort>('due');
  const [tag, setTag] = useState<string | null>(null);

  const tags = useMemo(() => {
    const set = new Set<string>();
    todos.forEach((row) => row.tags.forEach((item) => set.add(item)));
    return [...set].sort();
  }, [todos]);

  const visible = useMemo(() => {
    const rows = todos.filter((row) => {
      if (status === 'open' && row.checked) return false;
      if (status === 'done' && !row.checked) return false;
      if (priority !== 'all' && row.priority !== priority) return false;
      if (tag && !row.tags.includes(tag)) return false;
      return true;
    });
    return rows.slice().sort((a, b) => {
      if (sort === 'priority') return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      if (sort === 'page') return a.pageTitle.localeCompare(b.pageTitle);
      if (!a.dueDate && !b.dueDate) return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return a.dueDate.localeCompare(b.dueDate);
    });
  }, [todos, status, priority, tag, sort]);

  const overdue = todos.filter((row) => !row.checked && dueState(row.dueDate) === 'overdue').length;

  return (
    <section className="todos">
      <div className="todos-head">
        <h1>All tasks</h1>
        <p className="muted">
          {counts.open} open of {counts.total}
          {overdue > 0 ? `, ${overdue} overdue` : ''}
        </p>
      </div>

      <div className="filters">
        <div className="segmented" role="group" aria-label="Status filter">
          {(['open', 'done', 'all'] as const).map((option) => (
            <button key={option} className={status === option ? 'active' : ''} onClick={() => setStatus(option)}>
              {option === 'open' ? 'Open' : option === 'done' ? 'Done' : 'All'}
            </button>
          ))}
        </div>
        <select value={priority} onChange={(event) => setPriority(event.target.value as 'all' | Priority)} aria-label="Priority filter">
          <option value="all">Any priority</option>
          {PRIORITY_ORDER.map((option) => (
            <option key={option} value={option}>
              {PRIORITY_LABEL[option]}
            </option>
          ))}
        </select>
        <select value={sort} onChange={(event) => setSort(event.target.value as Sort)} aria-label="Sort tasks">
          <option value="due">By due date</option>
          <option value="priority">By priority</option>
          <option value="page">By page</option>
        </select>
      </div>

      {tags.length > 0 && (
        <div className="tag-row">
          {tags.map((option) => (
            <button
              key={option}
              className={`chip tag ${tag === option ? 'active' : ''}`}
              onClick={() => setTag(tag === option ? null : option)}
            >
              #{option}
            </button>
          ))}
        </div>
      )}

      {visible.length === 0 ? (
        <p className="empty-state-small">
          {todos.length === 0
            ? 'No tasks yet. Add a to-do block on any page and it will show up here.'
            : 'No tasks match these filters.'}
        </p>
      ) : (
        <div className="task-list">
          {visible.map((row) => (
            <div key={row.blockId} className={`task-row ${row.checked ? 'done' : ''}`}>
              <input type="checkbox" checked={row.checked} onChange={() => onToggle(row)} aria-label={`Done: ${row.text}`} />
              <button className="task-open" onClick={() => onOpen(row)}>
                <span className="task-text">{row.text || 'Untitled task'}</span>
                <span className="task-where">
                  {row.pageTitle}
                  {row.dueDate ? ` · ${formatDue(row.dueDate)}` : ''}
                </span>
              </button>
              <div className="task-side">
                <button
                  className={`priority priority-${row.priority}`}
                  aria-label={`Priority ${PRIORITY_LABEL[row.priority]}`}
                  onClick={() => onOpen(row)}
                >
                  <span className="dot" />
                </button>
                {row.tags.map((option) => (
                  <button key={option} className="chip tag small" onClick={() => setTag(option)}>
                    #{option}
                  </button>
                ))}
                <button className="chip focus small" onClick={() => onFocus(row)} aria-label="Start a focus timer">
                  ▶
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
