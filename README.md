# GitHub Issue Form Builder — Visual Issue Template YAML Generator

**[👉 Launch Live Issue Form Builder](https://wintkhantlin.github.io/github-issue-form-builder/)**

[![Total Visited](https://abacus.jasoncameron.dev/get/wintkhantlin-gh-issue-builder/visits/shield?text=total%20visited&bgcolor=0969da&style=flat-square)](https://wintkhantlin.github.io/github-issue-form-builder/)

Visual workspace for GitHub Issue Forms with live YAML output, real-time schema validation, interactive Test mode, chooser preview, and `.github` bundle export.

[![Live Site](https://img.shields.io/badge/Live_App-wintkhantlin.github.io-blue?style=flat-square&logo=githubpages)](https://wintkhantlin.github.io/github-issue-form-builder/)
[![SolidJS](https://img.shields.io/badge/SolidJS-1.9-2c4f7c?style=flat-square&logo=solid&logoColor=c8c9cb)](https://www.solidjs.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178c6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg?style=flat-square)](LICENSE)

---

![GitHub Issue Form Builder](./.github/assets/thumbnail.jpeg)

## Why GitHub Issue Forms?

GitHub Issue Forms (`.github/ISSUE_TEMPLATE/*.yml`) allow open-source maintainers to enforce structured input fields, dropdown menus, and required checklists—eliminating incomplete bug reports and repetitive triage cycles.

Writing raw GitHub form schema YAML by hand is error-prone. This tool provides a real-time, visual two-pane workspace to build, reorder, validate, and test forms without memorizing schema syntax.

---

## ✨ Features

- **Two-Pane Visual Canvas**: Interactive form preview side-by-side with contextual Field, Metadata, and Form Outline inspectors.
- **Drag-and-Drop Form Outline**: Reorder form fields with smooth pointer drag-and-drop or keyboard shortcuts (`Alt+↑` / `Alt+↓`).
- **Interactive Test Mode**: Fill out your form exactly like a contributor, test required fields, and verify Markdown rendering with instant inline feedback.
- **Real-Time Schema Validation**: Validates required identifiers, dropdown default indexes, min_length constraints, and YAML syntax according to GitHub's official schema specifications.
- **Issue Chooser Preview**: Preview how your templates and `config.yml` appear on `https://github.com/owner/repo/issues/new/choose`.
- **Zero-OAuth Deep Linking**: Click **Ship to GitHub** to open a pre-filled file creation window directly in your target repository, or download a ready-to-commit `.github.zip` archive.
- **Offline & Local-First**: Full state persists in `localStorage` with non-blocking undo/redo history (`⌘Z` / `⌘⇧Z`).
- **WCAG 2.1 AA Compliant**: High-contrast GitHub light & dark themes, full keyboard navigation, accessible focus rings, and screen-reader support.

---

## 📋 Supported Form Field Types

| Field Type | Schema Identifier | Common Use Cases |
| :--- | :--- | :--- |
| **Markdown** | `type: markdown` | Guidelines banners, code of conduct links, triage notices |
| **Input** | `type: input` | Single-line text (e.g. version numbers, commit hashes, URLs) |
| **Textarea** | `type: textarea` | Multi-line prose, steps to reproduce, code snippets (`render: bash/python`) |
| **Dropdown** | `type: dropdown` | Operating systems, affected browsers, component selectors |
| **Checkboxes** | `type: checkboxes` | Pre-submission acknowledgments, duplicate search verification |
| **File Upload** | `type: upload` | Screenshots, crash dumps, reproduction log archives |

---

## 🚀 Quick Start (Development)

Clone and run locally:

```bash
# Clone the repository
git clone https://github.com/wintkhantlin/github-issue-form-builder.git
cd github-issue-form-builder

# Install dependencies (Node 20+ recommended)
pnpm install

# Start local dev server
pnpm dev
```

Build for production:

```bash
pnpm build
```

---

## ⌨️ Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `⌘ K` or `/` | Quick Insert Palette & Command Runner |
| `⌘ D` | Duplicate selected form field |
| `Alt + ↑ / ↓` | Move selected field up or down |
| `⌘ Z` | Undo last action |
| `⌘ ⇧ Z` | Redo |
| `Esc` | Return from Field Inspector to Metadata / close dialog |
| `Enter` | Add next item inside Dropdown / Checkboxes options |

---

## 📁 Repository Directory Structure

When exported into your project, commit files to:

```
.github/
├── ISSUE_TEMPLATE/
│   ├── bug_report.yml          # Structured bug report issue form
│   ├── feature_request.yml     # Feature RFC template
│   └── config.yml              # Chooser configuration & contact links
```

---

## 🏷️ Recommended GitHub Topics

Maintainers configuring repository topics:
`github-issue-template`, `github-issue-forms`, `yaml`, `developer-tools`, `open-source`, `issue-tracker`, `github-pages`

---

## 👤 Author

Crafted by **[Wint Khant Lin](https://wintkhantlin.com)** ([@wintkhantlin](https://github.com/wintkhantlin)) · Made with care in Myanmar 🇲🇲
