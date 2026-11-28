import { createEffect, createMemo, createSignal, For, on, Show } from "solid-js";
import CopyIcon from "lucide-solid/icons/copy";
import CheckIcon from "lucide-solid/icons/check";
import Prism from "prismjs";
import "prismjs/components/prism-yaml";
import "prismjs/components/prism-markdown";
import Button from "./ui/Button";
import Switch from "./ui/Switch";
import { announce } from "../utils/announcer";
import { serializeWorkspaceFile, serializeYamlWithRanges } from "../utils/yamlEngine";
import type { LineRange, WorkspaceFile } from "../types/template";

interface YamlEditorViewProps {
  activeFile: WorkspaceFile;
  selectedBlockUid: string | null;
  hoveredBlockUid: string | null;
  onSelectBlock: (uid: string | null) => void;
  onDirectCodeEdit: (raw: string) => { ok: true } | { ok: false; error: string };
  onCopyCode: () => void;
  copied: boolean;
}

export default function YamlEditorView(props: YamlEditorViewProps) {
  const [yamlEditEnabled, setYamlEditEnabled] = createSignal(false);
  const [yamlDraft, setYamlDraft] = createSignal("");
  const [yamlParseError, setYamlParseError] = createSignal<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = createSignal(false);
  const [tabMovesFocus, setTabMovesFocus] = createSignal(false);
  const [escapeArmed, setEscapeArmed] = createSignal(false);

  createEffect(
    on(
      () => props.activeFile.id,
      () => {
        setYamlEditEnabled(false);
        setYamlParseError(null);
        setConfirmDiscard(false);
        setEscapeArmed(false);
      },
      { defer: true }
    )
  );

  const yamlWithRanges = createMemo(() => {
    if (props.activeFile.kind !== "yaml") return null;
    return serializeYamlWithRanges(props.activeFile.yaml);
  });

  const codeString = createMemo(() => {
    if (props.activeFile.kind === "yaml") return yamlWithRanges()!.code;
    return serializeWorkspaceFile(props.activeFile);
  });

  const activeYamlRange = createMemo<LineRange | null>(() => {
    const ranges = yamlWithRanges();
    if (!ranges) return null;
    const uid = props.hoveredBlockUid || props.selectedBlockUid;
    if (uid && ranges.blockRanges[uid]) return ranges.blockRanges[uid];
    return ranges.metadataRange;
  });

  const highlightedLines = createMemo(() => {
    const lang = props.activeFile.kind === "markdown" ? "markdown" : "yaml";
    const grammar = Prism.languages[lang] || Prism.languages.yaml;
    return Prism.highlight(codeString(), grammar, lang).split("\n");
  });

  const handleToggleDirectEdit = (checked: boolean) => {
    if (!checked && yamlParseError()) {
      setConfirmDiscard(true);
      return;
    }
    setConfirmDiscard(false);
    setYamlEditEnabled(checked);
    if (checked) {
      setYamlDraft(codeString());
      setYamlParseError(null);
    }
  };

  const handleTextareaKeyDown = (e: KeyboardEvent & { currentTarget: HTMLTextAreaElement }) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      setEscapeArmed(true);
      announce("Tab will move focus out of YAML editor");
      return;
    }
    if (e.ctrlKey && !e.metaKey && e.key.toLowerCase() === "m") {
      e.preventDefault();
      e.stopPropagation();
      const next = !tabMovesFocus();
      setTabMovesFocus(next);
      setEscapeArmed(false);
      announce(next ? "Tab now moves focus out of editor" : "Tab now indents 2 spaces");
      return;
    }
    if (e.key !== "Tab") {
      if (escapeArmed() && e.key !== "Shift") setEscapeArmed(false);
      return;
    }
    if (tabMovesFocus() || escapeArmed()) {
      setEscapeArmed(false);
      return;
    }
    e.preventDefault();
    const ta = e.currentTarget;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const val = ta.value;
    const next = val.slice(0, start) + "  " + val.slice(end);
    setYamlDraft(next);
    ta.value = next;
    ta.selectionStart = ta.selectionEnd = start + 2;
    const res = props.onDirectCodeEdit(next);
    if (!res.ok) setYamlParseError(res.error);
    else setYamlParseError(null);
  };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      class="h-full flex flex-col bg-canvas-default animate-fade-slide"
    >
      <div class="px-4 py-2 border-b border-border-default bg-canvas-subtle flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div class="flex items-center gap-2 min-w-0">
          <span class="text-xs font-mono text-fg-muted truncate">
            .github/ISSUE_TEMPLATE/{props.activeFile.filename}
          </span>
          <Show when={props.activeFile.kind === "yaml" && props.selectedBlockUid}>
            <button
              type="button"
              onClick={() => props.onSelectBlock(null)}
              title="Clear active block highlight"
              class="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-mono bg-attention-subtle text-attention-fg border border-attention-muted/50 dark:bg-attention-default/15 dark:text-attention-fg dark:border-attention-muted/40 cursor-pointer"
            >
              <span>
                Lines {activeYamlRange()?.start}–{activeYamlRange()?.end}
              </span>
              <span>×</span>
            </button>
          </Show>
        </div>

        <div class="flex items-center gap-3">
          <Show when={yamlEditEnabled()}>
            <div class="flex items-center gap-1.5">
              <Button
                variety="primary"
                size="sm"
                disabled={Boolean(yamlParseError())}
                onClick={() => {
                  if (!yamlParseError()) setYamlEditEnabled(false);
                }}
                title="Apply changes and exit direct editing"
              >
                <CheckIcon size={12} />
                <span>Apply & Exit</span>
              </Button>
              <Button
                variety="secondary"
                size="sm"
                onClick={() => {
                  setYamlDraft(codeString());
                  setYamlParseError(null);
                  setConfirmDiscard(false);
                  setYamlEditEnabled(false);
                }}
                title="Cancel changes and exit direct editing"
              >
                Cancel
              </Button>
            </div>
          </Show>

          <div class="flex items-center gap-1.5 text-xs text-fg-muted">
            <span>Edit YAML directly</span>
            <Switch
              checked={yamlEditEnabled()}
              label="Edit YAML directly"
              onChange={handleToggleDirectEdit}
            />
          </div>
          <Button variety="secondary" size="sm" onClick={props.onCopyCode}>
            {props.copied ? (
              <CheckIcon size={13} class="text-success-fg" />
            ) : (
              <CopyIcon size={13} />
            )}
            <span role="status" aria-live="polite">
              {props.copied ? "Copied" : "Copy"}
            </span>
          </Button>
        </div>
      </div>

      <Show when={yamlParseError()}>
        <div
          role="alert"
          class="px-4 py-2 bg-danger-subtle border-b border-danger-muted text-xs text-danger-fg flex flex-wrap items-center justify-between gap-2"
        >
          <span class="font-mono">YAML Parse Error: {yamlParseError()}</span>
          <Show when={confirmDiscard()}>
            <div class="flex items-center gap-2">
              <span class="font-sans">Exit direct edit and discard invalid YAML?</span>
              <Button
                variety="secondary"
                size="sm"
                onClick={() => {
                  setConfirmDiscard(false);
                  setYamlParseError(null);
                  setYamlEditEnabled(false);
                }}
              >
                Discard
              </Button>
              <Button variety="ghost" size="sm" onClick={() => setConfirmDiscard(false)}>
                Keep editing
              </Button>
            </div>
          </Show>
        </div>
      </Show>

      <Show
        when={yamlEditEnabled()}
        fallback={
          <div class="flex-1 overflow-auto font-mono text-[12.5px] leading-[1.65] py-3">
            <For each={highlightedLines()}>
              {(lineHtml, idx) => {
                const lineNum = () => idx() + 1;
                const isHighlighted = () => {
                  const r = activeYamlRange();
                  return r !== null && lineNum() >= r.start && lineNum() <= r.end;
                };
                return (
                  <div
                    id={`yaml-line-${lineNum()}`}
                    class={`flex px-4 transition-colors duration-100 ${
                      isHighlighted()
                        ? "bg-attention-subtle/70 dark:bg-attention-default/15"
                        : "hover:bg-canvas-subtle/60"
                    }`}
                  >
                    <span class="w-9 shrink-0 select-none text-right pr-4 text-fg-muted tabular-nums">
                      {lineNum()}
                    </span>
                    <pre
                      class="flex-1 whitespace-pre-wrap break-all m-0 language-yaml"
                      innerHTML={lineHtml || " "}
                    />
                  </div>
                );
              }}
            </For>
          </div>
        }
      >
        <div class="px-4 py-1.5 border-b border-border-default bg-canvas-subtle/60 flex flex-wrap items-center justify-between gap-2 text-[11px] text-fg-muted shrink-0">
          <span id="yaml-editor-tab-hint">
            {tabMovesFocus() || escapeArmed()
              ? "Tab moves focus out of editor"
              : "Tab inserts 2 spaces · Press Esc then Tab (or Ctrl+M) to exit editor"}
          </span>
          <button
            type="button"
            aria-pressed={tabMovesFocus()}
            onClick={() => {
              const next = !tabMovesFocus();
              setTabMovesFocus(next);
              setEscapeArmed(false);
              announce(next ? "Tab now moves focus out of editor" : "Tab now indents 2 spaces");
            }}
            class="min-h-6 px-2 py-0.5 rounded border border-border-default bg-canvas-default text-[10.5px] font-mono text-fg-default hover:bg-canvas-inset cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis"
          >
            {tabMovesFocus() ? "Tab: Move focus" : "Tab: Indent"}
          </button>
        </div>
        <textarea
          aria-label="Direct YAML source editor"
          aria-describedby="yaml-editor-tab-hint"
          value={yamlDraft()}
          spellcheck={false}
          onKeyDown={handleTextareaKeyDown}
          onBlur={() => setEscapeArmed(false)}
          onInput={(e) => {
            const next = e.currentTarget.value;
            setYamlDraft(next);
            const res = props.onDirectCodeEdit(next);
            if (!res.ok) setYamlParseError(res.error);
            else {
              setYamlParseError(null);
              setConfirmDiscard(false);
            }
          }}
          class="flex-1 w-full p-4 font-mono text-[12.5px] leading-[1.65] bg-canvas-default text-fg-default outline-none resize-none"
        />
      </Show>
    </div>
  );
}
