import { createSignal } from "solid-js";

export type PopupId =
  | "gallery"
  | "export"
  | "quickInsert"
  | "shortcuts"
  | "mobileInspector";

export interface PopupStackManager {
  /** The full LIFO stack of open popup IDs. The active/topmost popup is the last item. */
  stack: () => PopupId[];
  /** Whether a specific popup is open anywhere in the stack. */
  isOpen: (id: PopupId) => boolean;
  /** Whether a specific popup is the active topmost popup in the stack. */
  isTop: (id: PopupId) => boolean;
  /** Returns the topmost popup ID, or undefined if stack is empty. */
  top: () => PopupId | undefined;
  /** Returns true if at least one popup is open in the stack. */
  hasPopups: () => boolean;
  /** Push a popup onto the stack (LIFO). If already in stack, brings it to the top. */
  push: (id: PopupId) => void;
  /** Pop the topmost popup from the stack. Returns the popped ID. */
  pop: () => PopupId | undefined;
  /** Toggle a popup: if it is the topmost popup, pops it; otherwise pushes it to top. */
  toggle: (id: PopupId) => void;
  /** Remove a specific popup from the stack regardless of its position. */
  remove: (id: PopupId) => void;
  /** Close and clear all popups in the stack. */
  clear: () => void;
}

/**
 * Creates a reactive LIFO stack manager for modal dialogs and slide-over popups.
 * Supports layered popups, nested opening, and sequential Escape / back navigation.
 */
export function createPopupStack(): PopupStackManager {
  const [stack, setStack] = createSignal<PopupId[]>([]);

  const push = (id: PopupId) => {
    setStack((prev) => {
      const filtered = prev.filter((item) => item !== id);
      return [...filtered, id];
    });
  };

  const pop = (): PopupId | undefined => {
    const current = stack();
    if (current.length === 0) return undefined;
    const topItem = current[current.length - 1];
    setStack((prev) => prev.slice(0, -1));
    return topItem;
  };

  const remove = (id: PopupId) => {
    setStack((prev) => prev.filter((item) => item !== id));
  };

  const toggle = (id: PopupId) => {
    const current = stack();
    if (current.length > 0 && current[current.length - 1] === id) {
      pop();
    } else {
      push(id);
    }
  };

  const isOpen = (id: PopupId): boolean => {
    return stack().includes(id);
  };

  const isTop = (id: PopupId): boolean => {
    const current = stack();
    return current.length > 0 && current[current.length - 1] === id;
  };

  const top = (): PopupId | undefined => {
    const current = stack();
    return current.length > 0 ? current[current.length - 1] : undefined;
  };

  const hasPopups = (): boolean => {
    return stack().length > 0;
  };

  const clear = () => {
    setStack([]);
  };

  return {
    stack,
    isOpen,
    isTop,
    top,
    hasPopups,
    push,
    pop,
    toggle,
    remove,
    clear,
  };
}
