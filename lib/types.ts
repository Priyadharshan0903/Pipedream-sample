/**
 * Shared shapes passed between server and client.
 *
 * `RawProp` is a loose view of a Pipedream `ConfigurableProp`. The SDK models
 * it as a big discriminated union (string, integer, boolean, string[], object,
 * app, and many app-specific types like $.airtable.baseId). For the generic
 * form we read a common subset of flags off each prop and switch on `type`, so
 * we keep a permissive shape here and narrow at render time.
 */
export interface RawProp {
  name: string;
  type: string;
  label?: string | null;
  description?: string | null;
  optional?: boolean | null;
  disabled?: boolean | null;
  hidden?: boolean | null;
  /** Options come from the third-party API (call configureProp). */
  remoteOptions?: boolean | null;
  /** Dropdown supports server-side search (debounce + refetch). */
  useQuery?: boolean | null;
  /** Changing this prop regenerates the form (call reloadProps). */
  reloadProps?: boolean | null;
  /** Value is { label, value }, not a bare value. */
  withLabel?: boolean | null;
  /** Static options, when present (array of strings or {label,value}). */
  options?: unknown;
  default?: unknown;
  /** Present on `app` props: the app slug this prop authenticates against. */
  app?: string | null;
  // Anything else the API sends — kept so we can surface it in the raw panel.
  [key: string]: unknown;
}

/** A component/action as shown in the browser list (props stripped). */
export interface ActionListItem {
  key: string;
  name: string;
  version: string;
  description: string | null;
  componentType: string | null;
}

/** Full component detail, including its configurable props. */
export interface ComponentDetail {
  key: string;
  name: string;
  version: string;
  description: string | null;
  componentType: string | null;
  configurableProps: RawProp[];
  annotations: Record<string, unknown> | null;
}
