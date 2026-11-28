import { cva } from "class-variance-authority";
import type { JSX } from "solid-js";
import { splitProps } from "solid-js";
import { twMerge } from "tailwind-merge";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-1.5 rounded-md font-medium transition-colors duration-150 select-none cursor-pointer disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis",
  {
    variants: {
      variety: {
        primary:
          "bg-success-emphasis hover:opacity-90 active:opacity-80 text-fg-on-emphasis border border-border-default/20 shadow-xs",
        secondary:
          "bg-canvas-subtle hover:bg-canvas-inset active:bg-canvas-inset text-fg-default border border-border-default hover:border-border-muted",
        ghost:
          "bg-transparent hover:bg-canvas-inset text-fg-muted hover:text-fg-default",
        danger:
          "bg-transparent hover:bg-danger-subtle text-danger-fg active:opacity-80",
        icon:
          "p-1.5 bg-transparent hover:bg-canvas-inset text-fg-muted hover:text-fg-default",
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
  const [local, rest] = splitProps(props, ["variety", "size", "class", "children", "onClick"]);
  return (
    <button
      type="button"
      onClick={(e) => {
        if (typeof local.onClick === "function") {
          (local.onClick as (e: MouseEvent) => void)(e);
        }
      }}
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
