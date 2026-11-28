import { onCleanup, onMount } from "solid-js";

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(",");

export interface DialogFocusTrapOptions {
  shouldRestoreFocus?: () => boolean;
}

export function useDialogFocusTrap(
  getContainer: () => HTMLElement | undefined,
  onClose: () => void,
  options?: DialogFocusTrapOptions
) {
  let previouslyFocused: HTMLElement | null = null;

  onMount(() => {
    previouslyFocused = document.activeElement as HTMLElement | null;
    const focusInitial = () => {
      const container = getContainer();
      if (!container) return;
      const preferred = container.querySelector<HTMLElement>("[data-autofocus], [autofocus]");
      const first = preferred || container.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
      first?.focus({ preventScroll: true });
    };

    focusInitial();
    requestAnimationFrame(focusInitial);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key !== "Tab") return;
      const el = getContainer();
      if (!el) return;
      const focusables = Array.from(el.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
        (node) => node.offsetParent !== null || node === document.activeElement
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first || !el.contains(document.activeElement)) {
          e.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last || !el.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", onKeyDown, true);
    onCleanup(() => {
      window.removeEventListener("keydown", onKeyDown, true);
      if (options?.shouldRestoreFocus && !options.shouldRestoreFocus()) {
        return;
      }
      const active = document.activeElement;
      if (!active || active === document.body || getContainer()?.contains(active)) {
        previouslyFocused?.focus?.({ preventScroll: true });
      }
    });
  });
}

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}
