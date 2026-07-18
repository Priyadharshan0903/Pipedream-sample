"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { ComponentDetail } from "@/lib/types";
import PropForm from "./PropForm";
import RunPanel from "./RunPanel";
import Notebook from "./Notebook";

export default function PlayPage() {
  const params = useParams<{ key: string }>();
  const search = useSearchParams();
  const key = decodeURIComponent(params.key);
  const app = search.get("app") ?? "";
  const account = search.get("account") ?? "";
  const version = search.get("version") ?? "";

  const [component, setComponent] = useState<ComponentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [payload, setPayload] = useState<Record<string, unknown>>({});
  const [showDef, setShowDef] = useState(false);

  useEffect(() => {
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/actions/${encodeURIComponent(key)}` +
            (version ? `?version=${encodeURIComponent(version)}` : ""),
        );
        const body = await res.json();
        if (!res.ok) {
          setError(body.error || "Failed to load component");
          return;
        }
        setComponent(body.component);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to load");
      } finally {
        setLoading(false);
      }
    })();
  }, [key, version]);

  const onPayloadChange = useCallback((p: Record<string, unknown>) => {
    setPayload(p);
  }, []);

  return (
    <main style={{ maxWidth: 1200 }}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h1 style={{ marginBottom: 0 }}>{component?.name ?? key}</h1>
        <Link href={app ? `/apps/${encodeURIComponent(app)}` : "/"}>
          ← actions
        </Link>
      </div>
      <div className="muted small mono" style={{ marginTop: 4 }}>
        {key}
        {component ? ` · v${component.version}` : ""}
        {account ? ` · account ${account}` : ""}
      </div>

      {error && <div className="error">{error}</div>}

      {loading ? (
        <div className="panel" style={{ marginTop: 16 }}>
          <div className="muted">Loading configurable props…</div>
        </div>
      ) : component ? (
        <div className="two-col">
          {/* Left: the hand-written form */}
          <div>
            <h2>Configure</h2>
            <div className="panel">
              <PropForm
                component={component}
                appSlug={app}
                accountId={account}
                version={version}
                onPayloadChange={onPayloadChange}
                runSlot={(payload, dynamicPropsId) => (
                  <RunPanel
                    componentKey={component.key}
                    version={version}
                    payload={payload}
                    dynamicPropsId={dynamicPropsId}
                  />
                )}
              />
            </div>
          </div>

          {/* Right: the view-source panel — exact configured_props to be sent */}
          <div>
            <h2>Raw payload (configured_props)</h2>
            <div className="panel sticky">
              <pre className="mono small" style={{ margin: 0, overflowX: "auto" }}>
                {JSON.stringify(payload, null, 2)}
              </pre>
            </div>

            <div style={{ marginTop: 12 }}>
              <button onClick={() => setShowDef((s) => !s)}>
                {showDef ? "Hide" : "Show"} component definition
              </button>
              {showDef && (
                <div className="panel" style={{ marginTop: 8 }}>
                  <pre className="mono small" style={{ margin: 0, overflowX: "auto" }}>
                    {JSON.stringify(component.configurableProps, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          </div>

          {/* Notebook spans the full width below the form + payload. */}
          <div style={{ gridColumn: "1 / -1" }}>
            <h2>Notebook</h2>
            <Notebook componentKey={component.key} />
          </div>
        </div>
      ) : null}
    </main>
  );
}
