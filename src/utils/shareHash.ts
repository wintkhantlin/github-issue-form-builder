import type { WorkspaceFile } from "../types/template";

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (str.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export interface DraftPayload {
  activeFileId: string;
  files: WorkspaceFile[];
}

export async function encodeDraftHash(payload: DraftPayload): Promise<string> {
  const json = JSON.stringify(payload);
  const raw = new TextEncoder().encode(json);
  if (typeof CompressionStream !== "undefined") {
    const cs = new CompressionStream("deflate-raw");
    const writer = cs.writable.getWriter();
    writer.write(raw);
    writer.close();
    const compressed = new Uint8Array(await new Response(cs.readable).arrayBuffer());
    return `#draft=z:${toBase64Url(compressed)}`;
  }
  return `#draft=b:${toBase64Url(raw)}`;
}

export async function decodeDraftHash(hash: string): Promise<DraftPayload | null> {
  if (!hash || !hash.startsWith("#draft=")) return null;
  try {
    const rawParam = hash.slice("#draft=".length);
    if (rawParam.startsWith("z:") && typeof DecompressionStream !== "undefined") {
      const bytes = fromBase64Url(rawParam.slice(2));
      const ds = new DecompressionStream("deflate-raw");
      const writer = ds.writable.getWriter();
      writer.write(bytes as BufferSource);
      writer.close();
      const out = await new Response(ds.readable).text();
      return JSON.parse(out) as DraftPayload;
    }
    const b64 = rawParam.startsWith("b:") ? rawParam.slice(2) : rawParam;
    const text = new TextDecoder().decode(fromBase64Url(b64));
    return JSON.parse(text) as DraftPayload;
  } catch {
    return null;
  }
}
