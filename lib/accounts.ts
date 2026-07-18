import { getDb } from "./db";
import { getServerClient } from "./pipedream";

/**
 * Account pointer as we store + expose it. Pointers only — no credentials.
 */
export interface AccountPointer {
  /** apn_… — the Pipedream account id AND the auth_provision_id for app props. */
  id: string;
  externalUserId: string;
  appSlug: string;
  appName: string | null;
  appImg: string | null;
  status: "healthy" | "unhealthy" | "dead";
  connectedAt: string | null;
  updatedAt: string | null;
  firstSeenAt: string;
}

function statusOf(a: { healthy?: boolean; dead?: boolean }): AccountPointer["status"] {
  if (a.dead) return "dead";
  return a.healthy === false ? "unhealthy" : "healthy";
}

function toIso(d: unknown): string | null {
  if (!d) return null;
  if (d instanceof Date) return d.toISOString();
  if (typeof d === "string") return d;
  return null;
}

/**
 * Fetch the live account list from Pipedream (the source of truth) for this
 * external_user_id, upsert local pointers, and drop pointers that no longer
 * exist upstream. Returns the reconciled local list.
 */
export async function syncAccounts(
  externalUserId: string,
): Promise<AccountPointer[]> {
  const client = getServerClient();

  // accounts.list returns a paginated Page; collect all pages.
  const page = await client.accounts.list({ externalUserId });
  const live: Array<{
    id: string;
    appSlug: string;
    appName: string | null;
    appImg: string | null;
    status: AccountPointer["status"];
    connectedAt: string | null;
    updatedAt: string | null;
  }> = [];

  for await (const acct of page) {
    live.push({
      id: acct.id,
      appSlug: acct.app?.nameSlug ?? "unknown",
      appName: acct.app?.name ?? null,
      appImg: acct.app?.imgSrc ?? null,
      status: statusOf(acct),
      connectedAt: toIso(acct.createdAt),
      updatedAt: toIso(acct.updatedAt),
    });
  }

  const db = getDb();
  const now = new Date().toISOString();

  const upsert = db.prepare(`
    INSERT INTO accounts
      (id, external_user_id, app_slug, app_name, app_img, status,
       connected_at, updated_at, first_seen_at)
    VALUES
      (@id, @externalUserId, @appSlug, @appName, @appImg, @status,
       @connectedAt, @updatedAt, @firstSeenAt)
    ON CONFLICT(id) DO UPDATE SET
      app_slug     = excluded.app_slug,
      app_name     = excluded.app_name,
      app_img      = excluded.app_img,
      status       = excluded.status,
      connected_at = excluded.connected_at,
      updated_at   = excluded.updated_at
  `);

  const liveIds = new Set(live.map((l) => l.id));

  const txn = db.transaction(() => {
    for (const l of live) {
      upsert.run({
        id: l.id,
        externalUserId,
        appSlug: l.appSlug,
        appName: l.appName,
        appImg: l.appImg,
        status: l.status,
        connectedAt: l.connectedAt,
        updatedAt: l.updatedAt,
        firstSeenAt: now,
      });
    }
    // Prune local pointers that are gone upstream (e.g. disconnected elsewhere).
    const existing = db
      .prepare("SELECT id FROM accounts WHERE external_user_id = ?")
      .all(externalUserId) as Array<{ id: string }>;
    const del = db.prepare("DELETE FROM accounts WHERE id = ?");
    for (const row of existing) {
      if (!liveIds.has(row.id)) del.run(row.id);
    }
  });
  txn();

  return listLocalAccounts(externalUserId);
}

export function listLocalAccounts(externalUserId: string): AccountPointer[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, external_user_id, app_slug, app_name, app_img, status,
              connected_at, updated_at, first_seen_at
         FROM accounts
        WHERE external_user_id = ?
        ORDER BY connected_at DESC`,
    )
    .all(externalUserId) as Array<Record<string, string | null>>;

  return rows.map((r) => ({
    id: r.id as string,
    externalUserId: r.external_user_id as string,
    appSlug: r.app_slug as string,
    appName: r.app_name,
    appImg: r.app_img,
    status: r.status as AccountPointer["status"],
    connectedAt: r.connected_at,
    updatedAt: r.updated_at,
    firstSeenAt: r.first_seen_at as string,
  }));
}

/**
 * Delete the account in Pipedream, then remove the local pointer.
 * Deleting upstream first means a failure leaves our pointer intact (no
 * dangling local row claiming something is gone when it isn't).
 */
export async function disconnectAccount(
  externalUserId: string,
  accountId: string,
): Promise<void> {
  const client = getServerClient();
  await client.accounts.delete(accountId);
  const db = getDb();
  db.prepare("DELETE FROM accounts WHERE id = ? AND external_user_id = ?").run(
    accountId,
    externalUserId,
  );
}
