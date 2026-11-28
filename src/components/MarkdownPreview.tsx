import { createMemo } from "solid-js";

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderInline(text: string): string {
  let out = escapeHtml(text);
  // Inline code
  out = out.replace(
    /`([^`]+)`/g,
    '<code class="font-mono text-[12px] px-1.5 py-0.5 rounded bg-[#eff1f3] dark:bg-[#21262d] text-[#1f2328] dark:text-[#e6edf3]">$1</code>'
  );
  // Links [label](https://...)
  out = out.replace(
    /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
    '<a href="$2" target="_blank" rel="noreferrer" class="text-[#0969da] dark:text-[#58a6ff] hover:underline">$1</a>'
  );
  // Bold & italic
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong class="font-semibold">$1</strong>');
  out = out.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  return out;
}

function markdownToSafeHtml(src: string): string {
  if (!src.trim()) return "";
  const lines = src.replace(/\r\n/g, "\n").split("\n");
  const html: string[] = [];
  let inCode = false;
  let codeLang = "";
  let codeLines: string[] = [];
  let inList = false;

  const closeList = () => {
    if (inList) {
      html.push("</ul>");
      inList = false;
    }
  };

  for (const line of lines) {
    if (line.trimStart().startsWith("```")) {
      closeList();
      if (!inCode) {
        inCode = true;
        codeLang = line.trim().slice(3).trim();
        codeLines = [];
      } else {
        html.push(
          `<pre class="my-2 p-3 rounded-md bg-[#f6f8fa] dark:bg-[#161b22] border border-[#d1d9e0] dark:border-[#30363d] font-mono text-xs overflow-x-auto text-[#1f2328] dark:text-[#e6edf3]">${
            codeLang
              ? `<div class="text-[10px] text-[#59636e] dark:text-[#8b949e] mb-1">${escapeHtml(codeLang)}</div>`
              : ""
          }<code>${escapeHtml(codeLines.join("\n"))}</code></pre>`
        );
        inCode = false;
      }
      continue;
    }

    if (inCode) {
      codeLines.push(line);
      continue;
    }

    const heading = line.match(/^(#{1,3})\s+(.*)$/);
    if (heading) {
      closeList();
      const level = heading[1].length;
      const cls =
        level === 1
          ? "text-base font-semibold mt-2 mb-1 pb-1 border-b border-[#eaeef2] dark:border-[#21262d]"
          : level === 2
            ? "text-[14.5px] font-semibold mt-2 mb-1"
            : "text-[13.5px] font-semibold mt-1.5 mb-0.5";
      html.push(`<h${level} class="${cls}">${renderInline(heading[2])}</h${level}>`);
      continue;
    }

    if (line.startsWith("> ")) {
      closeList();
      html.push(
        `<blockquote class="border-l-[3px] border-[#d1d9e0] dark:border-[#30363d] pl-3 text-[#59636e] dark:text-[#8b949e] my-1">${renderInline(line.slice(2))}</blockquote>`
      );
      continue;
    }

    const listItem = line.match(/^[-*]\s+(.*)$/);
    if (listItem) {
      if (!inList) {
        html.push('<ul class="list-disc pl-5 space-y-0.5 my-1">');
        inList = true;
      }
      html.push(`<li>${renderInline(listItem[1])}</li>`);
      continue;
    }

    closeList();
    if (!line.trim()) {
      html.push('<div class="h-1.5"></div>');
    } else {
      html.push(`<p class="leading-relaxed">${renderInline(line)}</p>`);
    }
  }

  closeList();
  if (inCode) {
    html.push(
      `<pre class="my-2 p-3 rounded-md bg-[#f6f8fa] dark:bg-[#161b22] border border-[#d1d9e0] dark:border-[#30363d] font-mono text-xs overflow-x-auto"><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`
    );
  }

  return html.join("");
}

export default function MarkdownPreview(props: { content: string; class?: string }) {
  const html = createMemo(() => markdownToSafeHtml(props.content));
  return (
    <div
      class={`text-[13.5px] text-[#1f2328] dark:text-[#e6edf3] ${props.class || ""}`}
      innerHTML={html()}
    />
  );
}
