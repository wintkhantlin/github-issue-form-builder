import { Match, Switch } from "solid-js";
import TypeIcon from "lucide-solid/icons/type";
import TextAlignStartIcon from "lucide-solid/icons/text-align-start";
import ChevronsUpDownIcon from "lucide-solid/icons/chevrons-up-down";
import SquareCheckIcon from "lucide-solid/icons/square-check";
import FileTextIcon from "lucide-solid/icons/file-text";
import PaperclipIcon from "lucide-solid/icons/paperclip";
import type { BlockType } from "../types/template";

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

