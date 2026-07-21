"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ComponentDetail, RawProp } from "@/lib/types";

interface AccountLite {
  id: string;
  appSlug: string;
  appName: string | null;
  status: string;
}

/** Value we keep per prop is already in wire shape, so the payload = values. */
type Values = Record<string, unknown>;

/** Build the exact configured_props object we'll send (and show in the panel). */
function buildPayload(props: RawProp[], values: Values): Values {
  const names = new Set(props.map((p) => p.name));
  const out: Values = {};
  for (const [k, v] of Object.entries(values)) {
    if (!names.has(k)) continue; // prop no longer exists after a reload
    if (v === undefined) continue;
    out[k] = v;
  }
  return out;
}

function normalizeStaticOptions(
  options: unknown,
): Array<{ label: string; value: unknown }> {
  if (!Array.isArray(options)) return [];
  return options.map((o) => {
    if (o && typeof o === "object") {
      const r = o as Record<string, unknown>;
      return { label: String(r.label ?? r.value), value: r.value };
    }
    return { label: String(o), value: o };
  });
}

export default function PropForm({
  component,
  appSlug,
  accountId,
  version,
  onPayloadChange,
  runSlot,
}: {
  component: ComponentDetail;
  appSlug: string;
  accountId: string;
  version: string;
  /** Lets the parent (run panel) observe the live payload. */
  onPayloadChange?: (payload: Values) => void;
  /** The parent injects the Run button + result panel here. */
  runSlot?: (payload: Values, dynamicPropsId: string | null) => React.ReactNode;
}) {
  const [props, setProps] = useState<RawProp[]>(component.configurableProps);
  const [values, setValues] = useState<Values>({});
  const [objectText, setObjectText] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [dynamicPropsId, setDynamicPropsId] = useState<string | null>(null);
  const [reloading, setReloading] = useState(false);
  const [accounts, setAccounts] = useState<AccountLite[]>([]);

  // Reset everything if we navigate to a different component.
  useEffect(() => {
    setProps(component.configurableProps);
    setValues({});
    setObjectText({});
    setErrors({});
    setDynamicPropsId(null);
  }, [component]);

  // Load accounts for app-prop binding.
  useEffect(() => {
    (async () => {
      const res = await fetch("/api/accounts");
      const body = await res.json();
      if (res.ok) setAccounts(body.accounts ?? []);
    })();
  }, []);

  // Seed defaults + auto-bind app props once accounts are known.
  useEffect(() => {
    setValues((prev) => {
      const next = { ...prev };
      for (const p of props) {
        if (p.type === "app") {
          if (next[p.name] === undefined) {
            const slug = (p.app as string) || appSlug;
            const match =
              accounts.find((a) => a.id === accountId && a.appSlug === slug) ??
              accounts.find((a) => a.appSlug === slug);
            if (match) next[p.name] = { authProvisionId: match.id };
          }
        } else if (next[p.name] === undefined && p.default !== undefined) {
          next[p.name] = p.default;
        }
      }
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accounts, props]);

  const payload = useMemo(() => buildPayload(props, values), [props, values]);

  useEffect(() => {
    onPayloadChange?.(payload);
  }, [payload, onPayloadChange]);

  const setValue = useCallback((name: string, value: unknown) => {
    setValues((prev) => ({ ...prev, [name]: value }));
  }, []);

  const clearError = useCallback((name: string) => {
    setErrors((prev) => {
      if (!(name in prev)) return prev;
      const next = { ...prev };
      delete next[name];
      return next;
    });
  }, []);

  // reloadProps: swap in the new prop list, PRESERVING values by name, and
  // thread the returned dynamic_props_id into subsequent calls.
  const triggerReload = useCallback(
    async (nextValues: Values, triggeredBy: string) => {
      setReloading(true);
      clearError(triggeredBy);
      try {
        const res = await fetch("/api/actions/reload", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            key: component.key,
            version: version || undefined,
            configuredProps: buildPayload(props, nextValues),
            dynamicPropsId: dynamicPropsId || undefined,
          }),
        });
        const body = await res.json();
        if (!res.ok) {
          setErrors((e) => ({
            ...e,
            [triggeredBy]: body.error || "reload failed",
          }));
          return;
        }
        if (body.errors?.length) {
          setErrors((e) => ({ ...e, [triggeredBy]: body.errors.join("; ") }));
        }
        const newProps: RawProp[] = body.configurableProps ?? [];
        const keep = new Set(newProps.map((p) => p.name));
        setValues((prev) =>
          Object.fromEntries(Object.entries(prev).filter(([k]) => keep.has(k))),
        );
        setProps(newProps);
        setDynamicPropsId(body.dynamicPropsId ?? null);
      } catch (e) {
        setErrors((er) => ({
          ...er,
          [triggeredBy]: e instanceof Error ? e.message : "reload failed",
        }));
      } finally {
        setReloading(false);
      }
    },
    [component.key, version, props, dynamicPropsId, clearError],
  );

  const handleChange = useCallback(
    (prop: RawProp, value: unknown) => {
      clearError(prop.name);
      const next = { ...values, [prop.name]: value };
      setValues(next);
      if (prop.reloadProps) triggerReload(next, prop.name);
    },
    [values, clearError, triggerReload],
  );

  return (
    <div>
      {reloading && (
        <div className="muted small" style={{ marginBottom: 8 }}>
          Reloading props…
        </div>
      )}
      {props.length === 0 ? (
        <div className="muted">This action takes no configurable props.</div>
      ) : (
        props
          .filter((p) => !p.hidden)
          .map((p) => (
            <PropField
              key={p.name}
              prop={p}
              value={values[p.name]}
              objectText={objectText[p.name]}
              error={errors[p.name]}
              accounts={accounts}
              appSlug={appSlug}
              componentKey={component.key}
              version={version}
              dynamicPropsId={dynamicPropsId}
              depsSignature={JSON.stringify(
                buildPayloadExcluding(props, values, p.name),
              )}
              currentPayload={() => buildPayload(props, values)}
              onChange={(v) => handleChange(p, v)}
              onObjectText={(t) =>
                setObjectText((prev) => ({ ...prev, [p.name]: t }))
              }
              onError={(msg) => setErrors((e) => ({ ...e, [p.name]: msg }))}
              onClearError={() => clearError(p.name)}
            />
          ))
      )}

      {/* Hidden props still travel in the payload — note them so it's not a surprise. */}
      {props.some((p) => p.hidden) && (
        <div className="muted small" style={{ marginTop: 8 }}>
          {props.filter((p) => p.hidden).length} hidden prop(s) not shown but
          included in the payload if set.
        </div>
      )}

      {runSlot?.(payload, dynamicPropsId)}
    </div>
  );
}

function buildPayloadExcluding(
  props: RawProp[],
  values: Values,
  exclude: string,
): Values {
  const p = buildPayload(props, values);
  delete p[exclude];
  return p;
}

/* ------------------------------------------------------------------ */
/* Per-prop field dispatch                                             */
/* ------------------------------------------------------------------ */

function PropField({
  prop,
  value,
  objectText,
  error,
  accounts,
  appSlug,
  componentKey,
  version,
  dynamicPropsId,
  depsSignature,
  currentPayload,
  onChange,
  onObjectText,
  onError,
  onClearError,
}: {
  prop: RawProp;
  value: unknown;
  objectText: string | undefined;
  error: string | undefined;
  accounts: AccountLite[];
  appSlug: string;
  componentKey: string;
  version: string;
  dynamicPropsId: string | null;
  depsSignature: string;
  currentPayload: () => Values;
  onChange: (v: unknown) => void;
  onObjectText: (t: string) => void;
  onError: (msg: string) => void;
  onClearError: () => void;
}) {
  const label = prop.label || prop.name;
  const disabled = !!prop.disabled;

  return (
    <div className="prop-row">
      <div className="grow">
        <div>
          <strong>{label}</strong>{" "}
          {!prop.optional && <span style={{ color: "var(--danger)" }}>*</span>}{" "}
          <span className="muted small mono">
            {prop.name} · {prop.type}
          </span>
          {prop.reloadProps && (
            <span className="pill" style={{ marginLeft: 6 }}>
              reloadProps
            </span>
          )}
        </div>
        {prop.description && (
          <div className="muted small" style={{ margin: "2px 0 6px" }}>
            {prop.description}
          </div>
        )}

        <Control
          prop={prop}
          value={value}
          objectText={objectText}
          disabled={disabled}
          accounts={accounts}
          appSlug={appSlug}
          componentKey={componentKey}
          version={version}
          dynamicPropsId={dynamicPropsId}
          depsSignature={depsSignature}
          currentPayload={currentPayload}
          onChange={onChange}
          onObjectText={onObjectText}
          onError={onError}
          onClearError={onClearError}
        />

        {error && <div className="field-error">{error}</div>}
      </div>
    </div>
  );
}

function Control(props: {
  prop: RawProp;
  value: unknown;
  objectText: string | undefined;
  disabled: boolean;
  accounts: AccountLite[];
  appSlug: string;
  componentKey: string;
  version: string;
  dynamicPropsId: string | null;
  depsSignature: string;
  currentPayload: () => Values;
  onChange: (v: unknown) => void;
  onObjectText: (t: string) => void;
  onError: (msg: string) => void;
  onClearError: () => void;
}) {
  const { prop, value, disabled } = props;

  // app prop → account picker (value shape { authProvisionId }).
  if (prop.type === "app") {
    const slug = (prop.app as string) || props.appSlug;
    const forApp = props.accounts.filter((a) => a.appSlug === slug);
    const current =
      value && typeof value === "object"
        ? ((value as { authProvisionId?: string }).authProvisionId ?? "")
        : "";
    return (
      <select
        disabled={disabled}
        value={current}
        onChange={(e) =>
          props.onChange(
            e.target.value ? { authProvisionId: e.target.value } : undefined,
          )
        }
      >
        <option value="">
          {forApp.length
            ? `Select ${slug} account…`
            : `No ${slug} account connected`}
        </option>
        {forApp.map((a) => (
          <option key={a.id} value={a.id}>
            {a.id} · {a.status}
          </option>
        ))}
      </select>
    );
  }

  // remoteOptions → searchable dropdown (single or multi for string[]).
  if (prop.remoteOptions) {
    return <RemoteSelect {...props} />;
  }

  // Static options → plain select (single) / checkboxes (array).
  const staticOptions = normalizeStaticOptions(prop.options);
  if (staticOptions.length > 0 && prop.type !== "boolean") {
    if (prop.type === "string[]" || prop.type === "integer[]") {
      const arr = Array.isArray(value) ? (value as unknown[]) : [];
      return (
        <div>
          {staticOptions.map((o, i) => {
            const checked = arr.some((x) => sameValue(x, o.value, prop));
            return (
              <label key={i} className="row small" style={{ margin: "2px 0" }}>
                <input
                  type="checkbox"
                  disabled={disabled}
                  checked={checked}
                  style={{ width: "auto" }}
                  onChange={(e) => {
                    const item = prop.withLabel
                      ? { label: o.label, value: o.value }
                      : o.value;
                    const nextArr = e.target.checked
                      ? [...arr, item]
                      : arr.filter((x) => !sameValue(x, o.value, prop));
                    props.onChange(nextArr);
                  }}
                />
                <span>{o.label}</span>
              </label>
            );
          })}
        </div>
      );
    }
    const current = selectValueString(value, prop);
    return (
      <select
        disabled={disabled}
        value={current}
        onChange={(e) => {
          const chosen = staticOptions.find(
            (o) => String(o.value) === e.target.value,
          );
          if (!chosen) return props.onChange(undefined);
          props.onChange(
            prop.withLabel
              ? { label: chosen.label, value: chosen.value }
              : chosen.value,
          );
        }}
      >
        <option value="">Select…</option>
        {staticOptions.map((o, i) => (
          <option key={i} value={String(o.value)}>
            {o.label}
          </option>
        ))}
      </select>
    );
  }

  // Primitive controls by type.
  switch (prop.type) {
    case "boolean":
      return (
        <label className="row" style={{ gap: 6 }}>
          <input
            type="checkbox"
            disabled={disabled}
            style={{ width: "auto" }}
            checked={value === true}
            onChange={(e) => props.onChange(e.target.checked)}
          />
          <span className="small muted">
            {value === true ? "true" : "false"}
          </span>
        </label>
      );
    case "integer":
      return (
        <input
          type="number"
          disabled={disabled}
          value={value === undefined || value === null ? "" : String(value)}
          onChange={(e) =>
            props.onChange(
              e.target.value === "" ? undefined : Number(e.target.value),
            )
          }
        />
      );
    case "string[]":
    case "integer[]":
      return <ArrayTextField {...props} />;
    case "object":
      return <ObjectField {...props} />;
    default:
      // string and anything unknown → text input.
      return (
        <input
          type="text"
          disabled={disabled}
          value={value === undefined || value === null ? "" : String(value)}
          onChange={(e) =>
            props.onChange(e.target.value === "" ? undefined : e.target.value)
          }
        />
      );
  }
}

function sameValue(x: unknown, v: unknown, prop: RawProp): boolean {
  if (prop.withLabel && x && typeof x === "object") {
    return (x as { value?: unknown }).value === v;
  }
  return x === v;
}

function selectValueString(value: unknown, prop: RawProp): string {
  if (value === undefined || value === null) return "";
  if (prop.withLabel && typeof value === "object") {
    return String((value as { value?: unknown }).value ?? "");
  }
  return String(value);
}

/* One-value-per-line editor for string[]/integer[] without options. */
function ArrayTextField({
  prop,
  value,
  disabled,
  onChange,
}: {
  prop: RawProp;
  value: unknown;
  disabled: boolean;
  onChange: (v: unknown) => void;
}) {
  const arr = Array.isArray(value) ? (value as unknown[]) : [];
  const text = arr.map((x) => String(x)).join("\n");
  const isInt = prop.type === "integer[]";
  return (
    <textarea
      rows={Math.max(2, arr.length + 1)}
      disabled={disabled}
      placeholder="one value per line"
      value={text}
      onChange={(e) => {
        const lines = e.target.value
          .split("\n")
          .map((l) => l.trim())
          .filter((l) => l !== "");
        onChange(
          lines.length ? (isInt ? lines.map(Number) : lines) : undefined,
        );
      }}
    />
  );
}

/* JSON editor for object props: parse to a real object, error if invalid. */
function ObjectField({
  value,
  objectText,
  disabled,
  onChange,
  onObjectText,
  onError,
  onClearError,
}: {
  value: unknown;
  objectText: string | undefined;
  disabled: boolean;
  onChange: (v: unknown) => void;
  onObjectText: (t: string) => void;
  onError: (msg: string) => void;
  onClearError: () => void;
}) {
  const text =
    objectText ?? (value !== undefined ? JSON.stringify(value, null, 2) : "");
  return (
    <textarea
      rows={5}
      className="mono small"
      disabled={disabled}
      placeholder='{ "key": "value" }'
      value={text}
      onChange={(e) => {
        const t = e.target.value;
        onObjectText(t);
        if (t.trim() === "") {
          onClearError();
          onChange(undefined);
          return;
        }
        try {
          onChange(JSON.parse(t));
          onClearError();
        } catch {
          onError("Invalid JSON");
        }
      }}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Remote options dropdown (remoteOptions / useQuery)                  */
/* ------------------------------------------------------------------ */

function RemoteSelect({
  prop,
  value,
  disabled,
  componentKey,
  version,
  dynamicPropsId,
  depsSignature,
  currentPayload,
  onChange,
  onError,
  onClearError,
}: {
  prop: RawProp;
  value: unknown;
  disabled: boolean;
  componentKey: string;
  version: string;
  dynamicPropsId: string | null;
  depsSignature: string;
  currentPayload: () => Values;
  onChange: (v: unknown) => void;
  onError: (msg: string) => void;
  onClearError: () => void;
}) {
  const isArray = prop.type === "string[]" || prop.type === "integer[]";
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState<
    Array<{ label: string; value: unknown }>
  >([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [search, setSearch] = useState("");
  const [loadedForDeps, setLoadedForDeps] = useState<string | null>(null);
  // Pagination: Pipedream returns a `context` cursor we feed back as
  // `prevContext` (with an incremented `page`) to fetch the next batch.
  const [page, setPage] = useState(0);
  const [prevContext, setPrevContext] = useState<Record<
    string,
    unknown
  > | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetchOptions = useCallback(
    async (query: string, opts?: { append?: boolean }) => {
      const append = opts?.append ?? false;
      if (append) setLoadingMore(true);
      else setLoading(true);
      onClearError();
      try {
        // Fresh load starts at page 0 with no cursor; "load more" advances both.
        const nextPage = append ? page + 1 : 0;
        const res = await fetch("/api/actions/configure", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            key: componentKey,
            version: version || undefined,
            propName: prop.name,
            configuredProps: currentPayload(),
            query: prop.useQuery ? query || undefined : undefined,
            page: nextPage,
            prevContext: append ? (prevContext ?? undefined) : undefined,
            dynamicPropsId: dynamicPropsId || undefined,
          }),
        });
        const body = await res.json();
        if (!res.ok) {
          onError(body.error || "Failed to load options");
          if (!append) setOptions([]);
          return;
        }
        if (body.errors?.length) onError(body.errors.join("; "));
        const opts2: Array<{ label: string; value: unknown }> = body.options
          ?.length
          ? body.options
          : (body.stringOptions ?? []).map((s: string) => ({
              label: s,
              value: s,
            }));
        setOptions((prev) => (append ? [...prev, ...opts2] : opts2));
        setPage(nextPage);
        setPrevContext(
          (body.context as Record<string, unknown> | null) ?? null,
        );
        // There's another page only if this one had results AND Pipedream
        // handed back a continuation cursor. No context ⇒ end of list.
        setHasMore(opts2.length > 0 && body.context != null);
        setLoadedForDeps(depsSignature);
      } catch (e) {
        onError(e instanceof Error ? e.message : "Failed to load options");
      } finally {
        if (append) setLoadingMore(false);
        else setLoading(false);
      }
    },
    [
      componentKey,
      version,
      prop.name,
      prop.useQuery,
      dynamicPropsId,
      depsSignature,
      currentPayload,
      onError,
      onClearError,
      page,
      prevContext,
    ],
  );

  // Fetch when the dropdown opens (or when deps changed since last load).
  useEffect(() => {
    if (!open) return;
    if (loadedForDeps !== depsSignature) fetchOptions(search);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, depsSignature]);

  // useQuery: debounce the search box and refetch server-side.
  const onSearchChange = (q: string) => {
    setSearch(q);
    if (!prop.useQuery) return; // non-useQuery filters client-side below
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => fetchOptions(q), 350);
  };

  const visible = useMemo(() => {
    if (prop.useQuery) return options; // server already filtered
    const q = search.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, search, prop.useQuery]);

  const selectedLabels = useMemo(() => {
    const toLabel = (v: unknown): string => {
      if (v && typeof v === "object" && "value" in (v as object)) {
        const o = v as { label?: string; value?: unknown };
        return o.label ?? String(o.value);
      }
      const found = options.find((o) => o.value === v);
      return found?.label ?? String(v);
    };
    if (isArray) {
      const arr = Array.isArray(value) ? (value as unknown[]) : [];
      return arr.map(toLabel);
    }
    return value === undefined ? [] : [toLabel(value)];
  }, [value, options, isArray]);

  const selectOption = (o: { label: string; value: unknown }) => {
    const item = prop.withLabel ? { label: o.label, value: o.value } : o.value;
    if (isArray) {
      const arr = Array.isArray(value) ? (value as unknown[]) : [];
      const exists = arr.some((x) => selValue(x) === o.value);
      onChange(
        exists ? arr.filter((x) => selValue(x) !== o.value) : [...arr, item],
      );
    } else {
      onChange(item);
      setOpen(false);
    }
  };

  return (
    <div>
      <div className="row">
        <button
          type="button"
          disabled={disabled}
          onClick={() => setOpen((o) => !o)}
          style={{ minWidth: 220, textAlign: "left" }}
        >
          {selectedLabels.length
            ? selectedLabels.join(", ")
            : `Select ${prop.name}…`}
          <span className="muted"> ▾</span>
        </button>
        {value !== undefined && (
          <button type="button" onClick={() => onChange(undefined)}>
            clear
          </button>
        )}
        <span className="pill">
          remoteOptions{prop.useQuery ? " · useQuery" : ""}
        </span>
      </div>

      {open && (
        <div className="dropdown">
          <input
            autoFocus
            placeholder={prop.useQuery ? "Search (server-side)…" : "Filter…"}
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            style={{ marginBottom: 6 }}
          />
          {loading ? (
            <div className="muted small" style={{ padding: 6 }}>
              Loading options… (these calls hit the third-party API and can be
              slow)
            </div>
          ) : visible.length === 0 ? (
            <div className="muted small" style={{ padding: 6 }}>
              No options.
            </div>
          ) : (
            <>
              <div
                className="dropdown-list"
                onScroll={(e) => {
                  // Infinite scroll: load the next page when near the bottom.
                  if (!hasMore || loadingMore || loading) return;
                  const el = e.currentTarget;
                  if (el.scrollHeight - el.scrollTop - el.clientHeight < 40) {
                    fetchOptions(search, { append: true });
                  }
                }}
              >
                {visible.map((o, i) => {
                  const selected = selectedLabels.includes(o.label);
                  return (
                    <div
                      key={i}
                      className={`dropdown-item${selected ? " selected" : ""}`}
                      onClick={() => selectOption(o)}
                    >
                      {isArray && (
                        <input
                          type="checkbox"
                          readOnly
                          checked={selected}
                          style={{ width: "auto", marginRight: 6 }}
                        />
                      )}
                      {o.label}
                    </div>
                  );
                })}
              </div>
              <div
                className="row small"
                style={{
                  justifyContent: "space-between",
                  padding: "4px 6px 0",
                }}
              >
                <span className="muted">
                  {options.length} loaded
                  {prop.useQuery || visible.length === options.length
                    ? ""
                    : ` · ${visible.length} shown`}
                </span>
                {hasMore ? (
                  <button
                    type="button"
                    disabled={loadingMore}
                    onClick={() => fetchOptions(search, { append: true })}
                  >
                    {loadingMore ? "Loading…" : "Load more"}
                  </button>
                ) : (
                  <span className="muted">end of list</span>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function selValue(x: unknown): unknown {
  if (x && typeof x === "object" && "value" in (x as object)) {
    return (x as { value?: unknown }).value;
  }
  return x;
}
