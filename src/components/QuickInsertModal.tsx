import { createMemo, createSignal, For, Show } from "solid-js";
import SearchIcon from "lucide-solid/icons/search";
import LayoutGridIcon from "lucide-solid/icons/layout-grid";
import UploadIcon from "lucide-solid/icons/upload";
import FileCodeIcon from "lucide-solid/icons/file-code";
import EyeIcon from "lucide-solid/icons/eye";
import CircleQuestionMarkIcon from "lucide-solid/icons/circle-question-mark";
import RotateCcwIcon from "lucide-solid/icons/rotate-ccw";
import { BLOCK_CATALOG, BlockTypeIcon } from "./BlockMeta";
import { useModalDialog } from "../utils/focusTrap";
import { createImeGuard } from "../utils/ime";
import type { CanvasMode } from "./CanvasPane";
import type { BlockType, WorkspaceFile } from "../types/template";

interface CommandItem {
  id: string;
  group: string;
  label: string;
  detail: string;
  icon: "block" | "file" | "gallery" | "export" | "mode" | "help" | "reset";
  blockType?: BlockType;
  action: () => void;
}

interface QuickInsertModalProps {
  open: boolean;
  onClose: () => void;
  files: WorkspaceFile[];
  activeFileId?: string;
  canInsertBlock: boolean;
  onInsertBlock: (type: BlockType) => void;
  onSelectFile: (id: string) => void;
  onResetFile?: (id: string) => void;
  onModeChange: (mode: CanvasMode) => void;
  onOpenGallery: () => void;
  onOpenExport: () => void;
  onOpenShortcuts: () => void;
}

export default function QuickInsertModal(props: QuickInsertModalProps) {
  return (
    <Show when={props.open}>
      <QuickInsertDialog {...props} />
    </Show>
  );
}

function QuickInsertDialog(props: QuickInsertModalProps) {
  const ime = createImeGuard();
  let dialogRef: HTMLDialogElement | undefined;
  let inputRef: HTMLInputElement | undefined;
  const optionRefs: HTMLButtonElement[] = [];

  useModalDialog(() => dialogRef, props.onClose);

  const [query, setQuery] = createSignal("");
  const [cursor, setCursor] = createSignal(0);

  const allItems = createMemo<CommandItem[]>(() => {
    const list: CommandItem[] = [];
    if (props.canInsertBlock) {
      for (const b of BLOCK_CATALOG) {
        list.push({
          id: `insert-${b.type}`,
          group: "Insert Form Block",
          label: `Insert ${b.name}`,
          detail: b.hint,
          icon: "block",
          blockType: b.type,
          action: () => props.onInsertBlock(b.type),
        });
      }
    }
    for (const m of [
      { id: "edit", label: "Switch to Edit Mode", detail: "Direct canvas editing" },
      { id: "test", label: "Switch to Test Mode", detail: "Simulate contributor submission" },
      { id: "yaml", label: "Switch to YAML Mode", detail: "Inspect or edit YAML directly" },
      { id: "chooser", label: "Switch to Chooser Preview", detail: "Preview /issues/new/choose" },
    ] as const) {
      list.push({
        id: `mode-${m.id}`,
        group: "Canvas Mode",
        label: m.label,
        detail: m.detail,
        icon: "mode",
        action: () => props.onModeChange(m.id),
      });
    }
    for (const f of props.files) {
      list.push({
        id: `file-${f.id}`,
        group: "Switch File Tab",
        label: f.filename,
        detail: f.kind === "yaml" ? f.yaml.name || "YAML Form" : f.kind,
        icon: "file",
        action: () => props.onSelectFile(f.id),
      });
    }
    list.push({
      id: "open-gallery",
      group: "Workspace",
      label: "Browse Template Gallery & Import",
      detail: "Load presets or paste raw YAML / URL",
      icon: "gallery",
      action: props.onOpenGallery,
    });
    list.push({
      id: "open-export",
      group: "Workspace",
      label: "Export & Ship to GitHub",
      detail: "Copy, download .github zip, build prefill URL",
      icon: "export",
      action: props.onOpenExport,
    });
    list.push({
      id: "open-shortcuts",
      group: "Help",
      label: "Keyboard Shortcuts & Format Guide",
      detail: "View hotkeys and .yml / .md / config.yml guide",
      icon: "help",
      action: props.onOpenShortcuts,
    });
    if (props.onResetFile && props.activeFileId) {
      const activeFile = props.files.find((f) => f.id === props.activeFileId);
      list.push({
        id: "reset-active-template",
        group: "Template Actions",
        label: `Reset ${activeFile ? activeFile.filename : "Active Template"} to Default`,
        detail: "Discard custom edits and restore original template (prompts to confirm)",
        icon: "reset",
        action: () => props.onResetFile!(props.activeFileId!),
      });
    }
    return list;
  });

  const filtered = createMemo(() => {
    const q = query().trim().toLowerCase();
    if (!q) return allItems();
    return allItems().filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.detail.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q)
    );
  });

  const activeOptionId = () => {
    const items = filtered();
    const cur = items[cursor()];
    return cur ? `cmd-opt-${cur.id}` : undefined;
  };

  const scrollOptionIntoView = (idx: number) => {
    requestAnimationFrame(() => {
      optionRefs[idx]?.scrollIntoView({ block: "nearest" });
    });
  };

  const runItem = (item: CommandItem) => {
    props.onClose();
    item.action();
  };

  const handlePaletteKeyDown = (e: KeyboardEvent) => {
    const items = filtered();
    if (items.length === 0) return;

    if (e.key === "ArrowDown" || (e.ctrlKey && e.key.toLowerCase() === "n")) {
      e.preventDefault();
      const next = (cursor() + 1) % items.length;
      setCursor(next);
      scrollOptionIntoView(next);
    } else if (e.key === "ArrowUp" || (e.ctrlKey && e.key.toLowerCase() === "p")) {
      e.preventDefault();
      const next = (cursor() - 1 + items.length) % items.length;
      setCursor(next);
      scrollOptionIntoView(next);
    } else if (e.key === "Home") {
      e.preventDefault();
      setCursor(0);
      scrollOptionIntoView(0);
    } else if (e.key === "End") {
      e.preventDefault();
      const last = items.length - 1;
      setCursor(last);
      scrollOptionIntoView(last);
    } else if (e.key === "Enter") {
      if (e.isComposing || ime.isConfirming(e)) return;
      e.preventDefault();
      const target = items[cursor()];
      if (target) runItem(target);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-label="Quick Insert Command Palette"
      {...({ closedby: "any" } as Record<string, string>)}
      onKeyDown={handlePaletteKeyDown}
      onMouseDown={(e) => {
        // Keep keyboard focus anchored in the search input when interacting inside palette
        if (e.target !== inputRef) {
          e.preventDefault();
          inputRef?.focus({ preventScroll: true });
        }
      }}
      class="gitg-dialog gitg-dialog-top w-full max-w-lg rounded-xl border border-border-default bg-white dark:bg-[#161b22] shadow-2xl overflow-hidden"
    >
      <div class="px-3.5 py-2.5 border-b border-border-default flex items-center gap-2.5">
        <SearchIcon size={15} class="text-fg-muted shrink-0" />
        <input
          ref={inputRef}
          type="text"
          autofocus
          role="combobox"
          aria-expanded="true"
          aria-autocomplete="list"
          aria-controls={filtered().length > 0 ? "quick-insert-listbox" : undefined}
          aria-activedescendant={activeOptionId()}
          aria-label="Search commands, blocks, and files"
          value={query()}
          placeholder="Insert block, switch mode or file, or run action..."
          onCompositionEnd={ime.onCompositionEnd}
          onInput={(e) => {
            setQuery(e.currentTarget.value);
            setCursor(0);
          }}
          onKeyDown={handlePaletteKeyDown}
          class="flex-1 bg-transparent text-sm text-fg-default placeholder:text-fg-muted outline-none cursor-text"
        />
        <button
          type="button"
          tabIndex={-1}
          aria-label="Close quick insert palette"
          onClick={props.onClose}
          class="text-[10px] font-mono px-1.5 py-0.5 rounded border border-border-default text-fg-muted hover:text-fg-default cursor-pointer"
        >
          ESC
        </button>
      </div>

        <Show
          when={filtered().length > 0}
          fallback={
            <div class="py-8 text-center text-xs text-fg-muted p-1.5">
              No matching commands or blocks.
            </div>
          }
        >
          <div
            id="quick-insert-listbox"
            role="listbox"
            aria-label="Commands"
            class="max-h-72 overflow-y-auto p-1.5 space-y-0.5"
          >
            <For each={filtered()}>
              {(item, idx) => (
                <button
                  ref={(el) => (optionRefs[idx()] = el)}
                  id={`cmd-opt-${item.id}`}
                  type="button"
                  role="option"
                  tabIndex={-1}
                  aria-selected={cursor() === idx()}
                  onMouseEnter={() => setCursor(idx())}
                  onClick={() => runItem(item)}
                  class={`w-full px-3 py-2 rounded-md flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                    cursor() === idx()
                      ? "bg-accent-subtle text-accent-fg"
                      : "text-fg-default hover:bg-canvas-subtle"
                  }`}
                >
                  <div class="flex items-center gap-2.5 min-w-0">
                    <span class="shrink-0 opacity-80">
                      {item.icon === "block" && item.blockType ? (
                        <BlockTypeIcon type={item.blockType} size={14} />
                      ) : item.icon === "gallery" ? (
                        <LayoutGridIcon size={14} />
                      ) : item.icon === "export" ? (
                        <UploadIcon size={14} />
                      ) : item.icon === "mode" ? (
                        <EyeIcon size={14} />
                      ) : item.icon === "help" ? (
                        <CircleQuestionMarkIcon size={14} />
                      ) : item.icon === "reset" ? (
                        <RotateCcwIcon size={14} class="text-danger-fg" />
                      ) : (
                        <FileCodeIcon size={14} />
                      )}
                    </span>
                    <div class="min-w-0">
                      <div class="text-[13px] font-medium truncate">{item.label}</div>
                      <div class="text-[11px] opacity-75 truncate">{item.detail}</div>
                    </div>
                  </div>
                  <span class="text-[10.5px] font-mono opacity-75 shrink-0">{item.group}</span>
                </button>
              )}
            </For>
          </div>
        </Show>
    </dialog>
  );
}
