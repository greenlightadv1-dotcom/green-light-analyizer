import "server-only";

import { log } from "@/lib/log";
import { grantedPageIds } from "./meta-pages-parse";

const GRAPH = "https://graph.facebook.com/v26.0";

async function get(url: string, token?: string): Promise<unknown | null> {
  try {
    const response = await fetch(url, {
      headers: token ? { authorization: `Bearer ${token}` } : undefined,
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    });
    if (!response.ok) {
      log.warn("meta.pages_request_failed", { path: new URL(url).pathname, status: response.status });
      return null;
    }
    return await response.json();
  } catch (error) {
    log.warn("meta.pages_request_failed", { path: new URL(url).pathname, error });
    return null;
  }
}

/**
 * The Pages behind a user token, in the `{ data: [...] }` shape of
 * /me/accounts. Meta leaves Pages held in a business portfolio out of that list
 * unless the app has business_management, which we do not ask for; the ids the
 * person ticked are still listed by /debug_token, so those are read one by one.
 */
export async function fetchManagedPages(accessToken: string, fields: string): Promise<{ data: unknown[] } | null> {
  const listed = (await get(`${GRAPH}/me/accounts?fields=${fields}&limit=50`, accessToken)) as
    | { data?: unknown[] }
    | null;
  if (listed?.data?.length) return { data: listed.data };

  const appId = process.env.META_APP_ID;
  const appSecret = process.env.META_APP_SECRET;
  if (!appId || !appSecret) return null;
  const query = new URLSearchParams({ input_token: accessToken, access_token: `${appId}|${appSecret}` });
  const ids = grantedPageIds(await get(`${GRAPH}/debug_token?${query}`));
  const pages = (await Promise.all(ids.map((id) => get(`${GRAPH}/${id}?fields=${fields}`, accessToken)))).filter(
    Boolean,
  );
  log.info("meta.pages_from_grant", { granted: ids.length, read: pages.length });
  return { data: pages };
}
