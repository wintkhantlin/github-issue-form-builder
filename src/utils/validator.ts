import { parse } from "yaml";
import type { ValidationIssue, WorkspaceFile } from "../types/template";

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;
const VALID_EXT_REGEX = /^\.[a-z0-9]+$/i;

export const COMMON_RENDER_LANGUAGES = [
  "",
  "bash",
  "shell",
  "json",
  "yaml",
  "typescript",
  "javascript",
  "python",
  "rust",
  "go",
  "java",
  "diff",
  "sql",
  "html",
  "css",
  "markdown",
  "log",
  "text",
];

export function validateWorkspaceFile(
  file: WorkspaceFile,
  allFiles: WorkspaceFile[] = [file]
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (file.kind === "config") {
    const cfg = file.config;
    if (!cfg.blank_issues_enabled && cfg.contact_links.length === 0) {
      issues.push({
        id: "cfg-no-links",
        severity: "warning",
        message: "Blank issues are disabled with no contact links configured.",
        hint: "Contributors won't see a fallback option unless another template exists.",
        targetField: "config-blank",
      });
    }
    cfg.contact_links.forEach((link, idx) => {
      if (!link.name.trim()) {
        issues.push({
          id: `cfg-name-${link.id}`,
          severity: "error",
          message: `Contact link #${idx + 1} is missing a required 'name'.`,
          hint: "GitHub ignores contact links without a name.",
          targetBlockUid: link.id,
          targetField: "contact-name",
        });
      }
      if (!link.url.trim() || !/^https?:\/\/.+/i.test(link.url.trim())) {
        issues.push({
          id: `cfg-url-${link.id}`,
          severity: "error",
          message: `Contact link "${link.name || `#${idx + 1}`}" needs a valid https:// URL.`,
          hint: "Must start with http:// or https://.",
          targetBlockUid: link.id,
          targetField: "contact-url",
        });
      }
      if (!link.about.trim()) {
        issues.push({
          id: `cfg-about-${link.id}`,
          severity: "error",
          message: `Contact link "${link.name || `#${idx + 1}`}" is missing 'about' description.`,
          hint: "GitHub requires 'about' text for every contact link.",
          targetBlockUid: link.id,
          targetField: "contact-about",
        });
      }
    });
    return issues;
  }

  // Template name uniqueness across .yml & .md files in folder
  const getTemplateName = (f: WorkspaceFile) =>
    f.kind === "yaml" ? f.yaml.name.trim() : f.kind === "markdown" ? f.markdown.name.trim() : "";

  const currentName = getTemplateName(file);
  if (currentName) {
    const duplicateExists = allFiles.some(
      (other) =>
        other.id !== file.id &&
        other.kind !== "config" &&
        getTemplateName(other).toLowerCase() === currentName.toLowerCase()
    );
    if (duplicateExists) {
      issues.push({
        id: "root-name-dup",
        severity: "error",
        message: `Template name "${currentName}" must be unique across templates in this folder.`,
        hint: "GitHub ignores templates with duplicate names.",
        targetField: "meta-name",
      });
    }
  }

  if (file.kind === "markdown") {
    const md = file.markdown;
    if (!md.name.trim()) {
      issues.push({
        id: "md-name",
        severity: "error",
        message: "Missing required frontmatter 'name'.",
        hint: "Shown in the template chooser list on GitHub.",
        targetField: "meta-name",
      });
    } else if (md.name.trim().length <= 3) {
      issues.push({
        id: "md-name-short",
        severity: "error",
        message: `Template name "${md.name.trim()}" must be longer than 3 characters.`,
        hint: "GitHub requires template names to be at least 4 characters.",
        targetField: "meta-name",
      });
    }
    if (!md.about.trim()) {
      issues.push({
        id: "md-about",
        severity: "error",
        message: "Missing required frontmatter 'about'.",
        hint: "Short description shown below the template name.",
        targetField: "meta-description",
      });
    }
    if (!md.body.trim()) {
      issues.push({
        id: "md-body",
        severity: "warning",
        message: "Markdown body is empty.",
        hint: "Add guidance or headings for contributors.",
        targetField: "md-body",
      });
    }
    return issues;
  }

  // YAML Issue Form validation
  const data = file.yaml;

  if (!file.filename.endsWith(".yml") && !file.filename.endsWith(".yaml")) {
    issues.push({
      id: "file-ext",
      severity: "warning",
      message: `Filename "${file.filename}" should end with .yml for GitHub Issue Forms.`,
      hint: "Rename the tab to end with .yml.",
    });
  }

  if (!data.name.trim()) {
    issues.push({
      id: "root-name",
      severity: "error",
      message: "Missing required root 'name'.",
      hint: "GitHub will not display this template without a name.",
      targetField: "meta-name",
    });
  } else if (data.name.trim().length <= 3) {
    issues.push({
      id: "root-name-short",
      severity: "error",
      message: `Template name "${data.name.trim()}" must be longer than 3 characters.`,
      hint: "GitHub silently hides templates with names of 3 characters or fewer.",
      targetField: "meta-name",
    });
  }

  if (!data.description.trim()) {
    issues.push({
      id: "root-desc",
      severity: "error",
      message: "Missing required root 'description'.",
      hint: "GitHub rejects .yml issue forms without a root description.",
      targetField: "meta-description",
    });
  }

  if (data.assignees.some((a) => a.startsWith("@") || a.includes("/"))) {
    issues.push({
      id: "root-assignees-at",
      severity: "warning",
      message: "Assignees should be plain GitHub usernames (no '@' or '@org/team' slugs).",
      hint: "Use plain usernames like 'octocat'.",
      targetField: "meta-assignees",
    });
  }

  if (data.body.length === 0) {
    issues.push({
      id: "root-body-empty",
      severity: "error",
      message: "Form 'body' must contain at least 1 field block.",
      hint: "Click '+ Add field' to insert a block.",
    });
  }

  const seenIds = new Map<string, number>();

  data.body.forEach((block, index) => {
    const labelName = block.label.trim() || `${block.type} #${index + 1}`;

    if (block.type === "markdown") {
      if (!block.value.trim()) {
        issues.push({
          id: `blk-md-val-${block.uid}`,
          severity: "error",
          message: `Markdown block #${index + 1} has empty content.`,
          hint: "GitHub ignores markdown blocks with an empty 'value'.",
          targetBlockUid: block.uid,
          targetField: "block-value",
        });
      }
      return;
    }

    if (!block.label.trim()) {
      issues.push({
        id: `blk-label-${block.uid}`,
        severity: "error",
        message: `${block.type} block #${index + 1} is missing required 'label'.`,
        hint: "Every interactive field requires attributes.label.",
        targetBlockUid: block.uid,
        targetField: "block-label",
      });
    }

    if (block.id.trim()) {
      if (!VALID_ID_REGEX.test(block.id.trim())) {
        issues.push({
          id: `blk-id-chars-${block.uid}`,
          severity: "error",
          message: `Field id "${block.id}" contains invalid characters.`,
          hint: "Use only letters, numbers, hyphens (-), and underscores (_).",
          targetBlockUid: block.uid,
          targetField: "block-id",
        });
      }
      const key = block.id.trim().toLowerCase();
      if (seenIds.has(key)) {
        issues.push({
          id: `blk-id-dup-${block.uid}`,
          severity: "error",
          message: `Duplicate field id "${block.id}" on '${labelName}'.`,
          hint: "GitHub requires every field id in a form to be unique.",
          targetBlockUid: block.uid,
          targetField: "block-id",
        });
      } else {
        seenIds.set(key, index);
      }
    }

    if (block.type === "input" && block.minLength !== null && block.minLength < 1) {
      issues.push({
        id: `blk-minlen-${block.uid}`,
        severity: "error",
        message: `Input '${labelName}' has invalid min_length (${block.minLength}).`,
        hint: "min_length must be a positive integer.",
        targetBlockUid: block.uid,
        targetField: "block-minlen",
      });
    }

    if (block.type === "upload" && block.accept.trim()) {
      const exts = block.accept
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const invalidExt = exts.find((e) => !VALID_EXT_REGEX.test(e));
      if (invalidExt) {
        issues.push({
          id: `blk-accept-${block.uid}`,
          severity: "error",
          message: `Upload '${labelName}' has invalid extension "${invalidExt}".`,
          hint: "Use comma-separated extensions starting with a dot, like '.png,.log,.zip'.",
          targetBlockUid: block.uid,
          targetField: "block-accept",
        });
      }
    }

    if (block.type === "dropdown") {
      const validOpts = block.options.filter((o) => o.trim().length > 0);
      if (validOpts.length === 0) {
        issues.push({
          id: `blk-dd-opts-${block.uid}`,
          severity: "error",
          message: `Dropdown '${labelName}' needs at least 1 option.`,
          hint: "Add at least one option under Options.",
          targetBlockUid: block.uid,
          targetField: "block-options",
        });
      }
      const seenOpts = new Set<string>();
      for (const opt of validOpts) {
        const k = opt.trim().toLowerCase();
        if (seenOpts.has(k)) {
          issues.push({
            id: `blk-dd-dup-${block.uid}`,
            severity: "error",
            message: `Dropdown '${labelName}' has duplicate option "${opt}".`,
            hint: "GitHub rejects dropdowns with duplicate option values.",
            targetBlockUid: block.uid,
            targetField: "block-options",
          });
          break;
        }
        seenOpts.add(k);
      }
      if (
        block.defaultIndex !== null &&
        (block.defaultIndex < 0 || block.defaultIndex >= validOpts.length)
      ) {
        issues.push({
          id: `blk-dd-default-${block.uid}`,
          severity: "error",
          message: `Dropdown '${labelName}' has an out-of-range default index.`,
          hint: "Select a valid default option in Advanced.",
          targetBlockUid: block.uid,
          targetField: "block-default",
        });
      }
      if (block.defaultIndex !== null && block.multiple) {
        issues.push({
          id: `blk-dd-multidef-${block.uid}`,
          severity: "warning",
          message: `Dropdown '${labelName}' sets both 'multiple' and 'default'.`,
          hint: "GitHub does not allow 'default' when 'multiple: true'.",
          targetBlockUid: block.uid,
          targetField: "block-multiple",
        });
      }
    }

    if (block.type === "checkboxes") {
      const validChecks = block.checkboxOptions.filter((o) => o.label.trim().length > 0);
      if (validChecks.length === 0) {
        issues.push({
          id: `blk-chk-opts-${block.uid}`,
          severity: "error",
          message: `Checkboxes '${labelName}' needs at least 1 option.`,
          hint: "Add at least one checkbox item.",
          targetBlockUid: block.uid,
          targetField: "block-options",
        });
      }
    }
  });

  return issues;
}

export function validateRawYamlSyntax(raw: string): string | null {
  try {
    parse(raw);
    return null;
  } catch (err) {
    return err instanceof Error ? err.message : "Invalid YAML syntax";
  }
}
