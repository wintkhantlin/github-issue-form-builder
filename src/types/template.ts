export type BlockType =
  | "markdown"
  | "input"
  | "textarea"
  | "dropdown"
  | "checkboxes"
  | "upload";

export interface CheckboxOption {
  id: string;
  label: string;
  required: boolean;
}

export interface FormBlock {
  uid: string;
  type: BlockType;
  id: string;
  idManual?: boolean;
  label: string;
  description: string;
  placeholder: string;
  value: string;
  render: string;
  options: string[];
  checkboxOptions: CheckboxOption[];
  multiple: boolean;
  defaultIndex: number | null;
  required: boolean;
  minLength: number | null;
  accept: string;
}

export interface YamlTemplateData {
  name: string;
  description: string;
  title: string;
  type: string;
  labels: string[];
  projects: string[];
  assignees: string[];
  body: FormBlock[];
}

export interface MarkdownTemplateData {
  name: string;
  about: string;
  title: string;
  labels: string[];
  assignees: string[];
  body: string;
}

export interface ContactLink {
  id: string;
  name: string;
  url: string;
  about: string;
}

export interface ConfigTemplateData {
  blank_issues_enabled: boolean;
  contact_links: ContactLink[];
}

export type FileKind = "yaml" | "markdown" | "config";

export interface WorkspaceFile {
  id: string;
  filename: string;
  kind: FileKind;
  yaml: YamlTemplateData;
  markdown: MarkdownTemplateData;
  config: ConfigTemplateData;
}

export interface ValidationIssue {
  id: string;
  severity: "error" | "warning";
  message: string;
  hint?: string;
  targetBlockUid?: string;
  targetField?: string;
}

export interface LineRange {
  start: number;
  end: number;
}

export type PresetCategory = "all" | "bug" | "feature" | "community" | "markdown";

export interface PresetTemplate {
  id: string;
  title: string;
  subtitle: string;
  category: Exclude<PresetCategory, "all">;
  filename: string;
  kind: FileKind;
  wireframe: Array<{ type: BlockType | "config" | "md"; label: string }>;
  stats: string;
  yaml?: YamlTemplateData;
  markdown?: MarkdownTemplateData;
  config?: ConfigTemplateData;
}

export type ExportTarget = "issue" | "discussion" | "vulnerability";
