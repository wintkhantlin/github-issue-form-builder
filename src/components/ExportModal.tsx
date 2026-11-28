import { createMemo, createSignal, For, Show } from "solid-js";
import XIcon from "lucide-solid/icons/x";
import CopyIcon from "lucide-solid/icons/copy";
import CheckIcon from "lucide-solid/icons/check";
import FolderArchiveIcon from "lucide-solid/icons/folder-archive";
import ExternalLinkIcon from "lucide-solid/icons/external-link";
import Share2Icon from "lucide-solid/icons/share-2";
import TriangleExclamationIcon from "lucide-solid/icons/triangle-exclamation-point";
import InfoIcon from "lucide-solid/icons/info";
import Button from "./ui/Button";
import Input from "./ui/Input";
import Select from "./ui/Select";
import { serializeWorkspaceFile } from "../utils/yamlEngine";
import { buildZipBlob } from "../utils/zipBuilder";
import { encodeDraftHash } from "../utils/shareHash";
import { useModalDialog } from "../utils/focusTrap";
import { createCopyFeedback } from "../utils/timers";
import { announce } from "../utils/announcer";
import type { ExportTarget, ValidationIssue, WorkspaceFile } from "../types/template";

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  files: WorkspaceFile[];
  activeFile: WorkspaceFile;
  issues: ValidationIssue[];
}

export default function ExportModal(props: ExportModalProps) {
  return (
    <Show when={props.open}>
      <ExportModalDialog {...props} />
    </Show>
  );
}

function ExportModalDialog(props: ExportModalProps) {
  let dialogRef: HTMLDialogElement | undefined;
  useModalDialog(() => dialogRef, props.onClose);

  const [modalTab, setModalTab] = createSignal<"ship" | "prefill">("ship");
  const [target, setTarget] = createSignal<ExportTarget>("issue");
  const [copiedCode, copyCode] = createCopyFeedback(1800);
  const [copiedShare, copyShare] = createCopyFeedback(2000);
  const [copiedPrefill, copyPrefill] = createCopyFeedback(1800);
  const [repoError, setRepoError] = createSignal<string | null>(null);
  const [repoSlug, setRepoSlug] = createSignal(
    localStorage.getItem("gitg:last-repo") || ""
  );
  const [branch, setBranch] = createSignal(
    localStorage.getItem("gitg:last-branch") || "main"
  );
  const [prefillValues, setPrefillValues] = createSignal<Record<string, string>>({});

  const code = createMemo(() => serializeWorkspaceFile(props.activeFile));

  const targetFolder = createMemo(() => {
    if (target() === "discussion") return ".github/DISCUSSION_TEMPLATE";
    if (target() === "vulnerability") return ".github";
    return ".github/ISSUE_TEMPLATE";
  });

  const targetFilename = createMemo(() => {
    if (target() === "vulnerability") return "VULNERABILITY_REPORT.yml";
    return props.activeFile.filename;
  });

  const targetPath = () => `${targetFolder()}/${targetFilename()}`;
  const errorCount = () => props.issues.filter((i) => i.severity === "error").length;

  const cleanRepo = () =>
    repoSlug().trim().replace(/^https?:\/\/github\.com\//, "").replace(/\/+$/, "");

  const isRepoValid = () => /^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(cleanRepo()) && cleanRepo().toLowerCase() !== "owner/repo";

  const githubDeepLink = createMemo(() => {
    const cleanBranch = branch().trim() || "main";
    const encodedPath = encodeURIComponent(targetPath());
    const encodedVal = encodeURIComponent(code());
    const slug = isRepoValid() ? cleanRepo() : "owner/repo";
    return `https://github.com/${slug}/new/${encodeURIComponent(cleanBranch)}?filename=${encodedPath}&value=${encodedVal}`;
  });

  const prefillFields = createMemo(() => {
    if (props.activeFile.kind !== "yaml") return [];
    return props.activeFile.yaml.body.filter((b) => b.type !== "markdown" && b.id.trim());
  });

  const prefillUrl = createMemo(() => {
    const params = new URLSearchParams();
    params.set("template", props.activeFile.filename);
    const vals = prefillValues();
    for (const blk of prefillFields()) {
      const v = vals[blk.id]?.trim();
      if (v) params.set(blk.id, v);
    }
    const slug = isRepoValid() ? cleanRepo() : "owner/repo";
    return `https://github.com/${slug}/issues/new?${params.toString()}`;
  });

  const handleCopyCode = () => {
    copyCode(code());
  };

  const handleDownloadZip = () => {
    const folder = target() === "discussion" ? ".github/DISCUSSION_TEMPLATE" : ".github/ISSUE_TEMPLATE";
    const entries =
      target() === "vulnerability"
        ? [{ path: ".github/VULNERABILITY_REPORT.yml", content: code() }]
        : props.files.map((f) => ({
            path: `${folder}/${f.filename}`,
            content: serializeWorkspaceFile(f),
          }));
    const blob = buildZipBlob(entries);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "github-templates.zip";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    announce("Download started");
  };

  const handleCopyShareLink = async () => {
    const hash = await encodeDraftHash({
      activeFileId: props.activeFile.id,
      files: props.files,
    });
    const shareUrl = `${window.location.origin}${window.location.pathname}${hash}`;
    window.history.replaceState(null, "", hash);
    await copyShare(shareUrl);
  };

  const handleCopyPrefill = () => {
    copyPrefill(prefillUrl());
  };

  const handleOpenDeepLink = (e: MouseEvent) => {
    if (!isRepoValid()) {
      e.preventDefault();
      setRepoError("Enter a real owner/repo slug (e.g., vercel/next.js) before opening GitHub.");
    } else {
      setRepoError(null);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="export-modal-title"
      {...({ closedby: "any" } as Record<string, string>)}
      class="gitg-dialog w-[min(576px,calc(100vw-2rem))] rounded-xl border border-border-default bg-white dark:bg-[#0d1117] shadow-2xl overflow-hidden"
    >
      <div class="px-4 py-3 border-b border-border-default bg-canvas-subtle flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1
            id="export-modal-title"
            class="text-sm font-semibold text-fg-default"
          >
            Export & Ship to GitHub
          </h1>
            <p class="text-[11px] text-fg-muted">
              Target path:{" "}
              <code class="font-mono text-[10.5px] bg-canvas-inset px-1.5 py-0.5 rounded">
                {targetPath()}
              </code>
            </p>
          </div>
          <div class="flex items-center gap-2">
            <div
              role="tablist"
              aria-label="Export options"
              onKeyDown={(e) => {
                if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                  e.preventDefault();
                  const next = modalTab() === "ship" ? "prefill" : "ship";
                  setModalTab(next);
                  document.getElementById(`export-tab-${next}`)?.focus();
                }
              }}
              class="inline-flex p-0.5 rounded-md bg-canvas-inset border border-border-default text-xs"
            >
              <button
                id="export-tab-ship"
                type="button"
                role="tab"
                aria-selected={modalTab() === "ship"}
                tabindex={modalTab() === "ship" ? 0 : -1}
                onClick={() => setModalTab("ship")}
                class={`px-2 py-0.5 rounded cursor-pointer font-medium text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis ${
                  modalTab() === "ship"
                    ? "bg-white dark:bg-canvas-subtle text-fg-default"
                    : "text-fg-muted"
                }`}
              >
                Files & Repo
              </button>
              <button
                id="export-tab-prefill"
                type="button"
                role="tab"
                aria-selected={modalTab() === "prefill"}
                tabindex={modalTab() === "prefill" ? 0 : -1}
                onClick={() => setModalTab("prefill")}
                class={`px-2 py-0.5 rounded cursor-pointer font-medium text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis ${
                  modalTab() === "prefill"
                    ? "bg-white dark:bg-canvas-subtle text-fg-default"
                    : "text-fg-muted"
                }`}
              >
                Build Prefill URL
              </button>
            </div>
            <Button variety="icon" size="sm" aria-label="Close export modal" onClick={props.onClose}>
              <XIcon size={14} />
            </Button>
          </div>
        </div>

        <div class="p-4 space-y-3.5 max-h-[72vh] overflow-y-auto bg-white dark:bg-[#0d1117]">
          <Show when={errorCount() > 0}>
            <div
              role="alert"
              class="p-3 rounded-lg border border-attention-muted/50 bg-attention-subtle/60 dark:bg-attention-default/15 dark:border-attention-muted/40 flex items-start gap-2.5 text-xs text-attention-fg"
            >
              <TriangleExclamationIcon size={15} class="shrink-0 mt-0.5" />
              <div>
                <strong>{errorCount()} schema blocker(s)</strong> detected in{" "}
                <code class="font-mono">{props.activeFile.filename}</code>. GitHub may silently
                ignore broken fields until resolved.
              </div>
            </div>
          </Show>

          {/* ==================== TAB 1: SHIP FILES (ordered 1 -> 2 -> 3 -> 4) ==================== */}
          <Show when={modalTab() === "ship"}>
            <div class="space-y-4 animate-fade-slide">
              <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-lg border border-border-default bg-canvas-subtle/50 dark:bg-canvas-subtle/50">
                <div>
                  <label
                    for="export-target-select"
                    class="text-xs font-semibold text-fg-default block"
                  >
                    GitHub Schema Target
                  </label>
                  <div class="text-[11px] text-fg-muted">
                    The same YAML form schema powers Issues, Discussions, and Vulnerability Reports.
                  </div>
                </div>
                <Select
                  id="export-target-select"
                  value={target()}
                  onChange={(e) => setTarget(e.currentTarget.value as ExportTarget)}
                  class="text-xs shrink-0"
                >
                  <option value="issue">Issue Forms (.github/ISSUE_TEMPLATE/)</option>
                  <option value="discussion">Discussion Forms (.github/DISCUSSION_TEMPLATE/)</option>
                  <option value="vulnerability">
                    Vulnerability Report (.github/VULNERABILITY_REPORT.yml)
                  </option>
                </Select>
              </div>

              {/* 1. Copy File */}
              <div class="rounded-lg border border-border-default overflow-hidden">
                <div class="px-3.5 py-2 bg-canvas-subtle border-b border-border-default flex items-center justify-between">
                  <span class="text-xs font-mono font-medium text-fg-default">
                    1. {targetFilename()}
                  </span>
                  <Button variety="primary" size="sm" onClick={handleCopyCode}>
                    {copiedCode() ? <CheckIcon size={13} /> : <CopyIcon size={13} />}
                    <span role="status" aria-live="polite">
                      {copiedCode() ? "Copied to clipboard" : "Copy File"}
                    </span>
                  </Button>
                </div>
                <pre class="p-3 max-h-36 overflow-auto text-[11.5px] font-mono leading-relaxed text-fg-default bg-canvas-default">
                  {code()}
                </pre>
              </div>

              {/* 2. Zip Bundle & 4. Shareable Link (Wait: order 2 & 3 & 4 sequentially!) */}
              <div class="grid sm:grid-cols-2 gap-3">
                <div class="p-3.5 rounded-lg border border-border-default bg-canvas-subtle/50 dark:bg-canvas-subtle/50 flex flex-col justify-between gap-3">
                  <div>
                    <div class="text-xs font-semibold text-fg-default">
                      2. Download .github Zip Bundle
                    </div>
                    <p class="text-[11.5px] text-fg-muted mt-1">
                      Packages your workspace inside{" "}
                      <code class="font-mono">{targetFolder()}/</code> ready to unzip at repo root.
                    </p>
                  </div>
                  <Button variety="secondary" size="sm" onClick={handleDownloadZip} class="w-full">
                    <FolderArchiveIcon size={13} />
                    <span>Download .zip</span>
                  </Button>
                </div>

                <div class="p-3.5 rounded-lg border border-border-default bg-canvas-subtle/50 dark:bg-canvas-subtle/50 flex flex-col justify-between gap-3">
                  <div>
                    <div class="text-xs font-semibold text-fg-default">
                      3. Copy Shareable Draft Link
                    </div>
                    <p class="text-[11.5px] text-fg-muted mt-1">
                      Compresses your full suite into the URL hash for team review without an
                      account.
                    </p>
                  </div>
                  <Button variety="secondary" size="sm" onClick={handleCopyShareLink} class="w-full">
                    {copiedShare() ? (
                      <CheckIcon size={13} class="text-success-fg" />
                    ) : (
                      <Share2Icon size={13} />
                    )}
                    <span role="status" aria-live="polite">
                      {copiedShare() ? "Link copied!" : "Copy Draft URL"}
                    </span>
                  </Button>
                </div>
              </div>

              {/* 4. Open Directly in GitHub (No OAuth) */}
              <div class="p-3.5 rounded-lg border border-border-default bg-canvas-subtle/50 dark:bg-canvas-subtle/50 space-y-2.5">
                <div>
                  <div class="text-xs font-semibold text-fg-default">
                    4. Open Directly in GitHub (Zero-OAuth Deep Link)
                  </div>
                  <p class="text-[11.5px] text-fg-muted mt-0.5">
                    Opens GitHub’s native file creation page with{" "}
                    <code class="font-mono">{targetPath()}</code> pre-filled.
                  </p>
                </div>
                <div class="grid sm:grid-cols-[1fr_130px_auto] gap-2 items-end">
                  <div class="space-y-1">
                    <label
                      for="export-repo-input"
                      class="text-[11px] font-medium text-fg-muted block"
                    >
                      Repository (<code class="font-mono">owner/repo</code>)
                    </label>
                    <Input
                      id="export-repo-input"
                      mono
                      value={repoSlug()}
                      invalid={Boolean(repoError())}
                      placeholder="e.g., octocat/hello-world"
                      onInput={(e) => {
                        const v = e.currentTarget.value;
                        setRepoSlug(v);
                        setRepoError(null);
                        localStorage.setItem("gitg:last-repo", v);
                      }}
                    />
                  </div>
                  <div class="space-y-1">
                    <label
                      for="export-branch-input"
                      class="text-[11px] font-medium text-fg-muted block"
                    >
                      Branch
                    </label>
                    <Input
                      id="export-branch-input"
                      mono
                      value={branch()}
                      placeholder="main"
                      onInput={(e) => {
                        const v = e.currentTarget.value;
                        setBranch(v);
                        localStorage.setItem("gitg:last-branch", v);
                      }}
                    />
                  </div>
                  <a
                    href={githubDeepLink()}
                    target="_blank"
                    rel="noreferrer"
                    onClick={handleOpenDeepLink}
                    class="inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-md text-xs font-medium bg-success-emphasis hover:bg-success-emphasis text-white border border-border-default/20 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis"
                  >
                    <span>Open in GitHub</span>
                    <ExternalLinkIcon size={12} />
                  </a>
                </div>
                <Show when={repoError()}>
                  <p role="alert" class="text-[11px] text-danger-fg">
                    {repoError()}
                  </p>
                </Show>
              </div>

              {/* Org-Wide .github Repo Tip */}
              <div class="p-3 rounded-lg border border-border-default bg-canvas-subtle flex items-start gap-2 text-[11.5px] text-fg-muted">
                <InfoIcon size={14} class="shrink-0 mt-0.5 text-accent-fg" />
                <span>
                  <strong>Org-wide default tip:</strong> Storing{" "}
                  <code class="font-mono">.github/ISSUE_TEMPLATE/</code> in a public org repo named{" "}
                  <code class="font-mono">.github</code> applies templates across all repos. If any
                  child repo adds even one local template file, GitHub ignores the org-wide folder
                  for that repo.
                </span>
              </div>
            </div>
          </Show>

          {/* ==================== TAB 2: BUILD PREFILL URL ==================== */}
          <Show when={modalTab() === "prefill"}>
            <div class="space-y-4 animate-fade-slide">
              <div class="space-y-1">
                <div class="text-xs font-semibold text-fg-default">
                  URL Query-Parameter Prefill Builder
                </div>
                <p class="text-xs text-fg-muted">
                  GitHub uses each field’s <code class="font-mono">id</code> slug as a URL query
                  parameter so CLI crash handlers or docs links can pre-fill forms automatically.
                </p>
              </div>

              <div class="space-y-1">
                <label
                  for="prefill-repo-input"
                  class="text-[11px] font-medium text-fg-muted block"
                >
                  Target Repository (<code class="font-mono">owner/repo</code>)
                </label>
                <Input
                  id="prefill-repo-input"
                  mono
                  value={repoSlug()}
                  placeholder="e.g., octocat/hello-world"
                  onInput={(e) => {
                    const v = e.currentTarget.value;
                    setRepoSlug(v);
                    localStorage.setItem("gitg:last-repo", v);
                  }}
                />
              </div>

              <Show
                when={prefillFields().length > 0}
                fallback={
                  <p class="text-xs text-fg-muted">
                    Add interactive fields with <code class="font-mono">id</code> slugs to build a
                    prefill URL.
                  </p>
                }
              >
                <div class="space-y-2.5 max-h-52 overflow-y-auto pr-1">
                  <For each={prefillFields()}>
                    {(blk) => (
                      <div class="grid sm:grid-cols-[150px_1fr] gap-2 items-center">
                        <label
                          for={`prefill-field-${blk.id}`}
                          class="text-xs font-mono text-fg-muted truncate"
                        >
                          ?{blk.id}=
                        </label>
                        <Input
                          id={`prefill-field-${blk.id}`}
                          value={prefillValues()[blk.id] || ""}
                          placeholder={
                            blk.type === "dropdown" && blk.options.length
                              ? blk.options.join(" | ")
                              : blk.label || blk.id
                          }
                          onInput={(e) => {
                            const v = e.currentTarget.value;
                            setPrefillValues((p) => ({ ...p, [blk.id]: v }));
                          }}
                        />
                      </div>
                    )}
                  </For>
                </div>
              </Show>

              <div class="rounded-lg border border-border-default bg-canvas-subtle p-3 space-y-2">
                <div class="text-[11px] font-mono text-fg-default break-all">
                  {prefillUrl()}
                </div>
                <div class="flex items-center justify-end gap-2">
                  <Button variety="secondary" size="sm" onClick={handleCopyPrefill}>
                    {copiedPrefill() ? (
                      <CheckIcon size={13} class="text-success-fg" />
                    ) : (
                      <CopyIcon size={13} />
                    )}
                    <span role="status" aria-live="polite">
                      {copiedPrefill() ? "Copied!" : "Copy Prefill URL"}
                    </span>
                  </Button>
                  <a
                    href={prefillUrl()}
                    target="_blank"
                    rel="noreferrer"
                    onClick={handleOpenDeepLink}
                    class="inline-flex items-center gap-1.5 h-7 px-3 rounded-md text-xs font-medium bg-success-emphasis hover:bg-success-emphasis text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis"
                  >
                    <span>Test on GitHub</span>
                    <ExternalLinkIcon size={11} />
                  </a>
                </div>
              </div>
            </div>
          </Show>
        </div>
    </dialog>
  );
}
