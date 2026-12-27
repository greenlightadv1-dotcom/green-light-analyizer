/** GET /{ig-media-id}/insights?metric=views. Meta returns an empty list, not 0, when there is no figure. */
export function parseMediaViews(body: unknown): number | null {
  const data = (body as { data?: unknown } | null)?.data;
  if (!Array.isArray(data)) return null;
  const value = (data[0] as { values?: { value?: unknown }[] } | undefined)?.values?.[0]?.value;
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
}
