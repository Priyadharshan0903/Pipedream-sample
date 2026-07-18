"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { ComponentDetail, RawProp } from "@/lib/types";

/** The flags we care about, rendered as little badges on each prop. */
function propBadges(p: RawProp): string[] {
  const b: string[] = [p.type];
  if (p.remoteOptions) b.push("remoteOptions");
  if (p.useQuery) b.push("useQuery");
  if (p.reloadProps) b.push("reloadProps");
  if (p.withLabel) b.push("withLabel");
  if (p.optional) b.push("optional");
  if (p.disabled) b.push("disabled");
  if (p.hidden) b.push("hidden");
  return b;
}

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

  return (
    <main>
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
        <>
          {component.description && (
            <div className="muted" style={{ margin: "12px 0" }}>
              {component.description}
            </div>
          )}

          <h2>Configurable props ({component.configurableProps.length})</h2>
          <div className="panel">
            {component.configurableProps.length === 0 ? (
              <div className="muted">This action takes no configurable props.</div>
            ) : (
              component.configurableProps.map((p) => (
                <div className="prop-row" key={p.name}>
                  <div className="grow">
                    <div>
                      <strong>{p.label || p.name}</strong>{" "}
                      <span className="muted small mono">{p.name}</span>
                    </div>
                    {p.description && (
                      <div className="muted small" style={{ marginTop: 2 }}>
                        {p.description}
                      </div>
                    )}
                    <div style={{ marginTop: 6 }}>
                      {propBadges(p).map((b) => (
                        <span
                          key={b}
                          className="pill"
                          style={{ marginRight: 4 }}
                        >
                          {b}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          <h2>Raw configurable_props</h2>
          <div className="panel">
            <pre className="mono small" style={{ margin: 0, overflowX: "auto" }}>
              {JSON.stringify(component.configurableProps, null, 2)}
            </pre>
          </div>

          <div className="muted small" style={{ marginTop: 16 }}>
            Phase 3 turns these props into real, hand-written controls (with a
            live <span className="mono">configured_props</span> panel). For now
            this confirms the browser loads each action&apos;s props.
          </div>
        </>
      ) : null}
    </main>
  );
}
