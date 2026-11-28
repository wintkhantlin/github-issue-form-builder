import { Match, Switch } from "solid-js";
import TypeIcon from "lucide-solid/icons/type";
import TextAlignStartIcon from "lucide-solid/icons/text-align-start";
import ChevronsUpDownIcon from "lucide-solid/icons/chevrons-up-down";
import SquareCheckIcon from "lucide-solid/icons/square-check";
import FileCodeIcon from "lucide-solid/icons/file-code";
import FileTextIcon from "lucide-solid/icons/file-text";
import PaperclipIcon from "lucide-solid/icons/paperclip";
import SettingsIcon from "lucide-solid/icons/settings";
import type { BlockType, FileKind } from "../types/template";

export const BLOCK_CATALOG: Array<{
  type: BlockType;
  name: string;
  hint: string;
}> = [
  { type: "markdown", name: "Markdown", hint: "Instructions, notices, or links" },
  { type: "input", name: "Input", hint: "Single-line text with min_length" },
  { type: "textarea", name: "Textarea", hint: "Multi-line prose or render code" },
  { type: "dropdown", name: "Dropdown", hint: "Single or multiple choice list" },
  { type: "checkboxes", name: "Checkboxes", hint: "Per-item required acknowledgments" },
  { type: "upload", name: "File Upload", hint: "Screenshots, crash logs, archives" },
];

export function BlockTypeIcon(props: { type: BlockType; size?: number; class?: string }) {
  const s = () => props.size ?? 14;
  return (
    <Switch>
      <Match when={props.type === "markdown"}>
        <FileTextIcon size={s()} class={props.class} />
      </Match>
      <Match when={props.type === "input"}>
        <TypeIcon size={s()} class={props.class} />
      </Match>
      <Match when={props.type === "textarea"}>
        <TextAlignStartIcon size={s()} class={props.class} />
      </Match>
      <Match when={props.type === "dropdown"}>
        <ChevronsUpDownIcon size={s()} class={props.class} />
      </Match>
      <Match when={props.type === "checkboxes"}>
        <SquareCheckIcon size={s()} class={props.class} />
      </Match>
      <Match when={props.type === "upload"}>
        <PaperclipIcon size={s()} class={props.class} />
      </Match>
    </Switch>
  );
}

export function FileKindIcon(props: { kind: FileKind; size?: number; class?: string }) {
  const s = () => props.size ?? 13;
  return (
    <Switch fallback={<FileCodeIcon size={s()} class={props.class ?? "text-accent-fg shrink-0"} />}>
      <Match when={props.kind === "config"}>
        <SettingsIcon size={s()} class={props.class ?? "text-fg-muted shrink-0"} />
      </Match>
      <Match when={props.kind === "markdown"}>
        <FileTextIcon size={s()} class={props.class ?? "text-done-fg shrink-0"} />
      </Match>
    </Switch>
  );
}

export function GitHubMarkIcon(props: { size?: number; class?: string }) {
  const s = () => props.size ?? 14;
  return (
    <svg
      width={s()}
      height={s()}
      viewBox="0 0 16 16"
      fill="currentColor"
      aria-hidden="true"
      class={props.class}
    >
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
    </svg>
  );
}
