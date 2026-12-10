import { useCallback, useEffect, useRef, useState } from 'react';

// Pointer based reordering for lists and blocks. It uses pointer events rather
// than the HTML drag and drop API because that API does not fire on a phone,
// and the phone is where this app is used most.
export function useSortable(scope: string, ids: string[], onCommit: (next: string[]) => void) {
  const [order, setOrder] = useState<string[]>(ids);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const orderRef = useRef(order);
  orderRef.current = order;
  const key = ids.join('|');

  useEffect(() => {
    if (!draggingId) setOrder(ids);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, draggingId]);

  const onPointerDown = useCallback(
    (id: string) => (event: React.PointerEvent) => {
      if (event.button !== undefined && event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      let current = orderRef.current.slice();
      if (!current.includes(id)) return;
      setDraggingId(id);

      const move = (pointer: PointerEvent) => {
        const rows = Array.from(
          document.querySelectorAll<HTMLElement>(`[data-drag-scope="${scope}"] [data-drag-id]`)
        );
        if (!rows.length) return;
        let target = 0;
        for (const row of rows) {
          const rect = row.getBoundingClientRect();
          if (pointer.clientY > rect.top + rect.height / 2) target += 1;
        }
        const from = current.indexOf(id);
        const to = target > from ? target - 1 : target;
        if (to === from || to < 0 || to >= current.length) return;
        current = current.filter((item) => item !== id);
        current.splice(to, 0, id);
        setOrder(current);
      };

      const finish = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', finish);
        window.removeEventListener('pointercancel', finish);
        setDraggingId(null);
        onCommit(current);
      };

      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', finish);
      window.addEventListener('pointercancel', finish);
    },
    [onCommit, scope]
  );

  return { order, draggingId, onPointerDown };
}
