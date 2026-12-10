export type TimerState = {
  blockId: string;
  label: string;
  pageId: string;
  total: number;
  remaining: number;
  running: boolean;
};

type Props = {
  timer: TimerState;
  onToggle: () => void;
  onReset: () => void;
  onExtend: () => void;
  onClose: () => void;
};

function clock(seconds: number) {
  const m = Math.floor(Math.max(seconds, 0) / 60);
  const s = Math.max(seconds, 0) % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function TimerBar({ timer, onToggle, onReset, onExtend, onClose }: Props) {
  const finished = timer.remaining <= 0;
  const progress = timer.total ? 1 - timer.remaining / timer.total : 0;

  return (
    <div className={`timer ${finished ? 'finished' : ''}`} role="region" aria-label="Focus timer">
      <div className="timer-progress" style={{ width: `${Math.min(100, Math.max(0, progress * 100))}%` }} />
      <div className="timer-body">
        <div className="timer-text">
          <span className="timer-clock">{finished ? 'Done' : clock(timer.remaining)}</span>
          <span className="timer-label">{timer.label || 'Untitled task'}</span>
        </div>
        <div className="timer-actions">
          {finished ? (
            <button onClick={onExtend}>+5 min</button>
          ) : (
            <button onClick={onToggle}>{timer.running ? 'Pause' : 'Start'}</button>
          )}
          <button onClick={onReset}>Reset</button>
          <button className="timer-close" aria-label="Close timer" onClick={onClose}>
            ×
          </button>
        </div>
      </div>
    </div>
  );
}
