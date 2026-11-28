import { For, Show } from "solid-js";
import XIcon from "lucide-solid/icons/x";
import Button from "./ui/Button";
import Switch from "./ui/Switch";
import { useModalDialog } from "../utils/focusTrap";
import { modKey } from "../utils/platform";

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
  singleKeyShortcuts: boolean;
  onToggleSingleKeyShortcuts: (enabled: boolean) => void;
}

export default function ShortcutsModal(props: ShortcutsModalProps) {
  return (
    <Show when={props.open}>
      <ShortcutsModalDialog
        onClose={props.onClose}
        singleKeyShortcuts={props.singleKeyShortcuts}
        onToggleSingleKeyShortcuts={props.onToggleSingleKeyShortcuts}
      />
    </Show>
  );
}

function ShortcutsModalDialog(props: {
  onClose: () => void;
  singleKeyShortcuts: boolean;
  onToggleSingleKeyShortcuts: (enabled: boolean) => void;
}) {
  let dialogRef: HTMLDialogElement | undefined;
  useModalDialog(() => dialogRef, props.onClose);

  const mod = modKey();
  const shortcuts = () => [
    { keys: [mod, "K"], alt: props.singleKeyShortcuts ? "/" : undefined, desc: "Search & quick insert" },
    { keys: [mod, "S"], desc: "Save & open export" },
    { keys: [mod, "D"], desc: "Duplicate selected field" },
    { keys: ["Alt", "↑ / ↓"], desc: "Move field up or down" },
    { keys: ["Space", "↑ / ↓"], desc: "Keyboard reorder on handle" },
    { keys: ["Del"], desc: "Delete selected field" },
    { keys: [mod, "Z"], desc: "Undo last edit" },
    { keys: [mod, "⇧", "Z"], desc: "Redo" },
    { keys: [mod, "⇧", "C"], desc: "Copy active template YAML" },
    { keys: [mod, "Enter"], desc: "Submit in Test mode" },
    { keys: ["Esc"], desc: "Close / exit Test mode" },
  ];

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="shortcuts-modal-title"
      {...({ closedby: "any" } as Record<string, string>)}
      class="gitg-dialog w-[min(360px,calc(100vw-2rem))] rounded-xl border border-border-default bg-white dark:bg-[#0d1117] shadow-2xl overflow-hidden"
    >
      <div class="px-3.5 py-2.5 border-b border-border-default bg-canvas-subtle flex items-center justify-between">
        <h1
          id="shortcuts-modal-title"
          class="text-xs font-semibold text-fg-default"
        >
          Keyboard Shortcuts & Help
        </h1>
        <Button variety="icon" size="sm" autofocus aria-label="Close shortcuts dialog" onClick={props.onClose}>
          <XIcon size={14} />
        </Button>
      </div>

      <div class="p-3 space-y-2.5 max-h-[65vh] overflow-y-auto bg-white dark:bg-[#0d1117]">
        <div class="divide-y divide-border-subtle border border-border-default rounded-lg overflow-hidden">
          <For each={shortcuts()}>
            {(item) => (
              <div class="px-2.5 py-1.5 flex items-center justify-between gap-2.5 text-xs bg-canvas-default">
                <span class="text-fg-default text-[11.5px] truncate">{item.desc}</span>
                <div class="flex items-center gap-1 shrink-0 font-mono text-[10px]">
                  <For each={item.keys}>
                    {(k) => (
                      <kbd class="px-1.5 py-0.5 rounded border border-border-default bg-canvas-subtle text-fg-default shadow-[0_1px_0_rgba(0,0,0,0.08)]">
                        {k}
                      </kbd>
                    )}
                  </For>
                  <Show when={item.alt}>
                    <span class="text-fg-muted text-[10px]">or</span>
                    <kbd class="px-1.5 py-0.5 rounded border border-border-default bg-canvas-subtle text-fg-default shadow-[0_1px_0_rgba(0,0,0,0.08)]">
                      {item.alt}
                    </kbd>
                  </Show>
                </div>
              </div>
            )}
          </For>
        </div>

        {/* WCAG 2.1.4 Character Key Shortcuts toggle */}
        <div class="px-3 py-2 rounded-lg border border-border-default bg-canvas-subtle/50 flex items-center justify-between gap-2 text-[11.5px]">
          <div class="min-w-0">
            <div class="font-medium text-fg-default">Single-key shortcuts (/ and ?)</div>
            <div class="text-[10.5px] text-fg-muted">Disable to prevent accidental triggers</div>
          </div>
          <Switch
            checked={props.singleKeyShortcuts}
            label="Toggle single-key shortcuts (/ and ?)"
            onChange={props.onToggleSingleKeyShortcuts}
          />
        </div>

        {/* Accessible Compact GitHub Issue Forms Reference */}
        <details class="group rounded-lg bg-canvas-subtle/50 border border-border-default overflow-hidden text-[11.5px] text-fg-muted transition-colors">
          <summary class="px-3 py-2 font-medium text-fg-default cursor-pointer select-none hover:bg-canvas-inset flex items-center justify-between focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent-emphasis">
            <span>About GitHub Issue Forms</span>
            <span class="text-fg-muted font-normal text-[10px] group-open:rotate-180 transition-transform duration-150">
              ▼
            </span>
          </summary>
          <div class="px-3 pb-2.5 pt-1 space-y-2 border-t border-border-subtle">
            <p class="leading-relaxed">
              Export and save <code class="font-mono text-fg-default">.yml</code> files into your repo's{" "}
              <code class="font-mono text-fg-default">.github/ISSUE_TEMPLATE/</code> directory for structured issue forms.
            </p>
            <div class="flex flex-wrap gap-1 items-center pt-0.5">
              <span class="text-[10.5px] text-fg-muted">Supported fields:</span>
              <span class="px-1.5 py-0.5 rounded bg-canvas-inset border border-border-subtle font-mono text-[10px] text-fg-default">markdown</span>
              <span class="px-1.5 py-0.5 rounded bg-canvas-inset border border-border-subtle font-mono text-[10px] text-fg-default">input</span>
              <span class="px-1.5 py-0.5 rounded bg-canvas-inset border border-border-subtle font-mono text-[10px] text-fg-default">textarea</span>
              <span class="px-1.5 py-0.5 rounded bg-canvas-inset border border-border-subtle font-mono text-[10px] text-fg-default">dropdown</span>
              <span class="px-1.5 py-0.5 rounded bg-canvas-inset border border-border-subtle font-mono text-[10px] text-fg-default">checkboxes</span>
              <span class="px-1.5 py-0.5 rounded bg-canvas-inset border border-border-subtle font-mono text-[10px] text-fg-default">upload</span>
            </div>
          </div>
        </details>

        <div class="pt-0.5 flex items-center justify-between text-[11px] text-fg-muted">
          <span>Open source on GitHub</span>
          <a
            href="https://github.com/wintkhantlin/github-issue-form-builder"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex items-center gap-1 font-medium text-accent-fg hover:underline focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent-emphasis rounded-sm"
          >
            <span>wintkhantlin/github-issue-form-builder</span>
            <span aria-hidden="true">↗</span>
          </a>
        </div>
      </div>
    </dialog>
  );
}
