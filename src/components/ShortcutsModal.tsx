import { For, Show } from "solid-js";
import XIcon from "lucide-solid/icons/x";
import Button from "./ui/Button";
import { useDialogFocusTrap } from "../utils/focusTrap";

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
  let dialogRef: HTMLDivElement | undefined;
  useDialogFocusTrap(() => dialogRef, props.onClose);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-modal-title"
      class="animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[1px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) props.onClose();
      }}
    >
      <div
        ref={dialogRef}
        class="animate-modal-in w-full max-w-lg rounded-xl border border-[#d1d9e0] dark:border-[#30363d] bg-[#ffffff] dark:bg-[#0d1117] shadow-2xl overflow-hidden"
      >
        <div class="px-5 py-3.5 border-b border-[#d1d9e0] dark:border-[#30363d] bg-[#f6f8fa] dark:bg-[#161b22] flex items-center justify-between">
          <h2
            id="shortcuts-modal-title"
            class="text-sm font-semibold text-[#1f2328] dark:text-[#f0f6fc]"
          >
            Keyboard Shortcuts & GitHub Template Guide
          </h2>
          <Button variety="icon" aria-label="Close shortcuts dialog" onClick={props.onClose}>
            <XIcon size={16} />
          </Button>
        </div>

        <div class="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          <div class="divide-y divide-[#eaeef2] dark:divide-[#21262d] border border-[#d1d9e0] dark:border-[#30363d] rounded-lg overflow-hidden">
            <For each={SHORTCUTS}>
              {(item) => (
                <div class="px-3.5 py-2.5 flex items-center justify-between gap-4 text-xs bg-[#ffffff] dark:bg-[#0d1117]">
                  <span class="text-[#1f2328] dark:text-[#e6edf3]">{item.desc}</span>
                  <div class="flex items-center gap-1 shrink-0 font-mono text-[11px]">
                    <For each={item.keys}>
                      {(k) => (
                        <kbd class="px-1.5 py-0.5 rounded border border-[#d1d9e0] dark:border-[#30363d] bg-[#f6f8fa] dark:bg-[#161b22] text-[#1f2328] dark:text-[#f0f6fc]">
                          {k}
                        </kbd>
                      )}
                    </For>
                    <Show when={item.alt}>
                      <span class="text-[#59636e] dark:text-[#8b949e]">or</span>
                      <kbd class="px-1.5 py-0.5 rounded border border-[#d1d9e0] dark:border-[#30363d] bg-[#f6f8fa] dark:bg-[#161b22] text-[#1f2328] dark:text-[#f0f6fc]">
                        {item.alt}
                      </kbd>
                    </Show>
                  </div>
                </div>
              )}
            </For>
          </div>

          <div class="p-3 rounded-lg bg-[#f6f8fa] dark:bg-[#161b22] border border-[#d1d9e0] dark:border-[#30363d] space-y-1.5 text-xs text-[#59636e] dark:text-[#8b949e]">
            <div class="font-semibold text-[#1f2328] dark:text-[#f0f6fc]">
              GitHub Template File Types
            </div>
            <p>
              <code class="font-mono text-[#1f2328] dark:text-[#f0f6fc]">.yml</code> Issue Forms
              enforce structured inputs & validations.{" "}
              <code class="font-mono text-[#1f2328] dark:text-[#f0f6fc]">.md</code> templates use
              frontmatter + freeform Markdown.{" "}
              <code class="font-mono text-[#1f2328] dark:text-[#f0f6fc]">config.yml</code>{" "}
              controls blank-issue creation and external links on{" "}
              <code class="font-mono text-[#1f2328] dark:text-[#f0f6fc]">/issues/new/choose</code>.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
