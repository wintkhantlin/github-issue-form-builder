import { createSignal } from "solid-js";

const [politeText, setPoliteText] = createSignal("");
const [assertiveText, setAssertiveText] = createSignal("");

const timers: Record<"polite" | "assertive", ReturnType<typeof setTimeout> | undefined> = {
  polite: undefined,
  assertive: undefined,
};

/**
 * Announces a status message to assistive technology via a centralized live region
 * without stealing keyboard focus. Re-triggers cleanly even for identical strings.
 */
export function announce(message: string, priority: "polite" | "assertive" = "polite") {
  if (!message) return;
  const setTarget = priority === "assertive" ? setAssertiveText : setPoliteText;
  clearTimeout(timers[priority]);
  setTarget("");
  timers[priority] = setTimeout(() => {
    setTarget(message);
  }, 20);
}

export function politeAnnouncement(): string {
  return politeText();
}

export function assertiveAnnouncement(): string {
  return assertiveText();
}
