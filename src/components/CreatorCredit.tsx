import HeartIcon from "lucide-solid/icons/heart";
import { GitHubMarkIcon } from "./BlockMeta";

interface CreatorCreditProps {
  class?: string;
}

/**
 * Quiet, single-line attribution linking back to wintkhantlin.com and GitHub.
 */
export default function CreatorCredit(props: CreatorCreditProps) {
  return (
    <div
      class={`group inline-flex items-center gap-1.5 text-[11px] text-fg-muted ${
        props.class ?? ""
      }`}
    >
      <span class="inline-flex items-center gap-1">
        <span>Made with</span>
        <HeartIcon
          size={11}
          aria-hidden="true"
          class="text-fg-muted dark:text-fg-subtle transition-colors duration-200 group-hover:text-danger-fg group-hover:fill-danger-emphasis dark:group-hover:text-danger-fg dark:group-hover:fill-danger-emphasis"
        />
        <span>by</span>
      </span>
      <a
        href="https://wintkhantlin.com"
        target="_blank"
        rel="noopener noreferrer"
        class="font-medium text-fg-default hover:text-accent-fg hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis rounded-sm"
      >
        Wint Khant Lin
      </a>
      <span class="text-border-default" aria-hidden="true">
        ·
      </span>
      <a
        href="https://github.com/wintkhantlin"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Wint Khant Lin on GitHub"
        title="github.com/wintkhantlin"
        class="inline-flex items-center justify-center text-fg-muted hover:text-fg-default transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-emphasis rounded-sm"
      >
        <GitHubMarkIcon size={12} />
      </a>
    </div>
  );
}
