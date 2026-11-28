import { createSignal, For } from "solid-js";
import XIcon from "lucide-solid/icons/x";
import { createImeGuard } from "../../utils/ime";

interface ChipInputProps {
  id?: string;
  values: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  variant?: "label" | "user" | "neutral";
  prefix?: string;
}

const LABEL_COLORS: Record<string, string> = {
  bug: "bg-danger-subtle text-danger-fg border-danger-muted",
  enhancement: "bg-accent-subtle text-accent-fg border-accent-muted",
  documentation: "bg-accent-subtle text-accent-fg border-accent-muted",
  triage: "bg-attention-subtle text-attention-fg border-attention-muted",
  "needs-triage": "bg-attention-subtle text-attention-fg border-attention-muted",
  security: "bg-done-subtle text-done-fg border-done-muted",
};

export default function ChipInput(props: ChipInputProps) {
  const ime = createImeGuard();
  const [draft, setDraft] = createSignal("");

  const addChip = (raw: string) => {
    const parts = raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;
    const merged = [...props.values];
    for (const p of parts) {
      if (!merged.includes(p)) merged.push(p);
    }
    props.onChange(merged);
    setDraft("");
  };

  const removeAt = (idx: number) => {
    props.onChange(props.values.filter((_, i) => i !== idx));
  };

  const chipTone = (val: string) => {
    if (props.variant === "label") {
      const known = LABEL_COLORS[val.toLowerCase()];
      if (known) return known;
    }
    return "bg-neutral-subtle text-fg-default border-border-default";
  };

  return (
    <div class="min-h-8 w-full px-2 py-1 rounded-md border border-border-default bg-canvas-default flex flex-wrap items-center gap-1.5 focus-within:border-accent-emphasis focus-within:ring-2 focus-within:ring-accent-emphasis/20 transition-colors">
      <For each={props.values}>
        {(val, i) => (
          <span
            class={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border leading-tight ${chipTone(val)}`}
          >
            <span>
              {props.prefix || ""}
              {val}
            </span>
            <button
              type="button"
              aria-label={`Remove ${val}`}
              onClick={() => removeAt(i())}
              class="hover:opacity-75 cursor-pointer rounded-full min-h-6 min-w-6 -my-1 -mr-1.5 inline-flex items-center justify-center"
            >
              <XIcon size={10} />
            </button>
          </span>
        )}
      </For>
      <input
        id={props.id}
        type="text"
        value={draft()}
        placeholder={props.values.length === 0 ? props.placeholder : "Add..."}
        onCompositionEnd={ime.onCompositionEnd}
        onInput={(e) => {
          const v = e.currentTarget.value;
          if (v.includes(",")) {
            addChip(v);
          } else {
            setDraft(v);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            if (e.isComposing || ime.isConfirming(e)) return;
            e.preventDefault();
            addChip(draft());
          } else if (e.key === "Backspace" && !draft() && props.values.length > 0) {
            removeAt(props.values.length - 1);
          }
        }}
        onBlur={() => {
          if (draft().trim()) addChip(draft());
        }}
        class="flex-1 min-w-[90px] bg-transparent text-[13px] text-fg-default placeholder:text-fg-muted outline-none py-0.5 cursor-text"
      />
    </div>
  );
}
