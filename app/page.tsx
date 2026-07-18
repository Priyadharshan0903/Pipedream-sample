"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { makeFrontendClient } from "@/lib/frontendClient";

interface AccountPointer {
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

interface Me {
  externalUserId: string;
  projectEnvironment: "development" | "production";
}

export default function Home() {
  const [me, setMe] = useState<Me | null>(null);
  const [accounts, setAccounts] = useState<AccountPointer[]>([]);
  const [appSlug, setAppSlug] = useState("");
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Frontend client is created lazily once we know the external_user_id.
  const clientRef = useRef<ReturnType<typeof makeFrontendClient> | null>(null);

  const client = useMemo(() => {
    if (!me) return null;
    if (!clientRef.current) {
      clientRef.current = makeFrontendClient(
        me.externalUserId,
        me.projectEnvironment,
      );
    }
    return clientRef.current;
  }, [me]);

  const loadAccounts = useCallback(async () => {
    setError(null);
    const res = await fetch("/api/accounts");
    const body = await res.json();
    if (!res.ok) {
      setError(body.error || "Failed to load accounts");
      return;
    }
    setAccounts(body.accounts);
  }, []);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const res = await fetch("/api/me");
        const body = await res.json();
        if (!res.ok) {
          setError(body.error || "Failed to load user");
          return;
        }
        setMe(body);
        await loadAccounts();
      } finally {
        setLoading(false);
      }
    })();
  }, [loadAccounts]);

  const onConnect = useCallback(() => {
    if (!client) return;
    const slug = appSlug.trim();
    if (!slug) {
      setError("Enter an app slug to connect (e.g. github, slack, gitlab).");
      return;
    }
    setError(null);
    setConnecting(true);
    client.connectAccount({
      app: slug,
      onSuccess: async () => {
        setConnecting(false);
        setAppSlug("");
        await loadAccounts();
      },
      onError: (err) => {
        setConnecting(false);
        setError(err?.message || "Connection failed");
      },
      onClose: (status) => {
        // Popup closed without connecting — clear the pending state.
        if (!status.successful) setConnecting(false);
      },
    });
  }, [client, appSlug, loadAccounts]);

  const onDisconnect = useCallback(
    async (id: string) => {
      setError(null);
      const res = await fetch(`/api/accounts/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.error || "Failed to disconnect");
        return;
      }
      await loadAccounts();
    },
    [loadAccounts],
  );

  return (
    <main>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h1 style={{ marginBottom: 0 }}>Pipedream Component Playground</h1>
        <Link href="/history">Run history →</Link>
      </div>
      <div className="muted small">
        Postman, but the request is a Pipedream component.
      </div>

      {me && (
        <div className="muted small" style={{ marginTop: 8 }}>
          <span className="mono">external_user_id:</span> {me.externalUserId}
          {"  ·  "}
          <span className="mono">env:</span> {me.projectEnvironment}
        </div>
      )}

      {error && <div className="error">{error}</div>}

      <h2>Connect an account</h2>
      <div className="panel">
        <div className="row">
          <input
            className="grow"
            placeholder="app slug — e.g. github, slack, gitlab, google_sheets"
            value={appSlug}
            onChange={(e) => setAppSlug(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") onConnect();
            }}
            disabled={!client || connecting}
          />
          <button
            className="primary"
            onClick={onConnect}
            disabled={!client || connecting}
          >
            {connecting ? "Connecting…" : "Connect"}
          </button>
        </div>
        <div className="muted small" style={{ marginTop: 8 }}>
          Opens Pipedream Connect in a popup. The account&apos;s credentials are
          held by Pipedream — we only store a pointer.
        </div>
      </div>

      <h2>Connected accounts</h2>
      <div className="panel">
        {loading ? (
          <div className="muted">Loading…</div>
        ) : accounts.length === 0 ? (
          <div className="muted">
            No accounts connected yet. Connect one above.
          </div>
        ) : (
          accounts.map((a) => (
            <div className="account" key={a.id}>
              {a.appImg ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="app-img" src={a.appImg} alt="" />
              ) : (
                <div className="app-img" />
              )}
              <div className="grow">
                <div>
                  <strong>{a.appName || a.appSlug}</strong>{" "}
                  <span className={`pill ${a.status}`}>{a.status}</span>
                </div>
                <div className="muted small mono">
                  {a.id} · {a.appSlug}
                  {a.connectedAt
                    ? ` · connected ${new Date(a.connectedAt).toLocaleString()}`
                    : ""}
                </div>
              </div>
              <Link
                className="row"
                href={`/apps/${encodeURIComponent(a.appSlug)}?account=${encodeURIComponent(a.id)}`}
                style={{ textDecoration: "none" }}
              >
                <button>Browse actions →</button>
              </Link>
              <button className="danger" onClick={() => onDisconnect(a.id)}>
                Disconnect
              </button>
            </div>
          ))
        )}
      </div>

      <div className="muted small" style={{ marginTop: 24 }}>
        The <span className="mono">id</span> above (apn_…) is both the Pipedream
        account id and the <span className="mono">auth_provision_id</span> used
        to fill an <span className="mono">app</span> prop later.
      </div>
    </main>
  );
}
