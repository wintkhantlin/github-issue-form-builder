import { createSignal } from "solid-js";

const [politeText, setPoliteText] = createSignal("");
const [assertiveText, setAssertiveText] = createSignal("");

let politeTimer: ReturnType<typeof setTimeout> | undefined;
let assertiveTimer: ReturnType<typeof setTimeout> | undefined;

/**
 * Announces a status message to assistive technology via a centralized live region
 * without stealing keyboard focus. Re-triggers cleanly even for identical strings.
 */
export function announce(message: string, priority: "polite" | "assertive" = "polite") {
  if (!message) return;
  if (priority === "assertive") {
    clearTimeout(assertiveTimer);
    setAssertiveText("");
    assertiveTimer = setTimeout(() => {
      setAssertiveText(message);
    }, 20);
    return;
  }

  clearTimeout(politeTimer);
  setPoliteText("");
  politeTimer = setTimeout(() => {
    setPoliteText(message);
  }, 20);
}

export function politeAnnouncement(): string {
  return politeText();
}

export function assertiveAnnouncement(): string {
  return assertiveText();
}
