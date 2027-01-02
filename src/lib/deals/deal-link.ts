import { createHmac, timingSafeEqual } from "node:crypto";
import { isFreeEmailDomain } from "../security/free-mail.ts";

/**
 * "Complete the deal" link (owner decision, 2027-01-02).
 *
 * Every reply a creator sends from an email deal room carries a link for the
 * company: /deal/<token>. It opens a page with the deal already filled in (the
 * creator, what was asked, the amount), and a company signed in with the
 * address it wrote from opens the same room in its own account in one press.
 * The conversation so far comes with it, and from then on the deal runs on
 * Green Light: agreement, platform fee, draft review, proof of payment.
 *
 * The point is that the free analysis and reply must lead to deals that stay
 * on the platform, where Green Light's 10% fee is earned.
 *
 * The token is the room id plus an expiry, signed with a key derived from the
 * service-role key (the same way as analysis-quote.ts). Nothing is stored. It
 * is not a secret in the strong sense: it travels in the company's inbox, may
 * be forwarded, and only says "this room". That is why opening the room in an
 * account also requires the account's own email to match the address the offer
 * came from (canClaim below): a forwarded link cannot move a room into a
 * stranger's account.
 *
 * Pure, no "server-only", so `node --test` runs it (deal-link.test.ts).
 */

/** How long a link works: long enough for a company that answers slowly. */
export const DEAL_LINK_TTL_MS = 60 * 24 * 60 * 60 * 1000;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function dealLinkSecret(serviceRoleKey: string | undefined): Buffer | null {
  if (!serviceRoleKey) return null;
  return createHmac("sha256", serviceRoleKey).update("green-light/deal-link/v1").digest();
}

function mac(secret: Buffer, chatId: string, expiresAt: number): string {
  return createHmac("sha256", secret).update(`${chatId.toLowerCase()}.${expiresAt}`).digest("base64url");
}

/** `<chatId>.<expiresAt>.<mac>`: URL-safe, no padding. */
export function signDealLink(secret: Buffer, chatId: string, now = Date.now()): string {
  if (!UUID.test(chatId)) throw new Error("deal link: bad chat id");
  const expiresAt = now + DEAL_LINK_TTL_MS;
  return `${chatId.toLowerCase()}.${expiresAt}.${mac(secret, chatId, expiresAt)}`;
}

export type DealLinkCheck = { ok: true; chatId: string } | { ok: false; reason: "invalid" | "expired" };

export function verifyDealLink(secret: Buffer, token: string, now = Date.now()): DealLinkCheck {
  const parts = typeof token === "string" ? token.split(".") : [];
  if (parts.length !== 3) return { ok: false, reason: "invalid" };
  const [chatId, exp, sig] = parts;
  if (!UUID.test(chatId) || !/^\d{10,16}$/.test(exp) || !/^[A-Za-z0-9_-]{20,100}$/.test(sig)) return { ok: false, reason: "invalid" };
  const expiresAt = Number(exp);
  const want = Buffer.from(mac(secret, chatId, expiresAt));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return { ok: false, reason: "invalid" };
  if (expiresAt <= now) return { ok: false, reason: "expired" };
  return { ok: true, chatId: chatId.toLowerCase() };
}

/** The address part after @, lower-cased, or null. */
export function emailDomain(address: string | null | undefined): string | null {
  const m = /@([^@\s>]+)\s*>?\s*$/.exec(String(address ?? "").trim());
  return m ? m[1].toLowerCase() : null;
}

/** The bare address out of "Name <a@b.c>" or "a@b.c", lower-cased, or null. */
export function bareEmail(address: string | null | undefined): string | null {
  const s = String(address ?? "").trim();
  const m = /<([^<>\s]+@[^<>\s]+)>/.exec(s) ?? /^([^\s@]+@[^\s@]+)$/.exec(s);
  return m ? m[1].toLowerCase() : null;
}

export type ClaimRoom = { company_id: string | null; sender_email: string | null; deal_status: string | null };
export type ClaimCompany = { role: string | null; account_status?: string | null; banned_at?: string | null; primary_email: string | null };
export type ClaimVerdict = "ok" | "taken" | "closed" | "not_company" | "pending" | "wrong_email";

/**
 * May this signed-in account open this email room as its own company room?
 *
 *  - The room must still be an email room (no company yet) and still open.
 *  - The account must be an active company account.
 *  - The account's email must be the address the offer came from, or on the
 *    same company domain (not a free webmail domain, where the same domain
 *    says nothing about who the person is).
 */
export function canClaim(room: ClaimRoom, company: ClaimCompany): ClaimVerdict {
  if (room.company_id) return "taken";
  if (room.deal_status === "paid") return "closed";
  if (company.role !== "company" || company.banned_at) return "not_company";
  if (company.account_status && company.account_status !== "active") return "pending";
  const from = bareEmail(room.sender_email);
  const mine = bareEmail(company.primary_email);
  if (!from || !mine) return "wrong_email";
  if (from === mine) return "ok";
  const fromDomain = emailDomain(from);
  const myDomain = emailDomain(mine);
  if (fromDomain && myDomain && fromDomain === myDomain && !isFreeEmailDomain(fromDomain)) return "ok";
  return "wrong_email";
}

/** The line the relayed reply carries, with the full link. English, like the rest of the relay email. */
export function dealLinkLine(url: string): string {
  return `Ready to go ahead? Finish this deal on Green Light, with the agreement, draft review and proof of payment kept for both sides: ${url}`;
}
