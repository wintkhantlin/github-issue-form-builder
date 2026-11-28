import { createEffect, createMemo, createSignal, For, on, Show } from "solid-js";
import CopyIcon from "lucide-solid/icons/copy";
import CheckIcon from "lucide-solid/icons/check";
import Prism from "prismjs";
import "prismjs/components/prism-yaml";
import "prismjs/components/prism-markdown";
import Button from "./ui/Button";
import Switch from "./ui/Switch";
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

  createEffect(
    on(
      () => props.activeFile.id,
      () => {
        setYamlEditEnabled(false);
        setYamlParseError(null);
        setConfirmDiscard(false);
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
    if (e.key !== "Tab") return;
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
      class="h-full flex flex-col bg-[#ffffff] dark:bg-[#0d1117] animate-fade-slide"
    >
      <div class="px-4 py-2 border-b border-[#d1d9e0] dark:border-[#30363d] bg-[#f6f8fa] dark:bg-[#161b22] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div class="flex items-center gap-2 min-w-0">
          <span class="text-xs font-mono text-[#59636e] dark:text-[#8b949e] truncate">
            .github/ISSUE_TEMPLATE/{props.activeFile.filename}
          </span>
          <Show when={props.activeFile.kind === "yaml" && props.selectedBlockUid}>
            <button
              type="button"
              onClick={() => props.onSelectBlock(null)}
              title="Clear active block highlight"
              class="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-mono bg-[#fff8c5] text-[#9a6700] border border-[#d4a72c]/50 dark:bg-[#d29922]/15 dark:text-[#e3b341] dark:border-[#d29922]/40 cursor-pointer"
            >
              <span>
                Lines {activeYamlRange()?.start}–{activeYamlRange()?.end}
              </span>
              <span>×</span>
            </button>
          </Show>
        </div>

        <div class="flex items-center gap-3">
          <div class="flex items-center gap-1.5 text-xs text-[#59636e] dark:text-[#9198a1]">
            <span>Edit YAML directly</span>
            <Switch
              checked={yamlEditEnabled()}
              label="Edit YAML directly"
              onChange={handleToggleDirectEdit}
            />
          </div>
          <Button variety="secondary" size="sm" onClick={props.onCopyCode}>
            {props.copied ? (
              <CheckIcon size={13} class="text-[#1f883d]" />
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
          class="px-4 py-2 bg-[#ffebe9] dark:bg-[#490202]/70 border-b border-[#ff8182] dark:border-[#f85149]/40 text-xs text-[#cf222e] dark:text-[#ff7b72] flex flex-wrap items-center justify-between gap-2"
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
                        ? "bg-[#fff8c5]/70 dark:bg-[#d29922]/15"
                        : "hover:bg-[#f6f8fa] dark:hover:bg-[#161b22]/60"
                    }`}
                  >
                    <span class="w-9 shrink-0 select-none text-right pr-4 text-[#59636e] dark:text-[#8b949e] tabular-nums">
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
        <textarea
          aria-label="Direct YAML source editor"
          value={yamlDraft()}
          spellcheck={false}
          onKeyDown={handleTextareaKeyDown}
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
          class="flex-1 w-full p-4 font-mono text-[12.5px] leading-[1.65] bg-[#ffffff] dark:bg-[#0d1117] text-[#1f2328] dark:text-[#e6edf3] outline-none resize-none"
        />
      </Show>
    </div>
  );
}
