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
import { useDialogFocusTrap } from "../utils/focusTrap";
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
  let dialogRef: HTMLDivElement | undefined;
  useDialogFocusTrap(() => dialogRef, props.onClose);

  const [modalTab, setModalTab] = createSignal<"ship" | "prefill">("ship");
  const [target, setTarget] = createSignal<ExportTarget>("issue");
  const [copiedCode, setCopiedCode] = createSignal(false);
  const [copiedShare, setCopiedShare] = createSignal(false);
  const [copiedPrefill, setCopiedPrefill] = createSignal(false);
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

  const handleCopyCode = async () => {
    await navigator.clipboard.writeText(code());
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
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
  };

  const handleCopyShareLink = async () => {
    const hash = await encodeDraftHash({
      activeFileId: props.activeFile.id,
      files: props.files,
    });
    const shareUrl = `${window.location.origin}${window.location.pathname}${hash}`;
    window.history.replaceState(null, "", hash);
    await navigator.clipboard.writeText(shareUrl);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2000);
  };

  const handleCopyPrefill = async () => {
    await navigator.clipboard.writeText(prefillUrl());
    setCopiedPrefill(true);
    setTimeout(() => setCopiedPrefill(false), 1800);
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
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      class="animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[1px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) props.onClose();
      }}
    >
      <div
        ref={dialogRef}
        class="animate-modal-in w-full max-w-2xl rounded-xl border border-[#d1d9e0] dark:border-[#30363d] bg-[#ffffff] dark:bg-[#0d1117] shadow-2xl overflow-hidden"
      >
        <div class="px-5 py-3.5 border-b border-[#d1d9e0] dark:border-[#30363d] bg-[#f6f8fa] dark:bg-[#161b22] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2
              id="export-modal-title"
              class="text-base font-semibold text-[#1f2328] dark:text-[#f0f6fc]"
            >
              Export & Ship to GitHub
            </h2>
            <p class="text-xs text-[#59636e] dark:text-[#8b949e]">
              Target path:{" "}
              <code class="font-mono text-[11px] bg-[#eaeef2] dark:bg-[#21262d] px-1.5 py-0.5 rounded">
                {targetPath()}
              </code>
            </p>
          </div>
          <div class="flex items-center gap-2">
            <div
              role="tablist"
              aria-label="Export options"
              class="inline-flex p-0.5 rounded-md bg-[#eaeef2] dark:bg-[#0d1117] border border-[#d1d9e0] dark:border-[#30363d] text-xs"
            >
              <button
                type="button"
                role="tab"
                aria-selected={modalTab() === "ship"}
                onClick={() => setModalTab("ship")}
                class={`px-2.5 py-1 rounded cursor-pointer font-medium ${
                  modalTab() === "ship"
                    ? "bg-white dark:bg-[#21262d] text-[#1f2328] dark:text-[#f0f6fc]"
                    : "text-[#59636e] dark:text-[#8b949e]"
                }`}
              >
                Files & Repo
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={modalTab() === "prefill"}
                onClick={() => setModalTab("prefill")}
                class={`px-2.5 py-1 rounded cursor-pointer font-medium ${
                  modalTab() === "prefill"
                    ? "bg-white dark:bg-[#21262d] text-[#1f2328] dark:text-[#f0f6fc]"
                    : "text-[#59636e] dark:text-[#8b949e]"
                }`}
              >
                Build Prefill URL
              </button>
            </div>
            <Button variety="icon" aria-label="Close export modal" onClick={props.onClose}>
              <XIcon size={16} />
            </Button>
          </div>
        </div>

        <div class="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
          <Show when={errorCount() > 0}>
            <div
              role="alert"
              class="p-3 rounded-lg border border-[#d4a72c]/50 bg-[#fff8c5]/60 dark:bg-[#d29922]/15 dark:border-[#d29922]/40 flex items-start gap-2.5 text-xs text-[#9a6700] dark:text-[#e3b341]"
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
              <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-lg border border-[#d1d9e0] dark:border-[#30363d] bg-[#f6f8fa]/50 dark:bg-[#161b22]/50">
                <div>
                  <label
                    for="export-target-select"
                    class="text-xs font-semibold text-[#1f2328] dark:text-[#f0f6fc] block"
                  >
                    GitHub Schema Target
                  </label>
                  <div class="text-[11px] text-[#59636e] dark:text-[#8b949e]">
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
              <div class="rounded-lg border border-[#d1d9e0] dark:border-[#30363d] overflow-hidden">
                <div class="px-3.5 py-2 bg-[#f6f8fa] dark:bg-[#161b22] border-b border-[#d1d9e0] dark:border-[#30363d] flex items-center justify-between">
                  <span class="text-xs font-mono font-medium text-[#1f2328] dark:text-[#f0f6fc]">
                    1. {targetFilename()}
                  </span>
                  <Button variety="primary" size="sm" onClick={handleCopyCode}>
                    {copiedCode() ? <CheckIcon size={13} /> : <CopyIcon size={13} />}
                    <span role="status" aria-live="polite">
                      {copiedCode() ? "Copied to clipboard" : "Copy File"}
                    </span>
                  </Button>
                </div>
                <pre class="p-3 max-h-36 overflow-auto text-[11.5px] font-mono leading-relaxed text-[#1f2328] dark:text-[#e6edf3] bg-[#ffffff] dark:bg-[#0d1117]">
                  {code()}
                </pre>
              </div>

              {/* 2. Zip Bundle & 4. Shareable Link (Wait: order 2 & 3 & 4 sequentially!) */}
              <div class="grid sm:grid-cols-2 gap-3">
                <div class="p-3.5 rounded-lg border border-[#d1d9e0] dark:border-[#30363d] bg-[#f6f8fa]/50 dark:bg-[#161b22]/50 flex flex-col justify-between gap-3">
                  <div>
                    <div class="text-xs font-semibold text-[#1f2328] dark:text-[#f0f6fc]">
                      2. Download .github Zip Bundle
                    </div>
                    <p class="text-[11.5px] text-[#59636e] dark:text-[#8b949e] mt-1">
                      Packages your workspace inside{" "}
                      <code class="font-mono">{targetFolder()}/</code> ready to unzip at repo root.
                    </p>
                  </div>
                  <Button variety="secondary" size="sm" onClick={handleDownloadZip} class="w-full">
                    <FolderArchiveIcon size={13} />
                    <span>Download .zip</span>
                  </Button>
                </div>

                <div class="p-3.5 rounded-lg border border-[#d1d9e0] dark:border-[#30363d] bg-[#f6f8fa]/50 dark:bg-[#161b22]/50 flex flex-col justify-between gap-3">
                  <div>
                    <div class="text-xs font-semibold text-[#1f2328] dark:text-[#f0f6fc]">
                      3. Copy Shareable Draft Link
                    </div>
                    <p class="text-[11.5px] text-[#59636e] dark:text-[#8b949e] mt-1">
                      Compresses your full suite into the URL hash for team review without an
                      account.
                    </p>
                  </div>
                  <Button variety="secondary" size="sm" onClick={handleCopyShareLink} class="w-full">
                    {copiedShare() ? (
                      <CheckIcon size={13} class="text-[#1f883d]" />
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
              <div class="p-3.5 rounded-lg border border-[#d1d9e0] dark:border-[#30363d] bg-[#f6f8fa]/50 dark:bg-[#161b22]/50 space-y-2.5">
                <div>
                  <div class="text-xs font-semibold text-[#1f2328] dark:text-[#f0f6fc]">
                    4. Open Directly in GitHub (Zero-OAuth Deep Link)
                  </div>
                  <p class="text-[11.5px] text-[#59636e] dark:text-[#8b949e] mt-0.5">
                    Opens GitHub’s native file creation page with{" "}
                    <code class="font-mono">{targetPath()}</code> pre-filled.
                  </p>
                </div>
                <div class="grid sm:grid-cols-[1fr_130px_auto] gap-2 items-end">
                  <div class="space-y-1">
                    <label
                      for="export-repo-input"
                      class="text-[11px] font-medium text-[#59636e] dark:text-[#9198a1] block"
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
                      class="text-[11px] font-medium text-[#59636e] dark:text-[#9198a1] block"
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
                    class="inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-md text-xs font-medium bg-[#1f883d] hover:bg-[#1a7f37] text-white border border-[#1f232826] shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0969da]"
                  >
                    <span>Open in GitHub</span>
                    <ExternalLinkIcon size={12} />
                  </a>
                </div>
                <Show when={repoError()}>
                  <p role="alert" class="text-[11px] text-[#cf222e] dark:text-[#ff7b72]">
                    {repoError()}
                  </p>
                </Show>
              </div>

              {/* Org-Wide .github Repo Tip */}
              <div class="p-3 rounded-lg border border-[#d1d9e0] dark:border-[#30363d] bg-[#f6f8fa] dark:bg-[#161b22] flex items-start gap-2 text-[11.5px] text-[#59636e] dark:text-[#8b949e]">
                <InfoIcon size={14} class="shrink-0 mt-0.5 text-[#0969da] dark:text-[#58a6ff]" />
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
                <div class="text-xs font-semibold text-[#1f2328] dark:text-[#f0f6fc]">
                  URL Query-Parameter Prefill Builder
                </div>
                <p class="text-xs text-[#59636e] dark:text-[#8b949e]">
                  GitHub uses each field’s <code class="font-mono">id</code> slug as a URL query
                  parameter so CLI crash handlers or docs links can pre-fill forms automatically.
                </p>
              </div>

              <div class="space-y-1">
                <label
                  for="prefill-repo-input"
                  class="text-[11px] font-medium text-[#59636e] dark:text-[#9198a1] block"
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
                  <p class="text-xs text-[#59636e] dark:text-[#8b949e]">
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
                          class="text-xs font-mono text-[#59636e] dark:text-[#8b949e] truncate"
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

              <div class="rounded-lg border border-[#d1d9e0] dark:border-[#30363d] bg-[#f6f8fa] dark:bg-[#161b22] p-3 space-y-2">
                <div class="text-[11px] font-mono text-[#1f2328] dark:text-[#e6edf3] break-all">
                  {prefillUrl()}
                </div>
                <div class="flex items-center justify-end gap-2">
                  <Button variety="secondary" size="sm" onClick={handleCopyPrefill}>
                    {copiedPrefill() ? (
                      <CheckIcon size={13} class="text-[#1f883d]" />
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
                    class="inline-flex items-center gap-1.5 h-7 px-3 rounded-md text-xs font-medium bg-[#1f883d] hover:bg-[#1a7f37] text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0969da]"
                  >
                    <span>Test on GitHub</span>
                    <ExternalLinkIcon size={11} />
                  </a>
                </div>
              </div>
            </div>
          </Show>
        </div>
      </div>
    </div>
  );
}
