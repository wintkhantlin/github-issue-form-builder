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
        "w-full px-2.5 py-2 text-[13px] leading-relaxed rounded-md border bg-[#ffffff] text-[#1f2328] placeholder:text-[#59636e] border-[#d1d9e0] dark:bg-[#0d1117] dark:text-[#f0f6fc] dark:placeholder:text-[#8b949e] dark:border-[#30363d] transition-colors duration-150 focus:outline-none focus:border-[#0969da] focus:ring-2 focus:ring-[#0969da]/20 dark:focus:border-[#58a6ff] dark:focus:ring-[#58a6ff]/20 resize-y",
        local.mono && "font-mono text-[12px]",
        local.invalid && "border-[#cf222e] dark:border-[#f85149] focus:border-[#cf222e] focus:ring-[#cf222e]/20",
        local.class
      )}
    />
  );
}
