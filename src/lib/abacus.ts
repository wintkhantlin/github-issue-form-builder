const ABACUS_BASE = "https://abacus.jasoncameron.dev";
export const ABACUS_NAMESPACE = "wintkhantlin-gh-issue-builder";
export const ABACUS_KEY = "visits";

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

let inFlightTrack: Promise<number | null> | null = null;

/**
 * Record a page visit via Abacus /hit/ and return the updated count.
 * Deduplicates in-flight calls within the same render cycle and
 * gracefully falls back to /get/ if /hit/ fails or rate-limits.
 */
export async function trackVisit(): Promise<number | null> {
  if (inFlightTrack) return inFlightTrack;

  inFlightTrack = (async () => {
    try {
      const res = await fetch(`${ABACUS_BASE}/hit/${ABACUS_NAMESPACE}/${ABACUS_KEY}`, {
        method: "GET",
        headers: { Accept: "application/json" },
        cache: "no-cache",
      });
      if (res.ok) {
        const data = (await res.json()) as AbacusResponse;
        const val =
          typeof data.value === "number"
            ? data.value
            : typeof data.count === "number"
              ? data.count
              : null;
        if (typeof val === "number") return val;
      }
      return await getVisitCount();
    } catch {
      return await getVisitCount();
    } finally {
      setTimeout(() => {
        inFlightTrack = null;
      }, 1500);
    }
  })();

  return inFlightTrack;
}
