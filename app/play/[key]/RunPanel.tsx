"use client";

import { useState } from "react";
import JsonTree from "@/app/components/JsonTree";
import DiffView from "@/app/components/DiffView";
import type { DiffEntry } from "@/lib/diff";

interface RunError {
  message: string;
  statusCode: number | null;
  body: unknown;
}

export interface RunResult {
  ok: boolean;
  durationMs: number;
  ret?: unknown;
  exports?: Record<string, unknown>;
  os?: unknown[];
  stashId?: string | null;
  error?: RunError;
}

/** Extracts $summary from exports (Pipedream convention: exports.$summary). */
function summaryOf(exports?: Record<string, unknown>): string | null {
  const s = exports?.["$summary"];
  return typeof s === "string" ? s : null;
}

export default function RunPanel({
  componentKey,
  version,
  payload,
  dynamicPropsId,
}: {
  componentKey: string;
  version: string;
  payload: Record<string, unknown>;
  dynamicPropsId: string | null;
}) {
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<RunResult | null>(null);
  const [callError, setCallError] = useState<string | null>(null);
  const [twice, setTwice] = useState<{
    first: RunResult;
    second: RunResult;
    diff: DiffEntry[];
    verdict: string;
    verdictLabel: string;
  } | null>(null);

  const runTwice = async () => {
    setRunning(true);
    setCallError(null);
    setTwice(null);
    try {
      const res = await fetch("/api/actions/run-twice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key: componentKey,
          version: version || undefined,
          configuredProps: payload,
          dynamicPropsId: dynamicPropsId || undefined,
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        setCallError(body.error || "Run-twice failed");
        return;
      }
      setResult(body.first as RunResult);
      setTwice(body);
    } catch (e) {
      setCallError(e instanceof Error ? e.message : "Run-twice failed");
    } finally {
      setRunning(false);
    }
  };

  const run = async () => {
    setTwice(null);
    setRunning(true);
    setCallError(null);
    try {
      const res = await fetch("/api/actions/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key: componentKey,
          version: version || undefined,
          configuredProps: payload,
          dynamicPropsId: dynamicPropsId || undefined,
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        setCallError(body.error || "Run failed");
        return;
      }
      setResult(body as RunResult);
    } catch (e) {
      setCallError(e instanceof Error ? e.message : "Run failed");
    } finally {
      setRunning(false);
    }
  };

  const summary = result?.exports ? summaryOf(result.exports) : null;
  const osEntries = (result?.os ?? []) as Array<{
    k?: string;
    msg?: string;
    ts?: number;
    err?: { name?: string; message?: string; stack?: string };
  }>;

  return (
    <div style={{ marginTop: 16 }}>
      <div className="row">
        <button className="primary" onClick={run} disabled={running}>
          {running ? "Running…" : "▶ Run action"}
        </button>
        <button onClick={runTwice} disabled={running} title="Fire twice back-to-back and diff">
          ▶▶ Run twice
        </button>
        {result && !twice && (
          <span className="muted small">
            {result.ok ? "✓ ok" : "✗ failed"} · {result.durationMs} ms
          </span>
        )}
      </div>

      {callError && <div className="error">{callError}</div>}

      {twice && (
        <div className="panel" style={{ marginTop: 12 }}>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <strong>Run twice — idempotency check</strong>
            <span className="muted small">
              {twice.first.durationMs} ms + {twice.second.durationMs} ms
            </span>
          </div>
          <div
            className={`verdict verdict-${twice.verdict}`}
            style={{ margin: "8px 0" }}
          >
            {twice.verdictLabel}
          </div>
          <div className="muted small" style={{ marginBottom: 4 }}>
            diff of the two return values:
          </div>
          <DiffView
            a={twice.first.ret}
            b={twice.second.ret}
            labelA="run 1"
            labelB="run 2"
          />
        </div>
      )}

      {result && (
        <div style={{ marginTop: 12 }}>
          {/* Error (with status + body) — never swallowed into "something went wrong". */}
          {!result.ok && result.error && (
            <div className="error">
              <div>
                <strong>Error</strong>
                {result.error.statusCode !== null
                  ? ` · HTTP ${result.error.statusCode}`
                  : ""}
              </div>
              <div style={{ marginTop: 4 }}>{result.error.message}</div>
              {result.error.body != null && (
                <div style={{ marginTop: 8 }}>
                  <div className="muted small">body:</div>
                  <JsonTree data={result.error.body} initialExpanded />
                </div>
              )}
            </div>
          )}

          {summary && (
            <div className="panel" style={{ marginBottom: 12 }}>
              <div className="muted small">$summary</div>
              <div>{summary}</div>
            </div>
          )}

          {result.ok && (
            <>
              <div className="muted small" style={{ marginBottom: 4 }}>
                return value (ret)
              </div>
              <div className="panel" style={{ marginBottom: 12 }}>
                <JsonTree data={result.ret} />
              </div>

              {result.exports && Object.keys(result.exports).length > 0 && (
                <>
                  <div className="muted small" style={{ marginBottom: 4 }}>
                    exports
                  </div>
                  <div className="panel" style={{ marginBottom: 12 }}>
                    <JsonTree data={result.exports} initialExpanded={false} />
                  </div>
                </>
              )}
            </>
          )}

          {/* Logs / observations (os) */}
          {osEntries.length > 0 && (
            <>
              <div className="muted small" style={{ marginBottom: 4 }}>
                logs / observations (os)
              </div>
              <div className="panel">
                {osEntries.map((o, i) => (
                  <div key={i} className="os-entry">
                    <span className="mono small muted">{o.k}</span>{" "}
                    {o.err ? (
                      <span style={{ color: "var(--danger)" }}>
                        {o.err.name}: {o.err.message}
                      </span>
                    ) : (
                      <span className="small">{o.msg}</span>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}

          {result.stashId && (
            <div className="muted small mono" style={{ marginTop: 8 }}>
              stash_id: {result.stashId}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
