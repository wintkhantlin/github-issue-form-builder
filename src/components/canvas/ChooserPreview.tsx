import { createMemo, For, Show } from "solid-js";
import ExternalLinkIcon from "lucide-solid/icons/external-link";
import Button from "../ui/Button";
import CreatorCredit from "../CreatorCredit";
import type { CanvasMode } from "../CanvasPane";
import type { WorkspaceFile } from "../../types/template";

interface ChooserPreviewProps {
  files: WorkspaceFile[];
  onSelectFile: (id: string) => void;
  onModeChange: (mode: CanvasMode) => void;
}

export default function ChooserPreview(props: ChooserPreviewProps) {
  const configFile = createMemo(() => props.files.find((f) => f.kind === "config"));
  const templateFiles = createMemo(() => props.files.filter((f) => f.kind !== "config"));

  return (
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
          {(cfg) => (
            <button
              type="button"
              onClick={() => {
                props.onSelectFile(cfg().id);
                props.onModeChange("edit");
              }}
              class="text-accent-fg hover:underline cursor-pointer"
            >
              Edit config.yml
            </button>
          )}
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
          {(cfg) => (
            <For each={cfg().config.contact_links}>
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
          )}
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
  );
}
