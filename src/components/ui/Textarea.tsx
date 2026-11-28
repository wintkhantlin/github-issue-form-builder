import type { JSX } from "solid-js";
import { splitProps } from "solid-js";
import { twMerge } from "tailwind-merge";

export interface TextareaProps extends JSX.TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
  mono?: boolean;
}

export default function Textarea(props: TextareaProps) {
  const [local, rest] = splitProps(props, ["class", "invalid", "mono"]);
  return (
    <textarea
      {...rest}
      class={twMerge(
        "w-full px-2.5 py-2 text-[13px] leading-relaxed rounded-md border bg-canvas-default text-fg-default placeholder:text-fg-muted border-border-default transition-colors duration-150 focus:outline-none focus:border-accent-emphasis focus:ring-2 focus:ring-accent-emphasis/20 resize-y cursor-text disabled:cursor-not-allowed",
        local.mono && "font-mono text-[12px]",
        local.invalid && "border-danger-emphasis focus:border-danger-emphasis focus:ring-danger-emphasis/20",
        local.class
      )}
    />
  );
}
