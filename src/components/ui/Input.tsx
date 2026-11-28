import type { JSX } from "solid-js";
import { splitProps } from "solid-js";
import { twMerge } from "tailwind-merge";

export interface InputProps extends JSX.InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
  mono?: boolean;
}

export default function Input(props: InputProps) {
  const [local, rest] = splitProps(props, ["class", "invalid", "mono"]);
  return (
    <input
      {...rest}
      class={twMerge(
        "w-full h-8 px-2.5 text-[13px] rounded-md border bg-canvas-default text-fg-default placeholder:text-fg-muted border-border-default transition-colors duration-150 focus:outline-none focus:border-accent-emphasis focus:ring-2 focus:ring-accent-emphasis/20 cursor-text disabled:cursor-not-allowed",
        local.mono && "font-mono text-[12px]",
        local.invalid && "border-danger-emphasis focus:border-danger-emphasis focus:ring-danger-emphasis/20",
        local.class
      )}
    />
  );
}
