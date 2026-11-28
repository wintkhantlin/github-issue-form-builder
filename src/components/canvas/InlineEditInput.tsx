import { createSignal, onMount } from "solid-js";
import { createImeGuard } from "../../utils/ime";

interface InlineEditInputProps {
  initialValue: string;
  class: string;
  onCommit: (value: string) => void;
  onCancel: () => void;
}

export default function InlineEditInput(props: InlineEditInputProps) {
  const ime = createImeGuard();
  const [draft, setDraft] = createSignal(props.initialValue);
  let inputRef: HTMLInputElement | undefined;

  onMount(() => {
    inputRef?.focus();
    inputRef?.select();
  });

  return (
    <input
      ref={inputRef}
      type="text"
      value={draft()}
      onClick={(e) => e.stopPropagation()}
      onInput={(e) => setDraft(e.currentTarget.value)}
      onBlur={() => props.onCommit(draft())}
      onCompositionEnd={ime.onCompositionEnd}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          if (e.isComposing || ime.isConfirming(e)) return;
          e.preventDefault();
          props.onCommit(draft());
        } else if (e.key === "Escape") {
          e.stopPropagation();
          props.onCancel();
        }
      }}
      class={`cursor-text ${props.class}`}
    />
  );
}
