import { getServerClient } from "./pipedream";
import type { RawProp } from "./types";

/**
 * Server wrappers around the component configuration endpoints.
 *
 * The SDK types `configuredProps` as a strict mapped type keyed by the specific
 * component's prop names. We build it generically from arbitrary user input, so
 * we pass a plain object and cast at the boundary. Casing is SDK camelCase
 * (externalUserId, propName, configuredProps, dynamicPropsId).
 */
type WireProps = Record<string, unknown>;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const asConfigured = (p: WireProps) => p as any;

export interface ConfigureResult {
  /** Normalized options: always { label, value } (or nested groups flattened). */
  options: Array<{ label: string; value: unknown }>;
  stringOptions: string[];
  errors: string[];
  context: Record<string, unknown> | null;
}

export async function configureProp(input: {
  key: string;
  version?: string;
  externalUserId: string;
  propName: string;
  configuredProps: WireProps;
  query?: string;
  page?: number;
  prevContext?: Record<string, unknown>;
  dynamicPropsId?: string;
}): Promise<ConfigureResult> {
  const client = getServerClient();
  const res = await client.actions.configureProp({
    id: input.key,
    version: input.version,
    externalUserId: input.externalUserId,
    propName: input.propName,
    configuredProps: asConfigured(input.configuredProps),
    query: input.query,
    page: input.page,
    prevContext: input.prevContext,
    dynamicPropsId: input.dynamicPropsId,
  });

  return {
    options: flattenOptions(res.options),
    stringOptions: res.stringOptions ?? [],
    errors: res.errors ?? [],
    context: (res.context as Record<string, unknown>) ?? null,
  };
}

export interface ReloadResult {
  configurableProps: RawProp[];
  dynamicPropsId: string | null;
  errors: string[];
}

export async function reloadProps(input: {
  key: string;
  version?: string;
  externalUserId: string;
  configuredProps: WireProps;
  dynamicPropsId?: string;
}): Promise<ReloadResult> {
  const client = getServerClient();
  const res = await client.actions.reloadProps({
    id: input.key,
    version: input.version,
    externalUserId: input.externalUserId,
    configuredProps: asConfigured(input.configuredProps),
    dynamicPropsId: input.dynamicPropsId,
  });

  return {
    configurableProps: (res.dynamicProps?.configurableProps ??
      []) as unknown as RawProp[],
    dynamicPropsId: res.dynamicProps?.id ?? null,
    errors: res.errors ?? [],
  };
}

/**
 * Options can come back as { label, value } or as nested groups
 * ({ label, options: [...] }). Flatten to a single list of leaves; the UI
 * renders a flat searchable dropdown.
 */
function flattenOptions(
  options: unknown,
): Array<{ label: string; value: unknown }> {
  if (!Array.isArray(options)) return [];
  const out: Array<{ label: string; value: unknown }> = [];
  for (const opt of options) {
    if (opt && typeof opt === "object") {
      const o = opt as Record<string, unknown>;
      if (Array.isArray(o.options)) {
        for (const leaf of flattenOptions(o.options)) out.push(leaf);
      } else {
        out.push({ label: String(o.label ?? o.value), value: o.value });
      }
    } else {
      // A bare string/number option.
      out.push({ label: String(opt), value: opt });
    }
  }
  return out;
}
