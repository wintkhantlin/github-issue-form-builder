/**
 * Tracks IME composition end timestamps so confirming Enter keydowns in Safari
 * (where compositionend can fire before the Enter keydown) are safely ignored
 * without relying on the deprecated KeyboardEvent.keyCode property.
 */
export function createImeGuard() {
  let lastCompositionEndAt: number | null = null;

  const onCompositionEnd = (e: CompositionEvent) => {
    lastCompositionEndAt = e.timeStamp;
  };

  const isConfirming = (e: KeyboardEvent): boolean => {
    if (e.isComposing) return true;
    return (
      lastCompositionEndAt !== null &&
      Math.abs(e.timeStamp - lastCompositionEndAt) < 50
    );
  };

  return { onCompositionEnd, isConfirming };
}
