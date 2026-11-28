import type { JSX } from "solid-js";
import { splitProps } from "solid-js";
import { twMerge } from "tailwind-merge";

export default function Select(props: JSX.SelectHTMLAttributes<HTMLSelectElement>) {
  const [local, rest] = splitProps(props, ["class", "children"]);
  return (
    <select
      {...rest}
      class={twMerge(
        "h-8 px-2.5 text-[13px] rounded-md border bg-[#f6f8fa] text-[#1f2328] border-[#d1d9e0] dark:bg-[#161b22] dark:text-[#f0f6fc] dark:border-[#30363d] transition-colors duration-150 focus:outline-none focus:border-[#0969da] focus:ring-2 focus:ring-[#0969da]/20 dark:focus:border-[#58a6ff] dark:focus:ring-[#58a6ff]/20 cursor-pointer",
        local.class
      )}
    >
      {local.children}
    </select>
  );
}
