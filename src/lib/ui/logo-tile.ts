/**
 * The coloured letter tile that stands for a company in deal lists, as in the
 * approved demo. Derived from the sender's domain only, so the same company
 * always gets the same tile. Pure, so it is unit-tested.
 */
const PALETTE: readonly { bg: string; fg: string }[] = [
  { bg: "#F7B733", fg: "#3A2600" },
  { bg: "#7C5CFF", fg: "#FFFFFF" },
  { bg: "#38BDF8", fg: "#06283D" },
  { bg: "#E5484D", fg: "#FFFFFF" },
  { bg: "#0E7490", fg: "#FFFFFF" },
  { bg: "#276F0A", fg: "#FFFFFF" },
];

export function logoTile(sender: string | null | undefined): { letter: string; bg: string; fg: string } {
  const raw = (sender ?? "").trim().toLowerCase();
  const domain = raw.includes("@") ? raw.split("@").pop() ?? "" : raw;
  const name = domain.replace(/^(www|mail|m)\./, "");
  const letter = (name.match(/[a-z0-9؀-ۿ]/)?.[0] ?? "?").toUpperCase();
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return { letter, ...PALETTE[h % PALETTE.length] };
}

/** Open deals: everything not yet paid or disputed. */
export function isOpenDeal(status: string | null | undefined): boolean {
  return status !== "paid" && status !== "disputed";
}

/** The dashboard's figures, from real deal rows only. Null means no data to show. */
export function dealKpis(
  deals: { deal_status: string | null; offered_amount: number | string | null; recommended_price_usd: number | string | null }[],
): { open: number; waiting: number; value: number | null; roomPct: number | null } {
  const open = deals.filter((d) => isOpenDeal(d.deal_status));
  const waiting = open.filter((d) => (d.deal_status ?? "new") === "new").length;
  const offers = open.map((d) => Number(d.offered_amount)).filter((n) => Number.isFinite(n) && n > 0);
  const value = offers.length ? offers.reduce((a, b) => a + b, 0) : null;
  // Weighted by money, so one tiny offer against a big fair price can't swing the figure.
  const pairs = open
    .map((d) => [Number(d.offered_amount), Number(d.recommended_price_usd)] as const)
    .filter(([o, r]) => Number.isFinite(o) && Number.isFinite(r) && o > 0 && r > 0);
  const offeredSum = pairs.reduce((a, [o]) => a + o, 0);
  const fairSum = pairs.reduce((a, [, r]) => a + r, 0);
  const roomPct = pairs.length ? Math.round(((fairSum - offeredSum) / offeredSum) * 100) : null;
  return { open: open.length, waiting, value, roomPct };
}

/** Each platform's own brand colour for its tile, with readable text on it. */
export const PLATFORM_TILE: Record<"youtube" | "twitch" | "kick" | "instagram" | "tiktok" | "facebook", { bg: string; fg: string; letter: string }> = {
  youtube: { bg: "#FF0000", fg: "#FFFFFF", letter: "Y" },
  instagram: { bg: "#FF0069", fg: "#FFFFFF", letter: "I" },
  tiktok: { bg: "#000000", fg: "#FFFFFF", letter: "T" },
  facebook: { bg: "#1877F2", fg: "#FFFFFF", letter: "F" },
  twitch: { bg: "#9146FF", fg: "#FFFFFF", letter: "T" },
  kick: { bg: "#53FC19", fg: "#0B0E0F", letter: "K" },
};
