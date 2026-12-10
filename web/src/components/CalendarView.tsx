import { useMemo, useState } from 'react';
import { PRIORITY_LABEL, TodoRow, dueState, formatDue, today } from '../api';

type Props = {
  todos: TodoRow[];
  onToggle: (row: TodoRow) => void;
  onOpen: (row: TodoRow) => void;
};

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function monthLabel(year: number, month: number) {
  return new Date(year, month, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

export default function CalendarView({ todos, onToggle, onOpen }: Props) {
  const now = new Date();
  const [cursor, setCursor] = useState({ year: now.getFullYear(), month: now.getMonth() });
  const [selected, setSelected] = useState<string>(today());

  const byDate = useMemo(() => {
    const map = new Map<string, TodoRow[]>();
    for (const row of todos) {
      if (!row.dueDate) continue;
      const list = map.get(row.dueDate) || [];
      list.push(row);
      map.set(row.dueDate, list);
    }
    return map;
  }, [todos]);

  const first = new Date(cursor.year, cursor.month, 1);
  const startOffset = first.getDay();
  const daysInMonth = new Date(cursor.year, cursor.month + 1, 0).getDate();
  const cells: (string | null)[] = [];
  for (let i = 0; i < startOffset; i += 1) cells.push(null);
  for (let day = 1; day <= daysInMonth; day += 1) {
    const month = String(cursor.month + 1).padStart(2, '0');
    cells.push(`${cursor.year}-${month}-${String(day).padStart(2, '0')}`);
  }

  const shift = (delta: number) => {
    const next = new Date(cursor.year, cursor.month + delta, 1);
    setCursor({ year: next.getFullYear(), month: next.getMonth() });
  };

  const selectedRows = byDate.get(selected) || [];
  const undated = todos.filter((row) => !row.dueDate && !row.checked);

  return (
    <section className="calendar">
      <div className="calendar-head">
        <h1>{monthLabel(cursor.year, cursor.month)}</h1>
        <div className="calendar-nav">
          <button onClick={() => shift(-1)} aria-label="Previous month">
            ‹
          </button>
          <button
            onClick={() => {
              const nowDate = new Date();
              setCursor({ year: nowDate.getFullYear(), month: nowDate.getMonth() });
              setSelected(today());
            }}
          >
            Today
          </button>
          <button onClick={() => shift(1)} aria-label="Next month">
            ›
          </button>
        </div>
      </div>

      <div className="calendar-grid">
        {WEEKDAYS.map((label, index) => (
          <div key={`${label}-${index}`} className="calendar-weekday">
            {label}
          </div>
        ))}
        {cells.map((date, index) =>
          date ? (
            <button
              key={date}
              className={`calendar-cell ${date === today() ? 'is-today' : ''} ${date === selected ? 'is-selected' : ''}`}
              onClick={() => setSelected(date)}
              aria-label={`${date}, ${(byDate.get(date) || []).length} tasks`}
            >
              <span className="calendar-day">{Number(date.slice(8))}</span>
              <span className="calendar-dots">
                {(byDate.get(date) || []).slice(0, 3).map((row) => (
                  <span key={row.blockId} className={`calendar-dot priority-${row.priority} ${row.checked ? 'done' : ''}`} />
                ))}
              </span>
            </button>
          ) : (
            <div key={`blank-${index}`} className="calendar-cell blank" />
          )
        )}
      </div>

      <div className="calendar-day-list">
        <h2>{selected === today() ? 'Today' : formatDue(selected)}</h2>
        {selectedRows.length === 0 && <p className="empty">Nothing due on this day.</p>}
        {selectedRows.map((row) => (
          <div key={row.blockId} className={`task-row ${row.checked ? 'done' : ''}`}>
            <input type="checkbox" checked={row.checked} onChange={() => onToggle(row)} aria-label={`Done: ${row.text}`} />
            <button className="task-open" onClick={() => onOpen(row)}>
              <span className="task-text">{row.text || 'Untitled task'}</span>
              <span className="task-where">{row.pageTitle}</span>
            </button>
            <span className={`priority priority-${row.priority}`} aria-label={`Priority ${PRIORITY_LABEL[row.priority]}`}>
              <span className="dot" />
            </span>
          </div>
        ))}
      </div>

      {undated.length > 0 && (
        <div className="calendar-undated">
          <h2>No due date</h2>
          <p className="muted">
            {undated.length} open {undated.length === 1 ? 'task has' : 'tasks have'} no date yet.
          </p>
        </div>
      )}
      {todos.length === 0 && (
        <p className="empty-state-small">
          No tasks yet. Add a to-do block on any page and it shows up here once it has a due date.
        </p>
      )}
      {todos.length > 0 && todos.every((row) => !row.dueDate) && (
        <p className="empty-state-small">None of your tasks have a due date yet. Set one on a task to see it here.</p>
      )}
      {dueState(selected) === 'overdue' && <p className="muted">This day is in the past.</p>}
    </section>
  );
}
