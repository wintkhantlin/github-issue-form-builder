import { createSignal, onCleanup } from "solid-js";

/**
 * Manages a single timeout that cancels any previous pending call and cleans up
 * automatically when the owning Solid computation is disposed.
 */
export function createTimeout() {
  let timer: number | undefined;

  const clear = () => {
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timer = undefined;
    }
  };

  const schedule = (fn: () => void, delayMs: number) => {
    clear();
    timer = window.setTimeout(() => {
      timer = undefined;
      fn();
    }, delayMs);
  };

  onCleanup(clear);

  return { schedule, clear };
}

/**
 * Clipboard copy helper with transient confirmation state and automatic timer cleanup.
 */
export function createCopyFeedback(durationMs = 1800) {
  const [copied, setCopied] = createSignal(false);
  const timeout = createTimeout();

  const copyText = async (text: string): Promise<boolean> => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      timeout.schedule(() => setCopied(false), durationMs);
      return true;
    } catch {
      return false;
    }
  };

  return [copied, copyText] as const;
}
