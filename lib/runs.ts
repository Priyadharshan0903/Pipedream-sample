import { randomUUID } from "node:crypto";
import { getDb } from "./db";
import type { RunResult } from "./config";

export interface SavedRun {
  id: string;
  externalUserId: string;
  componentKey: string;
  componentVersion: string | null;
  configuredProps: Record<string, unknown>;
  status: "ok" | "failed";
  durationMs: number;
  result: RunResult;
  label: string | null;
  createdAt: string;
}

/** A lighter view for the history list (result omitted). */
export interface RunSummary {
  id: string;
  componentKey: string;
  componentVersion: string | null;
  status: "ok" | "failed";
  durationMs: number;
  label: string | null;
  createdAt: string;
}

export function saveRun(input: {
  externalUserId: string;
  componentKey: string;
  componentVersion?: string;
  configuredProps: Record<string, unknown>;
  result: RunResult;
  label?: string;
}): SavedRun {
  const db = getDb();
  const id = randomUUID();
  const createdAt = new Date().toISOString();
  const status: "ok" | "failed" = input.result.ok ? "ok" : "failed";

  db.prepare(
    `INSERT INTO runs
      (id, external_user_id, component_key, component_version, configured_props,
       status, duration_ms, result, label, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    input.externalUserId,
    input.componentKey,
    input.componentVersion ?? null,
    JSON.stringify(input.configuredProps),
    status,
    input.result.durationMs,
    JSON.stringify(input.result),
    input.label ?? null,
    createdAt,
  );

  return {
    id,
    externalUserId: input.externalUserId,
    componentKey: input.componentKey,
    componentVersion: input.componentVersion ?? null,
    configuredProps: input.configuredProps,
    status,
    durationMs: input.result.durationMs,
    result: input.result,
    label: input.label ?? null,
    createdAt,
  };
}

export function listRuns(
  externalUserId: string,
  componentKey?: string,
): RunSummary[] {
  const db = getDb();
  const rows = (
    componentKey
      ? db
          .prepare(
            `SELECT id, component_key, component_version, status, duration_ms, label, created_at
               FROM runs WHERE external_user_id = ? AND component_key = ?
              ORDER BY created_at DESC`,
          )
          .all(externalUserId, componentKey)
      : db
          .prepare(
            `SELECT id, component_key, component_version, status, duration_ms, label, created_at
               FROM runs WHERE external_user_id = ?
              ORDER BY created_at DESC`,
          )
          .all(externalUserId)
  ) as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    id: r.id as string,
    componentKey: r.component_key as string,
    componentVersion: (r.component_version as string) ?? null,
    status: r.status as "ok" | "failed",
    durationMs: r.duration_ms as number,
    label: (r.label as string) ?? null,
    createdAt: r.created_at as string,
  }));
}

export function getRun(externalUserId: string, id: string): SavedRun | null {
  const db = getDb();
  const r = db
    .prepare("SELECT * FROM runs WHERE id = ? AND external_user_id = ?")
    .get(id, externalUserId) as Record<string, unknown> | undefined;
  if (!r) return null;
  return {
    id: r.id as string,
    externalUserId: r.external_user_id as string,
    componentKey: r.component_key as string,
    componentVersion: (r.component_version as string) ?? null,
    configuredProps: JSON.parse(r.configured_props as string),
    status: r.status as "ok" | "failed",
    durationMs: r.duration_ms as number,
    result: JSON.parse(r.result as string) as RunResult,
    label: (r.label as string) ?? null,
    createdAt: r.created_at as string,
  };
}
