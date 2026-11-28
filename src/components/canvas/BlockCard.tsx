import { For, Show } from "solid-js";
import GripVerticalIcon from "lucide-solid/icons/grip-vertical";
import ArrowUpIcon from "lucide-solid/icons/arrow-up";
import ArrowDownIcon from "lucide-solid/icons/arrow-down";
import CopyPlusIcon from "lucide-solid/icons/copy-plus";
import TrashIcon from "lucide-solid/icons/trash";
import PaperclipIcon from "lucide-solid/icons/paperclip";
import CircleExclamationIcon from "lucide-solid/icons/circle-exclamation-point";
import XIcon from "lucide-solid/icons/x";
import MarkdownPreview from "../MarkdownPreview";
import InlineEditInput from "./InlineEditInput";
import type { CanvasMode } from "../CanvasPane";
import type { createReorderDrag } from "../../utils/reorderDrag";
import type { FormBlock } from "../../types/template";

export interface InlineEditState {
  uid: string;
  field: "label" | "description";
}

interface BlockCardProps {
  block: FormBlock;
  index: number;
  totalBlocks: number;
  mode: CanvasMode;
  isSelected: boolean;
  isPulsing: boolean;
  reorder: ReturnType<typeof createReorderDrag>;
  inlineEdit: InlineEditState | null;
  testValue: string | string[] | undefined;
  testError: string | undefined;
  testTextareaPreview: boolean;
  testChecks: Record<string, boolean>;
  testUploads: string[];
  onSelect: (uid: string) => void;
  onHover: (uid: string | null) => void;
  onMoveBlock: (fromIndex: number, toIndex: number) => void;
  onDuplicateBlock: (index: number) => void;
  onDeleteBlock: (index: number) => void;
  onStartInlineEdit: (state: InlineEditState) => void;
  onCommitInlineEdit: (uid: string, field: "label" | "description", value: string) => void;
  onCancelInlineEdit: () => void;
  onSetTestValue: (uid: string, value: string | string[]) => void;
  onSetTestCheck: (optId: string, checked: boolean) => void;
  onSetTestUploads: (uid: string, files: string[] | null) => void;
  onSetTestTextareaTab: (uid: string, tab: "write" | "preview") => void;
}

const stopPointerDown = (e: PointerEvent | MouseEvent) => {
  e.preventDefault();
  e.stopPropagation();
};

export default function BlockCard(props: BlockCardProps) {
  const isEdit = () => props.mode === "edit";
  const isDragging = () => props.reorder.dragFrom() === props.index;
  const isGrabbed = () => props.reorder.keyboardGrabbedIndex() === props.index;
  const isEditingLabel = () =>
    props.inlineEdit?.uid === props.block.uid && props.inlineEdit?.field === "label";
  const isEditingDesc = () =>
    props.inlineEdit?.uid === props.block.uid && props.inlineEdit?.field === "description";

  const testTextVal = () =>
    typeof props.testValue === "string" ? props.testValue : props.block.value || "";

  const nonEmptyOptions = () => props.block.options.filter((o) => o.trim());

  const handleCardKeyDown = (e: KeyboardEvent) => {
    if (!isEdit()) return;
    if (e.target === e.currentTarget && e.key === "Enter") {
      e.preventDefault();
      props.onSelect(props.block.uid);
    } else if (e.target === e.currentTarget && e.key === " ") {
      e.preventDefault();
    } else if (e.altKey && e.key === "ArrowUp") {
      e.preventDefault();
      if (props.index > 0) props.onMoveBlock(props.index, props.index - 1);
    } else if (e.altKey && e.key === "ArrowDown") {
      e.preventDefault();
      if (props.index < props.totalBlocks - 1) props.onMoveBlock(props.index, props.index + 1);
    } else if (
      e.target === e.currentTarget &&
      e.key === "F2" &&
      props.block.type !== "markdown"
    ) {
      e.preventDefault();
      props.onStartInlineEdit({ uid: props.block.uid, field: "label" });
    } else if (
      e.target === e.currentTarget &&
      (e.key === "Delete" || e.key === "Backspace")
    ) {
      e.preventDefault();
      props.onDeleteBlock(props.index);
    } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "d") {
      const target = e.target as HTMLElement;
      if (!(target instanceof HTMLInputElement) && !(target instanceof HTMLTextAreaElement)) {
        e.preventDefault();
        props.onDuplicateBlock(props.index);
      }
    }
  };

  return (
    <div
      ref={(el) => props.reorder.setItemRef(props.index, el)}
      id={`block-card-${props.block.uid}`}
      data-block-index={props.index}
      role={isEdit() ? "group" : undefined}
      aria-current={isEdit() && props.isSelected ? "true" : undefined}
      aria-label={
        isEdit() ? `${props.block.type} field: ${props.block.label || "Untitled"}` : undefined
      }
      tabindex={isEdit() ? 0 : undefined}
      onClick={(e) => {
        e.stopPropagation();
        if (isEdit()) props.onSelect(props.block.uid);
      }}
      onMouseEnter={() => isEdit() && props.onHover(props.block.uid)}
      onMouseLeave={() => isEdit() && props.onHover(null)}
      onKeyDown={handleCardKeyDown}
      onKeyUp={(e) => {
        if (isEdit() && e.target === e.currentTarget && e.key === " ") {
          props.onSelect(props.block.uid);
        }
      }}
      class={`animate-card-in group relative rounded-lg p-3 -mx-3 transition-all duration-150 outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis ${
        props.isPulsing ? "animate-focus-pulse " : ""
      }${isDragging() || isGrabbed() ? "opacity-60 ring-2 ring-accent-emphasis scale-[0.99] " : ""}${
        props.isSelected
          ? "ring-2 ring-accent-emphasis bg-accent-subtle/20"
          : isEdit()
            ? "hover:ring-1 hover:ring-border-default dark:hover:ring-border-default cursor-pointer"
            : ""
      }`}
    >
      {/* Floating Top-Right Pill */}
      <Show when={isEdit()}>
        <div
          role="toolbar"
          aria-label={`Actions for ${props.block.label || props.block.type}`}
          onClick={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          class={`absolute -top-3.5 md:-top-3 right-2 z-20 flex items-center gap-0.5 px-1 py-0.5 rounded-lg border border-border-default bg-canvas-overlay/95 backdrop-blur-sm shadow-md transition-opacity duration-150 ${
            props.isSelected || isGrabbed()
              ? "opacity-100"
              : "opacity-0 group-hover:opacity-100 group-has-[:focus-visible]:opacity-100"
          }`}
        >
          <button
            ref={(el) => props.reorder.setHandleRef(props.index, el)}
            type="button"
            title="Drag or press Space + Arrow keys to reorder"
            aria-label={`Reorder: ${props.block.label || props.block.type}`}
            aria-pressed={isGrabbed()}
            aria-describedby="canvas-reorder-instructions"
            onPointerDown={(e) => props.reorder.startDrag(e, props.index)}
            onKeyDown={(e) => props.reorder.handleKeyDown(e, props.index)}
            onBlur={() => props.reorder.handleBlur(props.index)}
            class={`h-8 w-8 md:h-6 md:w-6 inline-flex items-center justify-center rounded cursor-grab active:cursor-grabbing touch-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis ${
              isGrabbed()
                ? "bg-accent-emphasis text-fg-on-emphasis"
                : "text-fg-muted hover:text-fg-default hover:bg-canvas-subtle dark:text-fg-muted dark:hover:text-fg-default dark:hover:bg-canvas-subtle"
            }`}
          >
            <GripVerticalIcon size={13} />
          </button>
          <button
            type="button"
            disabled={props.index === 0}
            title="Move up (Alt+Up)"
            aria-label="Move field up"
            onPointerDown={stopPointerDown}
            onMouseDown={stopPointerDown}
            onClick={(e) => {
              e.stopPropagation();
              props.onMoveBlock(props.index, props.index - 1);
            }}
            class="h-8 w-8 md:h-6 md:w-6 inline-flex items-center justify-center rounded text-fg-muted hover:text-fg-default hover:bg-canvas-subtle disabled:opacity-30 disabled:cursor-not-allowed disabled:pointer-events-none dark:text-fg-muted dark:hover:bg-canvas-subtle transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis"
          >
            <ArrowUpIcon size={12} />
          </button>
          <button
            type="button"
            disabled={props.index === props.totalBlocks - 1}
            title="Move down (Alt+Down)"
            aria-label="Move field down"
            onPointerDown={stopPointerDown}
            onMouseDown={stopPointerDown}
            onClick={(e) => {
              e.stopPropagation();
              props.onMoveBlock(props.index, props.index + 1);
            }}
            class="h-8 w-8 md:h-6 md:w-6 inline-flex items-center justify-center rounded text-fg-muted hover:text-fg-default hover:bg-canvas-subtle disabled:opacity-30 disabled:cursor-not-allowed disabled:pointer-events-none dark:text-fg-muted dark:hover:bg-canvas-subtle transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis"
          >
            <ArrowDownIcon size={12} />
          </button>
          <button
            type="button"
            title="Duplicate (Cmd+D)"
            aria-label="Duplicate field"
            onPointerDown={stopPointerDown}
            onMouseDown={stopPointerDown}
            onClick={(e) => {
              e.stopPropagation();
              props.onDuplicateBlock(props.index);
            }}
            class="h-8 w-8 md:h-6 md:w-6 inline-flex items-center justify-center rounded text-fg-muted hover:text-fg-default hover:bg-canvas-subtle dark:text-fg-muted dark:hover:bg-canvas-subtle transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis"
          >
            <CopyPlusIcon size={12} />
          </button>
          <div class="w-px h-3.5 bg-border-default mx-0.5" aria-hidden="true" />
          <button
            type="button"
            title="Delete field"
            aria-label="Delete field"
            onPointerDown={stopPointerDown}
            onMouseDown={stopPointerDown}
            onClick={(e) => {
              e.stopPropagation();
              e.currentTarget.blur();
              props.onDeleteBlock(props.index);
            }}
            class="h-8 w-8 md:h-6 md:w-6 inline-flex items-center justify-center rounded text-danger-fg hover:bg-danger-subtle transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis"
          >
            <TrashIcon size={12} />
          </button>
        </div>
      </Show>

      {/* MARKDOWN BLOCK */}
      <Show when={props.block.type === "markdown"}>
        <Show
          when={props.block.value.trim()}
          fallback={
            <p class="text-xs italic text-fg-muted">
              Empty markdown notice — edit content in the right inspector
            </p>
          }
        >
          <MarkdownPreview content={props.block.value} />
        </Show>
      </Show>

      {/* NON-MARKDOWN BLOCKS */}
      <Show when={props.block.type !== "markdown"}>
        <div class="space-y-1.5">
          {/* Label */}
          <Show
            when={isEditingLabel()}
            fallback={
              <div
                onDblClick={(e) => {
                  if (!isEdit()) return;
                  e.stopPropagation();
                  props.onStartInlineEdit({ uid: props.block.uid, field: "label" });
                }}
                title={isEdit() ? "Double-click to rename inline" : undefined}
                class="text-[13.5px] font-semibold text-fg-default flex items-center gap-1"
              >
                <span>{props.block.label || `Untitled ${props.block.type}`}</span>
                <Show when={props.block.required && props.block.type !== "checkboxes"}>
                  <span class="text-danger-fg">*</span>
                </Show>
              </div>
            }
          >
            <InlineEditInput
              initialValue={props.block.label}
              class="w-full text-[13.5px] font-semibold bg-transparent border-b border-accent-emphasis text-fg-default outline-none pb-0.5"
              onCommit={(val) => props.onCommitInlineEdit(props.block.uid, "label", val)}
              onCancel={props.onCancelInlineEdit}
            />
          </Show>

          {/* Description */}
          <Show when={isEditingDesc() || props.block.description || props.isSelected}>
            <Show
              when={isEditingDesc()}
              fallback={
                <p
                  onDblClick={(e) => {
                    if (!isEdit()) return;
                    e.stopPropagation();
                    props.onStartInlineEdit({ uid: props.block.uid, field: "description" });
                  }}
                  title={isEdit() ? "Double-click to edit description" : undefined}
                  class={`text-[12px] ${
                    props.block.description ? "text-fg-muted" : "text-fg-muted italic"
                  }`}
                >
                  {props.block.description || "Double-click to add description..."}
                </p>
              }
            >
              <InlineEditInput
                initialValue={props.block.description}
                class="w-full text-[12px] bg-transparent border-b border-accent-emphasis text-fg-muted outline-none pb-0.5"
                onCommit={(val) => props.onCommitInlineEdit(props.block.uid, "description", val)}
                onCancel={props.onCancelInlineEdit}
              />
            </Show>
          </Show>

          {/* INPUT CONTROL */}
          <Show when={props.block.type === "input"}>
            <input
              id={`test-field-${props.block.uid}`}
              type="text"
              aria-label={props.block.label || "Text input field"}
              aria-invalid={props.mode === "test" && props.testError ? "true" : undefined}
              aria-describedby={
                props.mode === "test" && props.testError ? `test-err-${props.block.uid}` : undefined
              }
              readOnly={isEdit()}
              tabIndex={isEdit() ? -1 : undefined}
              value={isEdit() ? props.block.value : testTextVal()}
              placeholder={props.block.placeholder}
              onInput={(e) => {
                if (isEdit()) return;
                props.onSetTestValue(props.block.uid, e.currentTarget.value);
              }}
              class={`w-full h-8 px-2.5 text-[13px] rounded-md border border-border-default bg-canvas-default text-fg-default ${
                isEdit()
                  ? "pointer-events-none"
                  : "cursor-text focus:outline-none focus:border-accent-emphasis focus:ring-2 focus:ring-accent-emphasis/20"
              }`}
            />
            <Show when={props.block.minLength && props.block.minLength > 0}>
              <div class="text-[11px] text-fg-muted">
                Minimum {props.block.minLength} characters
              </div>
            </Show>
          </Show>

          {/* TEXTAREA CONTROL */}
          <Show when={props.block.type === "textarea"}>
            <div class="rounded-md border border-border-default overflow-hidden bg-canvas-default">
              <Show when={!props.block.render}>
                <div class="px-2 pt-1.5 bg-canvas-subtle border-b border-border-default flex items-center justify-between">
                  <div class="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={isEdit()}
                      tabIndex={isEdit() ? -1 : undefined}
                      onClick={() => props.onSetTestTextareaTab(props.block.uid, "write")}
                      class={`relative px-2.5 py-1 text-xs rounded-t-md ${
                        !props.testTextareaPreview
                          ? "bg-canvas-default font-medium text-fg-default"
                          : "text-fg-muted"
                      }`}
                    >
                      Write
                      <Show when={!props.testTextareaPreview}>
                        <span class="absolute inset-x-0 bottom-0 h-0.5 bg-danger-muted" />
                      </Show>
                    </button>
                    <button
                      type="button"
                      disabled={isEdit()}
                      tabIndex={isEdit() ? -1 : undefined}
                      onClick={() => props.onSetTestTextareaTab(props.block.uid, "preview")}
                      class={`relative px-2.5 py-1 text-xs rounded-t-md ${
                        props.testTextareaPreview
                          ? "bg-canvas-default font-medium text-fg-default"
                          : "text-fg-muted"
                      }`}
                    >
                      Preview
                      <Show when={props.testTextareaPreview}>
                        <span class="absolute inset-x-0 bottom-0 h-0.5 bg-danger-muted" />
                      </Show>
                    </button>
                  </div>
                  <span class="text-[10.5px] text-fg-muted pr-1">Markdown supported</span>
                </div>
              </Show>

              <Show when={Boolean(props.block.render)}>
                <div class="px-2.5 py-1 bg-canvas-subtle border-b border-border-default flex items-center justify-between text-[11px]">
                  <span class="font-mono text-fg-muted">render: {props.block.render}</span>
                  <button
                    type="button"
                    disabled={isEdit()}
                    tabIndex={isEdit() ? -1 : undefined}
                    onClick={() =>
                      props.onSetTestTextareaTab(
                        props.block.uid,
                        props.testTextareaPreview ? "write" : "preview"
                      )
                    }
                    class="text-accent-fg hover:underline disabled:opacity-50 cursor-pointer"
                  >
                    {props.testTextareaPreview ? "Edit raw" : "Preview fenced block"}
                  </button>
                </div>
              </Show>

              <Show
                when={!isEdit() && props.testTextareaPreview}
                fallback={
                  <textarea
                    id={`test-field-${props.block.uid}`}
                    rows={4}
                    aria-label={props.block.label || "Textarea field"}
                    aria-invalid={props.mode === "test" && props.testError ? "true" : undefined}
                    aria-describedby={
                      props.mode === "test" && props.testError
                        ? `test-err-${props.block.uid}`
                        : undefined
                    }
                    readOnly={isEdit()}
                    tabIndex={isEdit() ? -1 : undefined}
                    value={isEdit() ? props.block.value : testTextVal()}
                    placeholder={props.block.placeholder}
                    onInput={(e) => {
                      if (isEdit()) return;
                      props.onSetTestValue(props.block.uid, e.currentTarget.value);
                    }}
                    class={`w-full px-2.5 py-2 text-[13px] bg-transparent text-fg-default focus:outline-none ${
                      isEdit() ? "pointer-events-none " : "cursor-text "
                    }${props.block.render ? "font-mono text-xs" : ""}`}
                  />
                }
              >
                <div class="p-3 min-h-[96px]">
                  <Show
                    when={props.block.render}
                    fallback={<MarkdownPreview content={testTextVal()} />}
                  >
                    <pre class="p-2.5 rounded-md bg-canvas-subtle border border-border-default font-mono text-xs overflow-x-auto">
                      <div class="text-[10px] text-fg-muted mb-1">```{props.block.render}</div>
                      <code>{testTextVal() || "(empty)"}</code>
                    </pre>
                  </Show>
                </div>
              </Show>

              <Show when={!props.block.render}>
                <div class="px-2.5 py-1.5 border-t border-dashed border-border-default text-[11px] text-fg-muted flex items-center gap-1.5">
                  <PaperclipIcon size={11} />
                  <span>Attach files by dragging & dropping or pasting.</span>
                </div>
              </Show>
            </div>
          </Show>

          {/* DROPDOWN CONTROL */}
          <Show when={props.block.type === "dropdown"}>
            <Show
              when={props.block.multiple}
              fallback={
                <select
                  id={`test-field-${props.block.uid}`}
                  aria-label={props.block.label || "Dropdown field"}
                  aria-invalid={props.mode === "test" && props.testError ? "true" : undefined}
                  aria-describedby={
                    props.mode === "test" && props.testError
                      ? `test-err-${props.block.uid}`
                      : undefined
                  }
                  disabled={isEdit()}
                  tabIndex={isEdit() ? -1 : undefined}
                  value={
                    typeof props.testValue === "string"
                      ? props.testValue
                      : props.block.defaultIndex !== null &&
                          props.block.options[props.block.defaultIndex]
                        ? props.block.options[props.block.defaultIndex]
                        : ""
                  }
                  onChange={(e) => {
                    if (isEdit()) return;
                    props.onSetTestValue(props.block.uid, e.currentTarget.value);
                  }}
                  class={`h-8 px-2.5 text-[13px] rounded-md border border-border-default bg-canvas-subtle text-fg-default min-w-[200px] ${
                    isEdit() ? "pointer-events-none" : ""
                  }`}
                >
                  <Show when={props.block.defaultIndex === null}>
                    <option value="">None</option>
                  </Show>
                  <For each={nonEmptyOptions()}>
                    {(opt) => <option value={opt}>{opt}</option>}
                  </For>
                </select>
              }
            >
              <div class="flex flex-wrap gap-1.5 pt-0.5">
                <For each={nonEmptyOptions()}>
                  {(opt) => {
                    const selected = () =>
                      Array.isArray(props.testValue) && props.testValue.includes(opt);
                    return (
                      <button
                        type="button"
                        disabled={isEdit()}
                        onClick={() => {
                          if (isEdit()) return;
                          const cur = Array.isArray(props.testValue) ? props.testValue : [];
                          const next = cur.includes(opt)
                            ? cur.filter((x) => x !== opt)
                            : [...cur, opt];
                          props.onSetTestValue(props.block.uid, next);
                        }}
                        class={`px-2.5 py-1 rounded-md text-xs border transition-colors ${
                          selected()
                            ? "bg-accent-emphasis text-fg-on-emphasis border-accent-emphasis"
                            : "bg-canvas-subtle text-fg-default border-border-default"
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  }}
                </For>
              </div>
            </Show>
          </Show>

          {/* CHECKBOXES CONTROL */}
          <Show when={props.block.type === "checkboxes"}>
            <div class="space-y-1.5 pt-0.5">
              <For each={props.block.checkboxOptions.filter((c) => c.label.trim())}>
                {(opt) => (
                  <label
                    class={`flex items-start gap-2 text-[13px] text-fg-default ${
                      isEdit() ? "pointer-events-none" : "cursor-pointer"
                    }`}
                  >
                    <input
                      type="checkbox"
                      disabled={isEdit()}
                      checked={Boolean(props.testChecks[opt.id])}
                      onChange={(e) => {
                        if (isEdit()) return;
                        props.onSetTestCheck(opt.id, e.currentTarget.checked);
                      }}
                      class="mt-1 rounded border-border-default accent-success-emphasis cursor-pointer"
                    />
                    <span class="flex items-center flex-wrap gap-1">
                      <MarkdownPreview content={opt.label} class="inline" />
                      <Show when={opt.required}>
                        <span class="text-danger-fg">*</span>
                      </Show>
                    </span>
                  </label>
                )}
              </For>
            </div>
          </Show>

          {/* FILE UPLOAD CONTROL */}
          <Show when={props.block.type === "upload"}>
            <label
              class={`block rounded-md border border-dashed border-neutral-muted dark:border-border-default bg-canvas-subtle/70 dark:bg-canvas-subtle/60 p-4 text-center transition-colors ${
                isEdit()
                  ? "pointer-events-none"
                  : "cursor-pointer hover:border-accent-emphasis"
              }`}
            >
              <Show when={!isEdit()}>
                <input
                  type="file"
                  multiple
                  accept={props.block.accept || undefined}
                  class="sr-only"
                  onChange={(e) => {
                    const list = Array.from(e.currentTarget.files || []).map((f) => f.name);
                    props.onSetTestUploads(props.block.uid, list);
                  }}
                />
              </Show>
              <div class="flex flex-col items-center gap-1 text-xs text-fg-muted">
                <PaperclipIcon size={15} />
                <Show
                  when={props.testUploads.length > 0}
                  fallback={
                    <span>
                      Drop files here or click to attach
                      <Show when={props.block.accept.trim()}>
                        <span class="font-mono text-[11px] ml-1">({props.block.accept})</span>
                      </Show>
                    </span>
                  }
                >
                  <span class="font-mono text-fg-default inline-flex items-center gap-2">
                    <span>Attached: {props.testUploads.join(", ")}</span>
                    <Show when={!isEdit()}>
                      <button
                        type="button"
                        aria-label="Clear attached files"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          props.onSetTestUploads(props.block.uid, null);
                        }}
                        class="min-h-6 min-w-6 inline-flex items-center justify-center rounded hover:bg-canvas-inset dark:hover:bg-border-default text-fg-muted cursor-pointer"
                      >
                        <XIcon size={12} />
                      </button>
                    </Show>
                  </span>
                </Show>
              </div>
            </label>
          </Show>

          {/* Test Mode Validation Message */}
          <Show when={props.mode === "test" && props.testError}>
            <p
              id={`test-err-${props.block.uid}`}
              role="alert"
              class="text-xs text-danger-fg flex items-center gap-1 pt-0.5"
            >
              <CircleExclamationIcon size={12} />
              <span>{props.testError}</span>
            </p>
          </Show>
        </div>
      </Show>
    </div>
  );
}
