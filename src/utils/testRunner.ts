import type { FormBlock } from "../types/template";

export interface TestSubmissionInput {
  title: string;
  body: FormBlock[];
  values: Record<string, string | string[]>;
  checks: Record<string, boolean>;
  uploads: Record<string, string[]>;
}

/**
 * Validates interactive Test Mode responses against GitHub Issue Form constraints.
 */
export function validateTestSubmission(input: TestSubmissionInput): Record<string, string> {
  const errs: Record<string, string> = {};
  if (!input.title.trim()) {
    errs["__title"] = "Title is required.";
  }

  for (const blk of input.body) {
    if (blk.type === "markdown") continue;

    if (blk.type === "checkboxes") {
      const missingReq = blk.checkboxOptions.some(
        (opt) => opt.label.trim() && opt.required && !input.checks[opt.id]
      );
      if (missingReq) {
        errs[blk.uid] = "Please check all required acknowledgments.";
      }
      continue;
    }

    if (blk.type === "upload") {
      const files = input.uploads[blk.uid] || [];
      if (blk.required && files.length === 0) {
        errs[blk.uid] = `${blk.label || "File upload"} is required.`;
      }
      continue;
    }

    if (blk.type === "dropdown") {
      const v = input.values[blk.uid];
      const hasDefault =
        !blk.multiple && blk.defaultIndex !== null && Boolean(blk.options[blk.defaultIndex]);
      const hasSelection = Array.isArray(v)
        ? v.length > 0
        : typeof v === "string"
          ? v.trim().length > 0
          : hasDefault;
      if (blk.required && !hasSelection) {
        errs[blk.uid] = `Please select an option for "${blk.label || "Dropdown"}".`;
      }
      continue;
    }

    const rawVal = input.values[blk.uid];
    const strVal = typeof rawVal === "string" ? rawVal : blk.value || "";
    const trimmedLen = strVal.trim().length;

    if (blk.required && trimmedLen === 0) {
      errs[blk.uid] = `${blk.label || "This field"} is required.`;
    } else if (blk.type === "input" && blk.minLength && blk.minLength > 0 && trimmedLen < blk.minLength) {
      if (trimmedLen > 0) {
        errs[blk.uid] = `Must be at least ${blk.minLength} characters (currently ${trimmedLen}).`;
      } else if (blk.required) {
        errs[blk.uid] = `Must be at least ${blk.minLength} characters.`;
      }
    }
  }

  return errs;
}

/**
 * Formats validated Test Mode responses into the Markdown issue body GitHub renders on submit.
 */
export function renderTestSubmissionMarkdown(input: Omit<TestSubmissionInput, "title">): string {
  const sections: string[] = [];

  for (const blk of input.body) {
    if (blk.type === "markdown") continue;
    const heading = `### ${blk.label || blk.type}`;

    if (blk.type === "checkboxes") {
      const rows = blk.checkboxOptions
        .filter((o) => o.label.trim())
        .map((o) => `- [${input.checks[o.id] ? "x" : " "}] ${o.label}`);
      sections.push(`${heading}\n\n${rows.join("\n")}`);
      continue;
    }

    if (blk.type === "upload") {
      const files = input.uploads[blk.uid] || [];
      sections.push(
        `${heading}\n\n${files.length ? files.map((f) => `- \`${f}\``).join("\n") : "_No response_"}`
      );
      continue;
    }

    if (blk.type === "dropdown") {
      const v = input.values[blk.uid];
      let chosen = "_No response_";
      if (Array.isArray(v) && v.length) chosen = v.join(", ");
      else if (typeof v === "string" && v.trim()) chosen = v;
      else if (!blk.multiple && blk.defaultIndex !== null && blk.options[blk.defaultIndex]) {
        chosen = blk.options[blk.defaultIndex];
      }
      sections.push(`${heading}\n\n${chosen}`);
      continue;
    }

    const rawVal = input.values[blk.uid];
    const strVal = (typeof rawVal === "string" ? rawVal : blk.value || "").trim();
    if (!strVal) {
      sections.push(`${heading}\n\n_No response_`);
    } else if (blk.type === "textarea" && blk.render) {
      sections.push(`${heading}\n\n\`\`\`${blk.render}\n${strVal}\n\`\`\``);
    } else {
      sections.push(`${heading}\n\n${strVal}`);
    }
  }

  return sections.join("\n\n");
}
