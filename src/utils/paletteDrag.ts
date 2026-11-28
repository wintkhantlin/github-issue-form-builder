import { createSignal, onCleanup } from "solid-js";
import type { BlockType } from "../types/template";

export interface PaletteDragState {
  type: BlockType;
  clientX: number;
  clientY: number;
  targetSlot: number | null;
}

/**
 * Pointer drag controller for dragging new blocks from the Inspector palette onto the Canvas.
 * Cleans up window listeners automatically on drop or owner disposal.
 */
export function createPaletteDrag(options: {
  onStartDrag: () => void;
  onDrop: (type: BlockType, slot?: number) => void;
}) {
  const [paletteDrag, setPaletteDrag] = createSignal<PaletteDragState | null>(null);
  let stopActiveDrag: (() => void) | null = null;

  const stop = () => {
    stopActiveDrag?.();
    stopActiveDrag = null;
  };

  onCleanup(stop);

  const start = (type: BlockType, e: PointerEvent) => {
    e.preventDefault();
    stop();

    const startX = e.clientX;
    const startY = e.clientY;
    let dragging = false;
    let cachedZoneRect: DOMRect | null = null;
    let cachedMidpoints: number[] = [];

    const cacheCanvasGeometry = () => {
      const zone = document.querySelector<HTMLElement>("[data-canvas-dropzone]");
      if (!zone) {
        cachedZoneRect = null;
        cachedMidpoints = [];
        return;
      }
      cachedZoneRect = zone.getBoundingClientRect();
      const cards = Array.from(zone.querySelectorAll<HTMLElement>("[data-block-index]"));
      cachedMidpoints = cards.map((el) => {
        const r = el.getBoundingClientRect();
        return r.top + r.height / 2;
      });
    };

    const getSlotFromCache = (clientX: number, clientY: number): number | null => {
      if (!cachedZoneRect) return null;
      if (
        clientX < cachedZoneRect.left ||
        clientX > cachedZoneRect.right ||
        clientY < cachedZoneRect.top ||
        clientY > cachedZoneRect.bottom
      ) {
        return null;
      }
      for (let i = 0; i < cachedMidpoints.length; i++) {
        if (clientY < cachedMidpoints[i]) return i;
      }
      return cachedMidpoints.length;
    };

    const onMove = (ev: PointerEvent) => {
      if (!dragging && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 5) {
        return;
      }
      if (!dragging) {
        dragging = true;
        options.onStartDrag();
        cacheCanvasGeometry();
      }
      setPaletteDrag({
        type,
        clientX: ev.clientX,
        clientY: ev.clientY,
        targetSlot: getSlotFromCache(ev.clientX, ev.clientY),
      });
    };

    const cleanup = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      stopActiveDrag = null;
    };

    const onUp = (ev: PointerEvent) => {
      cleanup();
      if (!dragging) {
        options.onDrop(type);
        return;
      }
      const slot = getSlotFromCache(ev.clientX, ev.clientY);
      setPaletteDrag(null);
      if (slot !== null) {
        options.onDrop(type, slot);
      }
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    stopActiveDrag = cleanup;
  };

  return { paletteDrag, start, stop };
}
