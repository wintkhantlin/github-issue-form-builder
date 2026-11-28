import { createMemo, createSignal, For, Show } from "solid-js";
import XIcon from "lucide-solid/icons/x";
import LinkIcon from "lucide-solid/icons/link";
import PlusIcon from "lucide-solid/icons/plus";
import FileCodeIcon from "lucide-solid/icons/file-code";
import FileTextIcon from "lucide-solid/icons/file-text";
import SettingsIcon from "lucide-solid/icons/settings";
import Button from "./ui/Button";
import Input from "./ui/Input";
import { PRESET_TEMPLATES, createWorkspaceFileFromPreset } from "../data/presets";
import {
  nextUid,
  parseConfigYaml,
  parseMarkdownTemplate,
  parseYamlToTemplateData,
  resolveGitHubRawUrl,
} from "../utils/yamlEngine";
import { useModalDialog } from "../utils/focusTrap";
import { createImeGuard } from "../utils/ime";
import type { PresetCategory, PresetTemplate, WorkspaceFile } from "../types/template";

interface TemplateGalleryModalProps {
  open: boolean;
  onClose: () => void;
  onLoadPreset: (file: WorkspaceFile, mode: "new-tab" | "replace-active") => void;
}

const CATEGORIES: Array<{ id: PresetCategory; label: string }> = [
  { id: "all", label: "All" },
  { id: "bug", label: "Bug & Triage" },
  { id: "feature", label: "Feature & RFC" },
  { id: "community", label: "Community & Security" },
  { id: "markdown", label: "Markdown" },
];

export default function TemplateGalleryModal(props: TemplateGalleryModalProps) {
  return (
    <Show when={props.open}>
      <TemplateGalleryDialog {...props} />
    </Show>
  );
}

function TemplateGalleryDialog(props: TemplateGalleryModalProps) {
  let dialogRef: HTMLDialogElement | undefined;
  useModalDialog(() => dialogRef, props.onClose);
  const ime = createImeGuard();

  const [category, setCategory] = createSignal<PresetCategory>("all");
  const [importInput, setImportInput] = createSignal("");
  const [importExpanded, setImportExpanded] = createSignal(false);
  const [importError, setImportError] = createSignal<string | null>(null);
  const [importing, setImporting] = createSignal(false);
  const [openMode, setOpenMode] = createSignal<"new-tab" | "replace-active">("new-tab");

  const filtered = createMemo(() => {
    const cat = category();
    if (cat === "all") return PRESET_TEMPLATES;
    return PRESET_TEMPLATES.filter((p) => p.category === cat);
  });

  const handleImportSubmit = async () => {
    const raw = importInput().trim();
    if (!raw) {
      setImportError("Paste YAML, Markdown frontmatter, or a GitHub file URL.");
      return;
    }
    setImportError(null);
    let content = raw;
    let inferredName = "imported_template.yml";

    const maybeUrl = resolveGitHubRawUrl(raw);
    if (maybeUrl) {
      setImporting(true);
      try {
        const res = await fetch(maybeUrl);
        if (!res.ok) throw new Error(`HTTP ${res.status} fetching template`);
        content = await res.text();
        const seg = maybeUrl.split("/").pop();
        if (seg) inferredName = seg;
      } catch (err) {
        setImporting(false);
        setImportError(
          err instanceof Error
            ? `Could not fetch URL (${err.message}). Paste the raw file contents directly instead.`
            : "Failed to fetch URL."
        );
        return;
      }
      setImporting(false);
    }

    if (content.trimStart().startsWith("---")) {
      const parsed = parseMarkdownTemplate(content);
      if (!parsed.ok) {
        setImportError(parsed.error);
        return;
      }
      const file: WorkspaceFile = {
        id: nextUid("file"),
        filename: inferredName.endsWith(".md") ? inferredName : "imported_issue.md",
        kind: "markdown",
        yaml: createWorkspaceFileFromPreset(PRESET_TEMPLATES[0]).yaml,
        markdown: parsed.data,
        config: createWorkspaceFileFromPreset(PRESET_TEMPLATES[3]).config,
      };
      props.onLoadPreset(file, openMode());
      setImportInput("");
      props.onClose();
      return;
    }

    if (
      content.includes("blank_issues_enabled") ||
      content.includes("contact_links") ||
      inferredName === "config.yml"
    ) {
      const parsed = parseConfigYaml(content);
      if (!parsed.ok) {
        setImportError(parsed.error);
        return;
      }
      const file: WorkspaceFile = {
        id: nextUid("file"),
        filename: "config.yml",
        kind: "config",
        yaml: createWorkspaceFileFromPreset(PRESET_TEMPLATES[0]).yaml,
        markdown: createWorkspaceFileFromPreset(PRESET_TEMPLATES[5]).markdown,
        config: parsed.data,
      };
      props.onLoadPreset(file, openMode());
      setImportInput("");
      props.onClose();
      return;
    }

    const parsedYaml = parseYamlToTemplateData(content);
    if (!parsedYaml.ok) {
      setImportError(parsedYaml.error);
      return;
    }

    const file: WorkspaceFile = {
      id: nextUid("file"),
      filename:
        inferredName.endsWith(".yml") || inferredName.endsWith(".yaml")
          ? inferredName
          : "imported_form.yml",
      kind: "yaml",
      yaml: parsedYaml.data,
      markdown: createWorkspaceFileFromPreset(PRESET_TEMPLATES[5]).markdown,
      config: createWorkspaceFileFromPreset(PRESET_TEMPLATES[3]).config,
    };
    props.onLoadPreset(file, openMode());
    setImportInput("");
    props.onClose();
  };

  const selectPreset = (preset: PresetTemplate) => {
    props.onLoadPreset(createWorkspaceFileFromPreset(preset), openMode());
    props.onClose();
  };

  const wireframeColor = (t: PresetTemplate["wireframe"][number]["type"]) => {
    switch (t) {
      case "markdown":
        return "bg-canvas-inset border-border-default";
      case "input":
        return "bg-accent-subtle/70 dark:bg-accent-default/10 border-accent-muted/40 dark:border-accent-muted/30";
      case "textarea":
        return "bg-success-subtle/60 dark:bg-success-emphasis/10 border-success-muted/40 dark:border-success-emphasis/30";
      case "dropdown":
        return "bg-attention-subtle/70 dark:bg-attention-default/10 border-attention-muted/40 dark:border-attention-muted/30";
      case "checkboxes":
        return "bg-done-subtle/70 dark:bg-done-default/10 border-done-muted/40 dark:border-done-muted/30";
      case "upload":
        return "bg-accent-subtle/50 dark:bg-accent-default/10 border-accent-muted/40 dark:border-accent-muted/30";
      default:
        return "bg-canvas-subtle border-border-default";
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="gallery-modal-title"
      {...({ closedby: "any" } as Record<string, string>)}
      class="gitg-dialog gitg-dialog-flex w-[min(768px,calc(100vw-2rem))] max-h-[80vh] rounded-xl border border-border-default bg-white dark:bg-[#0d1117] shadow-2xl overflow-hidden"
    >
      {/* Header */}
      <div class="px-4 py-3 border-b border-border-default bg-canvas-subtle flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1
            id="gallery-modal-title"
            class="text-sm font-semibold text-fg-default"
          >
            Start from a Template
          </h1>
            <p class="text-[11px] text-fg-muted">
              Pick a GitHub-validated preset or import an existing{" "}
              <code class="font-mono text-[10.5px]">.yml</code> /{" "}
              <code class="font-mono text-[10.5px]">.md</code> file.
            </p>
          </div>
          <div class="flex items-center gap-2">
            <div
              role="group"
              aria-label="Open destination"
              class="inline-flex items-center p-0.5 rounded-md bg-canvas-inset border border-border-default text-[11px]"
            >
              <button
                type="button"
                aria-pressed={openMode() === "new-tab"}
                onClick={() => setOpenMode("new-tab")}
                class={`px-2 py-0.5 rounded cursor-pointer font-medium ${
                  openMode() === "new-tab"
                    ? "bg-white dark:bg-canvas-subtle text-fg-default"
                    : "text-fg-muted"
                }`}
              >
                New tab
              </button>
              <button
                type="button"
                aria-pressed={openMode() === "replace-active"}
                onClick={() => setOpenMode("replace-active")}
                class={`px-2 py-0.5 rounded cursor-pointer font-medium ${
                  openMode() === "replace-active"
                    ? "bg-white dark:bg-canvas-subtle text-fg-default"
                    : "text-fg-muted"
                }`}
              >
                Replace active
              </button>
            </div>
            <Button variety="icon" size="sm" aria-label="Close gallery" onClick={props.onClose}>
              <XIcon size={14} />
            </Button>
          </div>
        </div>

        {/* Fast Import Bar */}
        <div class="px-4 py-2.5 border-b border-border-default bg-canvas-default space-y-2">
          <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div class="relative flex-1">
              <LinkIcon
                size={13}
                class="absolute left-2.5 top-1/2 -translate-y-1/2 text-fg-muted"
              />
              <Show
                when={importExpanded()}
                fallback={
                  <Input
                    aria-label="Paste raw YAML, Markdown, or a GitHub file URL"
                    class="pl-8 font-mono text-xs"
                    placeholder="Already have a template? Paste raw YAML, Markdown, or a GitHub file URL..."
                    value={importInput()}
                    onCompositionEnd={ime.onCompositionEnd}
                    onInput={(e) => {
                      const val = e.currentTarget.value;
                      if (val.includes("\n")) setImportExpanded(true);
                      setImportInput(val);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        if (e.isComposing || ime.isConfirming(e)) return;
                        e.preventDefault();
                        handleImportSubmit();
                      }
                    }}
                  />
                }
              >
                <textarea
                  rows={5}
                  aria-label="Paste raw YAML, Markdown frontmatter, or config.yml"
                  value={importInput()}
                  placeholder="Paste raw .yml, .md frontmatter, or config.yml..."
                  onInput={(e) => setImportInput(e.currentTarget.value)}
                  class="w-full p-2.5 pl-8 rounded-md border border-border-default bg-canvas-default font-mono text-xs text-fg-default outline-none focus:border-accent-emphasis"
                />
              </Show>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <Button
                variety="ghost"
                size="sm"
                onClick={() => setImportExpanded(!importExpanded())}
              >
                {importExpanded() ? "Single line" : "Paste multi-line"}
              </Button>
              <Button
                variety="primary"
                size="sm"
                disabled={importing()}
                onClick={handleImportSubmit}
              >
                {importing() ? "Importing..." : "Import"}
              </Button>
            </div>
          </div>
          <Show when={importError()}>
            <p role="alert" class="text-xs text-danger-fg">
              {importError()}
            </p>
          </Show>
        </div>

        {/* Category Filter Pills + 3-Col Wireframe Grid */}
        <div class="flex-1 overflow-y-auto p-5 space-y-4 bg-white dark:bg-[#0d1117]">
          <div class="flex flex-wrap items-center gap-1.5">
            <For each={CATEGORIES}>
              {(cat) => (
                <button
                  type="button"
                  aria-pressed={category() === cat.id}
                  onClick={() => setCategory(cat.id)}
                  class={`px-3 py-1 rounded-full text-xs font-medium border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis ${
                    category() === cat.id
                      ? "bg-fg-default text-canvas-default border-fg-default"
                      : "bg-canvas-subtle text-fg-muted border-border-default hover:text-fg-default"
                  }`}
                >
                  {cat.label}
                </button>
              )}
            </For>
          </div>

          <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <For each={filtered()}>
              {(preset) => (
                <button
                  type="button"
                  onClick={() => selectPreset(preset)}
                  class="group text-left rounded-lg border border-border-default bg-canvas-overlay hover:border-accent-emphasis transition-all p-3.5 flex flex-col justify-between gap-3 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis"
                >
                  <div class="space-y-2.5 w-full">
                    <div class="flex items-center justify-between gap-2">
                      <span class="inline-flex items-center gap-1.5 text-[11px] font-mono text-fg-muted">
                        {preset.kind === "config" ? (
                          <SettingsIcon size={12} />
                        ) : preset.kind === "markdown" ? (
                          <FileTextIcon size={12} class="text-done-fg" />
                        ) : (
                          <FileCodeIcon size={12} class="text-accent-fg" />
                        )}
                        <span>{preset.filename}</span>
                      </span>
                      <span class="text-[11px] font-medium text-accent-fg opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity inline-flex items-center gap-0.5">
                        <PlusIcon size={11} />
                        Use
                      </span>
                    </div>

                    <div>
                      <h3 class="text-sm font-semibold text-fg-default">
                        {preset.title}
                      </h3>
                      <p class="text-xs text-fg-muted mt-0.5 line-clamp-2">
                        {preset.subtitle}
                      </p>
                    </div>

                    {/* Structural Wireframe Preview */}
                    <div class="p-2 rounded-md bg-canvas-subtle dark:bg-canvas-default border border-border-subtle space-y-1">
                      <For each={preset.wireframe.slice(0, 4)}>
                        {(wf) => (
                          <div
                            class={`px-2 py-1 rounded border text-[10.5px] font-medium text-fg-default truncate ${wireframeColor(wf.type)}`}
                          >
                            {wf.label}
                          </div>
                        )}
                      </For>
                      <Show when={preset.wireframe.length > 4}>
                        <div class="text-[10px] font-mono text-fg-muted pl-1">
                          +{preset.wireframe.length - 4} more block(s)
                        </div>
                      </Show>
                    </div>
                  </div>

                  <div class="text-[11px] font-mono text-fg-muted pt-2 border-t border-border-subtle w-full flex flex-wrap gap-1 leading-normal">
                    <For each={preset.stats.split(" · ")}>
                      {(badge) => (
                        <span class="inline-flex items-center px-1.5 py-0.5 rounded bg-canvas-subtle border border-border-subtle text-[10.5px]">
                          {badge}
                        </span>
                      )}
                    </For>
                  </div>
                </button>
              )}
            </For>
          </div>
        </div>
    </dialog>
  );
}
