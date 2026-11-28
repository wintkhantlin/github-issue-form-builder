import { createSignal, onCleanup } from "solid-js";

/**
 * Pointer-based vertical list reorder helper that caches item midpoints on drag start
 * and ensures window listeners are cleaned up if the owner unmounts mid-drag.
 */
export function createReorderDrag(
  getTotal: () => number,
  onMove: (fromIndex: number, toIndex: number) => void
) {
  const [dragFrom, setDragFrom] = createSignal<number | null>(null);
  const [dropSlot, setDropSlot] = createSignal<number | null>(null);
  const itemRefs = new Map<number, HTMLElement>();
  let detachListeners: (() => void) | null = null;

  onCleanup(() => {
    detachListeners?.();
    detachListeners = null;
  });

  const setItemRef = (index: number, el: HTMLElement) => {
    itemRefs.set(index, el);
  };

  const isDropIndicatorAt = (slot: number): boolean => {
    const from = dragFrom();
    return from !== null && dropSlot() === slot && slot !== from && slot !== from + 1;
  };

  const startDrag = (e: PointerEvent, index: number) => {
    e.preventDefault();
    e.stopPropagation();
    detachListeners?.();

    // Prevent text selection across the page during drag
    const prevUserSelect = document.body.style.userSelect;
    document.body.style.userSelect = "none";
    window.getSelection()?.removeAllRanges();

    const total = getTotal();
    const midpoints: number[] = [];
    for (let i = 0; i < total; i++) {
      const el = itemRefs.get(i);
      if (el) {
        const rect = el.getBoundingClientRect();
        midpoints.push(rect.top + rect.height / 2);
      } else {
        midpoints.push(Infinity);
      }
    }

    setDragFrom(index);
    setDropSlot(index);

    const onMovePointer = (ev: PointerEvent) => {
      const y = ev.clientY;
      let nextSlot = total;
      for (let i = 0; i < midpoints.length; i++) {
        if (y < midpoints[i]) {
          nextSlot = i;
          break;
        }
      }
      if (dropSlot() !== nextSlot) {
        setDropSlot(nextSlot);
      }
    };

    const cleanup = () => {
      document.body.style.userSelect = prevUserSelect;
      window.removeEventListener("pointermove", onMovePointer);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      detachListeners = null;
    };

    const onUp = () => {
      const from = dragFrom();
      const slot = dropSlot();
      if (from !== null && slot !== null && slot !== from && slot !== from + 1) {
        const targetIndex = slot > from ? slot - 1 : slot;
        onMove(from, targetIndex);
      }
      setDragFrom(null);
      setDropSlot(null);
      cleanup();
    };

    window.addEventListener("pointermove", onMovePointer);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    detachListeners = cleanup;
  };

  return { dragFrom, dropSlot, setItemRef, isDropIndicatorAt, startDrag };
}
