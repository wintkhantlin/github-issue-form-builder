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
      class={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0969da] ${
        props.checked
          ? "bg-[#1f883d] border-[#1f883d] dark:bg-[#238636] dark:border-[#2ea043]"
          : "bg-[#d1d9e0] border-[#afb8c1] dark:bg-[#21262d] dark:border-[#3d444d]"
      }`}
    >
      <span
        class={`pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform duration-150 ${
          props.checked ? "translate-x-[18px]" : "translate-x-[2px]"
        }`}
      />
    </button>
  );
}
