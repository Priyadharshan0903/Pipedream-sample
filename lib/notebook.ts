import { getDb } from "./db";

export interface Notebook {
  componentKey: string;
  content: string;
  updatedAt: string | null;
}

export function getNotebook(
  externalUserId: string,
  componentKey: string,
): Notebook {
  const db = getDb();
  const row = db
    .prepare(
      "SELECT content, updated_at FROM notebooks WHERE external_user_id = ? AND component_key = ?",
    )
    .get(externalUserId, componentKey) as
    | { content: string; updated_at: string }
    | undefined;
  return {
    componentKey,
    content: row?.content ?? "",
    updatedAt: row?.updated_at ?? null,
  };
}

export function saveNotebook(
  externalUserId: string,
  componentKey: string,
  content: string,
): Notebook {
  const db = getDb();
  const updatedAt = new Date().toISOString();
  db.prepare(
    `INSERT INTO notebooks (external_user_id, component_key, content, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(external_user_id, component_key)
     DO UPDATE SET content = excluded.content, updated_at = excluded.updated_at`,
  ).run(externalUserId, componentKey, content, updatedAt);
  return { componentKey, content, updatedAt };
}
