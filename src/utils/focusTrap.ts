import { onCleanup, onMount } from "solid-js";

export function useModalDialog(
  getDialog: () => HTMLDialogElement | undefined,
  onClose: () => void
) {
  onMount(() => {
    const dialog = getDialog();
    if (!dialog) return;

    if (!dialog.open) {
      dialog.showModal();
    }

    let closed = false;
    const closeOnce = () => {
      if (closed) return;
      closed = true;
      onClose();
    };

    const handleClose = () => {
      closeOnce();
    };
    const handleCancel = (e: Event) => {
      e.preventDefault();
      closeOnce();
    };
    dialog.addEventListener("close", handleClose);
    dialog.addEventListener("cancel", handleCancel);

    // Universal backdrop click-to-dismiss (works across all browsers regardless of closedBy support)
    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      if (e.target !== dialog) return false;
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        closeOnce();
      }
      pressedOutside = false;
    };

    dialog.addEventListener("pointerdown", onPointerDown);
    dialog.addEventListener("pointerup", onPointerUp);

    onCleanup(() => {
      closed = true;
      dialog.removeEventListener("close", handleClose);
      dialog.removeEventListener("cancel", handleCancel);
      dialog.removeEventListener("pointerdown", onPointerDown);
      dialog.removeEventListener("pointerup", onPointerUp);
      if (dialog.open) {
        dialog.close();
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
