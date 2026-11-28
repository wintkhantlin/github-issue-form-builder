import type { JSX } from "solid-js";
import { splitProps } from "solid-js";
import { twMerge } from "tailwind-merge";

export default function Select(props: JSX.SelectHTMLAttributes<HTMLSelectElement>) {
  const [local, rest] = splitProps(props, ["class", "children"]);
  return (
    <select
      {...rest}
      class={twMerge(
        "h-8 px-2.5 text-[13px] rounded-md border bg-canvas-subtle text-fg-default border-border-default transition-colors duration-150 focus:outline-none focus:border-accent-emphasis focus:ring-2 focus:ring-accent-emphasis/20 cursor-pointer",
        local.class
      )}
    >
      {local.children}
    </select>
  );
}
