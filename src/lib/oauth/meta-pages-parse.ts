/**
 * The Page ids a person granted, from GET /debug_token. Pure, so it is tested
 * directly.
 */
export function grantedPageIds(body: unknown): string[] {
  const scopes = (body as { data?: { granular_scopes?: unknown } })?.data?.granular_scopes;
  if (!Array.isArray(scopes)) return [];
  const ids = scopes.flatMap((s: { scope?: unknown; target_ids?: unknown }) =>
    (s?.scope === "pages_show_list" || s?.scope === "pages_read_engagement") && Array.isArray(s.target_ids)
      ? s.target_ids.filter((id): id is string => typeof id === "string" && /^\d+$/.test(id))
      : [],
  );
  return [...new Set(ids)].slice(0, 25);
}
