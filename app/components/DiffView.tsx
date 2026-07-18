"use client";

import { diffJson, type DiffEntry } from "@/lib/diff";

/**
 * Renders a structural diff of two JSON values: added / removed / changed by
 * path. lib/diff.ts is pure TS (no node deps), so it's safe on the client.
 */
export default function DiffView({
  a,
  b,
  labelA = "A",
  labelB = "B",
}: {
  a: unknown;
  b: unknown;
  labelA?: string;
  labelB?: string;
}) {
  const diff = diffJson(a, b);

  if (diff.length === 0) {
    return <div className="muted small">No differences — identical.</div>;
  }

  return (
    <div className="mono small">
      <div className="muted" style={{ marginBottom: 6 }}>
        {diff.length} difference(s) · A = {labelA}, B = {labelB}
      </div>
      {diff.map((d, i) => (
        <DiffRow key={i} d={d} />
      ))}
    </div>
  );
}

function fmt(v: unknown): string {
  if (v === undefined) return "∅";
  return JSON.stringify(v);
}

function DiffRow({ d }: { d: DiffEntry }) {
  const color =
    d.kind === "added"
      ? "var(--ok)"
      : d.kind === "removed"
        ? "var(--danger)"
        : "var(--warn)";
  const sign = d.kind === "added" ? "+" : d.kind === "removed" ? "−" : "~";
  return (
    <div className="diff-row">
      <span style={{ color, width: 14, display: "inline-block" }}>{sign}</span>
      <span className="json-key">{d.path}</span>
      <div style={{ paddingLeft: 16 }}>
        {d.kind === "changed" && (
          <>
            <div style={{ color: "var(--danger)" }}>A: {fmt(d.a)}</div>
            <div style={{ color: "var(--ok)" }}>B: {fmt(d.b)}</div>
          </>
        )}
        {d.kind === "added" && (
          <div style={{ color: "var(--ok)" }}>B: {fmt(d.b)}</div>
        )}
        {d.kind === "removed" && (
          <div style={{ color: "var(--danger)" }}>A: {fmt(d.a)}</div>
        )}
      </div>
    </div>
  );
}
