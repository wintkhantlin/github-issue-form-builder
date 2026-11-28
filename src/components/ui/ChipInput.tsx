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
  bug: "bg-[#ffebe9] text-[#cf222e] border-[#ff8182]/50 dark:bg-[#f85149]/15 dark:text-[#ff7b72] dark:border-[#f85149]/40",
  enhancement: "bg-[#ddf4ff] text-[#0969da] border-[#54aeff]/50 dark:bg-[#388bfd]/15 dark:text-[#79c0ff] dark:border-[#388bfd]/40",
  documentation: "bg-[#ddf4ff] text-[#0550ae] border-[#54aeff]/50 dark:bg-[#58a6ff]/15 dark:text-[#79c0ff] dark:border-[#58a6ff]/40",
  triage: "bg-[#fff8c5] text-[#9a6700] border-[#d4a72c]/50 dark:bg-[#d29922]/15 dark:text-[#e3b341] dark:border-[#d29922]/40",
  "needs-triage": "bg-[#fff8c5] text-[#9a6700] border-[#d4a72c]/50 dark:bg-[#d29922]/15 dark:text-[#e3b341] dark:border-[#d29922]/40",
  security: "bg-[#fbefff] text-[#8250df] border-[#c297ff]/50 dark:bg-[#a371f7]/15 dark:text-[#d2a8ff] dark:border-[#a371f7]/40",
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
    return "bg-[#eff1f3] text-[#1f2328] border-[#d1d9e0] dark:bg-[#21262d] dark:text-[#e6edf3] dark:border-[#30363d]";
  };

  return (
    <div class="min-h-8 w-full px-2 py-1 rounded-md border border-[#d1d9e0] dark:border-[#30363d] bg-[#ffffff] dark:bg-[#0d1117] flex flex-wrap items-center gap-1.5 focus-within:border-[#0969da] focus-within:ring-2 focus-within:ring-[#0969da]/20 dark:focus-within:border-[#58a6ff] dark:focus-within:ring-[#58a6ff]/20 transition-colors">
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
              class="hover:opacity-75 cursor-pointer rounded-full p-0.5 -mr-0.5"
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
        class="flex-1 min-w-[90px] bg-transparent text-[13px] text-[#1f2328] dark:text-[#f0f6fc] placeholder:text-[#59636e] dark:placeholder:text-[#8b949e] outline-none py-0.5"
      />
    </div>
  );
}
