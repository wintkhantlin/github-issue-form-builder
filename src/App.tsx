import { createEffect, createMemo, createSignal, lazy, onCleanup, onMount, Show, Suspense } from "solid-js";
import type { Component } from "solid-js";
import UndoIcon from "lucide-solid/icons/undo-2";
import XIcon from "lucide-solid/icons/x";
import TopBar from "./components/TopBar";
import { BLOCK_CATALOG, BlockTypeIcon } from "./components/BlockMeta";
import CanvasPane, { type CanvasMode } from "./components/CanvasPane";
import InspectorRail, { type RailTab } from "./components/InspectorRail";
import Button from "./components/ui/Button";
import { trackVisit } from "./lib/abacus";
import {
  createDefaultWorkspace,
  createEmptyConfigData,
  createEmptyMarkdownData,
  createEmptyYamlData,
  createWorkspaceFileFromPreset,
  PRESET_TEMPLATES,
} from "./data/presets";
import { validateWorkspaceFile } from "./utils/validator";
import { decodeDraftHash } from "./utils/shareHash";
import { prefersReducedMotion } from "./utils/focusTrap";
import { createCopyFeedback, createTimeout } from "./utils/timers";
import { createPopupStack } from "./utils/popupStack";
import { announce, assertiveAnnouncement, politeAnnouncement } from "./utils/announcer";
import {
  createEmptyBlock,
  dedupeSlug,
  nextUid,
  parseConfigYaml,
  parseMarkdownTemplate,
  parseYamlToTemplateData,
  serializeWorkspaceFile,
  serializeYamlWithRanges,
} from "./utils/yamlEngine";
import type {
  BlockType,
  ConfigTemplateData,
  FormBlock,
  MarkdownTemplateData,
  ValidationIssue,
  WorkspaceFile,
  YamlTemplateData,
} from "./types/template";

const TemplateGalleryModal = lazy(() => import("./components/TemplateGalleryModal"));
const ExportModal = lazy(() => import("./components/ExportModal"));
const ShortcutsModal = lazy(() => import("./components/ShortcutsModal"));
import QuickInsertModal from "./components/QuickInsertModal";

const MAX_HISTORY = 40;
const STORAGE_KEY = "gitg:workspace-v3";
const THEME_STORAGE_KEY = "gitg:theme";
type ThemeScheme = "light" | "dark";

function cloneFiles(files: WorkspaceFile[]): WorkspaceFile[] {
  return structuredClone(files);
}

function readStoredThemeOverride(): ThemeScheme | null {
  try {
    const urlTheme = new URLSearchParams(window.location.search).get("theme");
    if (urlTheme === "light" || urlTheme === "dark") return urlTheme;
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    // ignore storage access errors
  }
  return null;
}

function loadInitialWorkspace(): { files: WorkspaceFile[]; activeId: string } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { files?: WorkspaceFile[]; activeId?: string };
      if (Array.isArray(parsed.files) && parsed.files.length > 0) {
        return {
          files: parsed.files,
          activeId:
            parsed.activeId && parsed.files.some((f) => f.id === parsed.activeId)
              ? parsed.activeId
              : parsed.files[0].id,
        };
      }
    }
  } catch {
    // ignore corrupt localStorage
  }
  const defaults = createDefaultWorkspace();
  return { files: defaults, activeId: defaults[0].id };
}

const App: Component = () => {
  const initial = loadInitialWorkspace();
  const [files, setFiles] = createSignal<WorkspaceFile[]>(initial.files);
  const [activeFileId, setActiveFileId] = createSignal<string>(initial.activeId);

  // Shared draft protection state (prevents silent overwrite of localStorage)
  const [viewingSharedDraft, setViewingSharedDraft] = createSignal(false);
  const [saveStatus, setSaveStatus] = createSignal<"saved" | "saving" | "draft">("saved");

  // Undo/Redo stacks
  const [undoStack, setUndoStack] = createSignal<WorkspaceFile[][]>([]);
  const [redoStack, setRedoStack] = createSignal<WorkspaceFile[][]>([]);

  // Abacus total visited counter state
  const [visitCount, setVisitCount] = createSignal<number | null>(null);

  // WCAG 2.1.4: Single-character key shortcuts (/ and ?) can be disabled by user
  const SINGLE_KEY_STORAGE = "gitg:single-key-shortcuts";
  const [singleKeyShortcuts, setSingleKeyShortcuts] = createSignal<boolean>((() => {
    try {
      return localStorage.getItem(SINGLE_KEY_STORAGE) !== "false";
    } catch {
      return true;
    }
  })());
  const toggleSingleKeyShortcuts = (enabled: boolean) => {
    setSingleKeyShortcuts(enabled);
    try {
      localStorage.setItem(SINGLE_KEY_STORAGE, String(enabled));
    } catch {
      // ignore storage errors
    }
    announce(enabled ? "Single-key shortcuts enabled" : "Single-key shortcuts disabled");
  };

  // Theme state (system default via prefers-color-scheme, plus optional localStorage override)
  const colorSchemeMedia = window.matchMedia("(prefers-color-scheme: dark)");
  const [systemTheme, setSystemTheme] = createSignal<ThemeScheme>(
    colorSchemeMedia.matches ? "dark" : "light"
  );
  const [themeOverride, setThemeOverride] = createSignal<ThemeScheme | null>(
    readStoredThemeOverride()
  );
  const theme = createMemo<ThemeScheme>(() => themeOverride() ?? systemTheme());

  createEffect(() => {
    const override = themeOverride();
    const resolved = theme();
    const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
    if (meta) {
      meta.content = override ?? "light dark";
    }
    document.documentElement.classList.toggle("dark", resolved === "dark");
  });

  const handleToggleTheme = () => {
    const target: ThemeScheme = theme() === "dark" ? "light" : "dark";
    const sys: ThemeScheme = colorSchemeMedia.matches ? "dark" : "light";
    try {
      if (target === sys) {
        localStorage.removeItem(THEME_STORAGE_KEY);
        setThemeOverride(null);
      } else {
        localStorage.setItem(THEME_STORAGE_KEY, target);
        setThemeOverride(target);
      }
    } catch {
      setThemeOverride(target === sys ? null : target);
    }
  };

  // Debounced auto-save to localStorage (paused while previewing an unsaved #draft= link)
  const saveTimeout = createTimeout();
  const flushWorkspaceToStorage = () => {
    if (viewingSharedDraft()) return;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ files: files(), activeId: activeFileId() })
      );
      setSaveStatus("saved");
    } catch {
      // ignore storage quota errors
    }
  };

  createEffect(() => {
    files();
    activeFileId();
    if (viewingSharedDraft()) {
      setSaveStatus("draft");
      return;
    }
    setSaveStatus("saving");
    saveTimeout.schedule(flushWorkspaceToStorage, 450);
  });

  let stopPaletteDrag: (() => void) | null = null;

  onMount(() => {
    const onSystemThemeChange = (e: MediaQueryListEvent) => {
      setSystemTheme(e.matches ? "dark" : "light");
    };
    const onStorageChange = (e: StorageEvent) => {
      if (e.key !== THEME_STORAGE_KEY && e.key !== null) return;
      const next = e.newValue === "light" || e.newValue === "dark" ? e.newValue : null;
      setThemeOverride(next);
    };
    colorSchemeMedia.addEventListener("change", onSystemThemeChange);
    window.addEventListener("storage", onStorageChange);
    window.addEventListener("beforeunload", flushWorkspaceToStorage);

    // Abacus total visited tracking (increments in prod with session guard, reads in dev)
    trackVisit()
      .then((val) => {
        if (typeof val === "number") setVisitCount(val);
      })
      .catch(() => {});

    onCleanup(() => {
      stopPaletteDrag?.();
      colorSchemeMedia.removeEventListener("change", onSystemThemeChange);
      window.removeEventListener("storage", onStorageChange);
      window.removeEventListener("beforeunload", flushWorkspaceToStorage);
    });
  });

  // Canvas & Inspector state
  const [mode, setMode] = createSignal<CanvasMode>("edit");
  const [railTab, setRailTab] = createSignal<RailTab>("metadata");

  // Popup LIFO Stack (Gallery, Export, QuickInsert, Shortcuts, MobileDrawer)
  const popups = createPopupStack();
  const mobileInspectorOpen = () => popups.isOpen("mobileInspector");
  const galleryOpen = () => popups.isOpen("gallery");
  const exportOpen = () => popups.isOpen("export");
  const quickInsertOpen = () => popups.isOpen("quickInsert");
  const shortcutsOpen = () => popups.isOpen("shortcuts");

  // Selection, hover, & jump-pulse state
  const [selectedBlockUid, setSelectedBlockUid] = createSignal<string | null>(null);
  const [hoveredBlockUid, setHoveredBlockUid] = createSignal<string | null>(null);
  const [pulsingUid, setPulsingUid] = createSignal<string | null>(null);
  const [forceAdvancedSignal, setForceAdvancedSignal] = createSignal(0);
  const [forceAssigneesSignal, setForceAssigneesSignal] = createSignal(0);
  const [copied, copyCode] = createCopyFeedback(1800);

  // Slim bottom Undo toast (for deleted fields and closed tabs)
  const [undoToast, setUndoToast] = createSignal<{ message: string } | null>(null);
  const undoToastTimeout = createTimeout();
  const showUndoToast = (message: string) => {
    setUndoToast({ message });
    undoToastTimeout.schedule(() => setUndoToast(null), 5000);
  };

  // Pointer drag state for dragging blocks from Sidebar Palette onto Canvas
  const [paletteDrag, setPaletteDrag] = createSignal<{
    type: BlockType;
    clientX: number;
    clientY: number;
    targetSlot: number | null;
  } | null>(null);

  const handleStartPaletteDrag = (type: BlockType, e: PointerEvent) => {
    e.preventDefault();
    stopPaletteDrag?.();
    const startX = e.clientX;
    const startY = e.clientY;
    let dragging = false;
    let cachedZoneRect: DOMRect | null = null;
    let cachedMidpoints: number[] = [];

    const cacheCanvasGeometry = () => {
      const zone = document.querySelector("[data-canvas-dropzone]") as HTMLElement | null;
      if (!zone) {
        cachedZoneRect = null;
        cachedMidpoints = [];
        return;
      }
      cachedZoneRect = zone.getBoundingClientRect();
      const cards = Array.from(zone.querySelectorAll("[data-block-index]")) as HTMLElement[];
      cachedMidpoints = cards.map((el) => {
        const r = el.getBoundingClientRect();
        return r.top + r.height / 2;
      });
    };

    const getSlotFromCache = (clientX: number, clientY: number): number | null => {
      if (!cachedZoneRect) return null;
      if (
        clientX < cachedZoneRect.left ||
        clientX > cachedZoneRect.right ||
        clientY < cachedZoneRect.top ||
        clientY > cachedZoneRect.bottom
      ) {
        return null;
      }
      for (let i = 0; i < cachedMidpoints.length; i++) {
        if (clientY < cachedMidpoints[i]) return i;
      }
      return cachedMidpoints.length;
    };

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (!dragging && Math.hypot(dx, dy) < 5) return;
      if (!dragging) {
        dragging = true;
        popups.remove("mobileInspector");
        if (mode() !== "edit") setMode("edit");
        requestAnimationFrame(cacheCanvasGeometry);
        cacheCanvasGeometry();
      }
      const targetSlot = getSlotFromCache(ev.clientX, ev.clientY);
      setPaletteDrag({ type, clientX: ev.clientX, clientY: ev.clientY, targetSlot });
    };

    const cleanup = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      stopPaletteDrag = null;
    };

    const onUp = (ev: PointerEvent) => {
      cleanup();

      if (!dragging) {
        handleInsertBlock(type);
        return;
      }
      const slot = getSlotFromCache(ev.clientX, ev.clientY);
      setPaletteDrag(null);
      if (slot !== null) {
        handleInsertBlock(type, slot);
      }
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    stopPaletteDrag = cleanup;
  };

  const pulseTimeout = createTimeout();
  const triggerPulse = (uid: string) => {
    pulseTimeout.clear();
    setPulsingUid(null);
    requestAnimationFrame(() => {
      setPulsingUid(uid);
      pulseTimeout.schedule(() => setPulsingUid(null), 700);
    });
  };

  const scrollBehavior = (): ScrollBehavior => (prefersReducedMotion() ? "auto" : "smooth");

  const activeFile = createMemo(
    () => files().find((f) => f.id === activeFileId()) || files()[0]
  );

  // Sync document.title for browser history, tabs, and screen readers
  createEffect(() => {
    const f = activeFile();
    if (f) {
      document.title = `${f.filename} — GitHub Issue Form Builder`;
    }
  });

  // Sync Inspector tab when selecting / deselecting a field
  const selectBlock = (uid: string | null) => {
    setSelectedBlockUid(uid);
    if (uid) {
      setRailTab("field");
    } else if (railTab() === "field") {
      setRailTab("metadata");
    }
  };

  const handleSelectFile = (id: string) => {
    setActiveFileId(id);
    selectBlock(null);
  };

  // Real-time reactive validation strictly synchronized with inline field errors and footer status
  const validatedIssues = createMemo<ValidationIssue[]>(() => {
    return validateWorkspaceFile(activeFile(), files());
  });

  const runValidationNow = () => {
    // Kept for interface compatibility with InspectorRail
  };

  const issueCount = createMemo(() => ({
    errors: validatedIssues().filter((i) => i.severity === "error").length,
    warnings: validatedIssues().filter((i) => i.severity === "warning").length,
  }));

  let lastUndoCommitAt = 0;
  const commitFilesChange = (
    updater: (prev: WorkspaceFile[]) => WorkspaceFile[],
    recordHistory: boolean | "coalesce" = true
  ) => {
    if (recordHistory === true) {
      lastUndoCommitAt = Date.now();
      setUndoStack((u) => [...u.slice(-(MAX_HISTORY - 1)), cloneFiles(files())]);
      setRedoStack([]);
    } else if (recordHistory === "coalesce") {
      const now = Date.now();
      if (now - lastUndoCommitAt > 600) {
        setUndoStack((u) => [...u.slice(-(MAX_HISTORY - 1)), cloneFiles(files())]);
        setRedoStack([]);
      }
      lastUndoCommitAt = now;
    }
    setFiles(updater);
  };

  const handleUndo = () => {
    const u = undoStack();
    if (u.length === 0) return;
    const previous = u[u.length - 1];
    setRedoStack((r) => [...r, cloneFiles(files())]);
    setUndoStack(u.slice(0, -1));
    setFiles(previous);
    setUndoToast(null);
    if (!previous.some((f) => f.id === activeFileId()) && previous[0]) {
      setActiveFileId(previous[0].id);
    }
    requestAnimationFrame(runValidationNow);
  };

  const handleRedo = () => {
    const r = redoStack();
    if (r.length === 0) return;
    const next = r[r.length - 1];
    setUndoStack((u) => [...u, cloneFiles(files())]);
    setRedoStack(r.slice(0, -1));
    setFiles(next);
    if (!next.some((f) => f.id === activeFileId()) && next[0]) {
      setActiveFileId(next[0].id);
    }
    requestAnimationFrame(runValidationNow);
  };

  const updateActiveFile = (
    updater: (file: WorkspaceFile) => WorkspaceFile,
    recordHistory: boolean | "coalesce" = true
  ) => {
    const id = activeFile().id;
    commitFilesChange((prev) => prev.map((f) => (f.id === id ? updater(f) : f)), recordHistory);
  };

  const handleUpdateYaml = (updater: (prev: YamlTemplateData) => YamlTemplateData) => {
    updateActiveFile((f) => ({ ...f, yaml: updater(f.yaml) }), "coalesce");
  };

  const handleUpdateMarkdown = (updater: (prev: MarkdownTemplateData) => MarkdownTemplateData) => {
    updateActiveFile((f) => ({ ...f, markdown: updater(f.markdown) }), "coalesce");
  };

  const handleUpdateConfig = (updater: (prev: ConfigTemplateData) => ConfigTemplateData) => {
    updateActiveFile((f) => ({ ...f, config: updater(f.config) }), "coalesce");
  };

  const insertBlockInstance = (block: FormBlock, atIndex?: number) => {
    if (activeFile().kind !== "yaml") return;
    handleUpdateYaml((prev) => {
      const nextBody = [...prev.body];
      if (atIndex !== undefined && atIndex >= 0 && atIndex <= nextBody.length) {
        nextBody.splice(atIndex, 0, block);
      } else {
        nextBody.push(block);
      }
      return { ...prev, body: nextBody };
    });
    selectBlock(block.uid);
    setMode("edit");
    popups.remove("mobileInspector");
    requestAnimationFrame(() => {
      const card = document.getElementById(`block-card-${block.uid}`);
      card?.scrollIntoView({
        behavior: scrollBehavior(),
        block: "center",
      });
      card?.focus({ preventScroll: true });
      triggerPulse(block.uid);
      runValidationNow();
    });
  };

  const handleInsertBlock = (type: BlockType, atIndex?: number) => {
    if (activeFile().kind !== "yaml") return;
    const block = createEmptyBlock(type, activeFile().yaml.body.length, activeFile().yaml.body);
    insertBlockInstance(block, atIndex);
  };

  const handleInsertCustomBlock = (block: FormBlock, atIndex?: number) => {
    if (activeFile().kind !== "yaml") return;
    const used = new Set(
      activeFile()
        .yaml.body.filter((b) => b.type !== "markdown" && b.id.trim())
        .map((b) => b.id.trim().toLowerCase())
    );
    const cloned: FormBlock = {
      ...block,
      uid: nextUid("blk"),
      id: block.type === "markdown" ? "" : dedupeSlug(block.id, used),
      options: [...block.options],
      checkboxOptions: block.checkboxOptions.map((c) => ({ ...c, id: nextUid("chk") })),
    };
    insertBlockInstance(cloned, atIndex);
  };

  const handleMoveBlock = (fromIndex: number, toIndex: number) => {
    const body = activeFile().yaml.body;
    const item = body[fromIndex];
    if (!item || fromIndex === toIndex || toIndex < 0 || toIndex >= body.length) return;
    handleUpdateYaml((prev) => {
      const next = [...prev.body];
      const [moved] = next.splice(fromIndex, 1);
      if (!moved) return prev;
      next.splice(toIndex, 0, moved);
      return { ...prev, body: next };
    });
    const label = item.label.trim() || item.type;
    announce(`Moved ${label} to position ${toIndex + 1} of ${body.length}`);
  };

  const handleDuplicateBlock = (index: number) => {
    const source = activeFile().yaml.body[index];
    if (!source) return;
    const used = new Set(
      activeFile()
        .yaml.body.filter((b) => b.type !== "markdown" && b.id.trim())
        .map((b) => b.id.trim().toLowerCase())
    );
    const copy: FormBlock = {
      ...source,
      uid: nextUid("blk"),
      id: source.type === "markdown" ? "" : dedupeSlug(`${source.id || source.type}-copy`, used),
      options: [...source.options],
      checkboxOptions: source.checkboxOptions.map((c) => ({ ...c, id: nextUid("chk") })),
    };
    handleUpdateYaml((prev) => {
      const next = [...prev.body];
      next.splice(index + 1, 0, copy);
      return { ...prev, body: next };
    });
    selectBlock(copy.uid);
    requestAnimationFrame(() => {
      document.getElementById(`block-card-${copy.uid}`)?.scrollIntoView({
        behavior: scrollBehavior(),
        block: "center",
      });
      triggerPulse(copy.uid);
    });
  };

  const handleDeleteBlock = (index: number) => {
    const currentBody = activeFile().yaml.body;
    const removed = currentBody[index];
    if (!removed) return;
    const label = removed.label.trim() || removed.type;
    const remaining = currentBody.filter((_, i) => i !== index);
    const nextFocusTarget = remaining[index] ?? remaining[index - 1] ?? null;

    const activeEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusWasInsideCanvas = Boolean(activeEl?.closest("[data-canvas-dropzone]"));
    const focusWasInsideInspector = Boolean(activeEl?.closest("aside"));

    handleUpdateYaml((prev) => ({
      ...prev,
      body: prev.body.filter((_, i) => i !== index),
    }));
    if (selectedBlockUid() === removed.uid) {
      selectBlock(null);
    }
    if (hoveredBlockUid() === removed.uid) {
      setHoveredBlockUid(null);
    }

    // Move focus to the next field (or previous if last, or Add Field fallback) so focus
    // never drops to <body>, without selecting the next card for inspector on mouse click.
    requestAnimationFrame(() => {
      if (focusWasInsideCanvas) {
        if (nextFocusTarget) {
          document.getElementById(`block-card-${nextFocusTarget.uid}`)?.focus({ preventScroll: true });
        } else {
          document.getElementById("canvas-add-field-btn")?.focus({ preventScroll: true });
        }
      } else if (focusWasInsideInspector) {
        if (nextFocusTarget) {
          document.getElementById(`outline-row-${nextFocusTarget.uid}`)?.focus({ preventScroll: true }) ??
            document.getElementById("inspector-tab-metadata")?.focus({ preventScroll: true });
        } else {
          document.getElementById("inspector-tab-metadata")?.focus({ preventScroll: true });
        }
      }
    });

    showUndoToast(`Removed “${label}”`);
    requestAnimationFrame(runValidationNow);
  };

  const handleResetFile = (id: string) => {
    const file = files().find((f) => f.id === id);
    if (!file) return;
    const confirmed = window.confirm(
      `Reset "${file.filename}" back to its blank template state? Unsaved changes will be discarded.`
    );
    if (!confirmed) return;

    const matchingPreset = PRESET_TEMPLATES.find((p) => p.filename === file.filename);
    const resetFile: WorkspaceFile = matchingPreset
      ? {
          ...createWorkspaceFileFromPreset(matchingPreset),
          id: file.id,
          filename: file.filename,
        }
      : {
          id: file.id,
          filename: file.filename,
          kind: file.kind,
          yaml: createEmptyYamlData(file.filename.replace(/\.ya?ml$/, "")),
          markdown: createEmptyMarkdownData(),
          config: createEmptyConfigData(),
        };

    commitFilesChange((prev) => prev.map((f) => (f.id === id ? resetFile : f)), true);
    if (activeFileId() === id) {
      if (resetFile.kind === "yaml" && resetFile.yaml.body.length > 0) {
        selectBlock(resetFile.yaml.body[0].uid);
      } else {
        selectBlock(null);
      }
    }
    showUndoToast(`Reset "${file.filename}" to default`);
    requestAnimationFrame(runValidationNow);
  };

  const handleAddFile = () => {
    const count = files().length + 1;
    const newFile: WorkspaceFile = {
      id: nextUid("file"),
      filename: `template_${count}.yml`,
      kind: "yaml",
      yaml: createEmptyYamlData(`Template ${count}`),
      markdown: {
        name: `Template ${count}`,
        about: "Describe this template",
        title: "",
        labels: [],
        assignees: [],
        body: "## Details\n\n",
      },
      config: { blank_issues_enabled: true, contact_links: [] },
    };
    commitFilesChange((prev) => [...prev, newFile]);
    setActiveFileId(newFile.id);
    selectBlock(null);
  };

  const handleDuplicateFile = (id: string) => {
    const src = files().find((f) => f.id === id);
    if (!src) return;
    const clone = structuredClone(src);
    clone.id = nextUid("file");
    const extMatch = clone.filename.match(/(\.[^.]+)$/);
    const ext = extMatch ? extMatch[1] : ".yml";
    const base = clone.filename.replace(/\.[^.]+$/, "");
    clone.filename = `${base}_copy${ext}`;
    if (clone.kind === "yaml") {
      clone.yaml.name = `${clone.yaml.name || "Template"} (Copy)`;
      clone.yaml.body = clone.yaml.body.map((b) => ({
        ...b,
        uid: nextUid("blk"),
        checkboxOptions: b.checkboxOptions.map((c) => ({ ...c, id: nextUid("chk") })),
      }));
    } else if (clone.kind === "markdown") {
      clone.markdown.name = `${clone.markdown.name || "Template"} (Copy)`;
    }
    commitFilesChange((prev) => [...prev, clone]);
    setActiveFileId(clone.id);
    selectBlock(null);
  };

  const handleCloseFile = (id: string) => {
    if (files().length <= 1) return;
    const closing = files().find((f) => f.id === id);
    const nextList = files().filter((f) => f.id !== id);
    commitFilesChange(() => nextList);
    if (activeFileId() === id && nextList[0]) {
      setActiveFileId(nextList[0].id);
      selectBlock(null);
    }
    if (closing) {
      showUndoToast(`Closed “${closing.filename}”`);
    }
  };

  const handleRenameFile = (id: string, filename: string) => {
    commitFilesChange((prev) =>
      prev.map((f) => {
        if (f.id !== id) return f;
        const kind =
          filename === "config.yml"
            ? "config"
            : filename.endsWith(".md")
              ? "markdown"
              : filename.endsWith(".yml") || filename.endsWith(".yaml")
                ? "yaml"
                : f.kind;
        return { ...f, filename, kind };
      })
    );
  };

  const handleToggleFormat = (kind: "yaml" | "markdown") => {
    updateActiveFile((f) => {
      if (f.kind === "config" || f.kind === kind) return f;
      const base = f.filename.replace(/\.(ya?ml|md)$/i, "");
      if (kind === "markdown") {
        return {
          ...f,
          kind: "markdown",
          filename: `${base}.md`,
          markdown: {
            ...f.markdown,
            name: f.yaml.name || f.markdown.name,
            about: f.yaml.description || f.markdown.about,
            title: f.yaml.title || f.markdown.title,
            labels: f.yaml.labels.length ? [...f.yaml.labels] : f.markdown.labels,
            assignees: f.yaml.assignees.length ? [...f.yaml.assignees] : f.markdown.assignees,
          },
        };
      }
      return {
        ...f,
        kind: "yaml",
        filename: `${base}.yml`,
        yaml: {
          ...f.yaml,
          name: f.markdown.name || f.yaml.name,
          description: f.markdown.about || f.yaml.description,
          title: f.markdown.title || f.yaml.title,
          labels: f.markdown.labels.length ? [...f.markdown.labels] : f.yaml.labels,
          assignees: f.markdown.assignees.length ? [...f.markdown.assignees] : f.yaml.assignees,
        },
      };
    });
  };

  const handleJumpToField = (uid: string) => {
    selectBlock(uid);
    setMode("edit");
    popups.remove("mobileInspector");
    requestAnimationFrame(() => {
      document.getElementById(`block-card-${uid}`)?.scrollIntoView({
        behavior: scrollBehavior(),
        block: "center",
      });
      triggerPulse(uid);
    });
  };

  const handleFocusIssue = (issue: ValidationIssue) => {
    const isCanvasTarget =
      issue.targetField === "config-blank" ||
      issue.targetField?.startsWith("contact-") ||
      issue.targetField === "md-body" ||
      issue.id === "root-body-empty";

    if (issue.targetBlockUid && activeFile().kind === "yaml") {
      selectBlock(issue.targetBlockUid);
    } else if (!isCanvasTarget) {
      selectBlock(null);
      setRailTab("metadata");
    }

    if (
      issue.targetField === "block-id" ||
      issue.targetField === "block-minlen" ||
      issue.targetField === "block-default" ||
      issue.targetField === "block-multiple"
    ) {
      setForceAdvancedSignal((s) => s + 1);
    }
    if (issue.targetField === "meta-assignees") {
      setForceAssigneesSignal((s) => s + 1);
    }

    setMode("edit");
    if (!isCanvasTarget) popups.push("mobileInspector");
    else popups.remove("mobileInspector");

    requestAnimationFrame(() => {
      if (issue.targetBlockUid && activeFile().kind === "yaml") {
        document.getElementById(`block-card-${issue.targetBlockUid}`)?.scrollIntoView({
          behavior: scrollBehavior(),
          block: "center",
        });
        triggerPulse(issue.targetBlockUid);
      }

      if (issue.id === "root-body-empty") {
        setRailTab("outline");
        return;
      }

      const targetId =
        issue.targetBlockUid && issue.targetField
          ? `${issue.targetField}-${issue.targetBlockUid}`
          : issue.targetField
            ? `field-${issue.targetField}`
            : null;
      if (targetId) {
        const el = document.getElementById(targetId);
        if (el) {
          el.scrollIntoView({ behavior: scrollBehavior(), block: "center" });
          el.focus?.();
        }
      }
    });
  };

  const handleDirectCodeEdit = (raw: string): { ok: true } | { ok: false; error: string } => {
    const cur = activeFile();
    if (cur.kind === "config") {
      const parsed = parseConfigYaml(raw);
      if (!parsed.ok) return parsed;
      updateActiveFile((f) => ({ ...f, config: parsed.data }), "coalesce");
      return { ok: true };
    }
    if (cur.kind === "markdown") {
      const parsed = parseMarkdownTemplate(raw);
      if (!parsed.ok) return parsed;
      updateActiveFile((f) => ({ ...f, markdown: parsed.data }), "coalesce");
      return { ok: true };
    }
    const parsed = parseYamlToTemplateData(raw, cur.yaml.body);
    if (!parsed.ok) return parsed;
    updateActiveFile((f) => ({ ...f, yaml: parsed.data }), "coalesce");
    return { ok: true };
  };

  const handleCopyCode = () => {
    copyCode(serializeWorkspaceFile(activeFile()));
  };

  const handleLoadPreset = (file: WorkspaceFile, openMode: "new-tab" | "replace-active") => {
    if (openMode === "replace-active") {
      const currentId = activeFile().id;
      commitFilesChange((prev) =>
        prev.map((f) => (f.id === currentId ? { ...file, id: currentId } : f))
      );
    } else {
      commitFilesChange((prev) => [...prev, file]);
      setActiveFileId(file.id);
    }
    selectBlock(null);
    setMode("edit");
  };

  const handleModeChange = (nextMode: CanvasMode) => {
    setMode(nextMode);
    const modeLabel =
      nextMode === "test"
        ? "Test mode on"
        : nextMode === "yaml"
          ? "YAML mode on"
          : nextMode === "chooser"
            ? "Chooser preview on"
            : "Edit mode on";
    announce(modeLabel);
    if (nextMode === "yaml" && activeFile().kind === "yaml" && selectedBlockUid()) {
      requestAnimationFrame(() => {
        const range = serializeYamlWithRanges(activeFile().yaml).blockRanges[selectedBlockUid()!];
        if (range) {
          document.getElementById(`yaml-line-${range.start}`)?.scrollIntoView({
            behavior: scrollBehavior(),
            block: "center",
          });
        }
      });
    }
  };

  // Load draft hash non-destructively (does not overwrite localStorage until saved)
  onMount(async () => {
    if (window.location.hash.startsWith("#draft=")) {
      const draft = await decodeDraftHash(window.location.hash);
      if (draft && draft.files.length > 0) {
        setViewingSharedDraft(true);
        setFiles(draft.files);
        setActiveFileId(draft.activeFileId || draft.files[0].id);
      }
    }
  });

  // Global keyboard shortcuts: Cmd+K, /, ?, Cmd+D, Cmd+Shift+C, Cmd+Z, Cmd+Shift+Z, Escape
  onMount(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target?.isContentEditable;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        flushWorkspaceToStorage();
        if (!popups.isOpen("export")) {
          popups.push("export");
        }
        announce("Workspace saved locally. Export dialog opened.");
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        popups.toggle("quickInsert");
        return;
      }

      if (
        e.key === "/" &&
        singleKeyShortcuts() &&
        !isTyping &&
        !popups.hasPopups()
      ) {
        e.preventDefault();
        popups.push("quickInsert");
        return;
      }

      if (
        (e.key === "F1" || (e.key === "?" && singleKeyShortcuts())) &&
        !isTyping &&
        !popups.isOpen("shortcuts")
      ) {
        e.preventDefault();
        popups.push("shortcuts");
        return;
      }

      if (
        e.altKey &&
        (e.key === "ArrowUp" || e.key === "ArrowDown") &&
        !isTyping &&
        !popups.hasPopups()
      ) {
        const uid = selectedBlockUid();
        if (uid && activeFile().kind === "yaml" && mode() === "edit") {
          const body = activeFile().yaml.body;
          const idx = body.findIndex((b) => b.uid === uid);
          const nextIdx = e.key === "ArrowUp" ? idx - 1 : idx + 1;
          if (idx >= 0 && nextIdx >= 0 && nextIdx < body.length) {
            e.preventDefault();
            handleMoveBlock(idx, nextIdx);
          }
        }
        return;
      }

      if (
        (e.key === "Delete" || e.key === "Backspace") &&
        !isTyping &&
        !popups.hasPopups() &&
        !(target instanceof HTMLButtonElement) &&
        !(target instanceof HTMLAnchorElement)
      ) {
        const uid = selectedBlockUid();
        if (uid && activeFile().kind === "yaml" && mode() === "edit") {
          const idx = activeFile().yaml.body.findIndex((b) => b.uid === uid);
          if (idx >= 0) {
            e.preventDefault();
            handleDeleteBlock(idx);
          }
        }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "d" && !isTyping) {
        const uid = selectedBlockUid();
        if (uid && activeFile().kind === "yaml") {
          const idx = activeFile().yaml.body.findIndex((b) => b.uid === uid);
          if (idx >= 0) {
            e.preventDefault();
            handleDuplicateBlock(idx);
          }
        }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === "c") {
        if (!isTyping) {
          e.preventDefault();
          void handleCopyCode();
        }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z" && !isTyping) {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }

      if (e.key === "Escape") {
        if (popups.hasPopups()) {
          e.preventDefault();
          popups.pop();
          return;
        }
        if (mode() === "test") {
          e.preventDefault();
          handleModeChange("edit");
          return;
        }
        if (selectedBlockUid()) {
          selectBlock(null);
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    onCleanup(() => window.removeEventListener("keydown", onKeyDown));
  });

  return (
    <div class="h-screen w-screen flex flex-col overflow-hidden bg-canvas-default text-fg-default">
      <a href="#main-canvas" class="skip-link">
        Skip to template canvas
      </a>
      <h1 class="sr-only">GitHub Issue Form Builder</h1>
      <div role="status" aria-live="polite" aria-atomic="true" class="sr-only">
        {politeAnnouncement()}
      </div>
      <div role="alert" aria-live="assertive" aria-atomic="true" class="sr-only">
        {assertiveAnnouncement()}
      </div>
      <TopBar
        files={files()}
        activeFileId={activeFile().id}
        activeFile={activeFile()}
        mode={mode()}
        onModeChange={handleModeChange}
        onSelectFile={handleSelectFile}
        onAddFile={handleAddFile}
        onDuplicateFile={handleDuplicateFile}
        onCloseFile={handleCloseFile}
        onResetFile={handleResetFile}
        onRenameFile={handleRenameFile}
        canUndo={undoStack().length > 0}
        canRedo={redoStack().length > 0}
        onUndo={handleUndo}
        onRedo={handleRedo}
        saveStatus={saveStatus()}
        theme={theme()}
        onToggleTheme={handleToggleTheme}
        onOpenGallery={() => popups.push("gallery")}
        onOpenQuickInsert={() => popups.push("quickInsert")}
        onOpenShortcuts={() => popups.push("shortcuts")}
        onOpenExport={() => popups.push("export")}
        issueCount={issueCount()}
      />

      {/* Shared Draft Protection Banner */}
      <Show when={viewingSharedDraft()}>
        <div
          role="status"
          class="px-4 py-1.5 bg-accent-subtle border-b border-accent-muted flex flex-wrap items-center justify-between gap-2 text-xs text-accent-fg shrink-0"
        >
          <span>
            Viewing a shared draft link — your saved local templates have not been overwritten.
          </span>
          <div class="flex items-center gap-2">
            <Button
              variety="primary"
              size="sm"
              onClick={() => {
                setViewingSharedDraft(false);
                flushWorkspaceToStorage();
              }}
            >
              Save to my workspace
            </Button>
            <Button
              variety="secondary"
              size="sm"
              onClick={() => {
                setViewingSharedDraft(false);
                const restored = loadInitialWorkspace();
                setFiles(restored.files);
                setActiveFileId(restored.activeId);
                window.history.replaceState(null, "", window.location.pathname);
              }}
            >
              Restore mine
            </Button>
          </div>
        </div>
      </Show>

      {/* Mobile (<768px) Mode & Inspector Drawer Trigger */}
      <div class="md:hidden px-3 py-2 border-b border-border-default bg-canvas-subtle flex items-center justify-between gap-2 shrink-0">
        <div class="inline-flex flex-1 p-0.5 rounded-md bg-canvas-inset border border-border-default">
          {(["edit", "test", "yaml", "chooser"] as const).map((m) => (
            <button
              type="button"
              onClick={() => {
                popups.remove("mobileInspector");
                handleModeChange(m);
              }}
              class={`flex-1 py-1.5 rounded text-[11px] font-medium capitalize cursor-pointer transition-colors ${
                mode() === m
                  ? "bg-white dark:bg-canvas-subtle text-fg-default shadow-2xs"
                  : "text-fg-muted"
              }`}
            >
              {m === "yaml" ? "YAML" : m}
            </button>
          ))}
        </div>
        <Button
          variety="secondary"
          size="sm"
          onClick={() => popups.toggle("mobileInspector")}
          class="h-8 px-2.5 shrink-0"
        >
          Inspect
        </Button>
      </div>

      {/* Direct Canvas + Contextual Right Inspector (bottom sheet on mobile) */}
      <main id="main-canvas" tabindex="-1" class="flex-1 min-h-0 flex overflow-hidden relative outline-none">
        <div class="flex-1 min-w-0 h-full flex">
          <CanvasPane
            files={files()}
            activeFile={activeFile()}
            mode={mode()}
            onModeChange={handleModeChange}
            selectedBlockUid={selectedBlockUid()}
            hoveredBlockUid={hoveredBlockUid()}
            pulsingUid={pulsingUid()}
            paletteDropSlot={paletteDrag()?.targetSlot ?? null}
            isPaletteDragging={paletteDrag() !== null}
            onSelectBlock={(uid) => selectBlock(uid)}
            onHoverBlock={setHoveredBlockUid}
            onUpdateYaml={handleUpdateYaml}
            onUpdateMarkdown={handleUpdateMarkdown}
            onUpdateConfig={handleUpdateConfig}
            onInsertBlock={handleInsertBlock}
            onInsertCustomBlock={handleInsertCustomBlock}
            onMoveBlock={handleMoveBlock}
            onDuplicateBlock={handleDuplicateBlock}
            onDeleteBlock={handleDeleteBlock}
            onSelectFile={handleSelectFile}
            onDirectCodeEdit={handleDirectCodeEdit}
            onCopyCode={handleCopyCode}
            copied={copied()}
          />
        </div>

        {/* Mobile Backdrop for Inspector Sheet */}
        <Show when={mobileInspectorOpen()}>
          <div
            onClick={() => popups.remove("mobileInspector")}
            class="md:hidden fixed inset-0 z-30 bg-black/40 animate-backdrop-in"
          />
        </Show>

        <div
          class={
            mobileInspectorOpen()
              ? "fixed inset-x-0 bottom-0 h-[66vh] z-40 rounded-t-xl overflow-hidden shadow-2xl border-t border-border-default md:static md:h-full md:w-auto md:rounded-none md:shadow-none md:border-t-0 flex"
              : "hidden md:flex h-full"
          }
        >
          <InspectorRail
            file={activeFile()}
            mode={mode()}
            selectedBlockUid={selectedBlockUid()}
            issues={validatedIssues()}
            railTab={railTab()}
            onRailTabChange={setRailTab}
            forceAdvancedSignal={forceAdvancedSignal()}
            forceAssigneesSignal={forceAssigneesSignal()}
            onSelectBlock={(uid) => selectBlock(uid)}
            onJumpToField={handleJumpToField}
            onInsertBlock={(type) => handleInsertBlock(type)}
            onStartPaletteDrag={handleStartPaletteDrag}
            onMoveBlock={handleMoveBlock}
            onDeleteBlock={handleDeleteBlock}
            onDuplicateBlock={handleDuplicateBlock}
            onFocusIssue={handleFocusIssue}
            onUpdateYaml={handleUpdateYaml}
            onUpdateMarkdown={handleUpdateMarkdown}
            onToggleFormat={handleToggleFormat}
            onValidationTrigger={runValidationNow}
            visitCount={visitCount()}
            onCloseMobile={() => popups.remove("mobileInspector")}
          />
        </div>

        {/* Non-blocking Bottom Undo Toast */}
        <Show when={undoToast()}>
          {(toast) => (
            <div
              role="status"
              aria-live="polite"
              class="animate-popover-up fixed bottom-14 left-1/2 -translate-x-1/2 z-40 px-3.5 py-2 rounded-lg border border-border-default/40 bg-[#1f2328] dark:bg-[#21262d] text-white shadow-xl flex items-center gap-3 text-xs"
            >
              <span class="font-medium text-white">{toast().message}</span>
              <button
                type="button"
                onClick={handleUndo}
                class="inline-flex items-center gap-1 min-h-6 px-1.5 font-semibold text-accent-fg hover:underline cursor-pointer"
              >
                <UndoIcon size={12} aria-hidden="true" />
                <span>Undo</span>
              </button>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => setUndoToast(null)}
                class="min-h-6 min-w-6 inline-flex items-center justify-center text-white/70 hover:text-white cursor-pointer rounded"
              >
                <XIcon size={13} aria-hidden="true" />
              </button>
            </div>
          )}
        </Show>

        {/* Floating Drag Ghost when dragging a block from Sidebar Palette */}
        <Show when={paletteDrag()}>
          {(drag) => {
            const info = () => BLOCK_CATALOG.find((b) => b.type === drag().type);
            return (
              <div
                style={{
                  transform: `translate3d(${drag().clientX + 12}px, ${drag().clientY + 12}px, 0)`,
                  "will-change": "transform",
                }}
                class="fixed left-0 top-0 pointer-events-none z-50 px-2.5 py-1.5 rounded-md border border-accent-emphasis bg-canvas-overlay text-fg-default shadow-lg flex items-center gap-2 text-xs font-medium"
              >
                <BlockTypeIcon
                  type={drag().type}
                  size={13}
                  class="text-accent-fg"
                />
                <span>{info()?.name || drag().type}</span>
              </div>
            );
          }}
        </Show>
      </main>

      {/* Lazy-loaded Modals */}
      <Show when={galleryOpen()}>
        <Suspense>
          <TemplateGalleryModal
            open={galleryOpen()}
            onClose={() => popups.remove("gallery")}
            onLoadPreset={handleLoadPreset}
          />
        </Suspense>
      </Show>

      <Show when={exportOpen()}>
        <Suspense>
          <ExportModal
            open={exportOpen()}
            onClose={() => popups.remove("export")}
            files={files()}
            activeFile={activeFile()}
            issues={validatedIssues()}
          />
        </Suspense>
      </Show>

      <QuickInsertModal
        open={quickInsertOpen()}
        onClose={() => popups.remove("quickInsert")}
        files={files()}
        activeFileId={activeFile().id}
        canInsertBlock={activeFile().kind === "yaml"}
        onInsertBlock={(type) => handleInsertBlock(type)}
        onSelectFile={handleSelectFile}
        onResetFile={handleResetFile}
        onModeChange={handleModeChange}
        onOpenGallery={() => popups.push("gallery")}
        onOpenExport={() => popups.push("export")}
        onOpenShortcuts={() => popups.push("shortcuts")}
      />

      <Show when={shortcutsOpen()}>
        <Suspense>
          <ShortcutsModal
            open={shortcutsOpen()}
            onClose={() => popups.remove("shortcuts")}
            singleKeyShortcuts={singleKeyShortcuts()}
            onToggleSingleKeyShortcuts={toggleSingleKeyShortcuts}
          />
        </Suspense>
      </Show>
    </div>
  );
};

export default App;
