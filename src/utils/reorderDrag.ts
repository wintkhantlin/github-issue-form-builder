import { createSignal, onCleanup } from "solid-js";
import { announce } from "./announcer";

/**
 * Pointer + keyboard vertical list reorder helper.
 * Supports pointer dragging as well as accessible Space/Arrow/Esc reordering
 * with focus retention and live-region step announcements.
 */
export function createReorderDrag(
  getTotal: () => number,
  onMove: (fromIndex: number, toIndex: number) => void,
  getItemLabel?: (index: number) => string
) {
  const [dragFrom, setDragFrom] = createSignal<number | null>(null);
  const [dropSlot, setDropSlot] = createSignal<number | null>(null);
  const [keyboardGrabbedIndex, setKeyboardGrabbedIndex] = createSignal<number | null>(null);
  const [keyboardOriginIndex, setKeyboardOriginIndex] = createSignal<number | null>(null);

  const itemRefs = new Map<number, HTMLElement>();
  const handleRefs = new Map<number, HTMLElement>();
  let detachListeners: (() => void) | null = null;

  onCleanup(() => {
    detachListeners?.();
    detachListeners = null;
  });

  const setItemRef = (index: number, el: HTMLElement) => {
    itemRefs.set(index, el);
  };

  const setHandleRef = (index: number, el: HTMLElement) => {
    handleRefs.set(index, el);
  };

  const labelFor = (index: number) => {
    const raw = getItemLabel?.(index)?.trim();
    return raw || `item ${index + 1}`;
  };

  const focusHandle = (index: number) => {
    requestAnimationFrame(() => {
      handleRefs.get(index)?.focus({ preventScroll: true });
    });
  };

  const isDropIndicatorAt = (slot: number): boolean => {
    const from = dragFrom();
    return from !== null && dropSlot() === slot && slot !== from && slot !== from + 1;
  };

  const startDrag = (e: PointerEvent, index: number) => {
    e.preventDefault();
    e.stopPropagation();
    detachListeners?.();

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

  const handleKeyDown = (e: KeyboardEvent, index: number) => {
    const total = getTotal();
    const grabbed = keyboardGrabbedIndex();

    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      const name = labelFor(index);
      if (grabbed === index) {
        setKeyboardGrabbedIndex(null);
        setKeyboardOriginIndex(null);
        announce(`Dropped ${name} at position ${index + 1} of ${total}`);
      } else {
        setKeyboardGrabbedIndex(index);
        setKeyboardOriginIndex(index);
        announce(
          `Grabbed ${name} at position ${index + 1} of ${total}. Use Up and Down arrow keys to move, Space to drop, Escape to cancel.`
        );
      }
      return;
    }

    if (grabbed !== index) return;

    if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
      e.preventDefault();
      e.stopPropagation();
      if (index > 0) {
        const name = labelFor(index);
        const target = index - 1;
        onMove(index, target);
        setKeyboardGrabbedIndex(target);
        focusHandle(target);
        announce(`Moved ${name} to position ${target + 1} of ${total}`);
      } else {
        announce(`Already at position 1 of ${total}`);
      }
    } else if (e.key === "ArrowDown" || e.key === "ArrowRight") {
      e.preventDefault();
      e.stopPropagation();
      if (index < total - 1) {
        const name = labelFor(index);
        const target = index + 1;
        onMove(index, target);
        setKeyboardGrabbedIndex(target);
        focusHandle(target);
        announce(`Moved ${name} to position ${target + 1} of ${total}`);
      } else {
        announce(`Already at position ${total} of ${total}`);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      const origin = keyboardOriginIndex();
      const name = labelFor(index);
      setKeyboardGrabbedIndex(null);
      setKeyboardOriginIndex(null);
      if (origin !== null && origin !== index && origin >= 0 && origin < total) {
        onMove(index, origin);
        focusHandle(origin);
        announce(`Reorder cancelled. ${name} returned to position ${origin + 1} of ${total}`);
      } else {
        announce(`Reorder cancelled`);
      }
    }
  };

  const handleBlur = (index: number) => {
    // Clear grab state if focus leaves the handle unexpectedly
    if (keyboardGrabbedIndex() === index) {
      queueMicrotask(() => {
        const active = document.activeElement;
        if (!active || active !== handleRefs.get(keyboardGrabbedIndex() ?? -1)) {
          setKeyboardGrabbedIndex(null);
          setKeyboardOriginIndex(null);
        }
      });
    }
  };

  return {
    dragFrom,
    dropSlot,
    keyboardGrabbedIndex,
    setItemRef,
    setHandleRef,
    isDropIndicatorAt,
    startDrag,
    handleKeyDown,
    handleBlur,
  };
}
