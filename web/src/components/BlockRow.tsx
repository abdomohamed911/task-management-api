import { useEffect, useRef, useState } from 'react';
import { Block, BlockType, PRIORITY_LABEL, PRIORITY_ORDER, Priority, dueState, formatDue } from '../api';

type Props = {
  block: Block;
  dragging: boolean;
  dragHandlers?: { onPointerDown: (event: React.PointerEvent) => void };
  onPatch: (patch: { text?: string; checked?: boolean; priority?: Priority; dueDate?: string; tags?: string[] }) => void;
  onEnter: () => void;
  onEmptyBackspace: () => void;
  onDelete: () => void;
  onMove: (direction: 'up' | 'down') => void;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onFocusTask: () => void;
  onTagClick?: (tag: string) => void;
};

const TYPE_LABEL: Record<BlockType, string> = {
  heading1: 'Heading',
  heading2: 'Subheading',
  paragraph: 'Text',
  bulleted_list_item: 'Bullet',
  to_do: 'To-do',
};

function nextPriority(priority: Priority): Priority {
  const index = PRIORITY_ORDER.indexOf(priority);
  return PRIORITY_ORDER[(index + 1) % PRIORITY_ORDER.length];
}

export default function BlockRow(props: Props) {
  const { block } = props;
  const isHeading = block.type === 'heading1' || block.type === 'heading2';
  const isTask = block.type === 'to_do';
  const [showDate, setShowDate] = useState(false);
  const [addingTag, setAddingTag] = useState(false);
  const [tagDraft, setTagDraft] = useState('');
  const inputRef = useRef<HTMLTextAreaElement | HTMLInputElement | null>(null);
  const dateRef = useRef<HTMLInputElement | null>(null);
  const tagRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const el = inputRef.current;
    if (!el || isHeading) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [block.text, isHeading]);

  useEffect(() => {
    if (showDate && dateRef.current && typeof dateRef.current.showPicker === 'function') {
      try {
        dateRef.current.showPicker();
      } catch (error) {
        // Some browsers refuse showPicker outside a user gesture; the input is
        // visible either way.
      }
    }
  }, [showDate]);

  useEffect(() => {
    if (addingTag && tagRef.current) tagRef.current.focus();
  }, [addingTag]);

  const keyDown = (event: React.KeyboardEvent<HTMLTextAreaElement | HTMLInputElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !isHeading) {
      event.preventDefault();
      props.onEnter();
    }
    if (event.key === 'Backspace' && !block.text) {
      event.preventDefault();
      props.onEmptyBackspace();
    }
  };

  const addTag = () => {
    const clean = tagDraft.trim().toLowerCase().replace(/^#/, '');
    if (clean && !block.tags.includes(clean)) props.onPatch({ tags: [...block.tags, clean].slice(0, 5) });
    setTagDraft('');
    setAddingTag(false);
  };

  return (
    <div
      className={`block block-${block.type} ${props.dragging ? 'dragging' : ''} ${block.checked ? 'is-done' : ''}`}
      data-block-row={block.id}
      data-drag-id={block.id}
    >
      <div className="block-grip">
        <button className="grip" aria-label="Drag to reorder" onPointerDown={props.dragHandlers?.onPointerDown}>
          <span className="grip-dots" aria-hidden="true" />
        </button>
        <button className="icon-btn tiny" aria-label="Move up" disabled={!props.canMoveUp} onClick={() => props.onMove('up')}>
          ↑
        </button>
        <button className="icon-btn tiny" aria-label="Move down" disabled={!props.canMoveDown} onClick={() => props.onMove('down')}>
          ↓
        </button>
        <button className="icon-btn tiny" aria-label="Delete block" onClick={props.onDelete}>
          ×
        </button>
      </div>

      <div className="block-main">
        <div className="block-line">
          {isTask && (
            <input
              type="checkbox"
              className="todo-check"
              checked={block.checked}
              onChange={(event) => props.onPatch({ checked: event.target.checked })}
              aria-label={`Done: ${block.text || 'to-do'}`}
            />
          )}
          {block.type === 'bulleted_list_item' && <span className="bullet">•</span>}
          {isHeading ? (
            <input
              ref={inputRef as React.RefObject<HTMLInputElement>}
              className={`block-input ${block.type}`}
              data-block-id={block.id}
              value={block.text}
              placeholder={TYPE_LABEL[block.type]}
              aria-label={TYPE_LABEL[block.type]}
              onChange={(event) => props.onPatch({ text: event.target.value })}
              onKeyDown={keyDown}
            />
          ) : (
            <textarea
              ref={inputRef as React.RefObject<HTMLTextAreaElement>}
              className={`block-input ${block.type}`}
              data-block-id={block.id}
              rows={1}
              value={block.text}
              placeholder={isTask ? 'To-do' : 'Write something'}
              aria-label={TYPE_LABEL[block.type]}
              onChange={(event) => props.onPatch({ text: event.target.value })}
              onKeyDown={keyDown}
            />
          )}
        </div>

        {isTask && (
          <div className="task-meta">
            <button
              className={`priority priority-${block.priority}`}
              onClick={() => props.onPatch({ priority: nextPriority(block.priority) })}
              aria-label={`Priority ${PRIORITY_LABEL[block.priority]}, tap to change`}
              title="Tap to change priority"
            >
              <span className="dot" />
              {PRIORITY_LABEL[block.priority]}
            </button>

            {showDate ? (
              <input
                ref={dateRef}
                type="date"
                className="chip date-input"
                value={block.dueDate}
                onChange={(event) => {
                  props.onPatch({ dueDate: event.target.value });
                  setShowDate(false);
                }}
                onBlur={() => setShowDate(false)}
                aria-label="Due date"
              />
            ) : (
              <button
                className={`chip due due-${dueState(block.dueDate)}`}
                onClick={() => setShowDate(true)}
                aria-label={block.dueDate ? `Due ${block.dueDate}, tap to change` : 'Set a due date'}
              >
                {block.dueDate ? formatDue(block.dueDate) : 'Due date'}
              </button>
            )}

            {block.tags.map((tag) => (
              <button key={tag} className="chip tag" onClick={() => props.onTagClick?.(tag)}>
                #{tag}
              </button>
            ))}
            {addingTag ? (
              <input
                ref={tagRef}
                className="chip tag-input"
                value={tagDraft}
                placeholder="tag"
                onChange={(event) => setTagDraft(event.target.value)}
                onBlur={addTag}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    addTag();
                  }
                  if (event.key === 'Escape') setAddingTag(false);
                }}
              />
            ) : (
              block.tags.length < 5 && (
                <button className="chip ghost" onClick={() => setAddingTag(true)} aria-label="Add a tag">
                  + tag
                </button>
              )
            )}

            <button className="chip focus" onClick={props.onFocusTask} aria-label="Start a focus timer on this task">
              ▶ Focus
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
