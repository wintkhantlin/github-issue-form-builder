const ABACUS_BASE = "https://abacus.jasoncameron.dev";
export const ABACUS_NAMESPACE = "wintkhantlin-gh-issue-builder";
export const ABACUS_KEY = "visits";

const COOLDOWN_MS = 30_000;
let lastTrackedAt = 0;

interface AbacusResponse {
  value?: number;
  count?: number;
}

export interface ShieldOptions {
  text?: string;
  bgcolor?: string;
  textcolor?: string;
  style?: "flat" | "flat-square" | "plastic" | "flat-simple" | "flat-square-simple" | "plastic-simple";
  fontsize?: number;
  font?: "verdana" | "verdana-bold" | "verdana-bold-italic" | "arial" | "arial-bold" | "arial-italic" | "arial-bold-italic" | "courier-new" | "jetbrains-mono";
}

/**
 * Return the read-only SVG shield badge URL for total visited.
 */
export function getVisitShieldBadgeUrl(options: ShieldOptions = {}): string {
  const params = new URLSearchParams();
  params.set("text", options.text || "total visited");
  params.set("bgcolor", (options.bgcolor || "0969da").replace(/^#/, ""));
  if (options.textcolor) params.set("textcolor", options.textcolor.replace(/^#/, ""));
  params.set("style", options.style || "flat-square");
  if (options.fontsize) params.set("fontsize", String(options.fontsize));
  if (options.font) params.set("font", options.font);

  return `${ABACUS_BASE}/get/${ABACUS_NAMESPACE}/${ABACUS_KEY}/shield?${params.toString()}`;
}

/**
 * Fetch current visit count (read-only).
 * Safe to call in both development and production.
 * Returns null if the request fails, is ad-blocked, or rate-limited.
 */
export async function getVisitCount(): Promise<number | null> {
  try {
    const res = await fetch(`${ABACUS_BASE}/get/${ABACUS_NAMESPACE}/${ABACUS_KEY}`, {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-cache",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as AbacusResponse;
    const val =
      typeof data.value === "number"
        ? data.value
        : typeof data.count === "number"
          ? data.count
          : null;
    return val;
  } catch {
    return null;
  }
}

/**
 * Record a visit and return the updated count.
 * - Only calls /hit/ when import.meta.env.PROD is true (local dev calls read-only /get/).
 * - Enforces a 30s client cooldown and sessionStorage guard to avoid multi-counting reloads.
 * - Never blocks execution or throws errors.
 */
export async function trackVisit(): Promise<number | null> {
  const now = Date.now();
  if (now - lastTrackedAt < COOLDOWN_MS) {
    return null;
  }
  lastTrackedAt = now;

  // Protect production counts: never increment in development / local testing
  if (!import.meta.env.PROD) {
    return getVisitCount();
  }

  // Session guard: only increment once per browser session
  try {
    const sessionKey = "abacus_visited";
    if (sessionStorage.getItem(sessionKey)) {
      return getVisitCount();
    }
    sessionStorage.setItem(sessionKey, "1");
  } catch {
    // Ignore Storage access restrictions
  }

  try {
    const res = await fetch(`${ABACUS_BASE}/hit/${ABACUS_NAMESPACE}/${ABACUS_KEY}`, {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-cache",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as AbacusResponse;
    const val =
      typeof data.value === "number"
        ? data.value
        : typeof data.count === "number"
          ? data.count
          : null;
    return val;
  } catch {
    return null;
  }
}
