/**
 * Redaction helpers. We never log tokens or credential objects.
 *
 * Use `errorMessage()` in catch blocks so we surface a useful message without
 * risking a credential-bearing object landing in logs or an HTTP response.
 */

const SENSITIVE_KEYS = /(token|secret|password|credential|authorization|api[_-]?key|access[_-]?token|refresh[_-]?token|client[_-]?secret)/i;

export function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === "string") return err;
  try {
    return JSON.stringify(redact(err));
  } catch {
    return "Unknown error";
  }
}

/** Recursively replace sensitive-looking values with "[redacted]". */
export function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = SENSITIVE_KEYS.test(k) ? "[redacted]" : redact(v);
    }
    return out;
  }
  return value;
}
