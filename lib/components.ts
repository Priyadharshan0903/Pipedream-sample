import { getServerClient } from "./pipedream";
import type { ActionListItem, ComponentDetail, RawProp } from "./types";

/**
 * List the actions available for an app (by name slug).
 *
 * The SDK's actions.list returns full Component objects — including
 * configurableProps for every action, which is heavy. For the browse list we
 * strip props down to key/name/version/description; props are fetched fresh
 * via retrieveComponent when the user opens the form.
 */
export async function listActions(
  app: string,
  q?: string,
): Promise<ActionListItem[]> {
  const client = getServerClient();
  const page = await client.actions.list({ app, q: q || undefined });

  const items: ActionListItem[] = [];
  for await (const c of page) {
    items.push({
      key: c.key,
      name: c.name,
      version: c.version,
      description: c.description ?? null,
      componentType: c.componentType ?? null,
    });
    // Guard against pathologically long lists; the browser UI filters locally.
    if (items.length >= 500) break;
  }
  return items;
}

/**
 * Retrieve a single component with its configurable props, at a specific
 * version if given (else latest).
 *
 * NOTE (discrepancy): the REST docs wrap this in `{ data: {...} }`, and the SDK
 * return type is `GetComponentResponse` = `{ data: Component }`. So we unwrap
 * `.data` here.
 */
export async function retrieveComponent(
  key: string,
  version?: string,
): Promise<ComponentDetail> {
  const client = getServerClient();
  const res = await client.actions.retrieve(
    key,
    version ? { version } : undefined,
  );
  const c = res.data;
  return {
    key: c.key,
    name: c.name,
    version: c.version,
    description: c.description ?? null,
    componentType: c.componentType ?? null,
    // The SDK's ConfigurableProp union is stricter than we need generically;
    // pass through as our permissive RawProp shape.
    configurableProps: (c.configurableProps ?? []) as unknown as RawProp[],
    annotations: (c.annotations ?? null) as Record<string, unknown> | null,
  };
}
