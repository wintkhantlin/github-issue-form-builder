import HeartIcon from "lucide-solid/icons/heart";

interface CreatorCreditProps {
  class?: string;
}

/**
 * Quiet, single-line attribution linking back to wintkhantlin.com and GitHub.
 */
export default function CreatorCredit(props: CreatorCreditProps) {
  return (
    <div
      class={`group inline-flex items-center gap-1.5 text-[11px] text-[#59636e] dark:text-[#8b949e] ${
        props.class ?? ""
      }`}
    >
      <span class="inline-flex items-center gap-1">
        <span>Made with</span>
        <HeartIcon
          size={11}
          aria-hidden="true"
          class="text-[#656d76] dark:text-[#7d8590] transition-colors duration-200 group-hover:text-[#cf222e] group-hover:fill-[#cf222e] dark:group-hover:text-[#f85149] dark:group-hover:fill-[#f85149]"
        />
        <span>by</span>
      </span>
      <a
        href="https://wintkhantlin.com"
        target="_blank"
        rel="noopener noreferrer"
        class="font-medium text-[#1f2328] dark:text-[#e6edf3] hover:text-[#0969da] dark:hover:text-[#58a6ff] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0969da] rounded-sm"
      >
        Wint Khant Lin
      </a>
      <span class="text-[#d1d9e0] dark:text-[#30363d]" aria-hidden="true">
        ·
      </span>
      <a
        href="https://github.com/wintkhantlin"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Wint Khant Lin on GitHub"
        title="github.com/wintkhantlin"
        class="inline-flex items-center justify-center text-[#59636e] dark:text-[#8b949e] hover:text-[#1f2328] dark:hover:text-[#f0f6fc] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0969da] rounded-sm"
      >
        <svg width="12" height="12" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
        </svg>
      </a>
    </div>
  );
}
