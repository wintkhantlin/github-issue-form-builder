import { For, Show } from "solid-js";
import PlusIcon from "lucide-solid/icons/plus";
import { BLOCK_CATALOG, BlockTypeIcon } from "../BlockMeta";
import { REUSABLE_BLOCK_SNIPPETS } from "../../data/presets";
import type { BlockType, FormBlock } from "../../types/template";

interface ActionMenuPopoverProps {
  slot: number;
  align?: "center" | "top";
  onInsertBlock: (type: BlockType, slot: number) => void;
  onInsertCustomBlock: (block: FormBlock, slot: number) => void;
  onClose: () => void;
}

export function ActionMenuPopover(props: ActionMenuPopoverProps) {
  let menuRef: HTMLDivElement | undefined;

  const handleInsertBlock = (type: BlockType) => {
    props.onInsertBlock(type, props.slot);
    props.onClose();
  };

  const handleInsertCustomBlock = (block: FormBlock) => {
    props.onInsertCustomBlock(block, props.slot);
    props.onClose();
  };

  const handleMenuKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      props.onClose();
      return;
    }

    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;

    const menuItems = Array.from(
      menuRef?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? [],
    );
    if (menuItems.length === 0) return;

    event.preventDefault();
    const currentIndex = menuItems.findIndex(
      (item) => item === document.activeElement,
    );
    const direction = event.key === "ArrowDown" ? 1 : -1;
    const nextIndex =
      currentIndex === -1
        ? direction === 1
          ? 0
          : menuItems.length - 1
        : (currentIndex + direction + menuItems.length) % menuItems.length;
    menuItems[nextIndex]?.focus();
  };

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label="Insert block or snippet"
      onClick={(e) => e.stopPropagation()}
      onKeyDown={handleMenuKeyDown}
      class={`animate-popover-up absolute left-1/2 -translate-x-1/2 z-30 w-72 rounded-lg border border-border-default bg-canvas-overlay shadow-xl p-1.5 ${
        props.align === "top" ? "bottom-full mb-2" : "top-full mt-1.5"
      }`}
    >
      <div class="px-2 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-fg-muted">
        Insert Block
      </div>
      <div class="grid grid-cols-2 gap-0.5">
        <For each={BLOCK_CATALOG}>
          {(item) => (
            <button
              type="button"
              role="menuitem"
              onClick={() => handleInsertBlock(item.type)}
              class="flex items-center gap-2 px-2 py-1.5 rounded-md text-left hover:bg-canvas-subtle transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis"
            >
              <span class="text-accent-fg shrink-0">
                <BlockTypeIcon type={item.type} size={13} />
              </span>
              <span class="text-xs font-medium text-fg-default truncate">
                {item.name}
              </span>
            </button>
          )}
        </For>
      </div>
      <div class="my-1 border-t border-border-subtle" />
      <div class="px-2 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-fg-muted">
        Quick Snippets
      </div>
      <div class="space-y-0.5">
        <For each={REUSABLE_BLOCK_SNIPPETS}>
          {(snip) => (
            <button
              type="button"
              role="menuitem"
              onClick={() => handleInsertCustomBlock(snip.block())}
              class="w-full px-2 py-1.5 rounded-md text-left hover:bg-canvas-subtle transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis"
            >
              <div class="text-xs font-medium text-fg-default">{snip.label}</div>
              <div class="text-[10.5px] text-fg-muted truncate">
                {snip.description}
              </div>
            </button>
          )}
        </For>
      </div>
    </div>
  );
}

interface InlineInsertDividerProps {
  slot: number;
  total?: number;
  isOpen: boolean;
  onToggle: (slot: number) => void;
  onClose: () => void;
  onInsertBlock: (type: BlockType, slot: number) => void;
  onInsertCustomBlock: (block: FormBlock, slot: number) => void;
}

export function InlineInsertDivider(props: InlineInsertDividerProps) {
  const isOpen = () => props.isOpen;
  const openUp = () => {
    const total = props.total ?? 0;
    return total > 2 && props.slot >= total - 1;
  };
  return (
    <div
      class={`relative h-6 md:h-5 -my-1.5 flex items-center justify-center group/ins ${
        isOpen() ? "z-40" : "z-10"
      }`}
    >
      <div
        class={`w-full h-px transition-opacity duration-150 ${
          isOpen()
            ? "bg-accent-emphasis opacity-100"
            : "bg-border-default opacity-0 group-hover/ins:opacity-100"
        }`}
      />
      <button
        type="button"
        title="Insert block here"
        aria-label={`Insert block at position ${props.slot + 1}`}
        aria-expanded={isOpen()}
        onClick={(e) => {
          e.stopPropagation();
          props.onToggle(props.slot);
        }}
        class={`absolute inline-flex items-center gap-1 min-h-6 px-2.5 rounded-full text-[11px] font-medium border transition-all duration-150 cursor-pointer focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis ${
          isOpen()
            ? "opacity-100 bg-accent-emphasis text-fg-on-emphasis border-accent-emphasis"
            : "opacity-0 group-hover/ins:opacity-100 focus:opacity-100 bg-canvas-overlay text-fg-muted border-border-default hover:border-accent-emphasis hover:text-accent-fg shadow-2xs"
        }`}
      >
        <PlusIcon size={11} />
        <span>Insert</span>
      </button>
      <Show when={isOpen()}>
        <ActionMenuPopover
          slot={props.slot}
          align={openUp() ? "top" : "center"}
          onInsertBlock={props.onInsertBlock}
          onInsertCustomBlock={props.onInsertCustomBlock}
          onClose={props.onClose}
        />
      </Show>
    </div>
  );
}
