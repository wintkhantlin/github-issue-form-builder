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
        return "bg-[#eaeef2] dark:bg-[#21262d] border-[#d1d9e0] dark:border-[#30363d]";
      case "input":
        return "bg-[#ddf4ff]/70 dark:bg-[#388bfd]/10 border-[#54aeff]/40 dark:border-[#388bfd]/30";
      case "textarea":
        return "bg-[#dafbe1]/60 dark:bg-[#2ea043]/10 border-[#4ac26b]/40 dark:border-[#2ea043]/30";
      case "dropdown":
        return "bg-[#fff8c5]/70 dark:bg-[#d29922]/10 border-[#d4a72c]/40 dark:border-[#d29922]/30";
      case "checkboxes":
        return "bg-[#fbefff]/70 dark:bg-[#a371f7]/10 border-[#c297ff]/40 dark:border-[#a371f7]/30";
      case "upload":
        return "bg-[#ddf4ff]/50 dark:bg-[#388bfd]/10 border-[#54aeff]/40 dark:border-[#388bfd]/30";
      default:
        return "bg-[#f6f8fa] dark:bg-[#161b22] border-[#d1d9e0] dark:border-[#30363d]";
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="gallery-modal-title"
      {...({ closedby: "any" } as Record<string, string>)}
      class="gitg-dialog gitg-dialog-flex w-full max-w-4xl max-h-[88vh] rounded-xl border border-[#d1d9e0] dark:border-[#30363d] bg-[#ffffff] dark:bg-[#0d1117] shadow-2xl overflow-hidden"
    >
      {/* Header */}
      <div class="px-5 py-3.5 border-b border-[#d1d9e0] dark:border-[#30363d] bg-[#f6f8fa] dark:bg-[#161b22] flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1
            id="gallery-modal-title"
            class="text-base font-semibold text-[#1f2328] dark:text-[#f0f6fc]"
          >
            Start from a Template
          </h1>
            <p class="text-xs text-[#59636e] dark:text-[#8b949e]">
              Pick a GitHub-validated preset or import an existing{" "}
              <code class="font-mono text-[11px]">.yml</code> /{" "}
              <code class="font-mono text-[11px]">.md</code> file.
            </p>
          </div>
          <div class="flex items-center gap-2">
            <div
              role="group"
              aria-label="Open destination"
              class="inline-flex items-center p-0.5 rounded-md bg-[#eaeef2] dark:bg-[#0d1117] border border-[#d1d9e0] dark:border-[#30363d] text-[11px]"
            >
              <button
                type="button"
                aria-pressed={openMode() === "new-tab"}
                onClick={() => setOpenMode("new-tab")}
                class={`px-2 py-0.5 rounded cursor-pointer font-medium ${
                  openMode() === "new-tab"
                    ? "bg-white dark:bg-[#21262d] text-[#1f2328] dark:text-[#f0f6fc]"
                    : "text-[#59636e] dark:text-[#8b949e]"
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
                    ? "bg-white dark:bg-[#21262d] text-[#1f2328] dark:text-[#f0f6fc]"
                    : "text-[#59636e] dark:text-[#8b949e]"
                }`}
              >
                Replace active
              </button>
            </div>
            <Button variety="icon" aria-label="Close gallery" onClick={props.onClose}>
              <XIcon size={16} />
            </Button>
          </div>
        </div>

        {/* Fast Import Bar */}
        <div class="px-5 py-3 border-b border-[#d1d9e0] dark:border-[#30363d] bg-[#ffffff] dark:bg-[#0d1117] space-y-2">
          <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div class="relative flex-1">
              <LinkIcon
                size={13}
                class="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#59636e] dark:text-[#8b949e]"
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
                  class="w-full p-2.5 pl-8 rounded-md border border-[#d1d9e0] dark:border-[#30363d] bg-[#ffffff] dark:bg-[#0d1117] font-mono text-xs text-[#1f2328] dark:text-[#f0f6fc] outline-none focus:border-[#0969da]"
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
            <p role="alert" class="text-xs text-[#cf222e] dark:text-[#ff7b72]">
              {importError()}
            </p>
          </Show>
        </div>

        {/* Category Filter Pills + 3-Col Wireframe Grid */}
        <div class="flex-1 overflow-y-auto p-5 space-y-4">
          <div class="flex flex-wrap items-center gap-1.5">
            <For each={CATEGORIES}>
              {(cat) => (
                <button
                  type="button"
                  aria-pressed={category() === cat.id}
                  onClick={() => setCategory(cat.id)}
                  class={`px-3 py-1 rounded-full text-xs font-medium border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0969da] ${
                    category() === cat.id
                      ? "bg-[#1f2328] text-white border-[#1f2328] dark:bg-[#f0f6fc] dark:text-[#0d1117] dark:border-[#f0f6fc]"
                      : "bg-[#f6f8fa] text-[#59636e] border-[#d1d9e0] hover:text-[#1f2328] dark:bg-[#161b22] dark:text-[#8b949e] dark:border-[#30363d] dark:hover:text-[#f0f6fc]"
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
                  class="group text-left rounded-lg border border-[#d1d9e0] dark:border-[#30363d] bg-[#ffffff] dark:bg-[#161b22] hover:border-[#0969da] dark:hover:border-[#58a6ff] transition-all p-3.5 flex flex-col justify-between gap-3 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0969da]"
                >
                  <div class="space-y-2.5 w-full">
                    <div class="flex items-center justify-between gap-2">
                      <span class="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#59636e] dark:text-[#8b949e]">
                        {preset.kind === "config" ? (
                          <SettingsIcon size={12} />
                        ) : preset.kind === "markdown" ? (
                          <FileTextIcon size={12} class="text-[#8250df] dark:text-[#d2a8ff]" />
                        ) : (
                          <FileCodeIcon size={12} class="text-[#0969da] dark:text-[#58a6ff]" />
                        )}
                        <span>{preset.filename}</span>
                      </span>
                      <span class="text-[11px] font-medium text-[#0969da] dark:text-[#58a6ff] opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity inline-flex items-center gap-0.5">
                        <PlusIcon size={11} />
                        Use
                      </span>
                    </div>

                    <div>
                      <h3 class="text-sm font-semibold text-[#1f2328] dark:text-[#f0f6fc]">
                        {preset.title}
                      </h3>
                      <p class="text-xs text-[#59636e] dark:text-[#8b949e] mt-0.5 line-clamp-2">
                        {preset.subtitle}
                      </p>
                    </div>

                    {/* Structural Wireframe Preview */}
                    <div class="p-2 rounded-md bg-[#f6f8fa] dark:bg-[#0d1117] border border-[#eaeef2] dark:border-[#21262d] space-y-1">
                      <For each={preset.wireframe.slice(0, 4)}>
                        {(wf) => (
                          <div
                            class={`px-2 py-1 rounded border text-[10.5px] font-medium text-[#1f2328] dark:text-[#e6edf3] truncate ${wireframeColor(wf.type)}`}
                          >
                            {wf.label}
                          </div>
                        )}
                      </For>
                      <Show when={preset.wireframe.length > 4}>
                        <div class="text-[10px] font-mono text-[#59636e] dark:text-[#8b949e] pl-1">
                          +{preset.wireframe.length - 4} more block(s)
                        </div>
                      </Show>
                    </div>
                  </div>

                  <div class="text-[11px] font-mono text-[#59636e] dark:text-[#8b949e] pt-1 border-t border-[#eaeef2] dark:border-[#21262d] w-full truncate">
                    {preset.stats}
                  </div>
                </button>
              )}
            </For>
          </div>
        </div>
    </dialog>
  );
}
