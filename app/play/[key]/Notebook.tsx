"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { renderMarkdown } from "@/lib/markdown";

/**
 * Per-component markdown scratchpad. Autosaves (debounced) and shows an
 * edit/preview toggle. Notes are keyed by component key + external_user_id.
 */
export default function Notebook({ componentKey }: { componentKey: string }) {
  const [content, setContent] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState<"edit" | "preview">("edit");
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    (async () => {
      const res = await fetch(
        `/api/notebook?key=${encodeURIComponent(componentKey)}`,
      );
      const body = await res.json();
      if (res.ok) {
        setContent(body.content ?? "");
        setUpdatedAt(body.updatedAt ?? null);
      }
      setLoaded(true);
    })();
  }, [componentKey]);

  const save = useCallback(
    async (text: string) => {
      setStatus("saving");
      const res = await fetch("/api/notebook", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: componentKey, content: text }),
      });
      const body = await res.json();
      if (res.ok) {
        setUpdatedAt(body.updatedAt ?? null);
        setStatus("saved");
        setTimeout(() => setStatus("idle"), 1500);
      } else {
        setStatus("idle");
      }
    },
    [componentKey],
  );

  const onChange = (text: string) => {
    setContent(text);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => save(text), 700);
  };

  if (!loaded) {
    return (
      <div className="panel">
        <div className="muted">Loading notes…</div>
      </div>
    );
  }

  return (
    <div>
      <div className="row" style={{ justifyContent: "space-between", marginBottom: 8 }}>
        <div className="row">
          <button
            className={tab === "edit" ? "primary" : ""}
            onClick={() => setTab("edit")}
          >
            Edit
          </button>
          <button
            className={tab === "preview" ? "primary" : ""}
            onClick={() => setTab("preview")}
          >
            Preview
          </button>
        </div>
        <span className="muted small">
          {status === "saving"
            ? "saving…"
            : status === "saved"
              ? "saved ✓"
              : updatedAt
                ? `saved ${new Date(updatedAt).toLocaleString()}`
                : "not saved yet"}
        </span>
      </div>

      {tab === "edit" ? (
        <textarea
          className="mono small"
          rows={12}
          placeholder="What did you learn about this action? What surprised you? What was confusing?

Markdown supported: # headings, **bold**, *italic*, `code`, - lists, [links](https://…), ```fenced```"
          value={content}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <div
          className="panel md-preview"
          dangerouslySetInnerHTML={{ __html: renderMarkdown(content) }}
        />
      )}
    </div>
  );
}
