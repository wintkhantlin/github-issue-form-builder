import { createSignal, For, Show } from "solid-js";
import PlusIcon from "lucide-solid/icons/plus";
import XIcon from "lucide-solid/icons/x";
import UndoIcon from "lucide-solid/icons/undo-2";
import RedoIcon from "lucide-solid/icons/redo-2";
import SunIcon from "lucide-solid/icons/sun";
import MoonIcon from "lucide-solid/icons/moon";
import UploadIcon from "lucide-solid/icons/upload";
import LayoutGridIcon from "lucide-solid/icons/layout-grid";
import CommandIcon from "lucide-solid/icons/command";
import FileCodeIcon from "lucide-solid/icons/file-code";
import FileTextIcon from "lucide-solid/icons/file-text";
import SettingsIcon from "lucide-solid/icons/settings";
import CopyPlusIcon from "lucide-solid/icons/copy-plus";
import CircleQuestionMarkIcon from "lucide-solid/icons/circle-question-mark";
import PencilIcon from "lucide-solid/icons/pencil";
import Button from "./ui/Button";
import logoSvg from "../images/logo.svg";
import { createImeGuard } from "../utils/ime";
import type { CanvasMode } from "./CanvasPane";
import type { FileKind, WorkspaceFile } from "../types/template";

interface TopBarProps {
  files: WorkspaceFile[];
  activeFileId: string;
  activeFile: WorkspaceFile;
  mode: CanvasMode;
  onModeChange: (mode: CanvasMode) => void;
  onSelectFile: (id: string) => void;
  onAddFile: () => void;
  onDuplicateFile: (id: string) => void;
  onCloseFile: (id: string) => void;
  onRenameFile: (id: string, filename: string) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  saveStatus: "saved" | "saving" | "draft";
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onOpenGallery: () => void;
  onOpenQuickInsert: () => void;
  onOpenShortcuts: () => void;
  onOpenExport: () => void;
  issueCount: { errors: number; warnings: number };
}

export default function TopBar(props: TopBarProps) {
  const ime = createImeGuard();
  const [editingId, setEditingId] = createSignal<string | null>(null);
  const [draftName, setDraftName] = createSignal("");
  const fileTabRefs: HTMLButtonElement[] = [];
  const modeTabRefs: HTMLButtonElement[] = [];

  const startRename = (file: WorkspaceFile) => {
    setEditingId(file.id);
    setDraftName(file.filename);
  };

  const commitRename = (id: string) => {
    const val = draftName().trim();
    if (val) props.onRenameFile(id, val);
    setEditingId(null);
  };

  const fileIcon = (kind: FileKind) => {
    if (kind === "config")
      return <SettingsIcon size={13} class="text-[#59636e] dark:text-[#8b949e] shrink-0" />;
    if (kind === "markdown")
      return <FileTextIcon size={13} class="text-[#8250df] dark:text-[#d2a8ff] shrink-0" />;
    return <FileCodeIcon size={13} class="text-[#0969da] dark:text-[#58a6ff] shrink-0" />;
  };

  const modes = (): Array<{ id: CanvasMode; label: string }> => [
    { id: "edit", label: "Edit" },
    { id: "test", label: "Test" },
    { id: "yaml", label: props.activeFile.kind === "markdown" ? "Markdown" : "YAML" },
    { id: "chooser", label: "Chooser" },
  ];

  const handleRovingTabKeyDown = (
    e: KeyboardEvent,
    idx: number,
    total: number,
    onSelect: (nextIdx: number) => void,
    refs: HTMLButtonElement[]
  ) => {
    if (total === 0) return;
    let nextIdx = -1;
    if (e.key === "ArrowRight") nextIdx = (idx + 1) % total;
    else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + total) % total;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = total - 1;
    if (nextIdx >= 0) {
      e.preventDefault();
      onSelect(nextIdx);
      refs[nextIdx]?.focus();
    }
  };

  const handleFileTabKeyDown = (e: KeyboardEvent, idx: number) => {
    handleRovingTabKeyDown(
      e,
      idx,
      props.files.length,
      (nextIdx) => {
        const targetFile = props.files[nextIdx];
        if (targetFile) props.onSelectFile(targetFile.id);
      },
      fileTabRefs
    );
  };

  const handleModeTabKeyDown = (e: KeyboardEvent, idx: number) => {
    const list = modes();
    handleRovingTabKeyDown(
      e,
      idx,
      list.length,
      (nextIdx) => props.onModeChange(list[nextIdx].id),
      modeTabRefs
    );
  };

  return (
    <header class="h-[52px] w-full bg-[#f6f8fa] dark:bg-[#010409] border-b border-[#d1d9e0] dark:border-[#30363d] px-2.5 sm:px-3 flex items-center justify-between gap-2 shrink-0 select-none">
      {/* Left: Brand + Templates + Multi-file Tabs */}
      <div class="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1 md:flex-initial">
        <div class="flex items-center gap-2 pr-2 border-r border-[#d1d9e0] dark:border-[#30363d] shrink-0">
          <img
            src={logoSvg}
            alt="GitHub Issue Template Generator"
            class="h-7 w-7 rounded-md object-cover border border-[#d1d9e0]/80 dark:border-[#30363d] shrink-0"
          />
          <span class="font-semibold text-[13px] tracking-tight text-[#1f2328] dark:text-[#f0f6fc] hidden md:inline xl:hidden truncate">
            Issue Templates
          </span>
          <span class="font-semibold text-[13px] tracking-tight text-[#1f2328] dark:text-[#f0f6fc] hidden xl:inline truncate max-w-[210px]">
            GitHub Issue Template Generator
          </span>
        </div>

        <Button
          variety="secondary"
          size="sm"
          onClick={props.onOpenGallery}
          title="Start from a Template & Import"
          aria-label="Open Templates and Import Gallery"
          class="shrink-0 h-8 md:h-7 px-2 md:px-2.5"
        >
          <LayoutGridIcon size={13} />
          <span class="hidden sm:inline">Templates</span>
        </Button>

        {/* Multi-file Tabs (proper <button role="tab"> with sibling action buttons) */}
        <div
          class="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-[46vw] sm:max-w-[34vw] lg:max-w-[32vw]"
          role="tablist"
          aria-label="Template files"
        >
          <For each={props.files}>
            {(file, idx) => {
              const isActive = () => file.id === props.activeFileId;
              return (
                <div
                  class={`group flex items-center gap-0.5 h-8 md:h-7 pl-2 pr-1 rounded-md text-[12px] font-mono border transition-all duration-150 shrink-0 ${
                    isActive()
                      ? "bg-[#ffffff] text-[#1f2328] border-[#d1d9e0] shadow-2xs dark:bg-[#0d1117] dark:text-[#f0f6fc] dark:border-[#30363d]"
                      : "bg-transparent text-[#59636e] border-transparent hover:bg-[#eaeef2]/70 hover:text-[#1f2328] dark:text-[#9198a1] dark:hover:bg-[#161b22] dark:hover:text-[#f0f6fc]"
                  }`}
                >
                  <Show
                    when={editingId() === file.id}
                    fallback={
                      <button
                        ref={(el) => (fileTabRefs[idx()] = el)}
                        type="button"
                        role="tab"
                        aria-selected={isActive()}
                        tabindex={isActive() ? 0 : -1}
                        onClick={() => props.onSelectFile(file.id)}
                        onDblClick={() => startRename(file)}
                        onKeyDown={(e) => handleFileTabKeyDown(e, idx())}
                        title="Click to switch · Double-click to rename"
                        class="flex items-center gap-1.5 py-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0969da] rounded"
                      >
                        {fileIcon(file.kind)}
                        <span class="truncate max-w-[120px]">{file.filename}</span>
                      </button>
                    }
                  >
                    <div class="flex items-center gap-1">
                      {fileIcon(file.kind)}
                      <input
                        type="text"
                        aria-label="Rename template file"
                        value={draftName()}
                        autofocus
                        onInput={(e) => setDraftName(e.currentTarget.value)}
                        onCompositionEnd={ime.onCompositionEnd}
                        onBlur={() => commitRename(file.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            if (e.isComposing || ime.isConfirming(e)) return;
                            e.preventDefault();
                            commitRename(file.id);
                          }
                          if (e.key === "Escape") setEditingId(null);
                        }}
                        class="w-28 bg-transparent border-b border-[#0969da] outline-none text-[12px] font-mono text-[#1f2328] dark:text-[#f0f6fc]"
                      />
                    </div>
                  </Show>

                  <Show when={isActive() && editingId() !== file.id}>
                    <button
                      type="button"
                      title="Rename file"
                      aria-label={`Rename ${file.filename}`}
                      onClick={() => startRename(file)}
                      class="hover:bg-[#d1d9e0]/60 dark:hover:bg-[#30363d] rounded p-1 text-[#59636e] dark:text-[#9198a1] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0969da]"
                    >
                      <PencilIcon size={10} />
                    </button>
                  </Show>

                  <button
                    type="button"
                    title="Duplicate template tab"
                    aria-label={`Duplicate ${file.filename}`}
                    onClick={() => props.onDuplicateFile(file.id)}
                    class={`hover:bg-[#d1d9e0]/60 dark:hover:bg-[#30363d] rounded p-1 text-[#59636e] dark:text-[#9198a1] transition-opacity cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0969da] ${
                      isActive() ? "opacity-80 hover:opacity-100" : "opacity-0 group-hover:opacity-100 focus:opacity-100"
                    }`}
                  >
                    <CopyPlusIcon size={11} />
                  </button>

                  <Show when={props.files.length > 1}>
                    <button
                      type="button"
                      title={`Close ${file.filename}`}
                      aria-label={`Close ${file.filename}`}
                      onClick={() => props.onCloseFile(file.id)}
                      class={`hover:bg-[#ffebe9] hover:text-[#cf222e] dark:hover:bg-[#490202]/60 dark:hover:text-[#f85149] rounded p-1 text-[#59636e] dark:text-[#9198a1] transition-opacity cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0969da] ${
                        isActive() ? "opacity-80 hover:opacity-100" : "opacity-0 group-hover:opacity-100 focus:opacity-100"
                      }`}
                    >
                      <XIcon size={11} />
                    </button>
                  </Show>
                </div>
              );
            }}
          </For>

          <button
            type="button"
            onClick={props.onAddFile}
            title="New template tab"
            aria-label="New template tab"
            class="inline-flex items-center justify-center h-8 w-8 md:h-7 md:w-7 rounded-md text-[#59636e] hover:text-[#1f2328] hover:bg-[#eaeef2] dark:text-[#9198a1] dark:hover:text-[#f0f6fc] dark:hover:bg-[#21262d] transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0969da]"
          >
            <PlusIcon size={14} />
          </button>
        </div>
      </div>

      {/* Center: 4-Mode Segmented Toggle (Edit | Test | YAML | Chooser) */}
      <div
        role="tablist"
        aria-label="Canvas mode"
        class="hidden md:inline-flex items-center p-0.5 rounded-md bg-[#eaeef2] dark:bg-[#161b22] border border-[#d1d9e0] dark:border-[#30363d] shrink-0"
      >
        <For each={modes()}>
          {(item, idx) => (
            <button
              ref={(el) => (modeTabRefs[idx()] = el)}
              type="button"
              role="tab"
              aria-selected={props.mode === item.id}
              tabindex={props.mode === item.id ? 0 : -1}
              onClick={() => props.onModeChange(item.id)}
              onKeyDown={(e) => handleModeTabKeyDown(e, idx())}
              class={`px-2.5 py-1 rounded-[4px] text-xs font-medium transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0969da] ${
                props.mode === item.id
                  ? "bg-[#ffffff] text-[#1f2328] shadow-2xs dark:bg-[#21262d] dark:text-[#f0f6fc]"
                  : "text-[#59636e] hover:text-[#1f2328] dark:text-[#9198a1] dark:hover:text-[#f0f6fc]"
              }`}
            >
              {item.label}
            </button>
          )}
        </For>
      </div>

      {/* Right: Save Status, Undo/Redo, Quick Insert, Shortcuts, Theme, Export */}
      <div class="flex items-center gap-1.5 shrink-0">
        <span
          role="status"
          aria-live="polite"
          class="hidden 2xl:inline-flex items-center px-2 text-[11px] text-[#59636e] dark:text-[#8b949e]"
        >
          {props.saveStatus === "draft"
            ? "Shared draft"
            : props.saveStatus === "saving"
              ? "Saving..."
              : "Saved locally"}
        </span>

        {/* Undo / Redo (always accessible on mobile & desktop) */}
        <div class="flex items-center border border-[#d1d9e0] dark:border-[#30363d] rounded-md overflow-hidden bg-[#ffffff] dark:bg-[#0d1117]">
          <button
            type="button"
            disabled={!props.canUndo}
            onClick={props.onUndo}
            title="Undo (Cmd+Z)"
            aria-label="Undo"
            class="h-8 w-8 md:h-7 md:w-7 inline-flex items-center justify-center text-[#59636e] hover:bg-[#f6f8fa] disabled:opacity-35 disabled:pointer-events-none dark:text-[#9198a1] dark:hover:bg-[#21262d] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0969da]"
          >
            <UndoIcon size={13} />
          </button>
          <div class="w-px h-4 bg-[#d1d9e0] dark:bg-[#30363d]" />
          <button
            type="button"
            disabled={!props.canRedo}
            onClick={props.onRedo}
            title="Redo (Cmd+Shift+Z)"
            aria-label="Redo"
            class="h-8 w-8 md:h-7 md:w-7 inline-flex items-center justify-center text-[#59636e] hover:bg-[#f6f8fa] disabled:opacity-35 disabled:pointer-events-none dark:text-[#9198a1] dark:hover:bg-[#21262d] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0969da]"
          >
            <RedoIcon size={13} />
          </button>
        </div>

        {/* Quick Insert */}
        <Button
          variety="secondary"
          size="sm"
          onClick={props.onOpenQuickInsert}
          title="Quick Insert & Commands (Cmd+K or /)"
          aria-label="Quick Insert and Commands (Cmd+K)"
          class="hidden lg:inline-flex gap-1.5"
        >
          <CommandIcon size={12} />
          <span class="font-mono text-[11px] text-[#59636e] dark:text-[#9198a1]">K</span>
        </Button>

        {/* Shortcuts & Guide */}
        <Button
          variety="secondary"
          size="icon"
          onClick={props.onOpenShortcuts}
          title="Keyboard shortcuts & format guide"
          aria-label="Keyboard shortcuts and format guide"
          class="hidden sm:inline-flex h-7 w-7"
        >
          <CircleQuestionMarkIcon size={14} />
        </Button>

        {/* Theme toggle */}
        <Button
          variety="secondary"
          size="icon"
          onClick={props.onToggleTheme}
          title={props.theme === "dark" ? "Switch to GitHub Light" : "Switch to GitHub Dark"}
          aria-label="Toggle GitHub Light/Dark theme"
          class="h-8 w-8 md:h-7 md:w-7"
        >
          {props.theme === "dark" ? <SunIcon size={14} /> : <MoonIcon size={14} />}
        </Button>

        {/* Primary Export CTA */}
        <Button variety="primary" size="sm" onClick={props.onOpenExport} class="h-8 md:h-7 px-3">
          <UploadIcon size={13} />
          <span class="hidden sm:inline">Export</span>
          <Show when={props.issueCount.errors > 0}>
            <span
              class="ml-0.5 inline-flex items-center justify-center h-4 min-w-4 px-1 rounded-full text-[10px] font-semibold bg-[#cf222e] text-white"
              title={`${props.issueCount.errors} schema blocker(s)`}
            >
              {props.issueCount.errors}
            </span>
          </Show>
        </Button>
      </div>
    </header>
  );
}
