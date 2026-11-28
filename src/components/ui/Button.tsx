import { cva } from "class-variance-authority";
import type { JSX } from "solid-js";
import { splitProps } from "solid-js";
import { twMerge } from "tailwind-merge";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-1.5 rounded-md font-medium transition-colors duration-150 select-none cursor-pointer disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0969da] dark:focus-visible:ring-[#58a6ff]",
  {
    variants: {
      variety: {
        primary:
          "bg-[#1f883d] hover:bg-[#1a7f37] active:bg-[#176f2c] dark:bg-[#238636] dark:hover:bg-[#2ea043] text-white border border-[#1f232826] dark:border-[#f0f6fc1a] shadow-xs",
        secondary:
          "bg-[#f6f8fa] hover:bg-[#f3f4f6] active:bg-[#ebecf0] text-[#24292f] border border-[#d1d9e0] dark:bg-[#21262d] dark:hover:bg-[#30363d] dark:text-[#f0f6fc] dark:border-[#3d444d]",
        ghost:
          "bg-transparent hover:bg-[#eaeef2] active:bg-[#dfe4ea] text-[#59636e] hover:text-[#1f2328] dark:hover:bg-[#21262d] dark:text-[#9198a1] dark:hover:text-[#f0f6fc]",
        danger:
          "bg-transparent hover:bg-[#ffebe9] text-[#cf222e] dark:hover:bg-[#490202]/60 dark:text-[#f85149]",
        icon:
          "p-1.5 bg-transparent hover:bg-[#eaeef2] text-[#59636e] hover:text-[#1f2328] dark:hover:bg-[#21262d] dark:text-[#9198a1] dark:hover:text-[#f0f6fc]",
      },
      size: {
        sm: "h-7 px-2.5 text-xs",
        md: "h-8 px-3 text-[13px]",
        icon: "h-7 w-7 p-0",
      },
    },
    defaultVariants: {
      variety: "secondary",
      size: "md",
    },
  }
);

export interface ButtonProps extends JSX.ButtonHTMLAttributes<HTMLButtonElement> {
  variety?: "primary" | "secondary" | "ghost" | "danger" | "icon";
  size?: "sm" | "md" | "icon";
}

export default function Button(props: ButtonProps) {
  const [local, rest] = splitProps(props, ["variety", "size", "class", "children"]);
  return (
    <button
      type="button"
      {...rest}
      class={twMerge(
        buttonVariants({
          variety: local.variety,
          size: local.variety === "icon" && !local.size ? "icon" : local.size,
        }),
        local.class
      )}
    >
      {local.children}
    </button>
  );
}
