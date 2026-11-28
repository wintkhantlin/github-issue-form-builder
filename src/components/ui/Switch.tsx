interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  id?: string;
}

export default function Switch(props: SwitchProps) {
  return (
    <button
      id={props.id}
      type="button"
      role="switch"
      aria-checked={props.checked}
      aria-label={props.label}
      onClick={() => props.onChange(!props.checked)}
      class={`relative inline-flex h-6 w-10 shrink-0 cursor-pointer items-center rounded-full border transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis ${
        props.checked
          ? "bg-success-emphasis border-success-emphasis"
          : "bg-border-default border-neutral-muted"
      }`}
    >
      <span
        class={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-fg-on-emphasis shadow-xs transition-transform duration-150 ${
          props.checked ? "translate-x-[18px]" : "translate-x-[2px]"
        }`}
      />
    </button>
  );
}
