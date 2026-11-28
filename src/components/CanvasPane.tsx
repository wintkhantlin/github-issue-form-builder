import {
  createEffect,
  createMemo,
  createSignal,
  For,
  Index,
  lazy,
  on,
  onCleanup,
  Show,
  Suspense,
  untrack,
} from "solid-js";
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
import { createImeGuard } from "../utils/ime";
import { createReorderDrag } from "../utils/reorderDrag";
import { createCopyFeedback } from "../utils/timers";
import { announce } from "../utils/announcer";
import { modKey } from "../utils/platform";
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
  const ime = createImeGuard();
  // Inline insert ActionMenu state: null | number (insertion slot index 0..N)
  const [insertMenuSlot, setInsertMenuSlot] = createSignal<number | null>(null);

  // Double-click inline label / description editing
  const [inlineEdit, setInlineEdit] = createSignal<{
    uid: string;
    field: "label" | "description";
    draft: string;
  } | null>(null);

  // Pointer + keyboard drag-and-drop state (zero HTML5 drag flakiness!)
  const reorder = createReorderDrag(
    () => props.activeFile.yaml.body.length,
    (from, to) => props.onMoveBlock(from, to),
    (idx) => {
      const b = props.activeFile.yaml.body[idx];
      return b ? b.label || b.type : "";
    }
  );

  // Test mode interactive form state
  const [testTitle, setTestTitle] = createSignal("");
  const [testValues, setTestValues] = createSignal<Record<string, string | string[]>>({});
  const [testChecks, setTestChecks] = createSignal<Record<string, boolean>>({});
  const [testUploads, setTestUploads] = createSignal<Record<string, string[]>>({});
  const [testTextareaTab, setTestTextareaTab] = createSignal<Record<string, "write" | "preview">>({});
  const [testErrors, setTestErrors] = createSignal<Record<string, string>>({});
  const [testSubmittedBody, setTestSubmittedBody] = createSignal<string | null>(null);
  const [copiedRendered, copyRendered] = createCopyFeedback(1800);

  // Markdown file Write | Preview tab
  const [mdTab, setMdTab] = createSignal<"write" | "preview">("write");

  // Reset test state only when switching to a different file, not on every field edit
  createEffect(
    on(
      () => props.activeFile.id,
      () => {
        const f = untrack(() => props.activeFile);
        setTestTitle(
          f.kind === "yaml" ? f.yaml.title : f.kind === "markdown" ? f.markdown.title : ""
        );
        setTestValues({});
        setTestChecks({});
        setTestUploads({});
        setTestErrors({});
        setTestSubmittedBody(null);
      }
    )
  );

  // Close inline insert menu on outside click
  createEffect(() => {
    if (insertMenuSlot() === null) return;
    const onDocClick = () => setInsertMenuSlot(null);
    window.addEventListener("click", onDocClick);
    onCleanup(() => window.removeEventListener("click", onDocClick));
  });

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

  const renderInlineEditInput = (inputClass: string) => (
    <input
      type="text"
      autofocus
      value={inlineEdit()!.draft}
      onClick={(e) => e.stopPropagation()}
      onInput={(e) =>
        setInlineEdit((c) => (c ? { ...c, draft: e.currentTarget.value } : null))
      }
      onBlur={commitInlineEdit}
      onCompositionEnd={ime.onCompositionEnd}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          if (e.isComposing || ime.isConfirming(e)) return;
          e.preventDefault();
          commitInlineEdit();
        } else if (e.key === "Escape") {
          e.stopPropagation();
          setInlineEdit(null);
        }
      }}
      class={`cursor-text ${inputClass}`}
    />
  );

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
      const count = Object.keys(errs).length;
      announce(`${count} validation ${count === 1 ? "error" : "errors"} found`, "assertive");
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

  const jumpToFirstTestError = () => {
    const errs = testErrors();
    const keys = Object.keys(errs);
    if (keys.length === 0) return;
    const firstKey = keys.includes("__title")
      ? "__title"
      : props.activeFile.yaml.body.find((b) => errs[b.uid])?.uid || keys[0];
    const targetEl =
      firstKey === "__title"
        ? document.getElementById("yaml-test-title-input")
        : document.getElementById(`test-field-${firstKey}`) ||
          document.getElementById(`block-card-${firstKey}`);
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: "smooth", block: "center" });
      targetEl.focus({ preventScroll: true });
    }
  };

  const ActionMenuPopover = (menuProps: { slot: number; align?: "center" | "top" }) => {
    let menuRef: HTMLDivElement | undefined;
    const handleMenuKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setInsertMenuSlot(null);
        return;
      }
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        const buttons = Array.from(
          menuRef?.querySelectorAll("button") ?? []
        ) as HTMLButtonElement[];
        if (buttons.length === 0) return;
        e.preventDefault();
        const cur = buttons.indexOf(document.activeElement as HTMLButtonElement);
        const next =
          e.key === "ArrowDown"
            ? (cur + 1) % buttons.length
            : (cur - 1 + buttons.length) % buttons.length;
        buttons[next]?.focus();
      }
    };

    return (
      <div
        ref={menuRef}
        role="menu"
        aria-label="Insert block or snippet"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleMenuKeyDown}
        class={`animate-popover-up absolute left-1/2 -translate-x-1/2 z-30 w-72 rounded-lg border border-border-default bg-canvas-overlay shadow-xl p-1.5 ${
          menuProps.align === "top" ? "bottom-full mb-2" : "top-full mt-1.5"
        }`}
      >
      <div class="px-2 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-fg-muted">
        Insert Block
      </div>
      <div class="grid grid-cols-2 gap-0.5">
        <For each={BLOCK_CATALOG}>
          {(item) => (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                props.onInsertBlock(item.type, menuProps.slot);
                setInsertMenuSlot(null);
              }}
              class="flex items-center gap-2 px-2 py-1.5 rounded-md text-left hover:bg-canvas-subtle transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis"
            >
              <span class="text-accent-fg shrink-0">
                <BlockTypeIcon type={item.type} size={13} />
              </span>
              <span class="text-xs font-medium text-fg-default truncate">
                {item.name}
              </span>
            </button>
          )}
        </For>
      </div>
      <div class="my-1 border-t border-border-subtle" />
      <div class="px-2 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-fg-muted">
        Quick Snippets
      </div>
      <div class="space-y-0.5">
        <For each={REUSABLE_BLOCK_SNIPPETS}>
          {(snip) => (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                props.onInsertCustomBlock(snip.block(), menuProps.slot);
                setInsertMenuSlot(null);
              }}
              class="w-full px-2 py-1.5 rounded-md text-left hover:bg-canvas-subtle transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis"
            >
              <div class="text-xs font-medium text-fg-default">{snip.label}</div>
              <div class="text-[10.5px] text-fg-muted truncate">
                {snip.description}
              </div>
            </button>
          )}
        </For>
      </div>
    </div>
    );
  };

  const InlineInsertDivider = (divProps: { slot: number; total?: number }) => {
    const openUp = () => (divProps.total ?? 0) > 2 && divProps.slot >= (divProps.total ?? 0) - 1;
    const isOpen = () => insertMenuSlot() === divProps.slot;
    return (
      <div
        class={`relative h-6 md:h-5 -my-1.5 flex items-center justify-center group/ins ${
          isOpen() ? "z-40" : "z-10"
        }`}
      >
        <div
          class={`w-full h-px transition-opacity duration-150 ${
            isOpen()
              ? "bg-accent-emphasis opacity-100"
              : "bg-border-default opacity-0 group-hover/ins:opacity-100"
          }`}
        />
        <button
          type="button"
          title="Insert block here"
          aria-label={`Insert block at position ${divProps.slot + 1}`}
          aria-expanded={isOpen()}
          onClick={(e) => {
            e.stopPropagation();
            setInsertMenuSlot((cur) => (cur === divProps.slot ? null : divProps.slot));
          }}
          class={`absolute inline-flex items-center gap-1 min-h-6 px-2.5 rounded-full text-[11px] font-medium border transition-all duration-150 cursor-pointer focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis ${
            isOpen()
              ? "opacity-100 bg-accent-emphasis text-fg-on-emphasis border-accent-emphasis"
              : "opacity-0 group-hover/ins:opacity-100 focus:opacity-100 bg-canvas-overlay text-fg-muted border-border-default hover:border-accent-emphasis hover:text-accent-fg shadow-2xs"
          }`}
        >
          <PlusIcon size={11} />
          <span>Insert</span>
        </button>
        <Show when={isOpen()}>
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
      class="flex-1 min-w-0 h-full overflow-y-auto bg-canvas-subtle"
    >
      {/* ==================== YAML MODE (lazy-loaded Prism chunk) ==================== */}
      <Show when={props.mode === "yaml"}>
        <Suspense
          fallback={
            <div class="p-6 font-mono text-xs text-fg-muted">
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
          <div class="flex items-center justify-between text-xs text-fg-muted">
            <span>
              GitHub{" "}
              <code class="font-mono bg-canvas-inset px-1.5 py-0.5 rounded">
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
                class="text-accent-fg hover:underline cursor-pointer"
              >
                Edit config.yml
              </button>
            </Show>
          </div>

          <div class="rounded-lg border border-border-default divide-y divide-border-default bg-canvas-default overflow-hidden">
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
                  <div class="p-4 flex items-center justify-between gap-4 hover:bg-canvas-subtle/70 dark:hover:bg-canvas-subtle/50 transition-colors">
                    <div class="min-w-0">
                      <div class="flex items-center gap-2">
                        <span class="text-sm font-semibold text-fg-default">
                          {title()}
                        </span>
                        <span class="text-[10.5px] font-mono text-fg-muted">{file.filename}</span>
                      </div>
                      <p class="text-xs text-fg-muted mt-0.5">{desc()}</p>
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
                  <div class="p-4 flex items-center justify-between gap-4 bg-canvas-subtle/40 dark:bg-canvas-subtle/30">
                    <div class="min-w-0">
                      <div class="text-sm font-semibold text-fg-default">
                        {link.name || "Untitled Contact Link"}
                      </div>
                      <p class="text-xs text-fg-muted mt-0.5">
                        {link.about || "No description"}
                      </p>
                    </div>
                    <a
                      href={link.url || "#"}
                      target="_blank"
                      rel="noreferrer"
                      class="inline-flex items-center gap-1.5 h-7 px-3 rounded-md text-xs font-medium border border-border-default bg-canvas-subtle hover:bg-canvas-inset dark:hover:bg-border-default text-fg-default shrink-0"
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
            <div class="text-center text-xs text-fg-muted">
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
              class="space-y-4 rounded-lg border border-border-default bg-canvas-default p-5"
            >
              <div class="flex items-start justify-between gap-4 pb-4 border-b border-border-subtle">
                <div>
                  <h2 class="text-sm font-semibold text-fg-default">
                    Blank Issues Routing (`blank_issues_enabled`)
                  </h2>
                  <p class="text-xs text-fg-muted mt-0.5">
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
                <span class="text-xs font-semibold uppercase tracking-wider text-fg-muted">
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
                    class="rounded-md border border-border-default p-3.5 space-y-2.5 bg-canvas-subtle/40 dark:bg-canvas-subtle/40"
                  >
                    <div class="flex items-center justify-between">
                      <span class="text-xs font-medium text-fg-muted">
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
                          class="text-xs font-medium text-fg-default"
                        >
                          Name <span class="text-danger-fg">*</span>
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
                          class="text-xs font-medium text-fg-default"
                        >
                          Target URL <span class="text-danger-fg">*</span>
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
                        class="text-xs font-medium text-fg-default"
                      >
                        About <span class="text-danger-fg">*</span>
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
              class="rounded-lg border border-border-default bg-canvas-default overflow-hidden"
            >
              <div class="px-4 py-3 bg-canvas-subtle border-b border-border-default flex items-center justify-between">
                <div>
                  <div class="text-[11px] font-mono text-fg-muted">
                    .github/ISSUE_TEMPLATE/{props.activeFile.filename}
                  </div>
                  <h2 class="text-sm font-semibold text-fg-default">
                    {props.activeFile.markdown.name || "Untitled Markdown Template"}
                  </h2>
                </div>
                <div class="inline-flex p-0.5 rounded-md bg-canvas-inset border border-border-default text-xs">
                  <button
                    type="button"
                    onClick={() => setMdTab("write")}
                    class={`px-2.5 py-0.5 rounded cursor-pointer ${
                      mdTab() === "write" && props.mode === "edit"
                        ? "bg-white dark:bg-canvas-subtle font-medium text-fg-default"
                        : "text-fg-muted"
                    }`}
                  >
                    Write
                  </button>
                  <button
                    type="button"
                    onClick={() => setMdTab("preview")}
                    class={`px-2.5 py-0.5 rounded cursor-pointer ${
                      mdTab() === "preview" || props.mode === "test"
                        ? "bg-white dark:bg-canvas-subtle font-medium text-fg-default"
                        : "text-fg-muted"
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
                    class="text-[13px] font-semibold text-fg-default block"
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
                    <div class="p-3.5 rounded-md border border-border-default min-h-[240px]">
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
            <span id="canvas-reorder-instructions" class="sr-only">
              Press Space to pick up, Up and Down arrow keys to move, Space to drop, Escape to cancel.
            </span>
            <form
              data-canvas-dropzone="true"
              onSubmit={handleTestSubmit}
              onKeyDown={(e) => {
                if (props.mode === "test" && (e.metaKey || e.ctrlKey) && e.key === "Enter") {
                  e.preventDefault();
                  handleTestSubmit(e);
                }
              }}
              class={`rounded-lg border bg-canvas-default shadow-xs transition-colors ${
                props.isPaletteDragging && props.paletteDropSlot !== null
                  ? "border-accent-emphasis"
                  : "border-border-default"
              }`}
            >
              {/* GitHub Issue Form Header */}
              <div
                onClick={(e) => {
                  e.stopPropagation();
                  if (props.mode === "edit") props.onSelectBlock(null);
                }}
                class="px-5 py-3.5 bg-canvas-subtle border-b border-border-default rounded-t-lg flex items-center justify-between gap-3 cursor-pointer"
              >
                <div class="min-w-0">
                  <div class="text-[11px] font-mono text-fg-muted truncate">
                    .github/ISSUE_TEMPLATE/{props.activeFile.filename}
                  </div>
                  <h2 class="text-[15px] font-semibold text-fg-default truncate">
                    {props.activeFile.yaml.name || "Untitled Template"}
                  </h2>
                </div>
                <Show when={props.mode === "edit"}>
                  <span class="hidden sm:inline text-[11px] text-fg-muted shrink-0">
                    Click to inspect · Double-click text to edit
                  </span>
                </Show>
                <Show when={props.mode === "test"}>
                  <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-accent-subtle text-accent-fg border border-accent-muted shrink-0">
                    <span>Test Mode</span>
                    <span class="hidden sm:inline font-normal opacity-80">
                      · Esc to exit · {modKey()}+Enter submit
                    </span>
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
                    class="text-[13.5px] font-semibold text-fg-default block"
                  >
                    Add a title <span class="text-danger-fg">*</span>
                  </label>
                  <input
                    id="yaml-test-title-input"
                    type="text"
                    aria-invalid={props.mode === "test" && testErrors()["__title"] ? "true" : undefined}
                    aria-describedby={
                      props.mode === "test" && testErrors()["__title"]
                        ? "test-err-title"
                        : undefined
                    }
                    value={
                      props.mode === "test"
                        ? testTitle()
                        : props.activeFile.yaml.title || ""
                    }
                    placeholder="Title"
                    onFocus={() => {
                      if (props.mode === "edit") props.onSelectBlock(null);
                    }}
                    onInput={(e) => {
                      if (props.mode === "test") {
                        setTestTitle(e.currentTarget.value);
                      } else {
                        props.onUpdateYaml((p) => ({ ...p, title: e.currentTarget.value }));
                      }
                    }}
                    class={`w-full h-8 px-3 text-[14px] rounded-md border border-border-default bg-canvas-subtle dark:bg-canvas-default text-fg-default cursor-text focus:outline-none focus:border-accent-emphasis focus:ring-2 focus:ring-accent-emphasis/20 ${
                      props.mode === "test"
                        ? "focus:bg-canvas-default dark:focus:bg-canvas-default"
                        : ""
                    }`}
                  />
                  <Show when={props.mode === "test" && testErrors()["__title"]}>
                    <p id="test-err-title" role="alert" class="text-xs text-danger-fg flex items-center gap-1">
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
                        ? "border-accent-emphasis bg-accent-subtle/30"
                        : "border-neutral-muted dark:border-border-default"
                    }`}
                  >
                    <p class="text-sm font-medium text-fg-default">
                      No fields in this template yet
                    </p>
                    <div class="flex flex-wrap justify-center gap-1.5">
                      <For each={BLOCK_CATALOG}>
                        {(item, catIdx) => (
                          <Button
                            id={catIdx() === 0 ? "canvas-add-field-btn" : undefined}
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
                      const isDragging = () => reorder.dragFrom() === index;
                      const showDropBefore = () =>
                        reorder.isDropIndicatorAt(index) ||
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
                          <Show when={isEdit() && reorder.dragFrom() === null}>
                            <InlineInsertDivider
                              slot={index}
                              total={props.activeFile.yaml.body.length}
                            />
                          </Show>

                          {/* Single 2px Blue Insertion Bar during pointer drag */}
                          <Show when={showDropBefore()}>
                            <div class="h-0.5 w-full rounded-full bg-accent-emphasis dark:bg-accent-default my-1" />
                          </Show>

                          <div
                            ref={(el) => reorder.setItemRef(index, el)}
                            id={`block-card-${block().uid}`}
                            data-block-index={index}
                            role={isEdit() ? "group" : undefined}
                            aria-current={isEdit() && isSelected() ? "true" : undefined}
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
                              if (e.target === e.currentTarget && e.key === "Enter") {
                                e.preventDefault();
                                props.onSelectBlock(block().uid);
                              } else if (e.target === e.currentTarget && e.key === " ") {
                                e.preventDefault();
                              } else if (e.altKey && e.key === "ArrowUp") {
                                e.preventDefault();
                                if (index > 0) props.onMoveBlock(index, index - 1);
                              } else if (e.altKey && e.key === "ArrowDown") {
                                e.preventDefault();
                                if (index < props.activeFile.yaml.body.length - 1)
                                  props.onMoveBlock(index, index + 1);
                              } else if (
                                e.target === e.currentTarget &&
                                e.key === "F2" &&
                                block().type !== "markdown"
                              ) {
                                e.preventDefault();
                                setInlineEdit({
                                  uid: block().uid,
                                  field: "label",
                                  draft: block().label,
                                });
                              } else if (
                                e.target === e.currentTarget &&
                                (e.key === "Delete" || e.key === "Backspace")
                              ) {
                                e.preventDefault();
                                props.onDeleteBlock(index);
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
                            onKeyUp={(e) => {
                              if (!isEdit()) return;
                              if (e.target === e.currentTarget && e.key === " ") {
                                props.onSelectBlock(block().uid);
                              }
                            }}
                            class={`animate-card-in group relative rounded-lg p-3 -mx-3 transition-all duration-150 outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis ${
                              isPulsing() ? "animate-focus-pulse " : ""
                            }${isDragging() || reorder.keyboardGrabbedIndex() === index ? "opacity-60 ring-2 ring-accent-emphasis scale-[0.99] " : ""}${
                              isSelected()
                                ? "ring-2 ring-accent-emphasis bg-accent-subtle/20"
                                : isEdit()
                                  ? "hover:ring-1 hover:ring-border-default dark:hover:ring-border-default cursor-pointer"
                                  : ""
                            }`}
                          >
                            {/* Floating Top-Right Pill (always visible when selected or keyboard-focused) */}
                            <Show when={isEdit()}>
                              <div
                                role="toolbar"
                                aria-label={`Actions for ${block().label || block().type}`}
                                onClick={(e) => e.stopPropagation()}
                                onPointerDown={(e) => {
                                  e.stopPropagation();
                                }}
                                onMouseDown={(e) => {
                                  e.stopPropagation();
                                }}
                                class={`absolute -top-3.5 md:-top-3 right-2 z-20 flex items-center gap-0.5 px-1 py-0.5 rounded-lg border border-border-default bg-canvas-overlay/95 backdrop-blur-sm shadow-md transition-opacity duration-150 ${
                                  isSelected() || reorder.keyboardGrabbedIndex() === index
                                    ? "opacity-100"
                                    : "opacity-0 group-hover:opacity-100 group-has-[:focus-visible]:opacity-100"
                                }`}
                              >
                                <button
                                  ref={(el) => reorder.setHandleRef(index, el)}
                                  type="button"
                                  title="Drag or press Space + Arrow keys to reorder"
                                  aria-label={`Reorder: ${block().label || block().type}`}
                                  aria-pressed={reorder.keyboardGrabbedIndex() === index}
                                  aria-describedby="canvas-reorder-instructions"
                                  onPointerDown={(e) => reorder.startDrag(e, index)}
                                  onKeyDown={(e) => reorder.handleKeyDown(e, index)}
                                  onBlur={() => reorder.handleBlur(index)}
                                  class={`h-8 w-8 md:h-6 md:w-6 inline-flex items-center justify-center rounded cursor-grab active:cursor-grabbing touch-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis ${
                                    reorder.keyboardGrabbedIndex() === index
                                      ? "bg-accent-emphasis text-fg-on-emphasis"
                                      : "text-fg-muted hover:text-fg-default hover:bg-canvas-subtle dark:text-fg-muted dark:hover:text-fg-default dark:hover:bg-canvas-subtle"
                                  }`}
                                >
                                  <GripVerticalIcon size={13} />
                                </button>
                                <button
                                  type="button"
                                  disabled={index === 0}
                                  title="Move up (Alt+Up)"
                                  aria-label="Move field up"
                                  onPointerDown={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                  }}
                                  onMouseDown={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                  }}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    props.onMoveBlock(index, index - 1);
                                  }}
                                  class="h-8 w-8 md:h-6 md:w-6 inline-flex items-center justify-center rounded text-fg-muted hover:text-fg-default hover:bg-canvas-subtle disabled:opacity-30 disabled:cursor-not-allowed disabled:pointer-events-none dark:text-fg-muted dark:hover:bg-canvas-subtle transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis"
                                >
                                  <ArrowUpIcon size={12} />
                                </button>
                                <button
                                  type="button"
                                  disabled={index === props.activeFile.yaml.body.length - 1}
                                  title="Move down (Alt+Down)"
                                  aria-label="Move field down"
                                  onPointerDown={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                  }}
                                  onMouseDown={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                  }}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    props.onMoveBlock(index, index + 1);
                                  }}
                                  class="h-8 w-8 md:h-6 md:w-6 inline-flex items-center justify-center rounded text-fg-muted hover:text-fg-default hover:bg-canvas-subtle disabled:opacity-30 disabled:cursor-not-allowed disabled:pointer-events-none dark:text-fg-muted dark:hover:bg-canvas-subtle transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis"
                                >
                                  <ArrowDownIcon size={12} />
                                </button>
                                <button
                                  type="button"
                                  title="Duplicate (Cmd+D)"
                                  aria-label="Duplicate field"
                                  onPointerDown={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                  }}
                                  onMouseDown={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                  }}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    props.onDuplicateBlock(index);
                                  }}
                                  class="h-8 w-8 md:h-6 md:w-6 inline-flex items-center justify-center rounded text-fg-muted hover:text-fg-default hover:bg-canvas-subtle dark:text-fg-muted dark:hover:bg-canvas-subtle transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis"
                                >
                                  <CopyPlusIcon size={12} />
                                </button>
                                <div class="w-px h-3.5 bg-border-default mx-0.5" aria-hidden="true" />
                                <button
                                  type="button"
                                  title="Delete field"
                                  aria-label="Delete field"
                                  onPointerDown={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                  }}
                                  onMouseDown={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                  }}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    e.currentTarget.blur();
                                    props.onDeleteBlock(index);
                                  }}
                                  class="h-8 w-8 md:h-6 md:w-6 inline-flex items-center justify-center rounded text-danger-fg hover:bg-danger-subtle transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis"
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
                                  <p class="text-xs italic text-fg-muted">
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
                                      class="text-[13.5px] font-semibold text-fg-default flex items-center gap-1"
                                    >
                                      <span>{block().label || `Untitled ${block().type}`}</span>
                                      <Show when={block().required && block().type !== "checkboxes"}>
                                        <span class="text-danger-fg">*</span>
                                      </Show>
                                    </div>
                                  }
                                >
                                  {renderInlineEditInput(
                                    "w-full text-[13.5px] font-semibold bg-transparent border-b border-accent-emphasis text-fg-default outline-none pb-0.5"
                                  )}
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
                                            ? "text-fg-muted"
                                            : "text-fg-muted italic"
                                        }`}
                                      >
                                        {block().description || "Double-click to add description..."}
                                      </p>
                                    }
                                  >
                                    {renderInlineEditInput(
                                      "w-full text-[12px] bg-transparent border-b border-accent-emphasis text-fg-muted outline-none pb-0.5"
                                    )}
                                  </Show>
                                </Show>

                                {/* INPUT CONTROL */}
                                <Show when={block().type === "input"}>
                                  <input
                                    id={`test-field-${block().uid}`}
                                    type="text"
                                    aria-label={block().label || "Text input field"}
                                    aria-invalid={
                                      props.mode === "test" && testErrors()[block().uid]
                                        ? "true"
                                        : undefined
                                    }
                                    aria-describedby={
                                      props.mode === "test" && testErrors()[block().uid]
                                        ? `test-err-${block().uid}`
                                        : undefined
                                    }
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
                                    class={`w-full h-8 px-2.5 text-[13px] rounded-md border border-border-default bg-canvas-default text-fg-default ${
                                      isEdit()
                                        ? "pointer-events-none"
                                        : "cursor-text focus:outline-none focus:border-accent-emphasis focus:ring-2 focus:ring-accent-emphasis/20"
                                    }`}
                                  />
                                  <Show when={block().minLength && block().minLength! > 0}>
                                    <div class="text-[11px] text-fg-muted">
                                      Minimum {block().minLength} characters
                                    </div>
                                  </Show>
                                </Show>

                                {/* TEXTAREA CONTROL (mirrors GitHub `render` disabling toolbar & footer) */}
                                <Show when={block().type === "textarea"}>
                                  <div class="rounded-md border border-border-default overflow-hidden bg-canvas-default">
                                    <Show when={!block().render}>
                                      <div class="px-2 pt-1.5 bg-canvas-subtle border-b border-border-default flex items-center justify-between">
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
                                                ? "bg-canvas-default font-medium text-fg-default"
                                                : "text-fg-muted"
                                            }`}
                                          >
                                            Write
                                            <Show when={!textareaPreview()}>
                                              <span class="absolute inset-x-0 bottom-0 h-0.5 bg-danger-muted" />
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
                                                ? "bg-canvas-default font-medium text-fg-default"
                                                : "text-fg-muted"
                                            }`}
                                          >
                                            Preview
                                            <Show when={textareaPreview()}>
                                              <span class="absolute inset-x-0 bottom-0 h-0.5 bg-danger-muted" />
                                            </Show>
                                          </button>
                                        </div>
                                        <span class="text-[10.5px] text-fg-muted pr-1">
                                          Markdown supported
                                        </span>
                                      </div>
                                    </Show>

                                    <Show when={Boolean(block().render)}>
                                      <div class="px-2.5 py-1 bg-canvas-subtle border-b border-border-default flex items-center justify-between text-[11px]">
                                        <span class="font-mono text-fg-muted">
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
                                          class="text-accent-fg hover:underline disabled:opacity-50 cursor-pointer"
                                        >
                                          {textareaPreview() ? "Edit raw" : "Preview fenced block"}
                                        </button>
                                      </div>
                                    </Show>

                                    <Show
                                      when={!isEdit() && textareaPreview()}
                                      fallback={
                                        <textarea
                                          id={`test-field-${block().uid}`}
                                          rows={4}
                                          aria-label={block().label || "Textarea field"}
                                          aria-invalid={
                                            props.mode === "test" && testErrors()[block().uid]
                                              ? "true"
                                              : undefined
                                          }
                                          aria-describedby={
                                            props.mode === "test" && testErrors()[block().uid]
                                              ? `test-err-${block().uid}`
                                              : undefined
                                          }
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
                                          class={`w-full px-2.5 py-2 text-[13px] bg-transparent text-fg-default focus:outline-none ${
                                            isEdit() ? "pointer-events-none " : "cursor-text "
                                          }${block().render ? "font-mono text-xs" : ""}`}
                                        />
                                      }
                                    >
                                      <div class="p-3 min-h-[96px]">
                                        <Show
                                          when={block().render}
                                          fallback={<MarkdownPreview content={testTextVal()} />}
                                        >
                                          <pre class="p-2.5 rounded-md bg-canvas-subtle border border-border-default font-mono text-xs overflow-x-auto">
                                            <div class="text-[10px] text-fg-muted mb-1">
                                              ```{block().render}
                                            </div>
                                            <code>{testTextVal() || "(empty)"}</code>
                                          </pre>
                                        </Show>
                                      </div>
                                    </Show>

                                    <Show when={!block().render}>
                                      <div class="px-2.5 py-1.5 border-t border-dashed border-border-default text-[11px] text-fg-muted flex items-center gap-1.5">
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
                                        id={`test-field-${block().uid}`}
                                        aria-label={block().label || "Dropdown field"}
                                        aria-invalid={
                                          props.mode === "test" && testErrors()[block().uid]
                                            ? "true"
                                            : undefined
                                        }
                                        aria-describedby={
                                          props.mode === "test" && testErrors()[block().uid]
                                            ? `test-err-${block().uid}`
                                            : undefined
                                        }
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
                                        class={`h-8 px-2.5 text-[13px] rounded-md border border-border-default bg-canvas-subtle text-fg-default min-w-[200px] ${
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
                                                  ? "bg-accent-emphasis text-fg-on-emphasis border-accent-emphasis"
                                                  : "bg-canvas-subtle text-fg-default border-border-default"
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
                                          class={`flex items-start gap-2 text-[13px] text-fg-default ${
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
                                            class="mt-1 rounded border-border-default accent-success-emphasis cursor-pointer"
                                          />
                                          <span class="flex items-center flex-wrap gap-1">
                                            <MarkdownPreview content={opt.label} class="inline" />
                                            <Show when={opt.required}>
                                              <span class="text-danger-fg">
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
                                    class={`block rounded-md border border-dashed border-neutral-muted dark:border-border-default bg-canvas-subtle/70 dark:bg-canvas-subtle/60 p-4 text-center transition-colors ${
                                      isEdit()
                                        ? "pointer-events-none"
                                        : "cursor-pointer hover:border-accent-emphasis"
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
                                    <div class="flex flex-col items-center gap-1 text-xs text-fg-muted">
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
                                        <span class="font-mono text-fg-default inline-flex items-center gap-2">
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
                                              class="min-h-6 min-w-6 inline-flex items-center justify-center rounded hover:bg-canvas-inset dark:hover:bg-border-default text-fg-muted cursor-pointer"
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
                                    id={`test-err-${block().uid}`}
                                    role="alert"
                                    class="text-xs text-danger-fg flex items-center gap-1 pt-0.5"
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
                      reorder.isDropIndicatorAt(props.activeFile.yaml.body.length) ||
                      (props.isPaletteDragging &&
                        props.paletteDropSlot === props.activeFile.yaml.body.length)
                    }
                  >
                    <div class="h-0.5 w-full rounded-full bg-accent-emphasis dark:bg-accent-default my-1" />
                  </Show>
                </div>

                {/* Persistent Bottom "+ Add field" button (Edit mode) */}
                <Show when={props.mode === "edit" && props.activeFile.yaml.body.length > 0}>
                  <div
                    onClick={(e) => e.stopPropagation()}
                    class={`relative pt-2 flex justify-center ${
                      insertMenuSlot() === props.activeFile.yaml.body.length
                        ? "z-40"
                        : ""
                    }`}
                  >
                    <Button
                      id="canvas-add-field-btn"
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
                  <div class="pt-4 border-t border-border-subtle space-y-3">
                    <Show when={Object.keys(testErrors()).length > 0}>
                      <div
                        role="alert"
                        class="px-3 py-2 rounded-md border border-danger-muted bg-danger-subtle text-xs text-danger-fg flex flex-wrap items-center justify-between gap-2"
                      >
                        <span class="font-medium">
                          {Object.keys(testErrors()).length} validation{" "}
                          {Object.keys(testErrors()).length === 1 ? "error" : "errors"} prevented
                          submission.
                        </span>
                        <button
                          type="button"
                          onClick={jumpToFirstTestError}
                          class="font-semibold underline hover:no-underline cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-emphasis"
                        >
                          Jump to first error →
                        </button>
                      </div>
                    </Show>
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <span class="text-xs text-fg-muted">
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
                        class="animate-fade-slide rounded-lg border border-success-emphasis/40 bg-canvas-default overflow-hidden"
                      >
                        <div class="px-3.5 py-2 bg-success-subtle/60 dark:bg-success-emphasis/20 border-b border-success-emphasis/30 flex flex-wrap items-center justify-between gap-2">
                          <span class="text-xs font-semibold text-success-fg flex items-center gap-1.5">
                            <CircleCheckIcon size={14} />
                            <span>Simulated GitHub Issue Created</span>
                          </span>
                          <div class="flex items-center gap-1.5">
                            <Button
                              variety="secondary"
                              size="sm"
                              onClick={() => copyRendered(testSubmittedBody() || "")}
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
                          <div class="pb-2 border-b border-border-subtle">
                            <h3 class="text-base font-semibold text-fg-default">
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
