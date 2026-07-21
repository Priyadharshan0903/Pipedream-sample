import { getServerClient } from "./pipedream";

/**
 * The app catalog (github, slack, google_sheets, …) that Connect can auth
 * against. Used to power the app picker when connecting an account, so the user
 * searches/browses instead of typing a name slug from memory.
 */
export interface AppListItem {
  /** The name slug — what Connect actually needs (e.g. "google_sheets"). */
  nameSlug: string;
  name: string;
  imgSrc: string | null;
  description: string | null;
}

export interface ListAppsResult {
  apps: AppListItem[];
  /** Cursor for the next page, or null at the end of the list. */
  nextCursor: string | null;
}

/**
 * List apps, cursor-paginated. We only surface apps that have actions
 * (hasActions), since this playground browses actions; ordering is by
 * Pipedream's popularity weight so the default (no-query) page is useful.
 */
export async function listApps(
  q?: string,
  after?: string,
): Promise<ListAppsResult> {
  const client = getServerClient();
  const page = await client.apps.list({
    q: q || undefined,
    after: after || undefined,
    hasActions: true,
    limit: 30,
    sortKey: "featured_weight",
    sortDirection: "desc",
  });

  const apps: AppListItem[] = page.data.map((a) => ({
    nameSlug: a.nameSlug,
    name: a.name,
    imgSrc: a.imgSrc ?? null,
    description: a.description ?? null,
  }));

  // endCursor is only meaningful when another page exists.
  const nextCursor = page.hasNextPage()
    ? page.response.pageInfo.endCursor ?? null
    : null;

  return { apps, nextCursor };
}
