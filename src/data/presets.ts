import type {
  ConfigTemplateData,
  FormBlock,
  MarkdownTemplateData,
  PresetTemplate,
  WorkspaceFile,
  YamlTemplateData,
} from "../types/template";
import { nextUid } from "../utils/yamlEngine";

function makeBlock(partial: Partial<FormBlock> & Pick<FormBlock, "type">): FormBlock {
  return {
    uid: nextUid("blk"),
    id: "",
    idManual: false,
    label: "",
    description: "",
    placeholder: "",
    value: "",
    render: "",
    options: [],
    checkboxOptions: [],
    multiple: false,
    defaultIndex: null,
    required: false,
    minLength: null,
    accept: "",
    ...partial,
  };
}

export function createEmptyMarkdownData(): MarkdownTemplateData {
  return {
    name: "Custom Issue",
    about: "Describe the issue or request",
    title: "",
    labels: [],
    assignees: [],
    body: "## Summary\n\nDescribe what happened or what you'd like to see.\n\n## Context\n\n- Version:\n- Environment:\n",
  };
}

export function createEmptyConfigData(): ConfigTemplateData {
  return {
    blank_issues_enabled: false,
    contact_links: [
      {
        id: nextUid("lnk"),
        name: "Community Discussions",
        url: "https://github.com/owner/repo/discussions",
        about: "Ask questions and share ideas with maintainers",
      },
      {
        id: nextUid("lnk"),
        name: "Documentation",
        url: "https://docs.example.com",
        about: "Browse guides, API references, and troubleshooting docs",
      },
    ],
  };
}

export function createEmptyYamlData(name = "Untitled Template"): YamlTemplateData {
  return {
    name,
    description: "Describe when contributors should use this template",
    title: "",
    type: "",
    labels: [],
    projects: [],
    assignees: [],
    body: [
      makeBlock({
        type: "textarea",
        id: "details",
        label: "Details",
        description: "Provide all relevant context",
        placeholder: "Write details here...",
        required: true,
      }),
    ],
  };
}

export const PRESET_TEMPLATES: PresetTemplate[] = [
  {
    id: "bug-report",
    title: "Bug Report",
    subtitle: "Structured reproduction, environment dropdown, logs with bash highlighting, and triage checklist.",
    category: "bug",
    filename: "bug_report.yml",
    kind: "yaml",
    stats: "1 Banner · 1 Input · 2 Textareas · 1 Dropdown · 1 Checklist",
    wireframe: [
      { type: "markdown", label: "Guidelines banner" },
      { type: "input", label: "Package / Version" },
      { type: "textarea", label: "Steps to reproduce" },
      { type: "dropdown", label: "Operating System" },
      { type: "textarea", label: "Relevant log output (bash)" },
      { type: "checkboxes", label: "Triage acknowledgments" },
    ],
    yaml: {
      name: "Bug Report",
      description: "File a bug report to help us reproduce and fix an issue",
      title: "[Bug]: ",
      type: "Bug",
      labels: ["bug", "triage"],
      projects: [],
      assignees: [],
      body: [
        makeBlock({
          type: "markdown",
          label: "Notice",
          value:
            "### Before submitting\nThanks for taking the time to fill out this bug report! Please search existing issues first.",
        }),
        makeBlock({
          type: "input",
          id: "version",
          label: "Version",
          description: "What version of the project are you running?",
          placeholder: "e.g., v2.4.1",
          required: true,
        }),
        makeBlock({
          type: "textarea",
          id: "steps-to-reproduce",
          label: "Steps to Reproduce",
          description: "Clear, numbered steps to reproduce the behavior",
          placeholder: "1. Run command...\n2. Navigate to...\n3. See error...",
          required: true,
        }),
        makeBlock({
          type: "dropdown",
          id: "os",
          label: "Operating System",
          description: "Which platform(s) did you observe this on?",
          options: ["macOS", "Linux", "Windows", "Docker / CI"],
          multiple: false,
          defaultIndex: 0,
          required: true,
        }),
        makeBlock({
          type: "textarea",
          id: "logs",
          label: "Relevant Log Output",
          description: "Paste stack traces or terminal logs (auto-formatted as bash)",
          placeholder: "Error: ENOENT: no such file or directory...",
          render: "bash",
          required: false,
        }),
        makeBlock({
          type: "checkboxes",
          id: "checks",
          label: "Pre-submission Checklist",
          description: "Confirm before submitting",
          checkboxOptions: [
            {
              id: nextUid("chk"),
              label: "I searched existing issues and confirmed this is not a duplicate",
              required: true,
            },
            {
              id: nextUid("chk"),
              label: "I agree to follow the project's [Code of Conduct](https://example.com/coc)",
              required: false,
            },
          ],
        }),
      ],
    },
  },
  {
    id: "feature-request",
    title: "Feature Request / RFC",
    subtitle: "Capture the underlying problem, proposed API or UX, alternatives, and contribution intent.",
    category: "feature",
    filename: "feature_request.yml",
    kind: "yaml",
    stats: "1 Banner · 3 Textareas · 1 Dropdown · 1 Checklist",
    wireframe: [
      { type: "markdown", label: "RFC intro" },
      { type: "textarea", label: "Problem statement" },
      { type: "textarea", label: "Proposed solution" },
      { type: "dropdown", label: "Target area" },
      { type: "textarea", label: "Alternatives considered" },
      { type: "checkboxes", label: "Contribution intent" },
    ],
    yaml: {
      name: "Feature Request",
      description: "Suggest an idea, enhancement, or new capability",
      title: "[Feat]: ",
      type: "Feature",
      labels: ["enhancement"],
      projects: [],
      assignees: [],
      body: [
        makeBlock({
          type: "markdown",
          label: "Overview",
          value: "Help us understand **why** this feature matters and what workflow it unlocks.",
        }),
        makeBlock({
          type: "textarea",
          id: "problem",
          label: "Is your feature request related to a problem?",
          description: "Describe the friction or limitation you're running into",
          placeholder: "I'm always frustrated when...",
          required: true,
        }),
        makeBlock({
          type: "textarea",
          id: "solution",
          label: "Describe the solution you'd like",
          description: "Share the API, CLI flag, or UI behavior you envision",
          placeholder: "Add support for...",
          required: true,
        }),
        makeBlock({
          type: "dropdown",
          id: "area",
          label: "Component / Area",
          description: "Select all areas impacted by this proposal",
          options: ["Core API", "CLI", "Web UI", "Documentation", "Build / Tooling"],
          multiple: true,
          defaultIndex: null,
          required: false,
        }),
        makeBlock({
          type: "textarea",
          id: "alternatives",
          label: "Alternatives Considered",
          description: "Any workarounds or alternative designs you evaluated",
          required: false,
        }),
        makeBlock({
          type: "checkboxes",
          id: "contribution",
          label: "Willingness to Contribute",
          checkboxOptions: [
            {
              id: nextUid("chk"),
              label: "I am willing to open a Pull Request for this feature",
              required: false,
            },
          ],
        }),
      ],
    },
  },
  {
    id: "docs-fix",
    title: "Documentation Fix",
    subtitle: "Lightweight triage form for broken links, typos, outdated examples, or missing guides.",
    category: "bug",
    filename: "docs_fix.yml",
    kind: "yaml",
    stats: "1 Input · 1 Dropdown · 1 Textarea",
    wireframe: [
      { type: "input", label: "Page URL or file path" },
      { type: "dropdown", label: "Issue category" },
      { type: "textarea", label: "Suggested improvement" },
    ],
    yaml: {
      name: "Documentation Issue",
      description: "Report missing, unclear, or outdated documentation",
      title: "[Docs]: ",
      type: "",
      labels: ["documentation"],
      projects: [],
      assignees: [],
      body: [
        makeBlock({
          type: "input",
          id: "page-url",
          label: "Documentation Page / Path",
          description: "Paste the URL or repo file path where you spotted the issue",
          placeholder: "https://docs.example.com/getting-started",
          required: true,
        }),
        makeBlock({
          type: "dropdown",
          id: "docs-type",
          label: "What's wrong?",
          options: ["Outdated example", "Broken link", "Typo / grammar", "Missing explanation"],
          required: true,
        }),
        makeBlock({
          type: "textarea",
          id: "suggestion",
          label: "Suggested Fix",
          description: "Tell us what should be clarified or updated",
          placeholder: "The snippet under Quickstart uses the old v1 config...",
          required: true,
        }),
      ],
    },
  },
  {
    id: "security-and-support",
    title: "Chooser Routing (config.yml)",
    subtitle: "Disable blank issues and route security disclosures, docs, and Discord/Discussions cleanly.",
    category: "community",
    filename: "config.yml",
    kind: "config",
    stats: "Blank Issues Toggle · 3 Contact Links",
    wireframe: [
      { type: "config", label: "blank_issues_enabled: false" },
      { type: "config", label: "Security Advisories link" },
      { type: "config", label: "GitHub Discussions link" },
    ],
    config: {
      blank_issues_enabled: false,
      contact_links: [
        {
          id: nextUid("lnk"),
          name: "Report a Security Vulnerability",
          url: "https://github.com/owner/repo/security/advisories/new",
          about: "Please report security issues privately via GitHub Security Advisories",
        },
        {
          id: nextUid("lnk"),
          name: "Community Q&A / Discussions",
          url: "https://github.com/owner/repo/discussions",
          about: "Ask usage questions and get help from maintainers and the community",
        },
        {
          id: nextUid("lnk"),
          name: "Documentation & FAQ",
          url: "https://docs.example.com",
          about: "Check setup guides and common troubleshooting answers first",
        },
      ],
    },
  },
  {
    id: "blank-form",
    title: "Blank YAML Form",
    subtitle: "Clean starting canvas with valid root metadata and a single input field ready to customize.",
    category: "community",
    filename: "custom_template.yml",
    kind: "yaml",
    stats: "1 Input",
    wireframe: [{ type: "input", label: "Summary" }],
    yaml: {
      name: "Custom Issue",
      description: "Describe when contributors should pick this template",
      title: "",
      type: "",
      labels: [],
      projects: [],
      assignees: [],
      body: [
        makeBlock({
          type: "input",
          id: "summary",
          label: "Summary",
          description: "Short summary of your request",
          placeholder: "Enter summary...",
          required: true,
        }),
      ],
    },
  },
  {
    id: "legacy-markdown",
    title: "Classic Markdown Template",
    subtitle: "Traditional .md issue template with YAML frontmatter and freeform Markdown body.",
    category: "markdown",
    filename: "general_issue.md",
    kind: "markdown",
    stats: "Frontmatter · Freeform Markdown",
    wireframe: [
      { type: "md", label: "YAML Frontmatter (name, about, labels)" },
      { type: "md", label: "Markdown Body Sections" },
    ],
    markdown: {
      name: "General Question or Issue",
      about: "Lightweight Markdown template for quick reports",
      title: "[Issue]: ",
      labels: ["needs-triage"],
      assignees: [],
      body: `## What happened?\n\nA clear and concise description of the problem.\n\n## Environment\n\n- OS: [e.g. macOS 15.2]\n- Version: [e.g. 1.0.0]\n\n## Additional context\n\nAdd any screenshots or links here.\n`,
    },
  },
];

export const REUSABLE_BLOCK_SNIPPETS: Array<{
  id: string;
  label: string;
  description: string;
  block: () => FormBlock;
}> = [
  {
    id: "env-info",
    label: "Environment Info",
    description: "Pre-filled OS / Runtime / Version skeleton",
    block: () =>
      makeBlock({
        type: "textarea",
        id: "environment",
        label: "Environment",
        description: "Runtime and OS versions where the issue occurred",
        value: "- OS:\n- Node / Runtime:\n- Package Version:",
        required: true,
      }),
  },
  {
    id: "coc-check",
    label: "Code of Conduct Checklist",
    description: "Required CoC + duplicate search checks",
    block: () =>
      makeBlock({
        type: "checkboxes",
        id: "terms",
        label: "Code of Conduct",
        checkboxOptions: [
          {
            id: nextUid("chk"),
            label: "I agree to follow this project's [Code of Conduct](https://example.com/coc)",
            required: true,
          },
          {
            id: nextUid("chk"),
            label: "I searched existing issues before opening this",
            required: true,
          },
        ],
      }),
  },
  {
    id: "attachments",
    label: "Screenshots & Crash Logs",
    description: "File upload block for images and log archives",
    block: () =>
      makeBlock({
        type: "upload",
        id: "attachments",
        label: "Attachments",
        description: "Upload screenshots, logs, or reproduction archives",
        accept: ".png,.jpg,.gif,.log,.txt,.zip",
        required: false,
      }),
  },
];

export function cloneYamlData(data: YamlTemplateData): YamlTemplateData {
  return {
    ...data,
    labels: [...data.labels],
    projects: [...data.projects],
    assignees: [...data.assignees],
    body: data.body.map((b) => ({
      ...b,
      uid: nextUid("blk"),
      options: [...b.options],
      checkboxOptions: b.checkboxOptions.map((c) => ({ ...c, id: nextUid("chk") })),
    })),
  };
}

export function cloneConfigData(data: ConfigTemplateData): ConfigTemplateData {
  return {
    blank_issues_enabled: data.blank_issues_enabled,
    contact_links: data.contact_links.map((c) => ({ ...c, id: nextUid("lnk") })),
  };
}

export function createWorkspaceFileFromPreset(preset: PresetTemplate): WorkspaceFile {
  return {
    id: nextUid("file"),
    filename: preset.filename,
    kind: preset.kind,
    yaml: preset.yaml ? cloneYamlData(preset.yaml) : createEmptyYamlData(preset.title),
    markdown: preset.markdown
      ? {
          ...preset.markdown,
          labels: [...preset.markdown.labels],
          assignees: [...preset.markdown.assignees],
        }
      : createEmptyMarkdownData(),
    config: preset.config ? cloneConfigData(preset.config) : createEmptyConfigData(),
  };
}

export function createDefaultWorkspace(): WorkspaceFile[] {
  const bug = PRESET_TEMPLATES.find((p) => p.id === "bug-report")!;
  const feat = PRESET_TEMPLATES.find((p) => p.id === "feature-request")!;
  const cfg = PRESET_TEMPLATES.find((p) => p.id === "security-and-support")!;
  return [
    createWorkspaceFileFromPreset(bug),
    createWorkspaceFileFromPreset(feat),
    createWorkspaceFileFromPreset(cfg),
  ];
}
