/**
 * Structural JSON diff + a run-twice idempotency classifier.
 */

export interface DiffEntry {
  path: string;
  kind: "added" | "removed" | "changed";
  a?: unknown; // value in the first (undefined for added)
  b?: unknown; // value in the second (undefined for removed)
}

function isObject(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

/**
 * Recursively diff two JSON values. Objects are compared by key union; arrays by
 * index. Leaves compared with strict deep-equality via JSON.
 */
export function diffJson(a: unknown, b: unknown, path = ""): DiffEntry[] {
  if (deepEqual(a, b)) return [];

  if (isObject(a) && isObject(b)) {
    const out: DiffEntry[] = [];
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const k of keys) {
      const p = path ? `${path}.${k}` : k;
      if (!(k in a)) out.push({ path: p, kind: "added", b: b[k] });
      else if (!(k in b)) out.push({ path: p, kind: "removed", a: a[k] });
      else out.push(...diffJson(a[k], b[k], p));
    }
    return out;
  }

  if (Array.isArray(a) && Array.isArray(b)) {
    const out: DiffEntry[] = [];
    const len = Math.max(a.length, b.length);
    for (let i = 0; i < len; i++) {
      const p = `${path}[${i}]`;
      if (i >= a.length) out.push({ path: p, kind: "added", b: b[i] });
      else if (i >= b.length) out.push({ path: p, kind: "removed", a: a[i] });
      else out.push(...diffJson(a[i], b[i], p));
    }
    return out;
  }

  // Different types or differing primitives.
  return [{ path: path || "(root)", kind: "changed", a, b }];
}

function deepEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export type RunTwiceVerdict =
  | "identical"
  | "differs-only-in-timestamps-ids"
  | "materially-different";

/** Field names that we treat as volatile (expected to change between runs). */
const VOLATILE_KEY = /(^|[._[])(id|_id|uuid|guid|ts|time|timestamp|date|created|updated|modified|expires|etag|nonce|request_?id|trace_?id|run_?id|sha|hash|cursor|next_?page|token)([._\]]|$)/i;

/** Value shapes that look like timestamps / ids / hashes. */
function looksVolatile(v: unknown): boolean {
  if (typeof v === "number") {
    // epoch-ish (ms or s) — large numbers, likely a timestamp
    return v > 1_000_000_000;
  }
  if (typeof v === "string") {
    if (/^\d{4}-\d{2}-\d{2}T/.test(v)) return true; // ISO date
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(v)) return true; // uuid
    if (/^[0-9a-f]{16,}$/i.test(v)) return true; // long hex hash/id
    if (/^\d{10,}$/.test(v)) return true; // long numeric id/epoch
  }
  return false;
}

/**
 * Classify a run-twice diff. Empty diff → identical. If every changed path is
 * either a volatile-looking key or a volatile-looking value → differs only in
 * timestamps/IDs. Otherwise → materially different.
 */
export function classifyRunTwice(diff: DiffEntry[]): RunTwiceVerdict {
  if (diff.length === 0) return "identical";
  const allVolatile = diff.every((d) => {
    if (VOLATILE_KEY.test(d.path)) return true;
    return looksVolatile(d.a) || looksVolatile(d.b);
  });
  return allVolatile ? "differs-only-in-timestamps-ids" : "materially-different";
}

export function verdictLabel(v: RunTwiceVerdict): string {
  switch (v) {
    case "identical":
      return "Identical — the two results are byte-for-byte equal.";
    case "differs-only-in-timestamps-ids":
      return "Differs only in timestamps / IDs — likely idempotent.";
    case "materially-different":
      return "Materially different — not idempotent.";
  }
}
