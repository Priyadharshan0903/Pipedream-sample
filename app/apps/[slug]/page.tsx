"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { ActionListItem } from "@/lib/types";

interface AccountLite {
  id: string;
  appSlug: string;
  appName: string | null;
  status: string;
}

export default function AppActionsPage() {
  const params = useParams<{ slug: string }>();
  const search = useSearchParams();
  const slug = decodeURIComponent(params.slug);
  const preselectAccount = search.get("account") ?? "";

  const [actions, setActions] = useState<ActionListItem[]>([]);
  const [accounts, setAccounts] = useState<AccountLite[]>([]);
  const [accountId, setAccountId] = useState<string>(preselectAccount);
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      setLoading(true);
      setError(null);
      try {
        // Accounts for this app (to bind the app prop later) + the action list.
        const [accRes, actRes] = await Promise.all([
          fetch("/api/accounts"),
          fetch(`/api/actions?app=${encodeURIComponent(slug)}`),
        ]);
        const accBody = await accRes.json();
        const actBody = await actRes.json();
        if (!actRes.ok) {
          setError(actBody.error || "Failed to load actions");
          return;
        }
        const forApp: AccountLite[] = (accBody.accounts ?? []).filter(
          (a: AccountLite) => a.appSlug === slug,
        );
        setAccounts(forApp);
        if (!preselectAccount && forApp[0]) setAccountId(forApp[0].id);
        setActions(actBody.actions ?? []);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to load");
      } finally {
        setLoading(false);
      }
    })();
  }, [slug, preselectAccount]);

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.key.toLowerCase().includes(q) ||
        (a.description ?? "").toLowerCase().includes(q),
    );
  }, [actions, filter]);

  return (
    <main>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h1 style={{ marginBottom: 0 }}>Actions · {slug}</h1>
        <Link href="/">← accounts</Link>
      </div>
      <div className="muted small" style={{ marginTop: 4 }}>
        {loading ? "Loading actions…" : `${actions.length} actions`} · Phase 2:
        component browser
      </div>

      {error && <div className="error">{error}</div>}

      <h2>Account context</h2>
      <div className="panel">
        {accounts.length === 0 ? (
          <div className="muted">
            No connected account for <span className="mono">{slug}</span>.{" "}
            <Link href="/">Connect one</Link> to fill its app prop when running.
          </div>
        ) : (
          <div className="row">
            <span className="muted small">Use account:</span>
            <select
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              style={{ maxWidth: 360 }}
            >
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.id} · {a.status}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <h2>Browse</h2>
      <div className="panel">
        <input
          placeholder="Filter by name, key, or description…"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          style={{ marginBottom: 12 }}
        />

        {loading ? (
          <div className="muted">Loading…</div>
        ) : filtered.length === 0 ? (
          <div className="muted">No actions match.</div>
        ) : (
          <div>
            {filtered.map((a) => {
              const href =
                `/play/${encodeURIComponent(a.key)}` +
                `?app=${encodeURIComponent(slug)}` +
                `&version=${encodeURIComponent(a.version)}` +
                (accountId ? `&account=${encodeURIComponent(accountId)}` : "");
              return (
                <Link
                  key={a.key}
                  href={href}
                  className="action-item"
                  style={{ textDecoration: "none", color: "inherit" }}
                >
                  <div>
                    <div>
                      <strong>{a.name}</strong>{" "}
                      <span className="pill">v{a.version}</span>
                    </div>
                    <div className="muted small mono">{a.key}</div>
                    {a.description && (
                      <div className="muted small" style={{ marginTop: 2 }}>
                        {a.description}
                      </div>
                    )}
                  </div>
                  <span className="muted">→</span>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
