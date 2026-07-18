"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import JsonTree from "@/app/components/JsonTree";
import DiffView from "@/app/components/DiffView";

interface RunSummary {
  id: string;
  componentKey: string;
  componentVersion: string | null;
  status: "ok" | "failed";
  durationMs: number;
  label: string | null;
  createdAt: string;
}

interface SavedRun {
  id: string;
  componentKey: string;
  componentVersion: string | null;
  configuredProps: Record<string, unknown>;
  status: "ok" | "failed";
  durationMs: number;
  result: { ret?: unknown; ok: boolean; error?: unknown };
  label: string | null;
  createdAt: string;
}

export default function HistoryPage() {
  const [runs, setRuns] = useState<RunSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [expanded, setExpanded] = useState<Record<string, SavedRun>>({});
  const [diffPair, setDiffPair] = useState<[SavedRun, SavedRun] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/runs");
      const body = await res.json();
      if (!res.ok) {
        setError(body.error || "Failed to load runs");
        return;
      }
      setRuns(body.runs ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const fetchRun = async (id: string): Promise<SavedRun | null> => {
    const res = await fetch(`/api/runs/${id}`);
    const body = await res.json();
    if (!res.ok) {
      setError(body.error || "Failed to load run");
      return null;
    }
    return body.run as SavedRun;
  };

  const toggleExpand = async (id: string) => {
    if (expanded[id]) {
      setExpanded((e) => {
        const n = { ...e };
        delete n[id];
        return n;
      });
      return;
    }
    const run = await fetchRun(id);
    if (run) setExpanded((e) => ({ ...e, [id]: run }));
  };

  const toggleSelect = (id: string) => {
    setDiffPair(null);
    setSelected((s) =>
      s.includes(id) ? s.filter((x) => x !== id) : [...s, id].slice(-2),
    );
  };

  const rerun = async (id: string) => {
    setBusy(id);
    setError(null);
    try {
      const res = await fetch(`/api/runs/${id}/rerun`, { method: "POST" });
      const body = await res.json();
      if (!res.ok) {
        setError(body.error || "Re-run failed");
        return;
      }
      await load();
    } finally {
      setBusy(null);
    }
  };

  const diffSelected = async () => {
    if (selected.length !== 2) return;
    const [a, b] = await Promise.all([
      fetchRun(selected[0]),
      fetchRun(selected[1]),
    ]);
    if (!a || !b) return;
    if (a.componentKey !== b.componentKey) {
      setError("Pick two runs of the same component to diff.");
      return;
    }
    setError(null);
    setDiffPair([a, b]);
  };

  const canDiff = selected.length === 2;

  return (
    <main style={{ maxWidth: 1000 }}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h1 style={{ marginBottom: 0 }}>Run history</h1>
        <Link href="/">← accounts</Link>
      </div>
      <div className="muted small" style={{ marginTop: 4 }}>
        Every run is saved. Select two runs of the same component to diff them.
      </div>

      {error && <div className="error">{error}</div>}

      <div className="row" style={{ margin: "16px 0" }}>
        <button className="primary" onClick={diffSelected} disabled={!canDiff}>
          Diff selected ({selected.length}/2)
        </button>
        {selected.length > 0 && (
          <button onClick={() => { setSelected([]); setDiffPair(null); }}>
            Clear selection
          </button>
        )}
      </div>

      {diffPair && (
        <div className="panel" style={{ marginBottom: 16 }}>
          <strong>
            Diff · {diffPair[0].componentKey}
          </strong>
          <div className="muted small mono" style={{ margin: "4px 0 10px" }}>
            A = {diffPair[0].id.slice(0, 8)} ({new Date(diffPair[0].createdAt).toLocaleString()})
            {" · "}
            B = {diffPair[1].id.slice(0, 8)} ({new Date(diffPair[1].createdAt).toLocaleString()})
          </div>
          <DiffView
            a={diffPair[0].result.ret}
            b={diffPair[1].result.ret}
            labelA={diffPair[0].id.slice(0, 8)}
            labelB={diffPair[1].id.slice(0, 8)}
          />
        </div>
      )}

      <div className="panel">
        {loading ? (
          <div className="muted">Loading…</div>
        ) : runs.length === 0 ? (
          <div className="muted">
            No runs yet. Configure and run an action to see it here.
          </div>
        ) : (
          runs.map((r) => (
            <div key={r.id}>
              <div className="run-row">
                <input
                  type="checkbox"
                  style={{ width: "auto" }}
                  checked={selected.includes(r.id)}
                  onChange={() => toggleSelect(r.id)}
                />
                <div className="grow">
                  <div className="mono small">
                    <strong>{r.componentKey}</strong> v{r.componentVersion}{" "}
                    <span className={`pill ${r.status === "ok" ? "healthy" : "dead"}`}>
                      {r.status}
                    </span>
                    {r.label && <span className="pill" style={{ marginLeft: 4 }}>{r.label}</span>}
                  </div>
                  <div className="muted small">
                    {new Date(r.createdAt).toLocaleString()} · {r.durationMs} ms
                  </div>
                </div>
                <button onClick={() => toggleExpand(r.id)}>
                  {expanded[r.id] ? "Hide" : "View"}
                </button>
                <button onClick={() => rerun(r.id)} disabled={busy === r.id}>
                  {busy === r.id ? "Re-running…" : "Re-run"}
                </button>
              </div>
              {expanded[r.id] && (
                <div className="panel" style={{ margin: "0 0 10px 28px" }}>
                  <div className="muted small">configured_props</div>
                  <JsonTree data={expanded[r.id].configuredProps} initialExpanded={false} />
                  <div className="muted small" style={{ marginTop: 8 }}>
                    result.ret
                  </div>
                  <JsonTree data={expanded[r.id].result.ret} initialExpanded={false} />
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </main>
  );
}
