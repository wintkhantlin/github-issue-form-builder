import { For, Show } from "solid-js";
import XIcon from "lucide-solid/icons/x";
import Button from "./ui/Button";
import { useModalDialog } from "../utils/focusTrap";

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUTS = [
  { keys: ["⌘", "K"], alt: "/", desc: "Quick insert block, switch file, or run command" },
  { keys: ["⌘", "D"], desc: "Duplicate selected block on canvas" },
  { keys: ["Alt", "↑ / ↓"], desc: "Move selected block up or down" },
  { keys: ["⌘", "Z"], desc: "Undo last edit (field, metadata, or YAML)" },
  { keys: ["⌘", "⇧", "Z"], desc: "Redo" },
  { keys: ["⌘", "⇧", "C"], desc: "Copy active template YAML / Markdown" },
  { keys: ["Esc"], desc: "Return from selected field to Template Metadata / close modal" },
  { keys: ["Enter"], desc: "Add next option inside Dropdown or Checkboxes lists" },
];

export default function ShortcutsModal(props: ShortcutsModalProps) {
  return (
    <Show when={props.open}>
      <ShortcutsModalDialog onClose={props.onClose} />
    </Show>
  );
}

function ShortcutsModalDialog(props: { onClose: () => void }) {
  let dialogRef: HTMLDialogElement | undefined;
  useModalDialog(() => dialogRef, props.onClose);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="shortcuts-modal-title"
      {...({ closedby: "any" } as Record<string, string>)}
      class="gitg-dialog w-full max-w-lg rounded-xl border border-border-default bg-white dark:bg-[#0d1117] shadow-2xl overflow-hidden"
    >
      <div class="px-5 py-3.5 border-b border-border-default bg-canvas-subtle flex items-center justify-between">
        <h1
          id="shortcuts-modal-title"
          class="text-sm font-semibold text-fg-default"
        >
          Keyboard Shortcuts & GitHub Template Guide
        </h1>
        <Button variety="icon" autofocus aria-label="Close shortcuts dialog" onClick={props.onClose}>
          <XIcon size={16} />
        </Button>
      </div>

        <div class="p-5 space-y-4 max-h-[75vh] overflow-y-auto bg-white dark:bg-[#0d1117]">
          <div class="divide-y divide-border-subtle border border-border-default rounded-lg overflow-hidden">
            <For each={SHORTCUTS}>
              {(item) => (
                <div class="px-3.5 py-2.5 flex items-center justify-between gap-4 text-xs bg-canvas-default">
                  <span class="text-fg-default">{item.desc}</span>
                  <div class="flex items-center gap-1 shrink-0 font-mono text-[11px]">
                    <For each={item.keys}>
                      {(k) => (
                        <kbd class="px-1.5 py-0.5 rounded border border-border-default bg-canvas-subtle text-fg-default">
                          {k}
                        </kbd>
                      )}
                    </For>
                    <Show when={item.alt}>
                      <span class="text-fg-muted">or</span>
                      <kbd class="px-1.5 py-0.5 rounded border border-border-default bg-canvas-subtle text-fg-default">
                        {item.alt}
                      </kbd>
                    </Show>
                  </div>
                </div>
              )}
            </For>
          </div>

          {/* Accessible Collapsible About GitHub Issue Forms Section */}
          <details class="group rounded-lg bg-canvas-subtle border border-border-default overflow-hidden text-xs text-fg-muted transition-colors">
            <summary class="px-3.5 py-2.5 font-semibold text-fg-default cursor-pointer select-none hover:bg-canvas-inset flex items-center justify-between focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis">
              <span>About GitHub Issue Forms</span>
              <span class="text-fg-muted font-normal text-[11px] group-open:rotate-180 transition-transform duration-150">
                ▼
              </span>
            </summary>
            <div class="px-3.5 pb-3 pt-1 space-y-2.5 border-t border-border-subtle">
              <p>
                <strong>GitHub Issue Forms (<code class="font-mono text-fg-default">.yml</code>)</strong> let maintainers design structured, interactive submission forms with required inputs, dropdowns, and checkboxes—ensuring contributors deliver clean, reproducible reports without missing context.
              </p>
              <div class="space-y-1">
                <span class="font-semibold text-fg-default">Supported Form Field Types:</span>
                <ul class="list-disc pl-4 space-y-0.5">
                  <li><code class="font-mono text-fg-default">markdown</code> — Notices, contribution guidelines, or links</li>
                  <li><code class="font-mono text-fg-default">input</code> — Single-line text with min_length & required validation</li>
                  <li><code class="font-mono text-fg-default">textarea</code> — Multi-line text or code syntax blocks (bash, python, json)</li>
                  <li><code class="font-mono text-fg-default">dropdown</code> — Single or multi-select option lists</li>
                  <li><code class="font-mono text-fg-default">checkboxes</code> — Per-item required acknowledgments & pre-flight checklists</li>
                  <li><code class="font-mono text-fg-default">upload</code> — Screenshots, logs, or reproduction archives</li>
                </ul>
              </div>
              <p>
                <strong>How to Ship:</strong> Export and commit files into your repository's <code class="font-mono text-fg-default">.github/ISSUE_TEMPLATE/</code> directory. Use <code class="font-mono text-fg-default">config.yml</code> to enable/disable blank issues and customize community links on <code class="font-mono text-fg-default">/issues/new/choose</code>.
              </p>
            </div>
          </details>
        </div>
    </dialog>
  );
}
