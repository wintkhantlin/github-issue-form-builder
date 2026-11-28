import { createEffect, createMemo, createSignal, For, Index, lazy, onCleanup, Show, Suspense } from "solid-js";
import GripVerticalIcon from "lucide-solid/icons/grip-vertical";
import ArrowUpIcon from "lucide-solid/icons/arrow-up";
import ArrowDownIcon from "lucide-solid/icons/arrow-down";
import CopyPlusIcon from "lucide-solid/icons/copy-plus";
import TrashIcon from "lucide-solid/icons/trash";
import PlusIcon from "lucide-solid/icons/plus";
import PaperclipIcon from "lucide-solid/icons/paperclip";
import ExternalLinkIcon from "lucide-solid/icons/external-link";
import CircleCheckIcon from "lucide-solid/icons/circle-check";
import CircleExclamationIcon from "lucide-solid/icons/circle-exclamation-point";
import CopyIcon from "lucide-solid/icons/copy";
import CheckIcon from "lucide-solid/icons/check";
import XIcon from "lucide-solid/icons/x";
import Button from "./ui/Button";
import Input from "./ui/Input";
import Textarea from "./ui/Textarea";
import Switch from "./ui/Switch";
import MarkdownPreview from "./MarkdownPreview";
import CreatorCredit from "./CreatorCredit";
import { BLOCK_CATALOG, BlockTypeIcon } from "./BlockMeta";
import { REUSABLE_BLOCK_SNIPPETS } from "../data/presets";
import { nextUid } from "../utils/yamlEngine";
import type {
  BlockType,
  ConfigTemplateData,
  FormBlock,
  MarkdownTemplateData,
  WorkspaceFile,
  YamlTemplateData,
} from "../types/template";

const YamlEditorView = lazy(() => import("./YamlEditorView"));

export type CanvasMode = "edit" | "test" | "yaml" | "chooser";

interface CanvasPaneProps {
  files: WorkspaceFile[];
  activeFile: WorkspaceFile;
  mode: CanvasMode;
  onModeChange: (mode: CanvasMode) => void;
  selectedBlockUid: string | null;
  hoveredBlockUid: string | null;
  pulsingUid: string | null;
  paletteDropSlot: number | null;
  isPaletteDragging: boolean;
  onSelectBlock: (uid: string | null) => void;
  onHoverBlock: (uid: string | null) => void;
  onUpdateYaml: (updater: (prev: YamlTemplateData) => YamlTemplateData) => void;
  onUpdateMarkdown: (updater: (prev: MarkdownTemplateData) => MarkdownTemplateData) => void;
  onUpdateConfig: (updater: (prev: ConfigTemplateData) => ConfigTemplateData) => void;
  onInsertBlock: (type: BlockType, atIndex?: number) => void;
  onInsertCustomBlock: (block: FormBlock, atIndex?: number) => void;
  onMoveBlock: (fromIndex: number, toIndex: number) => void;
  onDuplicateBlock: (index: number) => void;
  onDeleteBlock: (index: number) => void;
  onSelectFile: (id: string) => void;
  onDirectCodeEdit: (raw: string) => { ok: true } | { ok: false; error: string };
  onCopyCode: () => void;
  copied: boolean;
}

export default function CanvasPane(props: CanvasPaneProps) {
  // Inline insert ActionMenu state: null | number (insertion slot index 0..N)
  const [insertMenuSlot, setInsertMenuSlot] = createSignal<number | null>(null);

  // Double-click inline label / description editing
  const [inlineEdit, setInlineEdit] = createSignal<{
    uid: string;
    field: "label" | "description";
    draft: string;
  } | null>(null);

  // Pointer-based drag-and-drop state (zero HTML5 drag flakiness!)
  const [dragFromIndex, setDragFromIndex] = createSignal<number | null>(null);
  const [dropInsertSlot, setDropInsertSlot] = createSignal<number | null>(null);
  const cardRefs = new Map<number, HTMLElement>();

  // Test mode interactive form state
  const [testTitle, setTestTitle] = createSignal("");
  const [testValues, setTestValues] = createSignal<Record<string, string | string[]>>({});
  const [testChecks, setTestChecks] = createSignal<Record<string, boolean>>({});
  const [testUploads, setTestUploads] = createSignal<Record<string, string[]>>({});
  const [testTextareaTab, setTestTextareaTab] = createSignal<Record<string, "write" | "preview">>({});
  const [testErrors, setTestErrors] = createSignal<Record<string, string>>({});
  const [testSubmittedBody, setTestSubmittedBody] = createSignal<string | null>(null);
  const [copiedRendered, setCopiedRendered] = createSignal(false);

  // Markdown file Write | Preview tab
  const [mdTab, setMdTab] = createSignal<"write" | "preview">("write");

  // Reset test state when active file changes
  createEffect(() => {
    const f = props.activeFile;
    setTestTitle(f.kind === "yaml" ? f.yaml.title : f.kind === "markdown" ? f.markdown.title : "");
    setTestValues({});
    setTestChecks({});
    setTestUploads({});
    setTestErrors({});
    setTestSubmittedBody(null);
  });

  // Close inline insert menu on outside click
  createEffect(() => {
    if (insertMenuSlot() === null) return;
    const onDocClick = () => setInsertMenuSlot(null);
    window.addEventListener("click", onDocClick);
    onCleanup(() => window.removeEventListener("click", onDocClick));
  });

  // Pointer drag handler (caches card midpoints once at drag start to avoid layout thrashing)
  const startPointerDrag = (e: PointerEvent, index: number) => {
    e.preventDefault();
    e.stopPropagation();
    const total = props.activeFile.yaml.body.length;
    const midpoints: number[] = [];
    for (let i = 0; i < total; i++) {
      const el = cardRefs.get(i);
      if (el) {
        const rect = el.getBoundingClientRect();
        midpoints.push(rect.top + rect.height / 2);
      } else {
        midpoints.push(Infinity);
      }
    }

    setDragFromIndex(index);
    setDropInsertSlot(index);

    const onMove = (ev: PointerEvent) => {
      const y = ev.clientY;
      let nextSlot = total;
      for (let i = 0; i < midpoints.length; i++) {
        if (y < midpoints[i]) {
          nextSlot = i;
          break;
        }
      }
      if (dropInsertSlot() !== nextSlot) {
        setDropInsertSlot(nextSlot);
      }
    };

    const onUp = () => {
      const from = dragFromIndex();
      const slot = dropInsertSlot();
      if (from !== null && slot !== null && slot !== from && slot !== from + 1) {
        const targetIndex = slot > from ? slot - 1 : slot;
        props.onMoveBlock(from, targetIndex);
      }
      setDragFromIndex(null);
      setDropInsertSlot(null);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  const commitInlineEdit = () => {
    const cur = inlineEdit();
    if (!cur) return;
    const val = cur.draft;
    props.onUpdateYaml((prev) => ({
      ...prev,
      body: prev.body.map((b) => (b.uid === cur.uid ? { ...b, [cur.field]: val } : b)),
    }));
    setInlineEdit(null);
  };

  const handleTestSubmit = (e: Event) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!testTitle().trim()) {
      errs["__title"] = "Title is required.";
    }
    if (props.activeFile.kind === "yaml") {
      for (const blk of props.activeFile.yaml.body) {
        if (blk.type === "markdown") continue;
        if (blk.type === "checkboxes") {
          const missingReq = blk.checkboxOptions.filter(
            (opt) => opt.label.trim() && opt.required && !testChecks()[opt.id]
          );
          if (missingReq.length > 0) {
            errs[blk.uid] = "Please check all required acknowledgments.";
          }
          continue;
        }
        if (blk.type === "upload") {
          const files = testUploads()[blk.uid] || [];
          if (blk.required && files.length === 0) {
            errs[blk.uid] = `${blk.label || "File upload"} is required.`;
          }
          continue;
        }
        if (blk.type === "dropdown") {
          const v = testValues()[blk.uid];
          const hasDefault =
            !blk.multiple && blk.defaultIndex !== null && Boolean(blk.options[blk.defaultIndex]);
          const hasSelection = Array.isArray(v)
            ? v.length > 0
            : typeof v === "string"
              ? v.trim().length > 0
              : hasDefault;
          if (blk.required && !hasSelection) {
            errs[blk.uid] = `Please select an option for "${blk.label || "Dropdown"}".`;
          }
          continue;
        }
        const rawVal = testValues()[blk.uid];
        const strVal = typeof rawVal === "string" ? rawVal : blk.value || "";
        if (blk.required && !strVal.trim()) {
          errs[blk.uid] = `${blk.label || "This field"} is required.`;
        } else if (
          blk.type === "input" &&
          blk.minLength &&
          blk.minLength > 0 &&
          strVal.trim().length > 0 &&
          strVal.trim().length < blk.minLength
        ) {
          errs[blk.uid] = `Must be at least ${blk.minLength} characters (currently ${strVal.trim().length}).`;
        } else if (
          blk.type === "input" &&
          blk.required &&
          blk.minLength &&
          blk.minLength > 0 &&
          strVal.trim().length < blk.minLength
        ) {
          errs[blk.uid] = `Must be at least ${blk.minLength} characters.`;
        }
      }
    }
    setTestErrors(errs);
    if (Object.keys(errs).length > 0) {
      setTestSubmittedBody(null);
      return;
    }

    // Build authentic rendered GitHub Issue Markdown body
    if (props.activeFile.kind === "yaml") {
      const sections: string[] = [];
      for (const blk of props.activeFile.yaml.body) {
        if (blk.type === "markdown") continue;
        const heading = `### ${blk.label || blk.type}`;
        if (blk.type === "checkboxes") {
          const rows = blk.checkboxOptions
            .filter((o) => o.label.trim())
            .map((o) => `- [${testChecks()[o.id] ? "x" : " "}] ${o.label}`);
          sections.push(`${heading}\n\n${rows.join("\n")}`);
          continue;
        }
        if (blk.type === "upload") {
          const files = testUploads()[blk.uid] || [];
          sections.push(
            `${heading}\n\n${files.length ? files.map((f) => `- \`${f}\``).join("\n") : "_No response_"}`
          );
          continue;
        }
        if (blk.type === "dropdown") {
          const v = testValues()[blk.uid];
          let chosen = "_No response_";
          if (Array.isArray(v) && v.length) chosen = v.join(", ");
          else if (typeof v === "string" && v.trim()) chosen = v;
          else if (
            !blk.multiple &&
            blk.defaultIndex !== null &&
            blk.options[blk.defaultIndex]
          ) {
            chosen = blk.options[blk.defaultIndex];
          }
          sections.push(`${heading}\n\n${chosen}`);
          continue;
        }
        const rawVal = testValues()[blk.uid];
        const strVal = (typeof rawVal === "string" ? rawVal : blk.value || "").trim();
        if (!strVal) {
          sections.push(`${heading}\n\n_No response_`);
        } else if (blk.type === "textarea" && blk.render) {
          sections.push(`${heading}\n\n\`\`\`${blk.render}\n${strVal}\n\`\`\``);
        } else {
          sections.push(`${heading}\n\n${strVal}`);
        }
      }
      setTestSubmittedBody(sections.join("\n\n"));
    }
  };

  const configFile = createMemo(() => props.files.find((f) => f.kind === "config"));
  const templateFiles = createMemo(() => props.files.filter((f) => f.kind !== "config"));

  const ActionMenuPopover = (menuProps: { slot: number; align?: "center" | "top" }) => (
    <div
      onClick={(e) => e.stopPropagation()}
      class={`animate-popover-up absolute left-1/2 -translate-x-1/2 z-30 w-72 rounded-lg border border-[#d1d9e0] dark:border-[#30363d] bg-[#ffffff] dark:bg-[#161b22] shadow-xl p-1.5 ${
        menuProps.align === "top" ? "bottom-full mb-2" : "top-full mt-1.5"
      }`}
    >
      <div class="px-2 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-[#59636e] dark:text-[#8b949e]">
        Insert Block
      </div>
      <div class="grid grid-cols-2 gap-0.5">
        <For each={BLOCK_CATALOG}>
          {(item) => (
            <button
              type="button"
              onClick={() => {
                props.onInsertBlock(item.type, menuProps.slot);
                setInsertMenuSlot(null);
              }}
              class="flex items-center gap-2 px-2 py-1.5 rounded-md text-left hover:bg-[#f6f8fa] dark:hover:bg-[#21262d] transition-colors cursor-pointer"
            >
              <span class="text-[#0969da] dark:text-[#58a6ff] shrink-0">
                <BlockTypeIcon type={item.type} size={13} />
              </span>
              <span class="text-xs font-medium text-[#1f2328] dark:text-[#f0f6fc] truncate">
                {item.name}
              </span>
            </button>
          )}
        </For>
      </div>
      <div class="my-1 border-t border-[#eaeef2] dark:border-[#21262d]" />
      <div class="px-2 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-[#59636e] dark:text-[#8b949e]">
        Quick Snippets
      </div>
      <div class="space-y-0.5">
        <For each={REUSABLE_BLOCK_SNIPPETS}>
          {(snip) => (
            <button
              type="button"
              onClick={() => {
                props.onInsertCustomBlock(snip.block(), menuProps.slot);
                setInsertMenuSlot(null);
              }}
              class="w-full px-2 py-1.5 rounded-md text-left hover:bg-[#f6f8fa] dark:hover:bg-[#21262d] transition-colors cursor-pointer"
            >
              <div class="text-xs font-medium text-[#1f2328] dark:text-[#f0f6fc]">{snip.label}</div>
              <div class="text-[10.5px] text-[#59636e] dark:text-[#8b949e] truncate">
                {snip.description}
              </div>
            </button>
          )}
        </For>
      </div>
    </div>
  );

  const InlineInsertDivider = (divProps: { slot: number; total?: number }) => {
    const openUp = () => (divProps.total ?? 0) > 2 && divProps.slot >= (divProps.total ?? 0) - 1;
    return (
      <div class="relative h-6 md:h-5 -my-1.5 flex items-center justify-center group/ins z-10">
        <div
          class={`w-full h-px transition-opacity duration-150 ${
            insertMenuSlot() === divProps.slot
              ? "bg-[#0969da] opacity-100"
              : "bg-[#d1d9e0] dark:bg-[#30363d] opacity-0 group-hover/ins:opacity-100"
          }`}
        />
        <button
          type="button"
          title="Insert block here"
          aria-label={`Insert block at position ${divProps.slot + 1}`}
          aria-expanded={insertMenuSlot() === divProps.slot}
          onClick={(e) => {
            e.stopPropagation();
            setInsertMenuSlot((cur) => (cur === divProps.slot ? null : divProps.slot));
          }}
          class={`absolute inline-flex items-center gap-1 h-6 md:h-5 px-2.5 md:px-2 rounded-full text-[11px] font-medium border transition-all duration-150 cursor-pointer focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0969da] ${
            insertMenuSlot() === divProps.slot
              ? "opacity-100 bg-[#0969da] text-white border-[#0969da] dark:bg-[#1f6feb] dark:border-[#1f6feb]"
              : "opacity-0 group-hover/ins:opacity-100 focus:opacity-100 bg-[#ffffff] dark:bg-[#161b22] text-[#59636e] dark:text-[#e6edf3] border-[#d1d9e0] dark:border-[#30363d] hover:border-[#0969da] hover:text-[#0969da] shadow-2xs"
          }`}
        >
          <PlusIcon size={11} />
          <span>Insert</span>
        </button>
        <Show when={insertMenuSlot() === divProps.slot}>
          <ActionMenuPopover slot={divProps.slot} align={openUp() ? "top" : "center"} />
        </Show>
      </div>
    );
  };

  return (
    <section
      aria-label="Template Canvas"
      onClick={() => {
        if (props.mode === "edit") props.onSelectBlock(null);
      }}
      class="flex-1 min-w-0 h-full overflow-y-auto bg-[#f6f8fa] dark:bg-[#010409]"
    >
      {/* ==================== YAML MODE (lazy-loaded Prism chunk) ==================== */}
      <Show when={props.mode === "yaml"}>
        <Suspense
          fallback={
            <div class="p-6 font-mono text-xs text-[#59636e] dark:text-[#8b949e]">
              Loading YAML highlighter...
            </div>
          }
        >
          <YamlEditorView
            activeFile={props.activeFile}
            selectedBlockUid={props.selectedBlockUid}
            hoveredBlockUid={props.hoveredBlockUid}
            onSelectBlock={props.onSelectBlock}
            onDirectCodeEdit={props.onDirectCodeEdit}
            onCopyCode={props.onCopyCode}
            copied={props.copied}
          />
        </Suspense>
      </Show>

      {/* ==================== CHOOSER MODE (/issues/new/choose) ==================== */}
      <Show when={props.mode === "chooser"}>
        <div
          onClick={(e) => e.stopPropagation()}
          class="p-6 max-w-2xl mx-auto space-y-4 animate-fade-slide"
        >
          <div class="flex items-center justify-between text-xs text-[#59636e] dark:text-[#8b949e]">
            <span>
              GitHub{" "}
              <code class="font-mono bg-[#eaeef2] dark:bg-[#21262d] px-1.5 py-0.5 rounded">
                /issues/new/choose
              </code>{" "}
              preview
            </span>
            <Show when={configFile()}>
              <button
                type="button"
                onClick={() => {
                  props.onSelectFile(configFile()!.id);
                  props.onModeChange("edit");
                }}
                class="text-[#0969da] dark:text-[#58a6ff] hover:underline cursor-pointer"
              >
                Edit config.yml
              </button>
            </Show>
          </div>

          <div class="rounded-lg border border-[#d1d9e0] dark:border-[#30363d] divide-y divide-[#d1d9e0] dark:divide-[#30363d] bg-[#ffffff] dark:bg-[#0d1117] overflow-hidden">
            <For each={templateFiles()}>
              {(file) => {
                const title = () =>
                  file.kind === "yaml"
                    ? file.yaml.name || file.filename
                    : file.markdown.name || file.filename;
                const desc = () =>
                  file.kind === "yaml"
                    ? file.yaml.description || "Missing description"
                    : file.markdown.about || "Missing about description";

                return (
                  <div class="p-4 flex items-center justify-between gap-4 hover:bg-[#f6f8fa]/70 dark:hover:bg-[#161b22]/50 transition-colors">
                    <div class="min-w-0">
                      <div class="flex items-center gap-2">
                        <span class="text-sm font-semibold text-[#1f2328] dark:text-[#f0f6fc]">
                          {title()}
                        </span>
                        <span class="text-[10.5px] font-mono text-[#59636e] dark:text-[#8b949e]">{file.filename}</span>
                      </div>
                      <p class="text-xs text-[#59636e] dark:text-[#8b949e] mt-0.5">{desc()}</p>
                    </div>
                    <Button
                      variety="primary"
                      size="sm"
                      class="shrink-0"
                      onClick={() => {
                        props.onSelectFile(file.id);
                        props.onModeChange("test");
                      }}
                    >
                      Get started
                    </Button>
                  </div>
                );
              }}
            </For>

            <Show when={configFile()}>
              <For each={configFile()!.config.contact_links}>
                {(link) => (
                  <div class="p-4 flex items-center justify-between gap-4 bg-[#f6f8fa]/40 dark:bg-[#161b22]/30">
                    <div class="min-w-0">
                      <div class="text-sm font-semibold text-[#1f2328] dark:text-[#f0f6fc]">
                        {link.name || "Untitled Contact Link"}
                      </div>
                      <p class="text-xs text-[#59636e] dark:text-[#8b949e] mt-0.5">
                        {link.about || "No description"}
                      </p>
                    </div>
                    <a
                      href={link.url || "#"}
                      target="_blank"
                      rel="noreferrer"
                      class="inline-flex items-center gap-1.5 h-7 px-3 rounded-md text-xs font-medium border border-[#d1d9e0] dark:border-[#30363d] bg-[#f6f8fa] hover:bg-[#eaeef2] dark:bg-[#21262d] dark:hover:bg-[#30363d] text-[#1f2328] dark:text-[#f0f6fc] shrink-0"
                    >
                      <span>Open</span>
                      <ExternalLinkIcon size={11} />
                    </a>
                  </div>
                )}
              </For>
            </Show>
          </div>

          <Show when={configFile()?.config.blank_issues_enabled ?? true}>
            <div class="text-center text-xs text-[#59636e] dark:text-[#8b949e]">
              Blank issues enabled — GitHub also shows an “Open a blank issue” link here.
            </div>
          </Show>

          <div class="md:hidden pt-4 flex justify-center">
            <CreatorCredit />
          </div>
        </div>
      </Show>

      {/* ==================== EDIT & TEST MODES ON ONE GITHUB CANVAS ==================== */}
      <Show when={props.mode === "edit" || props.mode === "test"}>
        <div class="p-4 sm:p-6 max-w-[780px] mx-auto pb-20">
          {/* CONFIG.YML CANVAS */}
          <Show when={props.activeFile.kind === "config"}>
            <div
              onClick={(e) => e.stopPropagation()}
              class="space-y-4 rounded-lg border border-[#d1d9e0] dark:border-[#30363d] bg-[#ffffff] dark:bg-[#0d1117] p-5"
            >
              <div class="flex items-start justify-between gap-4 pb-4 border-b border-[#eaeef2] dark:border-[#21262d]">
                <div>
                  <h2 class="text-sm font-semibold text-[#1f2328] dark:text-[#f0f6fc]">
                    Blank Issues Routing (`blank_issues_enabled`)
                  </h2>
                  <p class="text-xs text-[#59636e] dark:text-[#8b949e] mt-0.5">
                    When disabled, contributors must choose a template or contact link.
                  </p>
                </div>
                <Switch
                  id="field-config-blank"
                  label="Allow blank issues"
                  checked={props.activeFile.config.blank_issues_enabled}
                  onChange={(checked) =>
                    props.onUpdateConfig((prev) => ({ ...prev, blank_issues_enabled: checked }))
                  }
                />
              </div>

              <div class="flex items-center justify-between">
                <span class="text-xs font-semibold uppercase tracking-wider text-[#59636e] dark:text-[#9198a1]">
                  Contact Links ({props.activeFile.config.contact_links.length})
                </span>
                <Button
                  variety="secondary"
                  size="sm"
                  onClick={() =>
                    props.onUpdateConfig((prev) => ({
                      ...prev,
                      contact_links: [
                        ...prev.contact_links,
                        {
                          id: nextUid("lnk"),
                          name: "Community Discussions",
                          url: "https://github.com/owner/repo/discussions",
                          about: "Ask usage questions and share ideas",
                        },
                      ],
                    }))
                  }
                >
                  <PlusIcon size={13} />
                  Add Contact Link
                </Button>
              </div>

              <Index each={props.activeFile.config.contact_links}>
                {(link, idx) => (
                  <div
                    id={`contact-card-${link().id}`}
                    class="rounded-md border border-[#d1d9e0] dark:border-[#30363d] p-3.5 space-y-2.5 bg-[#f6f8fa]/40 dark:bg-[#161b22]/40"
                  >
                    <div class="flex items-center justify-between">
                      <span class="text-xs font-medium text-[#59636e] dark:text-[#9198a1]">
                        Link #{idx + 1}
                      </span>
                      <Button
                        variety="danger"
                        size="icon"
                        aria-label="Remove contact link"
                        onClick={() => {
                          const targetId = link().id;
                          props.onUpdateConfig((prev) => ({
                            ...prev,
                            contact_links: prev.contact_links.filter((c) => c.id !== targetId),
                          }));
                        }}
                      >
                        <TrashIcon size={13} />
                      </Button>
                    </div>
                    <div class="grid sm:grid-cols-2 gap-2.5">
                      <div class="space-y-1">
                        <label
                          for={`contact-name-${link().id}`}
                          class="text-xs font-medium text-[#1f2328] dark:text-[#e6edf3]"
                        >
                          Name <span class="text-[#cf222e]">*</span>
                        </label>
                        <Input
                          id={`contact-name-${link().id}`}
                          value={link().name}
                          invalid={!link().name.trim()}
                          placeholder="Name (e.g., Security Advisories)"
                          onInput={(e) => {
                            const v = e.currentTarget.value;
                            const id = link().id;
                            props.onUpdateConfig((prev) => ({
                              ...prev,
                              contact_links: prev.contact_links.map((c) =>
                                c.id === id ? { ...c, name: v } : c
                              ),
                            }));
                          }}
                        />
                      </div>
                      <div class="space-y-1">
                        <label
                          for={`contact-url-${link().id}`}
                          class="text-xs font-medium text-[#1f2328] dark:text-[#e6edf3]"
                        >
                          Target URL <span class="text-[#cf222e]">*</span>
                        </label>
                        <Input
                          id={`contact-url-${link().id}`}
                          mono
                          value={link().url}
                          invalid={!link().url.trim() || !/^https?:\/\/.+/i.test(link().url.trim())}
                          placeholder="https://..."
                          onInput={(e) => {
                            const v = e.currentTarget.value;
                            const id = link().id;
                            props.onUpdateConfig((prev) => ({
                              ...prev,
                              contact_links: prev.contact_links.map((c) =>
                                c.id === id ? { ...c, url: v } : c
                              ),
                            }));
                          }}
                        />
                      </div>
                    </div>
                    <div class="space-y-1">
                      <label
                        for={`contact-about-${link().id}`}
                        class="text-xs font-medium text-[#1f2328] dark:text-[#e6edf3]"
                      >
                        About <span class="text-[#cf222e]">*</span>
                      </label>
                      <Input
                        id={`contact-about-${link().id}`}
                        value={link().about}
                        invalid={!link().about.trim()}
                        placeholder="Short description shown on /issues/new/choose"
                        onInput={(e) => {
                          const v = e.currentTarget.value;
                          const id = link().id;
                          props.onUpdateConfig((prev) => ({
                            ...prev,
                            contact_links: prev.contact_links.map((c) =>
                              c.id === id ? { ...c, about: v } : c
                            ),
                          }));
                        }}
                      />
                    </div>
                  </div>
                )}
              </Index>
            </div>
          </Show>

          {/* MARKDOWN (.md) CANVAS */}
          <Show when={props.activeFile.kind === "markdown"}>
            <div
              onClick={(e) => e.stopPropagation()}
              class="rounded-lg border border-[#d1d9e0] dark:border-[#30363d] bg-[#ffffff] dark:bg-[#0d1117] overflow-hidden"
            >
              <div class="px-4 py-3 bg-[#f6f8fa] dark:bg-[#161b22] border-b border-[#d1d9e0] dark:border-[#30363d] flex items-center justify-between">
                <div>
                  <div class="text-[11px] font-mono text-[#59636e] dark:text-[#8b949e]">
                    .github/ISSUE_TEMPLATE/{props.activeFile.filename}
                  </div>
                  <h2 class="text-sm font-semibold text-[#1f2328] dark:text-[#f0f6fc]">
                    {props.activeFile.markdown.name || "Untitled Markdown Template"}
                  </h2>
                </div>
                <div class="inline-flex p-0.5 rounded-md bg-[#eaeef2] dark:bg-[#0d1117] border border-[#d1d9e0] dark:border-[#30363d] text-xs">
                  <button
                    type="button"
                    onClick={() => setMdTab("write")}
                    class={`px-2.5 py-0.5 rounded cursor-pointer ${
                      mdTab() === "write" && props.mode === "edit"
                        ? "bg-white dark:bg-[#21262d] font-medium text-[#1f2328] dark:text-[#f0f6fc]"
                        : "text-[#59636e] dark:text-[#9198a1]"
                    }`}
                  >
                    Write
                  </button>
                  <button
                    type="button"
                    onClick={() => setMdTab("preview")}
                    class={`px-2.5 py-0.5 rounded cursor-pointer ${
                      mdTab() === "preview" || props.mode === "test"
                        ? "bg-white dark:bg-[#21262d] font-medium text-[#1f2328] dark:text-[#f0f6fc]"
                        : "text-[#59636e] dark:text-[#9198a1]"
                    }`}
                  >
                    Preview
                  </button>
                </div>
              </div>
              <div class="p-4 space-y-4">
                <div class="space-y-1.5">
                  <label
                    for="md-title-input"
                    class="text-[13px] font-semibold text-[#1f2328] dark:text-[#f0f6fc] block"
                  >
                    Title
                  </label>
                  <Input
                    id="md-title-input"
                    value={props.activeFile.markdown.title}
                    placeholder="[Issue]: "
                    onInput={(e) => {
                      const val = e.currentTarget.value;
                      props.onUpdateMarkdown((prev) => ({ ...prev, title: val }));
                    }}
                  />
                </div>
                <Show
                  when={mdTab() === "write" && props.mode === "edit"}
                  fallback={
                    <div class="p-3.5 rounded-md border border-[#d1d9e0] dark:border-[#30363d] min-h-[240px]">
                      <MarkdownPreview content={props.activeFile.markdown.body} />
                    </div>
                  }
                >
                  <Textarea
                    id="field-md-body"
                    mono
                    rows={14}
                    value={props.activeFile.markdown.body}
                    onInput={(e) => {
                      const val = e.currentTarget.value;
                      props.onUpdateMarkdown((prev) => ({ ...prev, body: val }));
                    }}
                  />
                </Show>
              </div>
            </div>
          </Show>

          {/* YAML ISSUE FORM (.yml) DIRECT-MANIPULATION CANVAS */}
          <Show when={props.activeFile.kind === "yaml"}>
            <form
              data-canvas-dropzone="true"
              onSubmit={handleTestSubmit}
              class={`rounded-lg border bg-[#ffffff] dark:bg-[#0d1117] shadow-xs transition-colors ${
                props.isPaletteDragging && props.paletteDropSlot !== null
                  ? "border-[#0969da] dark:border-[#58a6ff]"
                  : "border-[#d1d9e0] dark:border-[#30363d]"
              }`}
            >
              {/* GitHub Issue Form Header */}
              <div
                onClick={(e) => {
                  e.stopPropagation();
                  if (props.mode === "edit") props.onSelectBlock(null);
                }}
                class="px-5 py-3.5 bg-[#f6f8fa] dark:bg-[#161b22] border-b border-[#d1d9e0] dark:border-[#30363d] rounded-t-lg flex items-center justify-between gap-3 cursor-pointer"
              >
                <div class="min-w-0">
                  <div class="text-[11px] font-mono text-[#59636e] dark:text-[#8b949e] truncate">
                    .github/ISSUE_TEMPLATE/{props.activeFile.filename}
                  </div>
                  <h2 class="text-[15px] font-semibold text-[#1f2328] dark:text-[#f0f6fc] truncate">
                    {props.activeFile.yaml.name || "Untitled Template"}
                  </h2>
                </div>
                <Show when={props.mode === "edit"}>
                  <span class="hidden sm:inline text-[11px] text-[#59636e] dark:text-[#8b949e] shrink-0">
                    Click to inspect · Double-click text to edit
                  </span>
                </Show>
              </div>

              <div class="p-5 space-y-5">
                {/* GitHub Issue Title Input */}
                <div
                  onClick={(e) => {
                    e.stopPropagation();
                    if (props.mode === "edit") props.onSelectBlock(null);
                  }}
                  class="space-y-1.5"
                >
                  <label
                    for="yaml-test-title-input"
                    class="text-[13.5px] font-semibold text-[#1f2328] dark:text-[#f0f6fc] block"
                  >
                    Add a title <span class="text-[#cf222e] dark:text-[#f85149]">*</span>
                  </label>
                  <input
                    id="yaml-test-title-input"
                    type="text"
                    readOnly={props.mode === "edit"}
                    tabIndex={props.mode === "edit" ? -1 : undefined}
                    value={
                      props.mode === "test"
                        ? testTitle()
                        : props.activeFile.yaml.title || ""
                    }
                    placeholder="Title"
                    onInput={(e) => {
                      if (props.mode === "test") setTestTitle(e.currentTarget.value);
                    }}
                    class={`w-full h-8 px-3 text-[14px] rounded-md border border-[#d1d9e0] dark:border-[#30363d] bg-[#f6f8fa] dark:bg-[#0d1117] text-[#1f2328] dark:text-[#f0f6fc] ${
                      props.mode === "edit"
                        ? "cursor-pointer focus:outline-none"
                        : "focus:bg-[#ffffff] dark:focus:bg-[#0d1117] focus:outline-none focus:border-[#0969da] focus:ring-2 focus:ring-[#0969da]/20"
                    }`}
                  />
                  <Show when={props.mode === "test" && testErrors()["__title"]}>
                    <p class="text-xs text-[#cf222e] dark:text-[#ff7b72] flex items-center gap-1">
                      <CircleExclamationIcon size={12} />
                      <span>{testErrors()["__title"]}</span>
                    </p>
                  </Show>
                </div>

                {/* Empty Body Notice */}
                <Show when={props.activeFile.yaml.body.length === 0}>
                  <div
                    onClick={(e) => e.stopPropagation()}
                    class={`rounded-lg border border-dashed p-8 text-center space-y-3 transition-colors ${
                      props.isPaletteDragging && props.paletteDropSlot === 0
                        ? "border-[#0969da] bg-[#ddf4ff]/30 dark:border-[#58a6ff] dark:bg-[#1f6feb]/10"
                        : "border-[#afb8c1] dark:border-[#3d444d]"
                    }`}
                  >
                    <p class="text-sm font-medium text-[#1f2328] dark:text-[#f0f6fc]">
                      No fields in this template yet
                    </p>
                    <div class="flex flex-wrap justify-center gap-1.5">
                      <For each={BLOCK_CATALOG}>
                        {(item) => (
                          <Button
                            variety="secondary"
                            size="sm"
                            onClick={() => props.onInsertBlock(item.type, 0)}
                          >
                            <BlockTypeIcon type={item.type} size={13} />
                            <span>{item.name}</span>
                          </Button>
                        )}
                      </For>
                    </div>
                  </div>
                </Show>

                {/* Form Blocks Stack */}
                <div class="space-y-4">
                  <Index each={props.activeFile.yaml.body}>
                    {(block, index) => {
                      const isEdit = () => props.mode === "edit";
                      const isSelected = () => isEdit() && props.selectedBlockUid === block().uid;
                      const isPulsing = () => props.pulsingUid === block().uid;
                      const isDragging = () => dragFromIndex() === index;
                      const showDropBefore = () =>
                        (dragFromIndex() !== null &&
                          dropInsertSlot() === index &&
                          dropInsertSlot() !== dragFromIndex() &&
                          dropInsertSlot() !== dragFromIndex()! + 1) ||
                        (props.isPaletteDragging && props.paletteDropSlot === index);

                      const isEditingLabel = () =>
                        inlineEdit()?.uid === block().uid && inlineEdit()?.field === "label";
                      const isEditingDesc = () =>
                        inlineEdit()?.uid === block().uid && inlineEdit()?.field === "description";

                      const testTextVal = () => {
                        const v = testValues()[block().uid];
                        return typeof v === "string" ? v : block().value || "";
                      };

                      const textareaPreview = () => testTextareaTab()[block().uid] === "preview";

                      return (
                        <>
                          {/* Inline Insert Divider (Edit mode only, when not dragging) */}
                          <Show when={isEdit() && dragFromIndex() === null}>
                            <InlineInsertDivider
                              slot={index}
                              total={props.activeFile.yaml.body.length}
                            />
                          </Show>

                          {/* Single 2px Blue Insertion Bar during pointer drag */}
                          <Show when={showDropBefore()}>
                            <div class="h-0.5 w-full rounded-full bg-[#0969da] dark:bg-[#58a6ff] my-1" />
                          </Show>

                          <div
                            ref={(el) => cardRefs.set(index, el)}
                            id={`block-card-${block().uid}`}
                            data-block-index={index}
                            role={isEdit() ? "button" : undefined}
                            aria-selected={isEdit() ? isSelected() : undefined}
                            aria-label={
                              isEdit()
                                ? `${block().type} field: ${block().label || "Untitled"}`
                                : undefined
                            }
                            tabindex={isEdit() ? 0 : undefined}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (isEdit()) props.onSelectBlock(block().uid);
                            }}
                            onMouseEnter={() => isEdit() && props.onHoverBlock(block().uid)}
                            onMouseLeave={() => isEdit() && props.onHoverBlock(null)}
                            onKeyDown={(e) => {
                              if (!isEdit()) return;
                              if (
                                e.target === e.currentTarget &&
                                (e.key === "Enter" || e.key === " ")
                              ) {
                                e.preventDefault();
                                props.onSelectBlock(block().uid);
                              } else if (e.altKey && e.key === "ArrowUp") {
                                e.preventDefault();
                                if (index > 0) props.onMoveBlock(index, index - 1);
                              } else if (e.altKey && e.key === "ArrowDown") {
                                e.preventDefault();
                                if (index < props.activeFile.yaml.body.length - 1)
                                  props.onMoveBlock(index, index + 1);
                              } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "d") {
                                const target = e.target as HTMLElement;
                                if (
                                  !(target instanceof HTMLInputElement) &&
                                  !(target instanceof HTMLTextAreaElement)
                                ) {
                                  e.preventDefault();
                                  props.onDuplicateBlock(index);
                                }
                              }
                            }}
                            class={`animate-card-in group relative rounded-lg p-3 -mx-3 transition-all duration-150 outline-none ${
                              isPulsing() ? "animate-focus-pulse " : ""
                            }${isDragging() ? "opacity-45 scale-[0.99] " : ""}${
                              isSelected()
                                ? "ring-2 ring-[#0969da] dark:ring-[#58a6ff] bg-[#ddf4ff]/20 dark:bg-[#1f6feb]/5"
                                : isEdit()
                                  ? "hover:ring-1 hover:ring-[#d1d9e0] dark:hover:ring-[#30363d] cursor-pointer"
                                  : ""
                            }`}
                          >
                            {/* Floating Top-Right Pill (always visible when selected, touch-sized on mobile) */}
                            <Show when={isEdit()}>
                              <div
                                onClick={(e) => e.stopPropagation()}
                                class={`absolute -top-3.5 md:-top-3 right-2 z-20 flex items-center gap-0.5 px-1 py-0.5 rounded-md border border-[#d1d9e0] dark:border-[#30363d] bg-[#ffffff] dark:bg-[#161b22] shadow-sm transition-opacity duration-150 ${
                                  isSelected()
                                    ? "opacity-100"
                                    : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
                                }`}
                              >
                                <button
                                  type="button"
                                  title="Drag to reorder"
                                  aria-label="Drag to reorder"
                                  onPointerDown={(e) => startPointerDrag(e, index)}
                                  class="h-8 w-8 md:h-6 md:w-6 inline-flex items-center justify-center rounded text-[#59636e] hover:text-[#1f2328] hover:bg-[#f6f8fa] dark:text-[#9198a1] dark:hover:text-[#f0f6fc] dark:hover:bg-[#21262d] cursor-grab active:cursor-grabbing touch-none"
                                >
                                  <GripVerticalIcon size={13} />
                                </button>
                                <button
                                  type="button"
                                  disabled={index === 0}
                                  title="Move up (Alt+Up)"
                                  aria-label="Move up"
                                  onClick={() => props.onMoveBlock(index, index - 1)}
                                  class="h-8 w-8 md:h-6 md:w-6 inline-flex items-center justify-center rounded text-[#59636e] hover:text-[#1f2328] hover:bg-[#f6f8fa] disabled:opacity-30 dark:text-[#9198a1] dark:hover:bg-[#21262d] cursor-pointer"
                                >
                                  <ArrowUpIcon size={12} />
                                </button>
                                <button
                                  type="button"
                                  disabled={index === props.activeFile.yaml.body.length - 1}
                                  title="Move down (Alt+Down)"
                                  aria-label="Move down"
                                  onClick={() => props.onMoveBlock(index, index + 1)}
                                  class="h-8 w-8 md:h-6 md:w-6 inline-flex items-center justify-center rounded text-[#59636e] hover:text-[#1f2328] hover:bg-[#f6f8fa] disabled:opacity-30 dark:text-[#9198a1] dark:hover:bg-[#21262d] cursor-pointer"
                                >
                                  <ArrowDownIcon size={12} />
                                </button>
                                <button
                                  type="button"
                                  title="Duplicate (Cmd+D)"
                                  aria-label="Duplicate block"
                                  onClick={() => props.onDuplicateBlock(index)}
                                  class="h-8 w-8 md:h-6 md:w-6 inline-flex items-center justify-center rounded text-[#59636e] hover:text-[#1f2328] hover:bg-[#f6f8fa] dark:text-[#9198a1] dark:hover:bg-[#21262d] cursor-pointer"
                                >
                                  <CopyPlusIcon size={12} />
                                </button>
                                <button
                                  type="button"
                                  title="Delete field"
                                  aria-label="Delete field"
                                  onClick={() => props.onDeleteBlock(index)}
                                  class="h-8 w-8 md:h-6 md:w-6 inline-flex items-center justify-center rounded text-[#cf222e] hover:bg-[#ffebe9] dark:text-[#f85149] dark:hover:bg-[#490202]/60 cursor-pointer"
                                >
                                  <TrashIcon size={12} />
                                </button>
                              </div>
                            </Show>

                            {/* ===== MARKDOWN BLOCK ===== */}
                            <Show when={block().type === "markdown"}>
                              <Show
                                when={block().value.trim()}
                                fallback={
                                  <p class="text-xs italic text-[#59636e] dark:text-[#8b949e]">
                                    Empty markdown notice — edit content in the right inspector
                                  </p>
                                }
                              >
                                <MarkdownPreview content={block().value} />
                              </Show>
                            </Show>

                            {/* ===== NON-MARKDOWN LABEL + DESCRIPTION (with double-click inline edit) ===== */}
                            <Show when={block().type !== "markdown"}>
                              <div class="space-y-1.5">
                                {/* Label */}
                                <Show
                                  when={isEditingLabel()}
                                  fallback={
                                    <div
                                      onDblClick={(e) => {
                                        if (!isEdit()) return;
                                        e.stopPropagation();
                                        setInlineEdit({
                                          uid: block().uid,
                                          field: "label",
                                          draft: block().label,
                                        });
                                      }}
                                      title={isEdit() ? "Double-click to rename inline" : undefined}
                                      class="text-[13.5px] font-semibold text-[#1f2328] dark:text-[#f0f6fc] flex items-center gap-1"
                                    >
                                      <span>{block().label || `Untitled ${block().type}`}</span>
                                      <Show when={block().required && block().type !== "checkboxes"}>
                                        <span class="text-[#cf222e] dark:text-[#f85149]">*</span>
                                      </Show>
                                    </div>
                                  }
                                >
                                  <input
                                    type="text"
                                    autofocus
                                    value={inlineEdit()!.draft}
                                    onClick={(e) => e.stopPropagation()}
                                    onInput={(e) =>
                                      setInlineEdit((c) =>
                                        c ? { ...c, draft: e.currentTarget.value } : null
                                      )
                                    }
                                    onBlur={commitInlineEdit}
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter") {
                                        e.preventDefault();
                                        commitInlineEdit();
                                      } else if (e.key === "Escape") {
                                        setInlineEdit(null);
                                      }
                                    }}
                                    class="w-full text-[13.5px] font-semibold bg-transparent border-b border-[#0969da] text-[#1f2328] dark:text-[#f0f6fc] outline-none pb-0.5"
                                  />
                                </Show>

                                {/* Description */}
                                <Show when={isEditingDesc() || block().description || isSelected()}>
                                  <Show
                                    when={isEditingDesc()}
                                    fallback={
                                      <p
                                        onDblClick={(e) => {
                                          if (!isEdit()) return;
                                          e.stopPropagation();
                                          setInlineEdit({
                                            uid: block().uid,
                                            field: "description",
                                            draft: block().description,
                                          });
                                        }}
                                        title={
                                          isEdit() ? "Double-click to edit description" : undefined
                                        }
                                        class={`text-[12px] ${
                                          block().description
                                            ? "text-[#59636e] dark:text-[#8b949e]"
                                            : "text-[#59636e] dark:text-[#8b949e] italic"
                                        }`}
                                      >
                                        {block().description || "Double-click to add description..."}
                                      </p>
                                    }
                                  >
                                    <input
                                      type="text"
                                      autofocus
                                      value={inlineEdit()!.draft}
                                      onClick={(e) => e.stopPropagation()}
                                      onInput={(e) =>
                                        setInlineEdit((c) =>
                                          c ? { ...c, draft: e.currentTarget.value } : null
                                        )
                                      }
                                      onBlur={commitInlineEdit}
                                      onKeyDown={(e) => {
                                        if (e.key === "Enter") {
                                          e.preventDefault();
                                          commitInlineEdit();
                                        } else if (e.key === "Escape") {
                                          setInlineEdit(null);
                                        }
                                      }}
                                      class="w-full text-[12px] bg-transparent border-b border-[#0969da] text-[#59636e] dark:text-[#8b949e] outline-none pb-0.5"
                                    />
                                  </Show>
                                </Show>

                                {/* INPUT CONTROL */}
                                <Show when={block().type === "input"}>
                                  <input
                                    type="text"
                                    aria-label={block().label || "Text input field"}
                                    readOnly={isEdit()}
                                    tabIndex={isEdit() ? -1 : undefined}
                                    value={isEdit() ? block().value : testTextVal()}
                                    placeholder={block().placeholder}
                                    onInput={(e) => {
                                      if (isEdit()) return;
                                      const v = e.currentTarget.value;
                                      const uid = block().uid;
                                      setTestValues((p) => ({ ...p, [uid]: v }));
                                    }}
                                    class={`w-full h-8 px-2.5 text-[13px] rounded-md border border-[#d1d9e0] dark:border-[#30363d] bg-[#ffffff] dark:bg-[#0d1117] text-[#1f2328] dark:text-[#f0f6fc] ${
                                      isEdit()
                                        ? "pointer-events-none"
                                        : "focus:outline-none focus:border-[#0969da] focus:ring-2 focus:ring-[#0969da]/20"
                                    }`}
                                  />
                                  <Show when={block().minLength && block().minLength! > 0}>
                                    <div class="text-[11px] text-[#59636e] dark:text-[#8b949e]">
                                      Minimum {block().minLength} characters
                                    </div>
                                  </Show>
                                </Show>

                                {/* TEXTAREA CONTROL (mirrors GitHub `render` disabling toolbar & footer) */}
                                <Show when={block().type === "textarea"}>
                                  <div class="rounded-md border border-[#d1d9e0] dark:border-[#30363d] overflow-hidden bg-[#ffffff] dark:bg-[#0d1117]">
                                    <Show when={!block().render}>
                                      <div class="px-2 pt-1.5 bg-[#f6f8fa] dark:bg-[#161b22] border-b border-[#d1d9e0] dark:border-[#30363d] flex items-center justify-between">
                                        <div class="flex items-center gap-1">
                                          <button
                                            type="button"
                                            disabled={isEdit()}
                                            tabIndex={isEdit() ? -1 : undefined}
                                            onClick={() => {
                                              const uid = block().uid;
                                              setTestTextareaTab((p) => ({ ...p, [uid]: "write" }));
                                            }}
                                            class={`relative px-2.5 py-1 text-xs rounded-t-md ${
                                              !textareaPreview()
                                                ? "bg-[#ffffff] dark:bg-[#0d1117] font-medium text-[#1f2328] dark:text-[#f0f6fc]"
                                                : "text-[#59636e] dark:text-[#9198a1]"
                                            }`}
                                          >
                                            Write
                                            <Show when={!textareaPreview()}>
                                              <span class="absolute inset-x-0 bottom-0 h-0.5 bg-[#fd8c73]" />
                                            </Show>
                                          </button>
                                          <button
                                            type="button"
                                            disabled={isEdit()}
                                            tabIndex={isEdit() ? -1 : undefined}
                                            onClick={() => {
                                              const uid = block().uid;
                                              setTestTextareaTab((p) => ({ ...p, [uid]: "preview" }));
                                            }}
                                            class={`relative px-2.5 py-1 text-xs rounded-t-md ${
                                              textareaPreview()
                                                ? "bg-[#ffffff] dark:bg-[#0d1117] font-medium text-[#1f2328] dark:text-[#f0f6fc]"
                                                : "text-[#59636e] dark:text-[#9198a1]"
                                            }`}
                                          >
                                            Preview
                                            <Show when={textareaPreview()}>
                                              <span class="absolute inset-x-0 bottom-0 h-0.5 bg-[#fd8c73]" />
                                            </Show>
                                          </button>
                                        </div>
                                        <span class="text-[10.5px] text-[#59636e] dark:text-[#8b949e] pr-1">
                                          Markdown supported
                                        </span>
                                      </div>
                                    </Show>

                                    <Show when={Boolean(block().render)}>
                                      <div class="px-2.5 py-1 bg-[#f6f8fa] dark:bg-[#161b22] border-b border-[#d1d9e0] dark:border-[#30363d] flex items-center justify-between text-[11px]">
                                        <span class="font-mono text-[#59636e] dark:text-[#8b949e]">
                                          render: {block().render}
                                        </span>
                                        <button
                                          type="button"
                                          disabled={isEdit()}
                                          tabIndex={isEdit() ? -1 : undefined}
                                          onClick={() => {
                                            const uid = block().uid;
                                            setTestTextareaTab((p) => ({
                                              ...p,
                                              [uid]: textareaPreview() ? "write" : "preview",
                                            }));
                                          }}
                                          class="text-[#0969da] dark:text-[#58a6ff] hover:underline disabled:opacity-50 cursor-pointer"
                                        >
                                          {textareaPreview() ? "Edit raw" : "Preview fenced block"}
                                        </button>
                                      </div>
                                    </Show>

                                    <Show
                                      when={!isEdit() && textareaPreview()}
                                      fallback={
                                        <textarea
                                          rows={4}
                                          aria-label={block().label || "Textarea field"}
                                          readOnly={isEdit()}
                                          tabIndex={isEdit() ? -1 : undefined}
                                          value={isEdit() ? block().value : testTextVal()}
                                          placeholder={block().placeholder}
                                          onInput={(e) => {
                                            if (isEdit()) return;
                                            const v = e.currentTarget.value;
                                            const uid = block().uid;
                                            setTestValues((p) => ({ ...p, [uid]: v }));
                                          }}
                                          class={`w-full px-2.5 py-2 text-[13px] bg-transparent text-[#1f2328] dark:text-[#f0f6fc] focus:outline-none ${
                                            isEdit() ? "pointer-events-none " : ""
                                          }${block().render ? "font-mono text-xs" : ""}`}
                                        />
                                      }
                                    >
                                      <div class="p-3 min-h-[96px]">
                                        <Show
                                          when={block().render}
                                          fallback={<MarkdownPreview content={testTextVal()} />}
                                        >
                                          <pre class="p-2.5 rounded-md bg-[#f6f8fa] dark:bg-[#161b22] border border-[#d1d9e0] dark:border-[#30363d] font-mono text-xs overflow-x-auto">
                                            <div class="text-[10px] text-[#59636e] mb-1">
                                              ```{block().render}
                                            </div>
                                            <code>{testTextVal() || "(empty)"}</code>
                                          </pre>
                                        </Show>
                                      </div>
                                    </Show>

                                    <Show when={!block().render}>
                                      <div class="px-2.5 py-1.5 border-t border-dashed border-[#d1d9e0] dark:border-[#30363d] text-[11px] text-[#59636e] dark:text-[#8b949e] flex items-center gap-1.5">
                                        <PaperclipIcon size={11} />
                                        <span>Attach files by dragging & dropping or pasting.</span>
                                      </div>
                                    </Show>
                                  </div>
                                </Show>

                                {/* DROPDOWN CONTROL */}
                                <Show when={block().type === "dropdown"}>
                                  <Show
                                    when={block().multiple}
                                    fallback={
                                      <select
                                        aria-label={block().label || "Dropdown field"}
                                        disabled={isEdit()}
                                        tabIndex={isEdit() ? -1 : undefined}
                                        value={
                                          typeof testValues()[block().uid] === "string"
                                            ? (testValues()[block().uid] as string)
                                            : block().defaultIndex !== null &&
                                                block().options[block().defaultIndex!]
                                              ? block().options[block().defaultIndex!]
                                              : ""
                                        }
                                        onChange={(e) => {
                                          if (isEdit()) return;
                                          const v = e.currentTarget.value;
                                          const uid = block().uid;
                                          setTestValues((p) => ({ ...p, [uid]: v }));
                                        }}
                                        class={`h-8 px-2.5 text-[13px] rounded-md border border-[#d1d9e0] dark:border-[#30363d] bg-[#f6f8fa] dark:bg-[#21262d] text-[#1f2328] dark:text-[#f0f6fc] min-w-[200px] ${
                                          isEdit() ? "pointer-events-none" : ""
                                        }`}
                                      >
                                        <Show when={block().defaultIndex === null}>
                                          <option value="">None</option>
                                        </Show>
                                        <For each={block().options.filter((o) => o.trim())}>
                                          {(opt) => <option value={opt}>{opt}</option>}
                                        </For>
                                      </select>
                                    }
                                  >
                                    <div class="flex flex-wrap gap-1.5 pt-0.5">
                                      <For each={block().options.filter((o) => o.trim())}>
                                        {(opt) => {
                                          const selected = () => {
                                            const cur = testValues()[block().uid];
                                            return Array.isArray(cur) && cur.includes(opt);
                                          };
                                          return (
                                            <button
                                              type="button"
                                              disabled={isEdit()}
                                              onClick={() => {
                                                if (isEdit()) return;
                                                const uid = block().uid;
                                                setTestValues((prev) => {
                                                  const cur = Array.isArray(prev[uid])
                                                    ? (prev[uid] as string[])
                                                    : [];
                                                  const next = cur.includes(opt)
                                                    ? cur.filter((x) => x !== opt)
                                                    : [...cur, opt];
                                                  return { ...prev, [uid]: next };
                                                });
                                              }}
                                              class={`px-2.5 py-1 rounded-md text-xs border transition-colors ${
                                                selected()
                                                  ? "bg-[#0969da] text-white border-[#0969da] dark:bg-[#1f6feb] dark:border-[#1f6feb]"
                                                  : "bg-[#f6f8fa] text-[#1f2328] border-[#d1d9e0] dark:bg-[#21262d] dark:text-[#e6edf3] dark:border-[#30363d]"
                                              }`}
                                            >
                                              {opt}
                                            </button>
                                          );
                                        }}
                                      </For>
                                    </div>
                                  </Show>
                                </Show>

                                {/* CHECKBOXES CONTROL */}
                                <Show when={block().type === "checkboxes"}>
                                  <div class="space-y-1.5 pt-0.5">
                                    <For each={block().checkboxOptions.filter((c) => c.label.trim())}>
                                      {(opt) => (
                                        <label
                                          class={`flex items-start gap-2 text-[13px] text-[#1f2328] dark:text-[#e6edf3] ${
                                            isEdit() ? "pointer-events-none" : "cursor-pointer"
                                          }`}
                                        >
                                          <input
                                            type="checkbox"
                                            disabled={isEdit()}
                                            checked={Boolean(testChecks()[opt.id])}
                                            onChange={(e) => {
                                              if (isEdit()) return;
                                              const checked = e.currentTarget.checked;
                                              setTestChecks((prev) => ({
                                                ...prev,
                                                [opt.id]: checked,
                                              }));
                                            }}
                                            class="mt-1 rounded border-[#d1d9e0] accent-[#1f883d]"
                                          />
                                          <span class="flex items-center flex-wrap gap-1">
                                            <MarkdownPreview content={opt.label} class="inline" />
                                            <Show when={opt.required}>
                                              <span class="text-[#cf222e] dark:text-[#f85149]">
                                                *
                                              </span>
                                            </Show>
                                          </span>
                                        </label>
                                      )}
                                    </For>
                                  </div>
                                </Show>

                                {/* FILE UPLOAD (type: upload) CONTROL */}
                                <Show when={block().type === "upload"}>
                                  <label
                                    class={`block rounded-md border border-dashed border-[#afb8c1] dark:border-[#3d444d] bg-[#f6f8fa]/70 dark:bg-[#161b22]/60 p-4 text-center transition-colors ${
                                      isEdit()
                                        ? "pointer-events-none"
                                        : "cursor-pointer hover:border-[#0969da] dark:hover:border-[#58a6ff]"
                                    }`}
                                  >
                                    <Show when={!isEdit()}>
                                      <input
                                        type="file"
                                        multiple
                                        accept={block().accept || undefined}
                                        class="sr-only"
                                        onChange={(e) => {
                                          const list = Array.from(e.currentTarget.files || []).map(
                                            (f) => f.name
                                          );
                                          const uid = block().uid;
                                          setTestUploads((p) => ({ ...p, [uid]: list }));
                                        }}
                                      />
                                    </Show>
                                    <div class="flex flex-col items-center gap-1 text-xs text-[#59636e] dark:text-[#8b949e]">
                                      <PaperclipIcon size={15} />
                                      <Show
                                        when={(testUploads()[block().uid] || []).length > 0}
                                        fallback={
                                          <span>
                                            Drop files here or click to attach
                                            <Show when={block().accept.trim()}>
                                              <span class="font-mono text-[11px] ml-1">
                                                ({block().accept})
                                              </span>
                                            </Show>
                                          </span>
                                        }
                                      >
                                        <span class="font-mono text-[#1f2328] dark:text-[#f0f6fc] inline-flex items-center gap-2">
                                          <span>
                                            Attached: {(testUploads()[block().uid] || []).join(", ")}
                                          </span>
                                          <Show when={!isEdit()}>
                                            <button
                                              type="button"
                                              aria-label="Clear attached files"
                                              onClick={(e) => {
                                                e.preventDefault();
                                                e.stopPropagation();
                                                const uid = block().uid;
                                                setTestUploads((p) => {
                                                  const next = { ...p };
                                                  delete next[uid];
                                                  return next;
                                                });
                                              }}
                                              class="p-0.5 rounded hover:bg-[#eaeef2] dark:hover:bg-[#30363d] text-[#59636e] dark:text-[#8b949e] cursor-pointer"
                                            >
                                              <XIcon size={12} />
                                            </button>
                                          </Show>
                                        </span>
                                      </Show>
                                    </div>
                                  </label>
                                </Show>

                                {/* Test Mode Validation Message */}
                                <Show when={props.mode === "test" && testErrors()[block().uid]}>
                                  <p
                                    role="alert"
                                    class="text-xs text-[#cf222e] dark:text-[#ff7b72] flex items-center gap-1 pt-0.5"
                                  >
                                    <CircleExclamationIcon size={12} />
                                    <span>{testErrors()[block().uid]}</span>
                                  </p>
                                </Show>
                              </div>
                            </Show>
                          </div>
                        </>
                      );
                    }}
                  </Index>

                  {/* End-of-list 2px blue insertion bar during drag */}
                  <Show
                    when={
                      (dragFromIndex() !== null &&
                        dropInsertSlot() === props.activeFile.yaml.body.length &&
                        dropInsertSlot() !== dragFromIndex()! + 1) ||
                      (props.isPaletteDragging &&
                        props.paletteDropSlot === props.activeFile.yaml.body.length)
                    }
                  >
                    <div class="h-0.5 w-full rounded-full bg-[#0969da] dark:bg-[#58a6ff] my-1" />
                  </Show>
                </div>

                {/* Persistent Bottom "+ Add field" button (Edit mode) */}
                <Show when={props.mode === "edit" && props.activeFile.yaml.body.length > 0}>
                  <div
                    onClick={(e) => e.stopPropagation()}
                    class="relative pt-2 flex justify-center"
                  >
                    <Button
                      variety="secondary"
                      size="md"
                      aria-expanded={insertMenuSlot() === props.activeFile.yaml.body.length}
                      onClick={() => {
                        const slot = props.activeFile.yaml.body.length;
                        setInsertMenuSlot((cur) => (cur === slot ? null : slot));
                      }}
                    >
                      <PlusIcon size={14} />
                      <span>Add field</span>
                    </Button>
                    <Show when={insertMenuSlot() === props.activeFile.yaml.body.length}>
                      <ActionMenuPopover
                        slot={props.activeFile.yaml.body.length}
                        align="top"
                      />
                    </Show>
                  </div>
                </Show>

                {/* Test Mode Submit Button & Rendered GitHub Issue Payoff */}
                <Show when={props.mode === "test"}>
                  <div class="pt-4 border-t border-[#eaeef2] dark:border-[#21262d] space-y-3">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <span class="text-xs text-[#59636e] dark:text-[#8b949e]">
                        Validates <code class="font-mono">required</code> and{" "}
                        <code class="font-mono">min_length</code> constraints
                      </span>
                      <Button type="submit" variety="primary" size="md">
                        Submit new issue
                      </Button>
                    </div>
                    <Show when={testSubmittedBody() !== null}>
                      <div
                        role="status"
                        aria-live="polite"
                        class="animate-fade-slide rounded-lg border border-[#1f883d]/40 bg-[#ffffff] dark:bg-[#0d1117] overflow-hidden"
                      >
                        <div class="px-3.5 py-2 bg-[#dafbe1]/60 dark:bg-[#238636]/20 border-b border-[#1f883d]/30 flex flex-wrap items-center justify-between gap-2">
                          <span class="text-xs font-semibold text-[#1a7f37] dark:text-[#3fb950] flex items-center gap-1.5">
                            <CircleCheckIcon size={14} />
                            <span>Simulated GitHub Issue Created</span>
                          </span>
                          <div class="flex items-center gap-1.5">
                            <Button
                              variety="secondary"
                              size="sm"
                              onClick={async () => {
                                await navigator.clipboard.writeText(testSubmittedBody() || "");
                                setCopiedRendered(true);
                                setTimeout(() => setCopiedRendered(false), 1800);
                              }}
                            >
                              {copiedRendered() ? <CheckIcon size={12} /> : <CopyIcon size={12} />}
                              <span>{copiedRendered() ? "Copied" : "Copy body"}</span>
                            </Button>
                            <Button
                              variety="ghost"
                              size="sm"
                              onClick={() => setTestSubmittedBody(null)}
                            >
                              Back to form
                            </Button>
                          </div>
                        </div>
                        <div class="p-4 space-y-3">
                          <div class="pb-2 border-b border-[#eaeef2] dark:border-[#21262d]">
                            <h3 class="text-base font-semibold text-[#1f2328] dark:text-[#f0f6fc]">
                              {testTitle()}
                            </h3>
                          </div>
                          <MarkdownPreview content={testSubmittedBody() || ""} />
                        </div>
                      </div>
                    </Show>
                  </div>
                </Show>
              </div>
            </form>
          </Show>

          <div class="md:hidden pt-8 flex justify-center">
            <CreatorCredit />
          </div>
        </div>
      </Show>
    </section>
  );
}
