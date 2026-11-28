import { createEffect, createSignal, For, Show } from "solid-js";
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
import RotateCcwIcon from "lucide-solid/icons/rotate-ccw";
import Button from "./ui/Button";
import logo28Png from "../images/logo-28.png";
import logo56Png from "../images/logo-56.png";
import logo84Png from "../images/logo-84.png";
import logo28Webp from "../images/logo-28.webp";
import logo56Webp from "../images/logo-56.webp";
import logo84Webp from "../images/logo-84.webp";
import { createImeGuard } from "../utils/ime";
import { isMacPlatform, modKey } from "../utils/platform";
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
  onResetFile: (id: string) => void;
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
      return <SettingsIcon size={13} class="text-fg-muted shrink-0" />;
    if (kind === "markdown")
      return <FileTextIcon size={13} class="text-done-fg shrink-0" />;
    return <FileCodeIcon size={13} class="text-accent-fg shrink-0" />;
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

  createEffect(() => {
    const id = props.activeFileId;
    const idx = props.files.findIndex((f) => f.id === id);
    if (idx >= 0 && fileTabRefs[idx]) {
      fileTabRefs[idx]?.scrollIntoView({ inline: "nearest", behavior: "smooth" });
    }
  });

  return (
    <header class="relative z-20 h-[52px] w-full bg-canvas-subtle border-b border-border-default px-2.5 sm:px-3 flex items-center justify-between gap-2 shrink-0 select-none">
      {/* Left: Brand + Templates + Multi-file Tabs */}
      <div class="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1 md:flex-initial">
        <div class="flex items-center gap-2 pr-2 border-r border-border-default shrink-0">
          <picture>
            <source
              type="image/webp"
              srcset={`${logo28Webp} 1x, ${logo56Webp} 2x, ${logo84Webp} 3x`}
            />
            <img
              src={logo28Png}
              srcset={`${logo28Png} 1x, ${logo56Png} 2x, ${logo84Png} 3x`}
              alt="GitHub Issue Form Builder"
              width="28"
              height="28"
              decoding="async"
              fetchpriority="high"
              class="h-7 w-7 rounded-md object-cover border border-border-default/80 dark:border-border-default shrink-0"
            />
          </picture>
          <span class="font-semibold text-[13px] tracking-tight text-fg-default hidden md:inline 2xl:hidden truncate">
            Issue Form Builder
          </span>
          <span class="font-semibold text-[13px] tracking-tight text-fg-default hidden 2xl:inline truncate max-w-[220px]">
            GitHub Issue Form Builder
          </span>
        </div>

        <Button
          variety="secondary"
          size="sm"
          onClick={props.onOpenGallery}
          title="Start from a Template & Import"
          aria-label="Templates and Import Gallery"
          class="shrink-0 h-8 md:h-7 px-2 md:px-2.5"
        >
          <LayoutGridIcon size={13} aria-hidden="true" />
          <span class="sr-only sm:not-sr-only">Templates</span>
        </Button>

        {/* Multi-file Tabs: role="tablist" owns only role="tab" children */}
        <div class="flex items-center gap-1 min-w-0 flex-1 sm:flex-initial">
          <div
            class="flex items-center gap-1 overflow-x-auto scrollbar-thin max-w-full sm:max-w-[320px] md:max-w-[400px] lg:max-w-[480px] xl:max-w-[560px] p-0.5"
            role="tablist"
            aria-label="Template files"
          >
            <For each={props.files}>
              {(file, idx) => {
                const isActive = () => file.id === props.activeFileId;
                const isEditing = () => editingId() === file.id;
                return (
                  <button
                    ref={(el) => (fileTabRefs[idx()] = el)}
                    type="button"
                    role="tab"
                    aria-selected={isActive()}
                    tabindex={isActive() ? 0 : -1}
                    onClick={() => {
                      if (!isEditing()) props.onSelectFile(file.id);
                    }}
                    onDblClick={() => startRename(file)}
                    onKeyDown={(e) => {
                      if (isEditing()) return;
                      handleFileTabKeyDown(e, idx());
                    }}
                    title={`${file.filename} · Click to switch · Double-click to rename`}
                    class={`inline-flex items-center gap-1.5 min-h-8 md:min-h-7 px-2.5 rounded-md text-[12px] font-mono border transition-all duration-150 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis ${
                      isActive()
                        ? "bg-canvas-default text-fg-default border-border-default shadow-2xs dark:bg-canvas-default dark:text-fg-default dark:border-border-default"
                        : "bg-transparent text-fg-muted border-transparent hover:bg-canvas-inset/70 hover:text-fg-default dark:text-fg-muted dark:hover:bg-canvas-subtle dark:hover:text-fg-default"
                    }`}
                  >
                    {fileIcon(file.kind)}
                    <Show
                      when={isEditing()}
                      fallback={<span class="truncate max-w-[130px] sm:max-w-[160px]">{file.filename}</span>}
                    >
                      <input
                        type="text"
                        aria-label={`Rename ${file.filename}`}
                        value={draftName()}
                        autofocus
                        onClick={(e) => e.stopPropagation()}
                        onInput={(e) => setDraftName(e.currentTarget.value)}
                        onCompositionEnd={ime.onCompositionEnd}
                        onBlur={() => commitRename(file.id)}
                        onKeyDown={(e) => {
                          e.stopPropagation();
                          if (e.key === "Enter") {
                            if (e.isComposing || ime.isConfirming(e)) return;
                            e.preventDefault();
                            commitRename(file.id);
                          } else if (e.key === "Escape") {
                            e.preventDefault();
                            setEditingId(null);
                          }
                        }}
                        class="w-24 sm:w-28 bg-canvas-subtle dark:bg-canvas-inset px-1 py-0.5 rounded border border-accent-emphasis outline-none text-[12px] font-mono text-fg-default cursor-text"
                      />
                    </Show>
                  </button>
                );
              }}
            </For>
          </div>

          <div class="flex items-center gap-1 shrink-0">
            <Show when={editingId() !== props.activeFile.id}>
              <button
                type="button"
                title={`Rename ${props.activeFile.filename}`}
                aria-label={`Rename ${props.activeFile.filename}`}
                onClick={() => startRename(props.activeFile)}
                class="inline-flex items-center justify-center h-8 w-8 md:h-7 md:w-7 rounded-md text-fg-muted hover:text-fg-default hover:bg-canvas-inset dark:text-fg-muted dark:hover:text-fg-default dark:hover:bg-canvas-subtle transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis"
              >
                <PencilIcon size={12} aria-hidden="true" />
              </button>
            </Show>

            <button
              type="button"
              title={`Duplicate ${props.activeFile.filename}`}
              aria-label={`Duplicate ${props.activeFile.filename}`}
              onClick={() => props.onDuplicateFile(props.activeFile.id)}
              class="hidden sm:inline-flex items-center justify-center h-8 w-8 md:h-7 md:w-7 rounded-md text-fg-muted hover:text-fg-default hover:bg-canvas-inset dark:text-fg-muted dark:hover:text-fg-default dark:hover:bg-canvas-subtle transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis"
            >
              <CopyPlusIcon size={12} aria-hidden="true" />
            </button>

            <button
              type="button"
              title={`Reset ${props.activeFile.filename} to default`}
              aria-label={`Reset ${props.activeFile.filename} to default`}
              onClick={() => props.onResetFile(props.activeFile.id)}
              class="hidden sm:inline-flex items-center justify-center h-8 w-8 md:h-7 md:w-7 rounded-md text-fg-muted hover:text-fg-default hover:bg-canvas-inset dark:text-fg-muted dark:hover:text-fg-default dark:hover:bg-canvas-subtle transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis"
            >
              <RotateCcwIcon size={12} aria-hidden="true" />
            </button>

            <Show when={props.files.length > 1}>
              <button
                type="button"
                title={`Close ${props.activeFile.filename}`}
                aria-label={`Close ${props.activeFile.filename}`}
                onClick={() => props.onCloseFile(props.activeFile.id)}
                class="inline-flex items-center justify-center h-8 w-8 md:h-7 md:w-7 rounded-md text-fg-muted hover:bg-danger-subtle hover:text-danger-fg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis"
              >
                <XIcon size={13} aria-hidden="true" />
              </button>
            </Show>

            <button
              type="button"
              onClick={props.onAddFile}
              title="New template tab"
              aria-label="New template tab"
              class="inline-flex items-center justify-center h-8 w-8 md:h-7 md:w-7 rounded-md text-fg-muted hover:text-fg-default hover:bg-canvas-inset dark:text-fg-muted dark:hover:text-fg-default dark:hover:bg-canvas-subtle transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis"
            >
              <PlusIcon size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Center: 4-Mode Segmented Toggle (Edit | Test | YAML | Chooser) */}
      <div
        role="tablist"
        aria-label="Canvas mode"
        class="hidden md:inline-flex items-center p-0.5 rounded-md bg-canvas-inset border border-border-default shrink-0"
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
              class={`px-2.5 py-1 rounded-[4px] text-xs font-medium transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis ${
                props.mode === item.id
                  ? "bg-canvas-default text-fg-default shadow-2xs dark:bg-canvas-subtle dark:text-fg-default"
                  : "text-fg-muted hover:text-fg-default dark:text-fg-muted dark:hover:text-fg-default"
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
          class="hidden 2xl:inline-flex items-center px-2 text-[11px] text-fg-muted"
        >
          {props.saveStatus === "draft"
            ? "Shared draft"
            : props.saveStatus === "saving"
              ? "Saving..."
              : "Saved locally"}
        </span>

        {/* Undo / Redo (always accessible on mobile & desktop) */}
        <div class="flex items-center border border-border-default rounded-md overflow-hidden bg-canvas-default">
          <button
            type="button"
            disabled={!props.canUndo}
            onClick={props.onUndo}
            title={`Undo (${modKey()}+Z)`}
            aria-label="Undo"
            class="h-8 w-8 md:h-7 md:w-7 inline-flex items-center justify-center text-fg-muted hover:bg-canvas-subtle disabled:opacity-35 disabled:pointer-events-none dark:text-fg-muted dark:hover:bg-canvas-subtle transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent-emphasis"
          >
            <UndoIcon size={13} />
          </button>
          <div class="w-px h-4 bg-border-default" />
          <button
            type="button"
            disabled={!props.canRedo}
            onClick={props.onRedo}
            title={`Redo (${modKey()}+Shift+Z)`}
            aria-label="Redo"
            class="h-8 w-8 md:h-7 md:w-7 inline-flex items-center justify-center text-fg-muted hover:bg-canvas-subtle disabled:opacity-35 disabled:pointer-events-none dark:text-fg-muted dark:hover:bg-canvas-subtle transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent-emphasis"
          >
            <RedoIcon size={13} />
          </button>
        </div>

        {/* Quick Insert */}
        <Button
          variety="secondary"
          size="sm"
          onClick={props.onOpenQuickInsert}
          title={`Quick Insert & Commands (${modKey()}+K or /)`}
          aria-label={`Quick Insert and Commands (${modKey()}+K)`}
          class="hidden md:inline-flex h-7 px-2 gap-1"
        >
          <Show
            when={isMacPlatform()}
            fallback={<span class="font-mono text-[10.5px] text-fg-muted">Ctrl</span>}
          >
            <CommandIcon size={12} />
          </Show>
          <span class="font-mono text-[11px] text-fg-muted">K</span>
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

        {/* GitHub Repository */}
        <a
          href="https://github.com/wintkhantlin/github-issue-form-builder"
          target="_blank"
          rel="noopener noreferrer"
          title="View source on GitHub"
          aria-label="View repository on GitHub"
          class="hidden sm:inline-flex items-center justify-center h-8 w-8 md:h-7 md:w-7 rounded-md bg-canvas-subtle hover:bg-canvas-inset active:bg-canvas-inset text-fg-default border border-border-default hover:border-border-muted transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis"
        >
          <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
            <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
          </svg>
        </a>

        {/* Primary Export CTA */}
        <Button
          variety="primary"
          size="sm"
          onClick={props.onOpenExport}
          aria-label={
            props.issueCount.errors > 0
              ? `Export (${props.issueCount.errors} schema blocker${props.issueCount.errors === 1 ? "" : "s"})`
              : "Export"
          }
          class="h-8 md:h-7 px-3"
        >
          <UploadIcon size={13} aria-hidden="true" />
          <span class="sr-only sm:not-sr-only">Export</span>
          <Show when={props.issueCount.errors > 0}>
            <span
              aria-hidden="true"
              class="ml-0.5 inline-flex items-center justify-center h-4 min-w-4 px-1 rounded-full text-[10px] font-semibold bg-danger-emphasis text-white"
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
