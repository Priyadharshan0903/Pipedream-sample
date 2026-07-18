"use client";

import { useState } from "react";

/**
 * A small collapsible JSON tree. Renders objects/arrays as expandable nodes and
 * primitives inline — so results are explorable rather than a flat <pre> blob.
 */
export default function JsonTree({
  data,
  initialExpanded = true,
}: {
  data: unknown;
  initialExpanded?: boolean;
}) {
  return (
    <div className="mono small json-tree">
      <Node k={null} value={data} depth={0} initialExpanded={initialExpanded} />
    </div>
  );
}

function Node({
  k,
  value,
  depth,
  initialExpanded,
}: {
  k: string | number | null;
  value: unknown;
  depth: number;
  initialExpanded: boolean;
}) {
  const [open, setOpen] = useState(depth < 2 ? initialExpanded : false);
  const keyLabel =
    k === null ? null : <span className="json-key">{String(k)}: </span>;

  if (value === null) return <Leaf keyLabel={keyLabel} text="null" cls="json-null" />;
  if (value === undefined)
    return <Leaf keyLabel={keyLabel} text="undefined" cls="json-null" />;

  const t = typeof value;
  if (t === "string")
    return <Leaf keyLabel={keyLabel} text={`"${value as string}"`} cls="json-string" />;
  if (t === "number" || t === "boolean")
    return <Leaf keyLabel={keyLabel} text={String(value)} cls="json-num" />;

  const isArray = Array.isArray(value);
  const entries = isArray
    ? (value as unknown[]).map((v, i) => [i, v] as const)
    : Object.entries(value as Record<string, unknown>);

  const open2 = isArray ? "[" : "{";
  const close = isArray ? "]" : "}";

  if (entries.length === 0) {
    return <Leaf keyLabel={keyLabel} text={`${open2}${close}`} cls="json-num" />;
  }

  return (
    <div>
      <div className="json-line" onClick={() => setOpen((o) => !o)}>
        <span className="json-toggle">{open ? "▾" : "▸"}</span>
        {keyLabel}
        <span className="muted">
          {open2}
          {open ? "" : `…${entries.length}`}
          {open ? "" : close}
        </span>
      </div>
      {open && (
        <div style={{ paddingLeft: 14, borderLeft: "1px solid var(--border)" }}>
          {entries.map(([ck, cv]) => (
            <Node
              key={String(ck)}
              k={ck}
              value={cv}
              depth={depth + 1}
              initialExpanded={initialExpanded}
            />
          ))}
        </div>
      )}
      {open && <div className="muted">{close}</div>}
    </div>
  );
}

function Leaf({
  keyLabel,
  text,
  cls,
}: {
  keyLabel: React.ReactNode;
  text: string;
  cls: string;
}) {
  return (
    <div className="json-line-leaf">
      {keyLabel}
      <span className={cls}>{text}</span>
    </div>
  );
}
