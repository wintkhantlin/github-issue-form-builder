import { createEffect, createMemo, createSignal, For, Index, onCleanup, Show } from "solid-js";
import SettingsIcon from "lucide-solid/icons/settings";
import ChevronDownIcon from "lucide-solid/icons/chevron-down";
import ChevronRightIcon from "lucide-solid/icons/chevron-right";
import SlidersHorizontalIcon from "lucide-solid/icons/sliders-horizontal";
import RotateCcwIcon from "lucide-solid/icons/rotate-ccw";
import PlusIcon from "lucide-solid/icons/plus";
import XIcon from "lucide-solid/icons/x";
import CheckIcon from "lucide-solid/icons/check";
import SearchIcon from "lucide-solid/icons/search";
import InfoIcon from "lucide-solid/icons/info";
import CircleCheckIcon from "lucide-solid/icons/circle-check";
import CircleExclamationIcon from "lucide-solid/icons/circle-exclamation-point";
import TriangleExclamationIcon from "lucide-solid/icons/triangle-exclamation-point";
import GripVerticalIcon from "lucide-solid/icons/grip-vertical";
import ArrowUpIcon from "lucide-solid/icons/arrow-up";
import ArrowDownIcon from "lucide-solid/icons/arrow-down";
import TrashIcon from "lucide-solid/icons/trash";
import CopyPlusIcon from "lucide-solid/icons/copy-plus";
import Input from "./ui/Input";
import Textarea from "./ui/Textarea";
import Select from "./ui/Select";
import Button from "./ui/Button";
import Switch from "./ui/Switch";
import ChipInput from "./ui/ChipInput";
import MarkdownPreview from "./MarkdownPreview";
import CreatorCredit from "./CreatorCredit";
import { BLOCK_CATALOG, BlockTypeIcon } from "./BlockMeta";
import { COMMON_RENDER_LANGUAGES } from "../utils/validator";
import { dedupeSlug, nextUid, slugifyId } from "../utils/yamlEngine";
import { createImeGuard } from "../utils/ime";
import { createReorderDrag } from "../utils/reorderDrag";
import type { CanvasMode } from "./CanvasPane";
import type {
  BlockType,
  FormBlock,
  MarkdownTemplateData,
  ValidationIssue,
  WorkspaceFile,
  YamlTemplateData,
} from "../types/template";

const PRESET_GITHUB_LABELS: Array<{ name: string; color: string }> = [
  { name: "bug", color: "#d73a4a" },
  { name: "enhancement", color: "#0969da" },
  { name: "documentation", color: "#0075ca" },
  { name: "triage", color: "#d4a72c" },
  { name: "needs-triage", color: "#d4a72c" },
  { name: "security", color: "#8250df" },
  { name: "good first issue", color: "#7057ff" },
  { name: "help wanted", color: "#008672" },
];

const UPLOAD_PRESET_CHIPS = [
  { label: "Images", exts: [".png", ".jpg", ".gif", ".webp"] },
  { label: "Logs", exts: [".log", ".txt"] },
  { label: "Archives", exts: [".zip", ".gz"] },
];

export type RailTab = "field" | "metadata" | "outline";

interface InspectorRailProps {
  file: WorkspaceFile;
  mode: CanvasMode;
  selectedBlockUid: string | null;
  issues: ValidationIssue[];
  railTab: RailTab;
  onRailTabChange: (tab: RailTab) => void;
  forceAdvancedSignal: number;
  forceAssigneesSignal: number;
  onSelectBlock: (uid: string | null) => void;
  onJumpToField: (uid: string) => void;
  onInsertBlock: (type: BlockType) => void;
  onStartPaletteDrag: (type: BlockType, e: PointerEvent) => void;
  onMoveBlock: (fromIndex: number, toIndex: number) => void;
  onDeleteBlock: (index: number) => void;
  onDuplicateBlock?: (index: number) => void;
  onFocusIssue: (issue: ValidationIssue) => void;
  onUpdateYaml: (updater: (prev: YamlTemplateData) => YamlTemplateData) => void;
  onUpdateMarkdown: (updater: (prev: MarkdownTemplateData) => MarkdownTemplateData) => void;
  onToggleFormat: (kind: "yaml" | "markdown") => void;
  onValidationTrigger: () => void;
  visitCount?: number | null;
  onCloseMobile?: () => void;
}

export default function InspectorRail(props: InspectorRailProps) {
  const ime = createImeGuard();
  const [advancedOpen, setAdvancedOpen] = createSignal(false);
  const [triageOpen, setTriageOpen] = createSignal(false);
  const [labelsOpen, setLabelsOpen] = createSignal(false);
  const [assigneesOpen, setAssigneesOpen] = createSignal(false);
  const [labelSearch, setLabelSearch] = createSignal("");
  const [customLabel, setCustomLabel] = createSignal("");
  const [mdTab, setMdTab] = createSignal<"write" | "preview">("write");
  const [validatorOpen, setValidatorOpen] = createSignal(false);

  let labelsBoxRef: HTMLDivElement | undefined;
  let labelsTriggerRef: HTMLButtonElement | undefined;

  createEffect(() => {
    if (props.forceAdvancedSignal > 0) setAdvancedOpen(true);
  });
  createEffect(() => {
    if (props.forceAssigneesSignal > 0) setAssigneesOpen(true);
  });

  // Close Labels popover on outside click
  createEffect(() => {
    if (!labelsOpen()) return;
    const onDocDown = (e: MouseEvent) => {
      if (labelsBoxRef && !labelsBoxRef.contains(e.target as Node)) {
        setLabelsOpen(false);
      }
    };
    window.addEventListener("mousedown", onDocDown);
    onCleanup(() => window.removeEventListener("mousedown", onDocDown));
  });

  // Outline pointer + keyboard drag-to-reorder state
  const outlineDrag = createReorderDrag(
    () => props.file.yaml.body.length,
    (from, to) => props.onMoveBlock(from, to),
    (idx) => {
      const b = props.file.yaml.body[idx];
      return b ? b.label || b.type : "";
    }
  );

  const selectedIndex = createMemo(() => {
    if (!props.selectedBlockUid || props.file.kind !== "yaml") return -1;
    return props.file.yaml.body.findIndex((b) => b.uid === props.selectedBlockUid);
  });

  const selectedBlock = createMemo<FormBlock | null>(() => {
    const idx = selectedIndex();
    if (idx < 0 || props.file.kind !== "yaml") return null;
    return props.file.yaml.body[idx] ?? null;
  });

  const updateSelectedBlock = (updater: (prev: FormBlock) => FormBlock) => {
    const idx = selectedIndex();
    if (idx < 0) return;
    props.onUpdateYaml((prev) => ({
      ...prev,
      body: prev.body.map((b, i) => (i === idx ? updater(b) : b)),
    }));
  };

  const handleLabelUpdate = (newLabel: string) => {
    const idx = selectedIndex();
    if (idx < 0 || props.file.kind !== "yaml") return;
    const otherIds = new Set(
      props.file.yaml.body
        .filter((_, i) => i !== idx)
        .filter((b) => b.type !== "markdown" && b.id.trim())
        .map((b) => b.id.trim().toLowerCase())
    );
    updateSelectedBlock((b) => {
      if (b.idManual || b.type === "markdown") return { ...b, label: newLabel };
      const base = slugifyId(newLabel, `${b.type}-${idx + 1}`);
      return { ...b, label: newLabel, id: dedupeSlug(base, otherIds) };
    });
  };

  const filteredLabels = createMemo(() => {
    const q = labelSearch().trim().toLowerCase();
    const existing =
      props.file.kind === "yaml" ? props.file.yaml.labels : props.file.markdown.labels;
    const extra = existing
      .filter((l) => !PRESET_GITHUB_LABELS.some((p) => p.name.toLowerCase() === l.toLowerCase()))
      .map((l) => ({ name: l, color: "#59636e" }));
    const all = [...PRESET_GITHUB_LABELS, ...extra];
    if (!q) return all;
    return all.filter((l) => l.name.toLowerCase().includes(q));
  });

  const updateLabels = (updater: (labels: string[]) => string[]) => {
    if (props.file.kind === "yaml") {
      props.onUpdateYaml((prev) => ({ ...prev, labels: updater(prev.labels) }));
    } else if (props.file.kind === "markdown") {
      props.onUpdateMarkdown((prev) => ({ ...prev, labels: updater(prev.labels) }));
    }
    props.onValidationTrigger();
  };

  const toggleLabel = (name: string) => {
    updateLabels((labels) =>
      labels.includes(name) ? labels.filter((l) => l !== name) : [...labels, name]
    );
  };

  const addCustomLabel = () => {
    const val = customLabel().trim();
    if (!val) return;
    updateLabels((labels) => (labels.includes(val) ? labels : [...labels, val]));
    setCustomLabel("");
  };

  const dropdownInputRefs: HTMLInputElement[] = [];
  const checkboxInputRefs: HTMLInputElement[] = [];

  const duplicateDropdownOptionSet = createMemo(() => {
    const blk = selectedBlock();
    if (!blk || blk.type !== "dropdown") return new Set<string>();
    const counts = new Map<string, number>();
    for (const o of blk.options) {
      const k = o.trim().toLowerCase();
      if (k) counts.set(k, (counts.get(k) || 0) + 1);
    }
    const dups = new Set<string>();
    counts.forEach((c, k) => {
      if (c > 1) dups.add(k);
    });
    return dups;
  });

  const toggleAcceptChip = (exts: string[]) => {
    const blk = selectedBlock();
    if (!blk) return;
    const current = blk.accept
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const allPresent = exts.every((e) => current.includes(e));
    const next = allPresent
      ? current.filter((e) => !exts.includes(e))
      : Array.from(new Set([...current, ...exts]));
    updateSelectedBlock((b) => ({ ...b, accept: next.join(",") }));
    props.onValidationTrigger();
  };

  const activeNameValue = () =>
    props.file.kind === "yaml" ? props.file.yaml.name : props.file.markdown.name;
  const activeDescValue = () =>
    props.file.kind === "yaml" ? props.file.yaml.description : props.file.markdown.about;
  const nameInvalid = () => activeNameValue().trim().length <= 3;
  const descInvalid = () => !activeDescValue().trim();

  const errorCount = () => props.issues.filter((i) => i.severity === "error").length;
  const warningCount = () => props.issues.filter((i) => i.severity === "warning").length;

  let pointerHandled = false;

  return (
    <aside
      aria-label="Contextual Inspector"
      class="w-full md:w-[340px] lg:w-[360px] shrink-0 h-full border-l border-border-default bg-canvas-default flex flex-col overflow-hidden"
    >
      {/* Inspector Header */}
      <Show
        when={props.mode !== "test"}
        fallback={
          <div class="px-4 py-2.5 border-b border-border-default bg-canvas-subtle flex items-center justify-between gap-2 shrink-0">
            <span class="text-xs font-semibold text-fg-default">
              GitHub Issue Sidebar (Preview)
            </span>
            <Show when={props.onCloseMobile}>
              <Button
                variety="icon"
                aria-label="Close inspector"
                onClick={props.onCloseMobile}
                class="md:hidden"
              >
                <XIcon size={15} />
              </Button>
            </Show>
          </div>
        }
      >
        <div class="px-3 py-2 border-b border-border-default bg-canvas-subtle flex items-center justify-between gap-2 shrink-0">
          <div
            role="tablist"
            aria-label="Inspector sections"
            onKeyDown={(e) => {
              if (e.key !== "ArrowLeft" && e.key !== "ArrowRight" && e.key !== "Home" && e.key !== "End") {
                return;
              }
              const tabs: RailTab[] = selectedBlock()
                ? ["field", "metadata", "outline"]
                : ["metadata", "outline"];
              const curIdx = tabs.indexOf(props.railTab);
              let nextIdx = curIdx;
              if (e.key === "ArrowRight") nextIdx = (curIdx + 1) % tabs.length;
              else if (e.key === "ArrowLeft") nextIdx = (curIdx - 1 + tabs.length) % tabs.length;
              else if (e.key === "Home") nextIdx = 0;
              else if (e.key === "End") nextIdx = tabs.length - 1;
              const nextTab = tabs[nextIdx];
              if (nextTab) {
                e.preventDefault();
                props.onRailTabChange(nextTab);
                document.getElementById(`inspector-tab-${nextTab}`)?.focus();
              }
            }}
            class="inline-flex flex-1 p-0.5 rounded-md bg-canvas-inset border border-border-default"
          >
            <button
              id="inspector-tab-field"
              type="button"
              role="tab"
              aria-selected={props.railTab === "field"}
              tabindex={props.railTab === "field" ? 0 : -1}
              disabled={!selectedBlock()}
              onClick={() => props.onRailTabChange("field")}
              class={`flex-1 py-1 px-2 rounded-[4px] text-xs font-medium transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis ${
                props.railTab === "field"
                  ? "bg-canvas-default text-fg-default shadow-2xs dark:bg-canvas-subtle dark:text-fg-default"
                  : "text-fg-muted hover:text-fg-default dark:text-fg-muted dark:hover:text-fg-default"
              }`}
            >
              Field
            </button>
            <button
              id="inspector-tab-metadata"
              type="button"
              role="tab"
              aria-selected={props.railTab === "metadata"}
              tabindex={props.railTab === "metadata" ? 0 : -1}
              onClick={() => props.onRailTabChange("metadata")}
              class={`flex-1 py-1 px-2 rounded-[4px] text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis ${
                props.railTab === "metadata"
                  ? "bg-canvas-default text-fg-default shadow-2xs dark:bg-canvas-subtle dark:text-fg-default"
                  : "text-fg-muted hover:text-fg-default dark:text-fg-muted dark:hover:text-fg-default"
              }`}
            >
              Metadata
            </button>
            <button
              id="inspector-tab-outline"
              type="button"
              role="tab"
              aria-selected={props.railTab === "outline"}
              tabindex={props.railTab === "outline" ? 0 : -1}
              onClick={() => props.onRailTabChange("outline")}
              class={`flex-1 py-1 px-2 rounded-[4px] text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis ${
                props.railTab === "outline"
                  ? "bg-canvas-default text-fg-default shadow-2xs dark:bg-canvas-subtle dark:text-fg-default"
                  : "text-fg-muted hover:text-fg-default dark:text-fg-muted dark:hover:text-fg-default"
              }`}
            >
              Outline
            </button>
          </div>

          <Show when={props.onCloseMobile}>
            <Button
              variety="icon"
              aria-label="Close inspector"
              onClick={props.onCloseMobile}
              class="md:hidden shrink-0"
            >
              <XIcon size={15} />
            </Button>
          </Show>
        </div>
      </Show>

      {/* Scrollable Inspector Body */}
      <div class="flex-1 overflow-y-auto p-4 space-y-4">
        {/* ==================== TEST MODE: LIVE GITHUB ISSUE SIDEBAR ==================== */}
        <Show when={props.mode === "test"}>
          <Show
            when={props.file.kind !== "config"}
            fallback={
              <p class="text-xs text-fg-muted">
                Previewing chooser routing configuration.
              </p>
            }
          >
            <div class="space-y-4 text-xs animate-fade-slide">
              <div class="pb-3 border-b border-border-subtle space-y-1.5">
                <div class="font-semibold text-fg-muted">Assignees</div>
                <Show
                  when={
                    (props.file.kind === "yaml"
                      ? props.file.yaml.assignees
                      : props.file.markdown.assignees
                    ).length > 0
                  }
                  fallback={<div class="text-fg-muted">No one</div>}
                >
                  <div class="flex flex-wrap gap-2">
                    <For
                      each={
                        props.file.kind === "yaml"
                          ? props.file.yaml.assignees
                          : props.file.markdown.assignees
                      }
                    >
                      {(user) => (
                        <span class="inline-flex items-center gap-1.5 font-medium text-fg-default">
                          <span class="h-4 w-4 rounded-full bg-border-default inline-flex items-center justify-center text-[9px] font-bold uppercase">
                            {user.replace(/^@/, "").slice(0, 1)}
                          </span>
                          <span>@{user.replace(/^@/, "")}</span>
                        </span>
                      )}
                    </For>
                  </div>
                </Show>
              </div>

              <div class="pb-3 border-b border-border-subtle space-y-1.5">
                <div class="font-semibold text-fg-muted">Labels</div>
                <Show
                  when={
                    (props.file.kind === "yaml"
                      ? props.file.yaml.labels
                      : props.file.markdown.labels
                    ).length > 0
                  }
                  fallback={<div class="text-fg-muted">None yet</div>}
                >
                  <div class="flex flex-wrap gap-1.5">
                    <For
                      each={
                        props.file.kind === "yaml"
                          ? props.file.yaml.labels
                          : props.file.markdown.labels
                      }
                    >
                      {(lbl) => (
                        <span class="px-2 py-0.5 rounded-full text-[11px] font-medium bg-accent-subtle text-accent-fg border border-accent-muted/40 dark:bg-accent-default/15 dark:text-accent-fg dark:border-accent-muted/40">
                          {lbl}
                        </span>
                      )}
                    </For>
                  </div>
                </Show>
              </div>

              <Show when={props.file.kind === "yaml"}>
                <div class="pb-3 border-b border-border-subtle space-y-1.5">
                  <div class="font-semibold text-fg-muted">Type</div>
                  <div class="text-fg-default">
                    {props.file.yaml.type || (
                      <span class="text-fg-muted">None</span>
                    )}
                  </div>
                </div>

                <div class="pb-3 border-b border-border-subtle space-y-1.5">
                  <div class="font-semibold text-fg-muted">Projects</div>
                  <Show
                    when={props.file.yaml.projects.length > 0}
                    fallback={<div class="text-fg-muted">None yet</div>}
                  >
                    <div class="flex flex-col gap-1">
                      <For each={props.file.yaml.projects}>
                        {(proj) => (
                          <span class="font-mono text-[11px] text-fg-default">
                            {proj}
                          </span>
                        )}
                      </For>
                    </div>
                  </Show>
                </div>
              </Show>
            </div>
          </Show>
        </Show>

        {/* ==================== EDIT / YAML / CHOOSER RAIL TABS ==================== */}
        <Show when={props.mode !== "test"}>
          {/* TAB 1: FIELD INSPECTOR */}
          <Show when={props.railTab === "field" && selectedBlock()}>
            {(blk) => (
              <div class="space-y-3.5 animate-fade-slide">
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-2 min-w-0">
                    <span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-mono font-medium bg-canvas-inset text-fg-default dark:bg-canvas-subtle dark:text-fg-default">
                      <BlockTypeIcon type={blk().type} size={11} />
                      <span>{blk().type}</span>
                    </span>
                    <Show when={blk().id}>
                      <span class="text-[11px] font-mono text-fg-muted truncate">
                        #{blk().id}
                      </span>
                    </Show>
                  </div>
                  <div class="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={selectedIndex() <= 0}
                      title="Move field up (Alt+Up)"
                      aria-label="Move field up"
                      onClick={() => selectedIndex() > 0 && props.onMoveBlock(selectedIndex(), selectedIndex() - 1)}
                      class="h-7 w-7 inline-flex items-center justify-center rounded text-fg-muted hover:text-fg-default hover:bg-canvas-subtle disabled:opacity-30 dark:text-fg-muted dark:hover:bg-canvas-subtle cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis"
                    >
                      <ArrowUpIcon size={13} />
                    </button>
                    <button
                      type="button"
                      disabled={selectedIndex() < 0 || selectedIndex() >= props.file.yaml.body.length - 1}
                      title="Move field down (Alt+Down)"
                      aria-label="Move field down"
                      onClick={() => selectedIndex() >= 0 && selectedIndex() < props.file.yaml.body.length - 1 && props.onMoveBlock(selectedIndex(), selectedIndex() + 1)}
                      class="h-7 w-7 inline-flex items-center justify-center rounded text-fg-muted hover:text-fg-default hover:bg-canvas-subtle disabled:opacity-30 dark:text-fg-muted dark:hover:bg-canvas-subtle cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis"
                    >
                      <ArrowDownIcon size={13} />
                    </button>
                    <Show when={props.onDuplicateBlock}>
                      <button
                        type="button"
                        title="Duplicate field (Cmd+D)"
                        aria-label="Duplicate field"
                        onClick={() => selectedIndex() >= 0 && props.onDuplicateBlock!(selectedIndex())}
                        class="h-7 w-7 inline-flex items-center justify-center rounded text-fg-muted hover:text-fg-default hover:bg-canvas-subtle dark:text-fg-muted dark:hover:bg-canvas-subtle cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis"
                      >
                        <CopyPlusIcon size={13} />
                      </button>
                    </Show>
                    <button
                      type="button"
                      title="Delete field"
                      aria-label="Delete field"
                      onClick={() => selectedIndex() >= 0 && props.onDeleteBlock(selectedIndex())}
                      class="h-7 w-7 inline-flex items-center justify-center rounded text-danger-fg hover:bg-danger-subtle cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis"
                    >
                      <TrashIcon size={13} />
                    </button>
                  </div>
                </div>

                {/* Markdown Block Inspector */}
                <Show
                  when={blk().type !== "markdown"}
                  fallback={
                    <div class="space-y-2.5">
                      <div class="flex items-center justify-between">
                        <label
                          for={`block-value-${blk().uid}`}
                          class="text-xs font-semibold text-fg-default"
                        >
                          Markdown Notice <span class="text-danger-fg">*</span>
                        </label>
                        <div class="inline-flex p-0.5 rounded bg-canvas-inset border border-border-default text-[11px]">
                          <button
                            type="button"
                            onClick={() => setMdTab("write")}
                            class={`px-2 py-0.5 rounded cursor-pointer ${
                              mdTab() === "write"
                                ? "bg-white dark:bg-canvas-subtle font-medium text-fg-default"
                                : "text-fg-muted"
                            }`}
                          >
                            Write
                          </button>
                          <button
                            type="button"
                            onClick={() => setMdTab("preview")}
                            class={`px-2 py-0.5 rounded cursor-pointer ${
                              mdTab() === "preview"
                                ? "bg-white dark:bg-canvas-subtle font-medium text-fg-default"
                                : "text-fg-muted"
                            }`}
                          >
                            Preview
                          </button>
                        </div>
                      </div>

                      <Show
                        when={mdTab() === "write"}
                        fallback={
                          <div class="p-3 rounded-md border border-border-default bg-canvas-subtle/50 dark:bg-canvas-subtle/50 min-h-[140px]">
                            <MarkdownPreview content={blk().value} />
                          </div>
                        }
                      >
                        <Textarea
                          id={`block-value-${blk().uid}`}
                          rows={7}
                          value={blk().value}
                          invalid={!blk().value.trim()}
                          placeholder="### Instructions&#10;Write markdown notices or links..."
                          onBlur={() => props.onValidationTrigger()}
                          onInput={(e) => {
                            const val = e.currentTarget.value;
                            updateSelectedBlock((b) => ({ ...b, value: val }));
                          }}
                        />
                      </Show>

                      <p class="text-[11px] text-fg-muted leading-relaxed">
                        Heading <code class="font-mono">#</code> lines are automatically escaped in
                        YAML, and <code class="font-mono">id</code> is omitted per GitHub’s schema.
                      </p>
                    </div>
                  }
                >
                  {/* Primary Controls */}
                  <div class="space-y-1">
                    <label
                      for={`block-label-${blk().uid}`}
                      class="text-xs font-medium text-fg-default"
                    >
                      Label <span class="text-danger-fg">*</span>
                    </label>
                    <Input
                      id={`block-label-${blk().uid}`}
                      value={blk().label}
                      invalid={!blk().label.trim()}
                      placeholder="Field label"
                      onBlur={() => props.onValidationTrigger()}
                      onInput={(e) => handleLabelUpdate(e.currentTarget.value)}
                    />
                    <Show when={!blk().label.trim()}>
                      <p class="text-[11px] text-danger-fg">
                        Required: GitHub ignores fields without a label.
                      </p>
                    </Show>
                  </div>

                  <div class="space-y-1">
                    <label
                      for={`block-desc-${blk().uid}`}
                      class="text-xs font-medium text-fg-muted"
                    >
                      Description
                    </label>
                    <Input
                      id={`block-desc-${blk().uid}`}
                      value={blk().description}
                      placeholder="Helper text shown under the label"
                      onBlur={() => props.onValidationTrigger()}
                      onInput={(e) => {
                        const val = e.currentTarget.value;
                        updateSelectedBlock((b) => ({ ...b, description: val }));
                      }}
                    />
                  </div>

                  <Show when={blk().type === "input" || blk().type === "textarea"}>
                    <div class="space-y-1">
                      <label
                        for={`block-ph-${blk().uid}`}
                        class="text-xs font-medium text-fg-muted"
                      >
                        Placeholder
                      </label>
                      <Show
                        when={blk().type === "textarea"}
                        fallback={
                          <Input
                            id={`block-ph-${blk().uid}`}
                            value={blk().placeholder}
                            placeholder="Ghost hint text"
                            onInput={(e) => {
                              const val = e.currentTarget.value;
                              updateSelectedBlock((b) => ({ ...b, placeholder: val }));
                            }}
                          />
                        }
                      >
                        <Textarea
                          id={`block-ph-${blk().uid}`}
                          rows={2}
                          value={blk().placeholder}
                          placeholder="Ghost hint text"
                          onInput={(e) => {
                            const val = e.currentTarget.value;
                            updateSelectedBlock((b) => ({ ...b, placeholder: val }));
                          }}
                        />
                      </Show>
                    </div>
                  </Show>

                  {/* Dropdown Options List */}
                  <Show when={blk().type === "dropdown"}>
                    <div id={`block-options-${blk().uid}`} class="space-y-2">
                      <div class="flex items-center justify-between">
                        <span class="text-xs font-medium text-fg-default">
                          Options <span class="text-danger-fg">*</span>
                        </span>
                        <span class="text-[10.5px] text-fg-muted">
                          Enter adds next
                        </span>
                      </div>
                      <div class="space-y-1.5">
                        <Index each={blk().options}>
                          {(opt, optIdx) => {
                            const isDup = () =>
                              opt().trim().length > 0 &&
                              duplicateDropdownOptionSet().has(opt().trim().toLowerCase());
                            return (
                              <div class="flex items-center gap-1.5">
                                <span class="text-[11px] font-mono text-fg-muted w-4 text-right tabular-nums">
                                  {optIdx + 1}.
                                </span>
                                <Input
                                  ref={(el) => (dropdownInputRefs[optIdx] = el)}
                                  value={opt()}
                                  invalid={isDup()}
                                  aria-label={`Option ${optIdx + 1}`}
                                  placeholder="Option label"
                                  onBlur={() => props.onValidationTrigger()}
                                  onCompositionEnd={ime.onCompositionEnd}
                                  onInput={(e) => {
                                    const val = e.currentTarget.value;
                                    updateSelectedBlock((b) => ({
                                      ...b,
                                      options: b.options.map((o, i) => (i === optIdx ? val : o)),
                                    }));
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                      if (e.isComposing || ime.isConfirming(e)) return;
                                      e.preventDefault();
                                      const insertAt = optIdx + 1;
                                      updateSelectedBlock((b) => {
                                        const next = [...b.options];
                                        next.splice(insertAt, 0, "");
                                        return { ...b, options: next };
                                      });
                                      requestAnimationFrame(() =>
                                        dropdownInputRefs[insertAt]?.focus()
                                      );
                                    } else if (
                                      e.key === "Backspace" &&
                                      !opt() &&
                                      blk().options.length > 1
                                    ) {
                                      e.preventDefault();
                                      const prevIdx = Math.max(0, optIdx - 1);
                                      updateSelectedBlock((b) => ({
                                        ...b,
                                        options: b.options.filter((_, i) => i !== optIdx),
                                      }));
                                      requestAnimationFrame(() =>
                                        dropdownInputRefs[prevIdx]?.focus()
                                      );
                                    }
                                  }}
                                />
                                <Button
                                  variety="icon"
                                  aria-label={`Remove option ${optIdx + 1}`}
                                  onClick={() => {
                                    updateSelectedBlock((b) => ({
                                      ...b,
                                      options: b.options.filter((_, i) => i !== optIdx),
                                      defaultIndex:
                                        b.defaultIndex === optIdx
                                          ? null
                                          : b.defaultIndex !== null && b.defaultIndex > optIdx
                                            ? b.defaultIndex - 1
                                            : b.defaultIndex,
                                    }));
                                    props.onValidationTrigger();
                                  }}
                                >
                                  <XIcon size={13} />
                                </Button>
                              </div>
                            );
                          }}
                        </Index>
                      </div>
                      <Show when={duplicateDropdownOptionSet().size > 0}>
                        <p class="text-[11px] text-danger-fg">
                          Duplicate option values detected — GitHub rejects duplicate dropdown
                          options.
                        </p>
                      </Show>
                      <Button
                        variety="ghost"
                        size="sm"
                        onClick={() => {
                          const nextIdx = blk().options.length;
                          updateSelectedBlock((b) => ({
                            ...b,
                            options: [...b.options, ""],
                          }));
                          requestAnimationFrame(() => dropdownInputRefs[nextIdx]?.focus());
                        }}
                      >
                        <PlusIcon size={12} />
                        Add option
                      </Button>
                    </div>
                  </Show>

                  {/* Checkboxes Rows */}
                  <Show when={blk().type === "checkboxes"}>
                    <div id={`block-options-${blk().uid}`} class="space-y-2">
                      <div class="flex items-center justify-between">
                        <span class="text-xs font-medium text-fg-default">
                          Checkbox Rows <span class="text-danger-fg">*</span>
                        </span>
                        <span class="text-[10.5px] text-fg-muted">
                          Validated per item
                        </span>
                      </div>
                      <div class="space-y-1.5">
                        <Index each={blk().checkboxOptions}>
                          {(opt, optIdx) => (
                            <div class="flex items-center gap-1.5">
                              <Input
                                ref={(el) => (checkboxInputRefs[optIdx] = el)}
                                value={opt().label}
                                aria-label={`Checkbox row ${optIdx + 1}`}
                                placeholder="Markdown supported (e.g. [CoC](url))"
                                onBlur={() => props.onValidationTrigger()}
                                onCompositionEnd={ime.onCompositionEnd}
                                onInput={(e) => {
                                  const val = e.currentTarget.value;
                                  updateSelectedBlock((b) => ({
                                    ...b,
                                    checkboxOptions: b.checkboxOptions.map((c, i) =>
                                      i === optIdx ? { ...c, label: val } : c
                                    ),
                                  }));
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    if (e.isComposing || ime.isConfirming(e)) return;
                                    e.preventDefault();
                                    const insertAt = optIdx + 1;
                                    updateSelectedBlock((b) => {
                                      const next = [...b.checkboxOptions];
                                      next.splice(insertAt, 0, {
                                        id: nextUid("chk"),
                                        label: "",
                                        required: false,
                                      });
                                      return { ...b, checkboxOptions: next };
                                    });
                                    requestAnimationFrame(() =>
                                      checkboxInputRefs[insertAt]?.focus()
                                    );
                                  } else if (
                                    e.key === "Backspace" &&
                                    !opt().label &&
                                    blk().checkboxOptions.length > 1
                                  ) {
                                    e.preventDefault();
                                    const prevIdx = Math.max(0, optIdx - 1);
                                    updateSelectedBlock((b) => ({
                                      ...b,
                                      checkboxOptions: b.checkboxOptions.filter(
                                        (_, i) => i !== optIdx
                                      ),
                                    }));
                                    requestAnimationFrame(() =>
                                      checkboxInputRefs[prevIdx]?.focus()
                                    );
                                  }
                                }}
                              />
                              <label
                                title="Required checkbox"
                                class="flex items-center gap-1 text-[11px] text-fg-muted shrink-0 cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  checked={opt().required}
                                  onChange={(e) => {
                                    const checked = e.currentTarget.checked;
                                    updateSelectedBlock((b) => ({
                                      ...b,
                                      checkboxOptions: b.checkboxOptions.map((c, i) =>
                                        i === optIdx ? { ...c, required: checked } : c
                                      ),
                                    }));
                                  }}
                                  class="rounded border-border-default accent-success-emphasis cursor-pointer"
                                />
                                <span>Req</span>
                              </label>
                              <Button
                                variety="icon"
                                aria-label={`Remove checkbox row ${optIdx + 1}`}
                                onClick={() =>
                                  updateSelectedBlock((b) => ({
                                    ...b,
                                    checkboxOptions: b.checkboxOptions.filter(
                                      (_, i) => i !== optIdx
                                    ),
                                  }))
                                }
                              >
                                <XIcon size={13} />
                              </Button>
                            </div>
                          )}
                        </Index>
                      </div>
                      <Button
                        variety="ghost"
                        size="sm"
                        onClick={() => {
                          const nextIdx = blk().checkboxOptions.length;
                          updateSelectedBlock((b) => ({
                            ...b,
                            checkboxOptions: [
                              ...b.checkboxOptions,
                              { id: nextUid("chk"), label: "", required: false },
                            ],
                          }));
                          requestAnimationFrame(() => checkboxInputRefs[nextIdx]?.focus());
                        }}
                      >
                        <PlusIcon size={12} />
                        Add row
                      </Button>
                    </div>
                  </Show>

                  {/* Upload Accepted Extensions */}
                  <Show when={blk().type === "upload"}>
                    <div class="space-y-2">
                      <label
                        for={`block-accept-${blk().uid}`}
                        class="text-xs font-medium text-fg-default block"
                      >
                        Accepted Extensions (<code class="font-mono">accept</code>)
                      </label>
                      <Input
                        id={`block-accept-${blk().uid}`}
                        mono
                        value={blk().accept}
                        placeholder=".png,.jpg,.gif,.log,.txt,.zip"
                        onBlur={() => props.onValidationTrigger()}
                        onInput={(e) => {
                          const val = e.currentTarget.value;
                          updateSelectedBlock((b) => ({ ...b, accept: val }));
                        }}
                      />
                      <div class="flex flex-wrap gap-1.5">
                        <For each={UPLOAD_PRESET_CHIPS}>
                          {(chip) => {
                            const active = () => {
                              const cur = blk()
                                .accept.split(",")
                                .map((s) => s.trim().toLowerCase());
                              return chip.exts.every((e) => cur.includes(e));
                            };
                            return (
                              <button
                                type="button"
                                onClick={() => toggleAcceptChip(chip.exts)}
                                class={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
                                  active()
                                    ? "bg-accent-subtle text-accent-fg border-accent-muted dark:bg-accent-default/20 dark:text-accent-fg dark:border-accent-muted/50"
                                    : "bg-canvas-subtle text-fg-muted border-border-default dark:bg-canvas-subtle dark:text-fg-muted dark:border-border-default"
                                }`}
                              >
                                {chip.label} ({chip.exts.join(",")})
                              </button>
                            );
                          }}
                        </For>
                      </div>
                    </div>
                  </Show>

                  {/* Required Toggle */}
                  <Show when={blk().type !== "checkboxes"}>
                    <div class="flex items-center justify-between pt-1">
                      <span class="text-xs font-medium text-fg-default">
                        Required field
                      </span>
                      <Switch
                        id={`block-req-${blk().uid}`}
                        label="Required field"
                        checked={blk().required}
                        onChange={(checked) =>
                          updateSelectedBlock((b) => ({ ...b, required: checked }))
                        }
                      />
                    </div>
                  </Show>

                  {/* Collapsed Advanced Drawer */}
                  <div class="pt-2 border-t border-border-subtle">
                    <button
                      type="button"
                      aria-expanded={advancedOpen()}
                      aria-controls={`advanced-panel-${blk().uid}`}
                      onClick={() => setAdvancedOpen(!advancedOpen())}
                      class="w-full flex items-center justify-between py-1 text-xs font-medium text-fg-muted hover:text-fg-default dark:text-fg-muted dark:hover:text-fg-default cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis rounded"
                    >
                      <span class="inline-flex items-center gap-1.5">
                        <SlidersHorizontalIcon size={12} />
                        <span>Advanced</span>
                      </span>
                      <ChevronDownIcon
                        size={13}
                        class={`transition-transform duration-150 ${
                          advancedOpen() ? "rotate-0" : "-rotate-90"
                        }`}
                      />
                    </button>

                    <div
                      id={`advanced-panel-${blk().uid}`}
                      class="gitg-collapse"
                      data-open={advancedOpen()}
                    >
                      <div class="gitg-collapse-inner">
                        <div class="mt-2.5 p-3 rounded-md bg-canvas-subtle border border-border-subtle space-y-3">
                          <div class="space-y-1">
                            <div class="flex items-center justify-between">
                              <label
                                for={`block-id-${blk().uid}`}
                                class="text-[11px] font-medium text-fg-muted"
                              >
                                Field ID (<code class="font-mono">id</code> — URL prefill key)
                              </label>
                              <Show when={blk().idManual}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const idx = selectedIndex();
                                    updateSelectedBlock((b) => ({
                                      ...b,
                                      idManual: false,
                                      id: slugifyId(b.label, `${b.type}-${idx + 1}`),
                                    }));
                                  }}
                                  class="inline-flex items-center gap-1 text-[10px] text-accent-fg hover:underline cursor-pointer"
                                >
                                  <RotateCcwIcon size={9} />
                                  Auto
                                </button>
                              </Show>
                            </div>
                            <Input
                              id={`block-id-${blk().uid}`}
                              mono
                              value={blk().id}
                              onBlur={() => props.onValidationTrigger()}
                              onInput={(e) => {
                                const val = e.currentTarget.value;
                                updateSelectedBlock((b) => ({ ...b, id: val, idManual: true }));
                              }}
                            />
                          </div>

                          <Show when={blk().type === "input"}>
                            <div class="space-y-1">
                              <label
                                for={`block-minlen-${blk().uid}`}
                                class="text-[11px] font-medium text-fg-muted"
                              >
                                Minimum Characters (<code class="font-mono">min_length</code>)
                              </label>
                              <Input
                                id={`block-minlen-${blk().uid}`}
                                type="number"
                                min={1}
                                mono
                                value={blk().minLength === null ? "" : String(blk().minLength)}
                                placeholder="e.g., 20"
                                onBlur={() => props.onValidationTrigger()}
                                onInput={(e) => {
                                  const raw = e.currentTarget.value.trim();
                                  const num = raw === "" ? null : Number.parseInt(raw, 10);
                                  updateSelectedBlock((b) => ({
                                    ...b,
                                    minLength: Number.isFinite(num) ? num : null,
                                  }));
                                }}
                              />
                            </div>
                          </Show>

                          <Show when={blk().type === "textarea"}>
                            <div class="space-y-1">
                              <label
                                for={`block-render-${blk().uid}`}
                                class="text-[11px] font-medium text-fg-muted"
                              >
                                Code Formatting (<code class="font-mono">render</code>)
                              </label>
                              <Select
                                id={`block-render-${blk().uid}`}
                                value={blk().render}
                                class="w-full font-mono text-xs"
                                onChange={(e) => {
                                  const val = e.currentTarget.value;
                                  updateSelectedBlock((b) => ({ ...b, render: val }));
                                }}
                              >
                                <For each={COMMON_RENDER_LANGUAGES}>
                                  {(lang) => (
                                    <option value={lang}>{lang || "None (Markdown)"}</option>
                                  )}
                                </For>
                              </Select>
                            </div>
                          </Show>

                          <Show when={blk().type === "input" || blk().type === "textarea"}>
                            <div class="space-y-1">
                              <label
                                for={`block-defval-${blk().uid}`}
                                class="text-[11px] font-medium text-fg-muted"
                              >
                                Pre-filled Starter Text (<code class="font-mono">value</code>)
                              </label>
                              <Show
                                when={blk().type === "textarea"}
                                fallback={
                                  <Input
                                    id={`block-defval-${blk().uid}`}
                                    value={blk().value}
                                    placeholder="Optional pre-filled text"
                                    onInput={(e) => {
                                      const val = e.currentTarget.value;
                                      updateSelectedBlock((b) => ({ ...b, value: val }));
                                    }}
                                  />
                                }
                              >
                                <Textarea
                                  id={`block-defval-${blk().uid}`}
                                  rows={3}
                                  mono
                                  value={blk().value}
                                  placeholder="- OS:&#10;- Node:"
                                  onInput={(e) => {
                                    const val = e.currentTarget.value;
                                    updateSelectedBlock((b) => ({ ...b, value: val }));
                                  }}
                                />
                              </Show>
                            </div>
                          </Show>

                          <Show when={blk().type === "dropdown"}>
                            <div class="space-y-2.5">
                              <div class="space-y-1">
                                <label
                                  for={`block-default-${blk().uid}`}
                                  class="text-[11px] font-medium text-fg-muted"
                                >
                                  Pre-selected Default Option (<code class="font-mono">default</code>)
                                </label>
                                <Select
                                  id={`block-default-${blk().uid}`}
                                  disabled={blk().multiple}
                                  value={blk().defaultIndex === null ? "" : String(blk().defaultIndex)}
                                  class="w-full text-xs"
                                  onChange={(e) => {
                                    const raw = e.currentTarget.value;
                                    updateSelectedBlock((b) => ({
                                      ...b,
                                      defaultIndex: raw === "" ? null : Number(raw),
                                    }));
                                    props.onValidationTrigger();
                                  }}
                                >
                                  <option value="">None (implicit option)</option>
                                  <For each={blk().options}>
                                    {(opt, i) => (
                                      <option value={String(i())}>
                                        {opt || `Option ${i() + 1}`} (index {i()})
                                      </option>
                                    )}
                                  </For>
                                </Select>
                              </div>

                              <div class="flex items-center justify-between">
                                <span class="text-[11.5px] text-fg-muted">
                                  Allow multiple (<code class="font-mono">multiple: true</code>)
                                </span>
                                <Switch
                                  id={`block-multiple-${blk().uid}`}
                                  label="Allow multiple selections"
                                  checked={blk().multiple}
                                  onChange={(checked) => {
                                    updateSelectedBlock((b) => ({
                                      ...b,
                                      multiple: checked,
                                      defaultIndex: checked ? null : b.defaultIndex,
                                    }));
                                    props.onValidationTrigger();
                                  }}
                                />
                              </div>
                            </div>
                          </Show>
                        </div>
                      </div>
                    </div>
                  </div>
                </Show>

                {/* Delete Field Action in Inspector */}
                <div class="pt-4 border-t border-border-subtle">
                  <button
                    type="button"
                    onClick={() => selectedIndex() >= 0 && props.onDeleteBlock(selectedIndex())}
                    class="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md border border-danger-emphasis/40 text-danger-fg hover:bg-danger-subtle hover:border-danger-emphasis text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-emphasis"
                  >
                    <TrashIcon size={13} />
                    <span>Delete this field</span>
                  </button>
                </div>
              </div>
            )}
          </Show>

          {/* TAB 2: TEMPLATE METADATA */}
          <Show when={props.railTab === "metadata"}>
            <Show
              when={props.file.kind !== "config"}
              fallback={
                <div class="text-xs text-fg-muted space-y-2">
                  <p>
                    Configure <code class="font-mono">config.yml</code> directly in the center
                    canvas, or switch to <strong>Chooser</strong> view to test the contributor
                    routing experience.
                  </p>
                </div>
              }
            >
              <div class="space-y-4 animate-fade-slide">
                {/* Format Switcher accessible at all viewport widths */}
                <div class="flex items-center justify-between p-2 rounded-md bg-canvas-subtle border border-border-default">
                  <span class="text-xs font-medium text-fg-muted">Format</span>
                  <div class="inline-flex p-0.5 rounded bg-canvas-inset border border-border-default">
                    <button
                      type="button"
                      onClick={() => props.onToggleFormat("yaml")}
                      class={`px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer transition-colors ${
                        props.file.kind === "yaml"
                          ? "bg-white dark:bg-canvas-subtle text-fg-default shadow-2xs"
                          : "text-fg-muted"
                      }`}
                    >
                      YAML Form
                    </button>
                    <button
                      type="button"
                      onClick={() => props.onToggleFormat("markdown")}
                      class={`px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer transition-colors ${
                        props.file.kind === "markdown"
                          ? "bg-white dark:bg-canvas-subtle text-fg-default shadow-2xs"
                          : "text-fg-muted"
                      }`}
                    >
                      Markdown
                    </button>
                  </div>
                </div>

                {/* Compact Core Metadata Inputs */}
                <div class="space-y-2.5">
                  <div class="space-y-1">
                    <label
                      for="field-meta-name"
                      class="text-xs font-medium text-fg-default flex items-center justify-between"
                    >
                      <span>
                        Template Name <span class="text-danger-fg">*</span>
                      </span>
                      <span class="font-mono text-[10px] text-fg-muted">
                        name
                      </span>
                    </label>
                    <Input
                      id="field-meta-name"
                      value={activeNameValue()}
                      invalid={nameInvalid()}
                      placeholder="Bug Report"
                      onBlur={() => props.onValidationTrigger()}
                      onInput={(e) => {
                        const val = e.currentTarget.value;
                        if (props.file.kind === "yaml") {
                          props.onUpdateYaml((p) => ({ ...p, name: val }));
                        } else {
                          props.onUpdateMarkdown((p) => ({ ...p, name: val }));
                        }
                      }}
                    />
                    <Show when={nameInvalid()}>
                      <p class="text-[11px] text-danger-fg">
                        Must be at least 4 characters and unique in the folder.
                      </p>
                    </Show>
                  </div>

                  <div class="space-y-1">
                    <label
                      for="field-meta-title"
                      class="text-xs font-medium text-fg-default flex items-center justify-between"
                    >
                      <span>Title Prefix</span>
                      <span class="font-mono text-[10px] text-fg-muted">
                        title
                      </span>
                    </label>
                    <Input
                      id="field-meta-title"
                      value={
                        props.file.kind === "yaml"
                          ? props.file.yaml.title
                          : props.file.markdown.title
                      }
                      placeholder="[Bug]: "
                      onInput={(e) => {
                        const val = e.currentTarget.value;
                        if (props.file.kind === "yaml") {
                          props.onUpdateYaml((p) => ({ ...p, title: val }));
                        } else {
                          props.onUpdateMarkdown((p) => ({ ...p, title: val }));
                        }
                      }}
                    />
                  </div>

                  <div class="space-y-1">
                    <label
                      for="field-meta-description"
                      class="text-xs font-medium text-fg-default flex items-center justify-between"
                    >
                      <span>
                        Chooser Description <span class="text-danger-fg">*</span>
                      </span>
                      <span class="font-mono text-[10px] text-fg-muted">
                        {props.file.kind === "yaml" ? "description" : "about"}
                      </span>
                    </label>
                    <Textarea
                      id="field-meta-description"
                      rows={3}
                      value={activeDescValue()}
                      invalid={descInvalid()}
                      placeholder="Shown on /issues/new/choose"
                      onBlur={() => props.onValidationTrigger()}
                      onInput={(e) => {
                        const val = e.currentTarget.value;
                        if (props.file.kind === "yaml") {
                          props.onUpdateYaml((p) => ({ ...p, description: val }));
                        } else {
                          props.onUpdateMarkdown((p) => ({ ...p, about: val }));
                        }
                      }}
                    />
                    <Show when={descInvalid()}>
                      <p class="text-[11px] text-danger-fg">
                        Required: GitHub rejects templates without a description.
                      </p>
                    </Show>
                  </div>
                </div>

                {/* GitHub Triage Rows */}
                <div class="divide-y divide-border-subtle border-t border-border-subtle">
                  {/* Labels Gear Popover */}
                  <div ref={labelsBoxRef} class="py-3 space-y-2 relative">
                    <button
                      ref={labelsTriggerRef}
                      type="button"
                      title="Configure labels"
                      aria-label="Configure labels"
                      aria-expanded={labelsOpen()}
                      aria-controls="labels-popover-panel"
                      onClick={() => {
                        setLabelsOpen(!labelsOpen());
                        setAssigneesOpen(false);
                      }}
                      class="w-full flex items-center justify-between text-xs font-semibold text-fg-muted hover:text-accent-fg dark:text-fg-muted dark:hover:text-accent-fg cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis rounded"
                    >
                      <span>Labels</span>
                      <SettingsIcon size={13} aria-hidden="true" />
                    </button>

                    <Show when={labelsOpen()}>
                      <div
                        id="labels-popover-panel"
                        onKeyDown={(e) => {
                          if (e.key === "Escape") {
                            e.stopPropagation();
                            setLabelsOpen(false);
                            labelsTriggerRef?.focus();
                          }
                        }}
                        class="animate-popover-up rounded-lg border border-border-default bg-canvas-overlay shadow-lg p-2 space-y-2"
                      >
                        <div class="relative">
                          <SearchIcon
                            size={12}
                            class="absolute left-2.5 top-1/2 -translate-y-1/2 text-fg-muted"
                          />
                          <Input
                            autofocus
                            aria-label="Filter preset labels"
                            class="pl-7 h-7 text-xs"
                            placeholder="Filter labels"
                            value={labelSearch()}
                            onInput={(e) => setLabelSearch(e.currentTarget.value)}
                          />
                        </div>
                        <div class="max-h-52 overflow-y-auto space-y-0.5 pb-2 pr-1">
                          <For each={filteredLabels()}>
                            {(lbl) => {
                              const selected = () =>
                                (props.file.kind === "yaml"
                                   ? props.file.yaml.labels
                                   : props.file.markdown.labels
                                ).includes(lbl.name);
                              return (
                                <button
                                  type="button"
                                  onClick={() => toggleLabel(lbl.name)}
                                  class="w-full px-2 py-1 rounded flex items-center justify-between text-xs hover:bg-canvas-subtle cursor-pointer"
                                >
                                  <span class="flex items-center gap-2">
                                    <span
                                      class="h-2.5 w-2.5 rounded-full shrink-0"
                                      style={{ "background-color": lbl.color }}
                                    />
                                    <span class="text-fg-default">
                                      {lbl.name}
                                    </span>
                                  </span>
                                  <Show when={selected()}>
                                    <CheckIcon
                                      size={12}
                                      class="text-accent-fg"
                                    />
                                  </Show>
                                </button>
                              );
                            }}
                          </For>
                        </div>
                        <div class="pt-1.5 border-t border-border-subtle flex gap-1.5">
                          <Input
                            aria-label="Custom label name"
                            class="h-7 text-xs"
                            placeholder="Add custom label..."
                            value={customLabel()}
                            onCompositionEnd={ime.onCompositionEnd}
                            onInput={(e) => setCustomLabel(e.currentTarget.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                if (e.isComposing || ime.isConfirming(e)) return;
                                e.preventDefault();
                                addCustomLabel();
                              }
                            }}
                          />
                          <Button variety="secondary" size="sm" onClick={addCustomLabel}>
                            Add
                          </Button>
                        </div>
                      </div>
                    </Show>

                    <div class="flex flex-wrap gap-1">
                      <Show
                        when={
                          (props.file.kind === "yaml"
                            ? props.file.yaml.labels
                            : props.file.markdown.labels
                          ).length > 0
                        }
                        fallback={
                          <span class="text-xs text-fg-muted">None yet</span>
                        }
                      >
                        <For
                          each={
                            props.file.kind === "yaml"
                              ? props.file.yaml.labels
                              : props.file.markdown.labels
                          }
                        >
                          {(lbl) => (
                            <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-accent-subtle text-accent-fg border border-accent-muted/40 dark:bg-accent-default/15 dark:text-accent-fg dark:border-accent-muted/40">
                              <span>{lbl}</span>
                              <button
                                type="button"
                                aria-label={`Remove label ${lbl}`}
                                onClick={() => toggleLabel(lbl)}
                                class="hover:opacity-75 cursor-pointer min-h-6 min-w-6 -my-1 -mr-1.5 inline-flex items-center justify-center rounded-full"
                              >
                                <XIcon size={10} />
                              </button>
                            </span>
                          )}
                        </For>
                      </Show>
                    </div>
                    <p class="text-[10.5px] text-fg-muted">
                      GitHub silently drops labels that don’t already exist in the repository.
                    </p>
                  </div>

                  {/* Assignees Gear Row */}
                  <div class="py-3 space-y-2">
                    <button
                      type="button"
                      title="Configure assignees"
                      aria-label="Configure assignees"
                      aria-expanded={assigneesOpen()}
                      aria-controls="assignees-panel"
                      onClick={() => {
                        setAssigneesOpen(!assigneesOpen());
                        setLabelsOpen(false);
                      }}
                      class="w-full flex items-center justify-between text-xs font-semibold text-fg-muted hover:text-accent-fg dark:text-fg-muted dark:hover:text-accent-fg cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis rounded"
                    >
                      <span>Assignees</span>
                      <SettingsIcon size={13} aria-hidden="true" />
                    </button>

                    <Show when={assigneesOpen()}>
                      <div id="assignees-panel" class="animate-fade-slide space-y-1">
                        <ChipInput
                          id="field-meta-assignees"
                          values={
                            props.file.kind === "yaml"
                              ? props.file.yaml.assignees
                              : props.file.markdown.assignees
                          }
                          variant="user"
                          prefix="@"
                          placeholder="octocat, hubot"
                          onChange={(assignees) => {
                            if (props.file.kind === "yaml") {
                              props.onUpdateYaml((p) => ({ ...p, assignees }));
                            } else {
                              props.onUpdateMarkdown((p) => ({ ...p, assignees }));
                            }
                            props.onValidationTrigger();
                          }}
                        />
                        <p class="text-[10.5px] text-fg-muted">
                          Usernames only (GitHub ignores <code class="font-mono">@org/team</code>{" "}
                          slugs).
                        </p>
                      </div>
                    </Show>

                    <Show when={!assigneesOpen()}>
                      <div class="text-xs text-fg-muted">
                        {(props.file.kind === "yaml"
                          ? props.file.yaml.assignees
                          : props.file.markdown.assignees
                        ).length > 0
                          ? (props.file.kind === "yaml"
                              ? props.file.yaml.assignees
                              : props.file.markdown.assignees
                            )
                              .map((u) => `@${u.replace(/^@/, "")}`)
                              .join(", ")
                          : "No one"}
                      </div>
                    </Show>
                  </div>

                  {/* Collapsible Triage & Automation Group (Issue Type + Projects) */}
                  <Show when={props.file.kind === "yaml"}>
                    <div class="py-3">
                      <button
                        type="button"
                        aria-expanded={triageOpen()}
                        aria-controls="triage-automation-panel"
                        onClick={() => setTriageOpen(!triageOpen())}
                        class="w-full flex items-center justify-between text-xs font-semibold text-fg-muted hover:text-fg-default dark:text-fg-muted dark:hover:text-fg-default cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis rounded"
                      >
                        <span>Type & Projects</span>
                        <ChevronDownIcon
                          size={13}
                          class={`transition-transform duration-150 ${
                            triageOpen() ? "rotate-0" : "-rotate-90"
                          }`}
                        />
                      </button>

                      <div
                        id="triage-automation-panel"
                        class="gitg-collapse"
                        data-open={triageOpen()}
                      >
                        <div class="gitg-collapse-inner space-y-3 pt-2.5">
                          <div class="space-y-1">
                            <div class="flex items-center justify-between">
                              <label
                                for="field-meta-type"
                                class="text-xs font-medium text-fg-default"
                              >
                                Issue Type
                              </label>
                              <span class="font-mono text-[10px] text-fg-muted">
                                type
                              </span>
                            </div>
                            <Input
                              id="field-meta-type"
                              value={props.file.yaml.type}
                              placeholder="e.g., Bug, Feature, Task"
                              onInput={(e) => {
                                const val = e.currentTarget.value;
                                props.onUpdateYaml((p) => ({ ...p, type: val }));
                              }}
                            />
                          </div>

                          <div class="space-y-1.5">
                            <div class="flex items-center justify-between">
                              <label
                                for="field-meta-projects"
                                class="text-xs font-medium text-fg-default"
                              >
                                Projects
                              </label>
                              <span class="font-mono text-[10px] text-fg-muted">
                                OWNER/NUMBER
                              </span>
                            </div>
                            <ChipInput
                              id="field-meta-projects"
                              values={props.file.yaml.projects}
                              placeholder="octo-org/12"
                              onChange={(projects) =>
                                props.onUpdateYaml((p) => ({ ...p, projects }))
                              }
                            />
                            <p class="text-[10.5px] text-fg-muted flex items-start gap-1 leading-snug">
                              <InfoIcon size={11} class="shrink-0 mt-0.5" />
                              <span>
                                Submitter needs write access to that project; public repos should
                                use a Project auto-add workflow instead.
                              </span>
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </Show>
                </div>
              </div>
            </Show>
          </Show>

          {/* TAB 3: PERSISTENT OUTLINE & DRAG/CLICK PALETTE */}
          <Show when={props.railTab === "outline"}>
            <div class="space-y-4 animate-fade-slide">
              <Show when={props.file.kind === "yaml"}>
                <div class="space-y-2">
                  <div class="text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
                    Drag or Click to Add
                  </div>
                  <div class="grid grid-cols-2 gap-1.5">
                    <For each={BLOCK_CATALOG}>
                      {(item) => (
                        <button
                          type="button"
                          onPointerDown={(e) => {
                            pointerHandled = true;
                            props.onStartPaletteDrag(item.type, e);
                          }}
                          onClick={() => {
                            if (pointerHandled) {
                              pointerHandled = false;
                              return;
                            }
                            props.onInsertBlock(item.type);
                          }}
                          title={`${item.name}: ${item.hint} (Click or drag onto canvas)`}
                          class="group flex items-center gap-1.5 px-2 py-2 md:py-1.5 rounded-md border border-border-default bg-canvas-subtle hover:bg-canvas-default hover:border-accent-emphasis dark:bg-canvas-subtle dark:hover:bg-canvas-subtle dark:hover:border-accent-emphasis text-left transition-colors cursor-grab active:cursor-grabbing touch-none select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis"
                        >
                          <BlockTypeIcon
                            type={item.type}
                            size={12}
                            class="text-accent-fg shrink-0"
                          />
                          <span class="text-[11.5px] font-medium text-fg-default truncate">
                            {item.name}
                          </span>
                        </button>
                      )}
                    </For>
                  </div>
                </div>
              </Show>

              <Show
                when={props.file.kind === "yaml" && props.file.yaml.body.length > 0}
                fallback={
                  <p class="text-xs text-fg-muted">
                    {props.file.kind === "yaml"
                      ? "No fields yet. Click or drag a block above to start."
                      : "Outline is available for YAML Issue Forms."}
                  </p>
                }
              >
                <div class="pt-3 border-t border-border-subtle space-y-1.5">
                  <div class="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
                    <span>Form Outline</span>
                    <span class="font-mono tabular-nums">{props.file.yaml.body.length}</span>
                  </div>
                  <span id="outline-reorder-instructions" class="sr-only">
                    Press Space to pick up, arrow keys to move, Space to drop, Escape to cancel.
                  </span>
                  <div class="space-y-0.5">
                    <For each={props.file.yaml.body}>
                      {(blk, idx) => {
                        const showLineBefore = () => outlineDrag.isDropIndicatorAt(idx());
                        const isSelected = () => props.selectedBlockUid === blk.uid;
                        const isGrabbed = () => outlineDrag.keyboardGrabbedIndex() === idx();
                        return (
                          <>
                            <Show when={showLineBefore()}>
                              <div class="h-0.5 w-full rounded-full bg-accent-emphasis dark:bg-accent-default my-0.5" />
                            </Show>
                            <div
                              ref={(el) => outlineDrag.setItemRef(idx(), el)}
                              class={`group flex items-center gap-1 px-1.5 py-1 rounded-md text-xs transition-colors ${
                                outlineDrag.dragFrom() === idx() || isGrabbed()
                                  ? "opacity-75 bg-accent-subtle/60 ring-1 ring-accent-emphasis"
                                  : isSelected()
                                    ? "bg-accent-subtle/70"
                                    : "hover:bg-canvas-subtle"
                              }`}
                            >
                              <button
                                ref={(el) => outlineDrag.setHandleRef(idx(), el)}
                                type="button"
                                title="Drag or press Space + Arrow keys to reorder"
                                aria-label={`Reorder: ${blk.label || blk.type}`}
                                aria-pressed={isGrabbed()}
                                aria-describedby="outline-reorder-instructions"
                                onPointerDown={(e) => outlineDrag.startDrag(e, idx())}
                                onKeyDown={(e) => outlineDrag.handleKeyDown(e, idx())}
                                onBlur={() => outlineDrag.handleBlur(idx())}
                                class={`min-h-6 min-w-6 inline-flex items-center justify-center rounded cursor-grab active:cursor-grabbing touch-none shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis ${
                                  isGrabbed()
                                    ? "bg-accent-emphasis text-fg-on-emphasis opacity-100"
                                    : "text-fg-muted opacity-50 group-hover:opacity-100 focus-visible:opacity-100"
                                }`}
                              >
                                <GripVerticalIcon size={12} />
                              </button>
                              <button
                                id={`outline-row-${blk.uid}`}
                                type="button"
                                onClick={() => props.onJumpToField(blk.uid)}
                                class="flex-1 min-w-0 flex items-center gap-1.5 text-left text-fg-default cursor-pointer py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis rounded"
                              >
                                <BlockTypeIcon
                                  type={blk.type}
                                  size={12}
                                  class="text-fg-muted shrink-0"
                                />
                                <span class="truncate flex-1">
                                  {blk.type === "markdown"
                                    ? blk.label || `Markdown #${idx() + 1}`
                                    : blk.label || `Untitled ${blk.type}`}
                                </span>
                                <Show when={blk.id}>
                                  <span class="font-mono text-[10px] text-fg-muted shrink-0">
                                    #{blk.id}
                                  </span>
                                </Show>
                              </button>
                              <div class="hidden group-hover:flex group-focus-within:flex items-center gap-0.5 shrink-0">
                                <button
                                  type="button"
                                  disabled={idx() === 0}
                                  title="Move up"
                                  aria-label={`Move ${blk.label || blk.type} up`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    props.onMoveBlock(idx(), idx() - 1);
                                  }}
                                  class="h-6 w-6 inline-flex items-center justify-center rounded text-fg-muted hover:text-fg-default hover:bg-canvas-inset disabled:opacity-25 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent-emphasis"
                                >
                                  <ArrowUpIcon size={11} />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx() === props.file.yaml.body.length - 1}
                                  title="Move down"
                                  aria-label={`Move ${blk.label || blk.type} down`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    props.onMoveBlock(idx(), idx() + 1);
                                  }}
                                  class="h-6 w-6 inline-flex items-center justify-center rounded text-fg-muted hover:text-fg-default hover:bg-canvas-inset disabled:opacity-25 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent-emphasis"
                                >
                                  <ArrowDownIcon size={11} />
                                </button>
                                <button
                                  type="button"
                                  title="Delete field"
                                  aria-label={`Delete ${blk.label || blk.type}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    props.onDeleteBlock(idx());
                                  }}
                                  class="h-6 w-6 inline-flex items-center justify-center rounded text-danger-fg hover:bg-danger-subtle cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-danger-emphasis"
                                >
                                  <TrashIcon size={11} />
                                </button>
                              </div>
                            </div>
                          </>
                        );
                      }}
                    </For>
                    <Show when={outlineDrag.isDropIndicatorAt(props.file.yaml.body.length)}>
                      <div class="h-0.5 w-full rounded-full bg-accent-emphasis dark:bg-accent-default my-0.5" />
                    </Show>
                  </div>
                </div>
              </Show>
            </div>
          </Show>
        </Show>
      </div>

      {/* ==================== PINNED BOTTOM SCHEMA VALIDATOR ==================== */}
      <div class="border-t border-border-default bg-canvas-subtle shrink-0">
        <div
          id="schema-validator-drawer"
          class="gitg-collapse"
          data-open={validatorOpen() && props.issues.length > 0}
        >
          <div class="gitg-collapse-inner">
            <div class="max-h-48 overflow-y-auto border-b border-border-default divide-y divide-border-subtle bg-canvas-default">
              <For each={props.issues}>
                {(issue) => (
                  <button
                    type="button"
                    onClick={() => props.onFocusIssue(issue)}
                    class="w-full px-3.5 py-2 flex items-start gap-2 text-left hover:bg-canvas-subtle transition-colors cursor-pointer"
                  >
                    {issue.severity === "error" ? (
                      <CircleExclamationIcon
                        size={14}
                        class="text-danger-fg mt-0.5 shrink-0"
                      />
                    ) : (
                      <TriangleExclamationIcon
                        size={14}
                        class="text-attention-fg mt-0.5 shrink-0"
                      />
                    )}
                    <div class="min-w-0 flex-1">
                      <div class="text-xs font-medium text-fg-default">
                        {issue.message}
                      </div>
                      <Show when={issue.hint}>
                        <div class="text-[11px] text-fg-muted">
                          {issue.hint}
                        </div>
                      </Show>
                    </div>
                    <span class="text-[11px] text-accent-fg shrink-0 font-medium">
                      Jump →
                    </span>
                  </button>
                )}
              </For>
            </div>
          </div>
        </div>

        <button
          type="button"
          aria-expanded={props.issues.length > 0 ? validatorOpen() : undefined}
          aria-controls="schema-validator-drawer"
          onClick={() => props.issues.length > 0 && setValidatorOpen(!validatorOpen())}
          class={`w-full px-3.5 py-2.5 md:py-2 flex items-center justify-between gap-2 text-xs transition-colors ${
            props.issues.length > 0
              ? "cursor-pointer hover:bg-canvas-inset/70 dark:hover:bg-canvas-subtle/60"
              : "cursor-default"
          }`}
        >
          <div role="status" aria-live="polite" class="flex items-center gap-2 min-w-0">
            <Show
              when={props.issues.length === 0}
              fallback={
                <Show
                  when={errorCount() > 0}
                  fallback={
                    <TriangleExclamationIcon
                      size={14}
                      class="text-attention-fg shrink-0"
                    />
                  }
                >
                  <CircleExclamationIcon
                    size={14}
                    class="text-danger-fg shrink-0"
                  />
                </Show>
              }
            >
              <CircleCheckIcon size={14} class="text-success-fg shrink-0" />
            </Show>

            <span
              class={`truncate font-medium ${
                errorCount() > 0
                  ? "text-danger-fg"
                  : warningCount() > 0
                    ? "text-attention-fg"
                    : "text-success-fg"
              }`}
            >
              <Show
                when={props.issues.length === 0}
                fallback={
                  <span>
                    {errorCount() > 0
                      ? `${errorCount()} blocker${errorCount() > 1 ? "s" : ""}`
                      : ""}
                    {errorCount() > 0 && warningCount() > 0 ? " · " : ""}
                    {warningCount() > 0
                      ? `${warningCount()} hint${warningCount() > 1 ? "s" : ""}`
                      : ""}
                    {" — inspect"}
                  </span>
                }
              >
                Valid GitHub Schema ·{" "}
                {props.file.kind === "yaml"
                  ? `${props.file.yaml.body.length} ${props.file.yaml.body.length === 1 ? "field" : "fields"}`
                  : props.file.kind === "config"
                    ? `${props.file.config.contact_links.length} ${props.file.config.contact_links.length === 1 ? "link" : "links"}`
                    : "Markdown"}{" "}
                · {props.file.filename}
              </Show>
            </span>
          </div>

          <div class="flex items-center gap-2 shrink-0">
            <Show when={errorCount() > 0}>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  const firstErr =
                    props.issues.find((i) => i.severity === "error") || props.issues[0];
                  if (firstErr) props.onFocusIssue(firstErr);
                }}
                class="min-h-6 px-1.5 rounded text-[11px] font-semibold text-accent-fg hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis"
              >
                Jump to first error
              </button>
            </Show>
            <Show when={props.issues.length > 0}>
              <ChevronRightIcon
                size={14}
                class={`text-fg-muted shrink-0 transition-transform duration-150 ${
                  validatorOpen() ? "rotate-90" : ""
                }`}
              />
            </Show>
          </div>
        </button>

        <div class="px-3.5 py-1.5 border-t border-border-subtle bg-canvas-subtle/70 dark:bg-canvas-inset/70 flex items-center justify-between">
          <CreatorCredit />
          <Show when={typeof props.visitCount === "number"}>
            <span
              class="font-mono text-xs text-fg-muted shrink-0 select-none"
              title="Total site visits recorded by Abacus"
            >
              {props.visitCount!.toLocaleString()} visited
            </span>
          </Show>
        </div>
      </div>
    </aside>
  );
}
