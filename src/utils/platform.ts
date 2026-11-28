/**
 * Detects Apple desktop/mobile platforms for keyboard shortcut display labels.
 */
export function isMacPlatform(): boolean {
  if (typeof navigator === "undefined") return false;
  const navWithUAData = navigator as Navigator & {
    userAgentData?: { platform?: string };
  };
  const platform =
    navWithUAData.userAgentData?.platform ||
    navigator.platform ||
    navigator.userAgent ||
    "";
  return /mac|iphone|ipad|ipod/i.test(platform);
}

/**
 * Returns "⌘" on Mac/iOS or "Ctrl" on Windows/Linux.
 */
export function modKey(): string {
  return isMacPlatform() ? "⌘" : "Ctrl";
}
