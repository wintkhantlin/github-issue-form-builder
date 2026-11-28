import { createSignal, Show } from "solid-js";
import Input from "../ui/Input";
import Textarea from "../ui/Textarea";
import MarkdownPreview from "../MarkdownPreview";
import type { CanvasMode } from "../CanvasPane";
import type { MarkdownTemplateData } from "../../types/template";

interface MarkdownCanvasProps {
  filename: string;
  mode: CanvasMode;
  markdown: MarkdownTemplateData;
  onUpdateMarkdown: (updater: (prev: MarkdownTemplateData) => MarkdownTemplateData) => void;
}

export default function MarkdownCanvas(props: MarkdownCanvasProps) {
  const [mdTab, setMdTab] = createSignal<"write" | "preview">("write");

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      class="rounded-lg border border-border-default bg-canvas-default overflow-hidden"
    >
      <div class="px-4 py-3 bg-canvas-subtle border-b border-border-default flex items-center justify-between">
        <div>
          <div class="text-[11px] font-mono text-fg-muted">
            .github/ISSUE_TEMPLATE/{props.filename}
          </div>
          <h2 class="text-sm font-semibold text-fg-default">
            {props.markdown.name || "Untitled Markdown Template"}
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
            value={props.markdown.title}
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
              <MarkdownPreview content={props.markdown.body} />
            </div>
          }
        >
          <Textarea
            id="field-md-body"
            mono
            rows={14}
            value={props.markdown.body}
            onInput={(e) => {
              const val = e.currentTarget.value;
              props.onUpdateMarkdown((prev) => ({ ...prev, body: val }));
            }}
          />
        </Show>
      </div>
    </div>
  );
}
