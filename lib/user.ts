import { randomUUID } from "node:crypto";
import { getDb } from "./db";
import { getPipedreamEnv } from "./env";

/**
 * Resolves the external_user_id for the single local user.
 *
 * The multi-user shape matters even though there's one user: every Pipedream
 * call is scoped to an external_user_id, so we thread a real, stable one
 * through everything rather than hardcoding a literal.
 *
 * Precedence:
 *   1. PIPEDREAM_EXTERNAL_USER_ID from env, if set (pin it explicitly).
 *   2. A UUID generated once and persisted in the settings table.
 */
const SETTINGS_KEY = "external_user_id";

export function getExternalUserId(): string {
  const env = getPipedreamEnv();
  if (env.externalUserId) return env.externalUserId;

  const db = getDb();
  const row = db
    .prepare("SELECT value FROM settings WHERE key = ?")
    .get(SETTINGS_KEY) as { value: string } | undefined;

  if (row?.value) return row.value;

  const generated = randomUUID();
  db.prepare("INSERT INTO settings (key, value) VALUES (?, ?)").run(
    SETTINGS_KEY,
    generated,
  );
  return generated;
}
