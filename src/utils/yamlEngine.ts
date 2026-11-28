import { parse, stringify } from "yaml";
import type {
  BlockType,
  ConfigTemplateData,
  FormBlock,
  LineRange,
  MarkdownTemplateData,
  WorkspaceFile,
  YamlTemplateData,
} from "../types/template";

let uidCounter = 1;
export function nextUid(prefix = "blk"): string {
  uidCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${uidCounter.toString(36)}`;
}

export function slugifyId(text: string, fallback = "field"): string {
  const cleaned = text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s_-]+/g, "")
    .replace(/[\s]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-_]+|[-_]+$/g, "");
  return cleaned || fallback;
}

export function dedupeSlug(base: string, existingIds: Set<string>): string {
  const clean = base || "field";
  if (!existingIds.has(clean.toLowerCase())) return clean;
  let n = 2;
  while (existingIds.has(`${clean}-${n}`.toLowerCase())) {
    n += 1;
  }
  return `${clean}-${n}`;
}

export function usedBlockIds(blocks: FormBlock[], excludeIndex?: number): Set<string> {
  return new Set(
    blocks
      .filter((b, idx) => idx !== excludeIndex && b.type !== "markdown" && b.id.trim())
      .map((b) => b.id.trim().toLowerCase())
  );
}

export function cloneFormBlock(block: FormBlock, idOverride?: string): FormBlock {
  return {
    ...block,
    uid: nextUid("blk"),
    id: idOverride ?? block.id,
    options: [...block.options],
    checkboxOptions: block.checkboxOptions.map((c) => ({ ...c, id: nextUid("chk") })),
  };
}

export function createEmptyBlock(
  type: BlockType,
  index = 0,
  existingBlocks: FormBlock[] = []
): FormBlock {
  const uid = nextUid("blk");
  const defaults: Record<BlockType, Partial<FormBlock>> = {
    markdown: {
      label: "Notice",
      value: "### Before submitting\nPlease search existing issues before opening a new one.",
    },
    input: {
      label: "Version",
      description: "Which version are you using?",
      placeholder: "e.g., v2.4.1",
      required: true,
    },
    textarea: {
      label: "Steps to Reproduce",
      description: "Share the minimal steps or logs needed to reproduce this",
      placeholder: "1. Go to...\n2. Click on...\n3. Observe error...",
      render: "",
      required: true,
    },
    dropdown: {
      label: "Operating System",
      description: "Which platform does this affect?",
      options: ["macOS", "Linux", "Windows"],
      multiple: false,
      defaultIndex: null,
      required: true,
    },
    checkboxes: {
      label: "Pre-flight Checks",
      description: "Confirm the following before submitting",
      checkboxOptions: [
        { id: nextUid("chk"), label: "I searched existing issues for duplicates", required: true },
        { id: nextUid("chk"), label: "I tested against the latest release", required: false },
      ],
    },
    upload: {
      label: "Screenshots or Logs",
      description: "Attach screenshots, crash logs, or reproduction archives",
      accept: ".png,.jpg,.gif,.log,.txt,.zip",
      required: false,
    },
  };

  const preset = defaults[type];
  const baseLabel = preset.label || type;
  const used = usedBlockIds(existingBlocks);
  const rawSlug = type === "markdown" ? "" : slugifyId(baseLabel, `${type}-${index + 1}`);

  return {
    uid,
    type,
    id: type === "markdown" ? "" : dedupeSlug(rawSlug, used),
    idManual: false,
    label: preset.label || "",
    description: preset.description || "",
    placeholder: preset.placeholder || "",
    value: preset.value || "",
    render: preset.render || "",
    options: preset.options ? [...preset.options] : [],
    checkboxOptions: preset.checkboxOptions ? preset.checkboxOptions.map((c) => ({ ...c })) : [],
    multiple: preset.multiple ?? false,
    defaultIndex: preset.defaultIndex ?? null,
    required: preset.required ?? false,
    minLength: null,
    accept: preset.accept || "",
  };
}

export function buildYamlObject(data: YamlTemplateData): Record<string, unknown> {
  const root: Record<string, unknown> = {};
  root.name = data.name;
  root.description = data.description;
  if (data.title.trim()) root.title = data.title;
  if (data.type.trim()) root.type = data.type.trim();
  if (data.labels.length > 0) root.labels = data.labels;
  if (data.projects.length > 0) root.projects = data.projects;
  if (data.assignees.length > 0) root.assignees = data.assignees;

  const body = data.body.map((block) => {
    const item: Record<string, unknown> = { type: block.type };

    // GitHub schema forbids `id` on markdown blocks: always omit
    if (block.type === "markdown") {
      item.attributes = { value: block.value };
      return item;
    }

    if (block.id.trim()) {
      item.id = block.id.trim();
    }

    const attributes: Record<string, unknown> = {};
    if (block.label.trim()) attributes.label = block.label;
    if (block.description.trim()) attributes.description = block.description;

    if (block.type === "input") {
      if (block.placeholder.trim()) attributes.placeholder = block.placeholder;
      if (block.value.trim()) attributes.value = block.value;
    } else if (block.type === "textarea") {
      if (block.placeholder.trim()) attributes.placeholder = block.placeholder;
      if (block.value.trim()) attributes.value = block.value;
      if (block.render.trim()) attributes.render = block.render.trim();
    } else if (block.type === "dropdown") {
      if (block.multiple) attributes.multiple = true;
      if (
        block.defaultIndex !== null &&
        block.defaultIndex >= 0 &&
        block.defaultIndex < block.options.length &&
        !block.multiple
      ) {
        attributes.default = block.defaultIndex;
      }
      attributes.options = block.options.filter((o) => o.trim().length > 0);
    } else if (block.type === "checkboxes") {
      attributes.options = block.checkboxOptions
        .filter((o) => o.label.trim().length > 0)
        .map((opt) => (opt.required ? { label: opt.label, required: true } : { label: opt.label }));
    }

    item.attributes = attributes;

    if (block.type !== "checkboxes") {
      const validations: Record<string, unknown> = {};
      if (block.required) validations.required = true;
      if (block.type === "input" && block.minLength !== null && block.minLength > 0) {
        validations.min_length = block.minLength;
      }
      if (block.type === "upload" && block.accept.trim()) {
        validations.accept = block.accept
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
          .join(",");
      }
      if (Object.keys(validations).length > 0) {
        item.validations = validations;
      }
    }

    return item;
  });

  root.body = body;
  return root;
}

export function serializeYamlWithRanges(data: YamlTemplateData): {
  code: string;
  metadataRange: LineRange;
  blockRanges: Record<string, LineRange>;
} {
  const obj = buildYamlObject(data);
  const code = stringify(obj, {
    lineWidth: 100,
    defaultStringType: "PLAIN",
    defaultKeyType: "PLAIN",
  });

  const lines = code.split("\n");
  const bodyLineIdx = lines.findIndex((l) => /^body:\s*$/.test(l));
  const metadataRange: LineRange = {
    start: 1,
    end: bodyLineIdx > 0 ? bodyLineIdx : Math.max(1, lines.length),
  };

  const blockRanges: Record<string, LineRange> = {};
  if (bodyLineIdx >= 0) {
    const itemStarts: number[] = [];
    for (let i = bodyLineIdx + 1; i < lines.length; i++) {
      if (/^  - type:/.test(lines[i])) {
        itemStarts.push(i + 1);
      }
    }
    data.body.forEach((block, idx) => {
      if (idx < itemStarts.length) {
        const start = itemStarts[idx];
        const end =
          idx + 1 < itemStarts.length
            ? itemStarts[idx + 1] - 1
            : lines[lines.length - 1] === ""
              ? lines.length - 1
              : lines.length;
        blockRanges[block.uid] = { start, end: Math.max(start, end) };
      }
    });
  }

  return { code, metadataRange, blockRanges };
}

export function serializeMarkdown(data: MarkdownTemplateData): string {
  const fm: Record<string, unknown> = {
    name: data.name,
    about: data.about,
    title: data.title,
  };
  if (data.labels.length > 0) fm.labels = data.labels;
  if (data.assignees.length > 0) fm.assignees = data.assignees;

  const frontmatter = stringify(fm, { lineWidth: 100 }).trimEnd();
  return `---\n${frontmatter}\n---\n\n${data.body}`;
}

export function serializeConfig(data: ConfigTemplateData): string {
  const obj: Record<string, unknown> = {
    blank_issues_enabled: data.blank_issues_enabled,
  };
  if (data.contact_links.length > 0) {
    obj.contact_links = data.contact_links.map((c) => ({
      name: c.name,
      url: c.url,
      about: c.about,
    }));
  }
  return stringify(obj, { lineWidth: 100 });
}

export function serializeWorkspaceFile(file: WorkspaceFile): string {
  if (file.kind === "config") return serializeConfig(file.config);
  if (file.kind === "markdown") return serializeMarkdown(file.markdown);
  return serializeYamlWithRanges(file.yaml).code;
}

function asStringArray(val: unknown): string[] {
  if (Array.isArray(val)) return val.map((v) => String(v).trim()).filter(Boolean);
  if (typeof val === "string") {
    return val
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

export function parseYamlToTemplateData(
  rawYaml: string,
  previousBlocks?: FormBlock[]
): { ok: true; data: YamlTemplateData } | { ok: false; error: string } {
  try {
    const parsed = parse(rawYaml);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ok: false, error: "YAML root must be a key-value object." };
    }
    const obj = parsed as Record<string, unknown>;
    const rawBody = Array.isArray(obj.body) ? obj.body : [];

    const body: FormBlock[] = rawBody.map((rawItem, idx) => {
      const item = (rawItem && typeof rawItem === "object" ? rawItem : {}) as Record<
        string,
        unknown
      >;
      const rawType = String(item.type || "markdown").toLowerCase();
      const type: BlockType =
        rawType === "input" ||
        rawType === "textarea" ||
        rawType === "dropdown" ||
        rawType === "checkboxes" ||
        rawType === "upload" ||
        rawType === "markdown"
          ? rawType
          : "markdown";

      const attrs = (
        item.attributes && typeof item.attributes === "object" ? item.attributes : {}
      ) as Record<string, unknown>;
      const validations = (
        item.validations && typeof item.validations === "object" ? item.validations : {}
      ) as Record<string, unknown>;

      const label = typeof attrs.label === "string" ? attrs.label : "";
      const idVal = typeof item.id === "string" ? item.id : "";
      const prevUid = previousBlocks?.[idx]?.uid;

      const optionsRaw = Array.isArray(attrs.options) ? attrs.options : [];
      const dropdownOptions =
        type === "dropdown" ? optionsRaw.map((o) => String(o)) : [];
      const checkboxOptions =
        type === "checkboxes"
          ? optionsRaw.map((o) => {
              if (o && typeof o === "object") {
                const rec = o as Record<string, unknown>;
                return {
                  id: nextUid("chk"),
                  label: String(rec.label ?? ""),
                  required: Boolean(rec.required),
                };
              }
              return { id: nextUid("chk"), label: String(o), required: false };
            })
          : [];

      const rawMinLen =
        typeof validations.min_length === "number" && Number.isFinite(validations.min_length)
          ? validations.min_length
          : null;

      return {
        uid: prevUid || nextUid("blk"),
        type,
        id: idVal || (type === "markdown" ? "" : slugifyId(label, `${type}-${idx + 1}`)),
        idManual: Boolean(idVal && idVal !== slugifyId(label, `${type}-${idx + 1}`)),
        label,
        description: typeof attrs.description === "string" ? attrs.description : "",
        placeholder: typeof attrs.placeholder === "string" ? attrs.placeholder : "",
        value: typeof attrs.value === "string" ? attrs.value : "",
        render: typeof attrs.render === "string" ? attrs.render : "",
        options: dropdownOptions,
        checkboxOptions,
        multiple: Boolean(attrs.multiple),
        defaultIndex: typeof attrs.default === "number" ? attrs.default : null,
        required: Boolean(validations.required),
        minLength: rawMinLen,
        accept: typeof validations.accept === "string" ? validations.accept : "",
      };
    });

    return {
      ok: true,
      data: {
        name: typeof obj.name === "string" ? obj.name : "",
        description: typeof obj.description === "string" ? obj.description : "",
        title: typeof obj.title === "string" ? obj.title : "",
        type: typeof obj.type === "string" ? obj.type : "",
        labels: asStringArray(obj.labels),
        projects: asStringArray(obj.projects),
        assignees: asStringArray(obj.assignees),
        body,
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to parse YAML.",
    };
  }
}

export function parseConfigYaml(
  rawYaml: string
): { ok: true; data: ConfigTemplateData } | { ok: false; error: string } {
  try {
    const parsed = parse(rawYaml);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ok: false, error: "config.yml root must be a key-value object." };
    }
    const obj = parsed as Record<string, unknown>;
    const linksRaw = Array.isArray(obj.contact_links) ? obj.contact_links : [];
    const contact_links = linksRaw.map((entry) => {
      const rec = (entry && typeof entry === "object" ? entry : {}) as Record<string, unknown>;
      return {
        id: nextUid("lnk"),
        name: typeof rec.name === "string" ? rec.name : "",
        url: typeof rec.url === "string" ? rec.url : "",
        about: typeof rec.about === "string" ? rec.about : "",
      };
    });
    return {
      ok: true,
      data: {
        blank_issues_enabled:
          typeof obj.blank_issues_enabled === "boolean" ? obj.blank_issues_enabled : true,
        contact_links,
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to parse config.yml.",
    };
  }
}

export function parseMarkdownTemplate(
  rawMd: string
): { ok: true; data: MarkdownTemplateData } | { ok: false; error: string } {
  const match = rawMd.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) {
    return {
      ok: true,
      data: {
        name: "Custom Markdown Template",
        about: "Describe when contributors should use this template",
        title: "",
        labels: [],
        assignees: [],
        body: rawMd.trim(),
      },
    };
  }
  try {
    const fm = (parse(match[1]) || {}) as Record<string, unknown>;
    return {
      ok: true,
      data: {
        name: typeof fm.name === "string" ? fm.name : "",
        about: typeof fm.about === "string" ? fm.about : "",
        title: typeof fm.title === "string" ? fm.title : "",
        labels: asStringArray(fm.labels),
        assignees: asStringArray(fm.assignees),
        body: match[2].replace(/^\r?\n/, ""),
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to parse Markdown frontmatter.",
    };
  }
}

export function resolveGitHubRawUrl(input: string): string | null {
  const trimmed = input.trim();
  if (!/^https?:\/\//i.test(trimmed)) return null;
  try {
    const url = new URL(trimmed);
    if (url.hostname === "raw.githubusercontent.com") {
      return url.toString();
    }
    if (url.hostname === "github.com") {
      const parts = url.pathname.split("/").filter(Boolean);
      if (parts.length >= 5 && parts[2] === "blob") {
        const [owner, repo, , branch, ...rest] = parts;
        return `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${rest.join("/")}`;
      }
    }
    return url.toString();
  } catch {
    return null;
  }
}
