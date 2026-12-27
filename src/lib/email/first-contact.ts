import { containsLink } from "../invites/rules.ts";
import { unreplyableReason } from "./newsletter-filter.ts";

/**
 * Emailing a sponsor from a Manual Analyzer room (owner decision, 2026-12-27).
 *
 * The address in such a room was typed by the creator, so nothing proves it
 * ever wrote to them. Until it does, what the platform sends there is a FIRST
 * CONTACT: one message, confirmed by the creator, with no link in it, never to
 * an offer rated red, and never to an address that asked us to stop. Once the
 * address writes back to the creator's alias the room is an ordinary email room.
 *
 * Pure: tested in first-contact.test.ts. The reads are first-contact-server.ts.
 */

export type FirstContactFacts = {
  /** The room's sender address. */
  address: string;
  /** Any harm verdict, or a red rating (lib/deals/harm.ts). */
  risky: boolean;
  /** This creator already emailed this address, in any room, with no answer yet. */
  alreadySent: boolean;
  /** The address pressed "stop" in an earlier email from us. */
  optedOut: boolean;
  /** The masked text, exactly as it would be sent. */
  text: string;
};

export type FirstContactBlock = "address" | "risky" | "stopped" | "waiting" | "link";

/** Why this first email may not go out, or null when it may. */
export function firstContactBlock(f: FirstContactFacts): FirstContactBlock | null {
  const domain = f.address.slice(f.address.lastIndexOf("@") + 1).trim().toLowerCase();
  if (domain === "greenlightadvs.com" || domain.endsWith(".greenlightadvs.com") || unreplyableReason(f.address)) return "address";
  if (f.risky) return "risky";
  if (f.optedOut) return "stopped";
  if (f.alreadySent) return "waiting";
  if (containsLink(f.text)) return "link";
  return null;
}

/** Added under a first email, so its reader knows why it came and can end it. */
export function firstContactFooter(creatorName: string, stopLink: string): string {
  return (
    `You received this because ${creatorName} is replying to a sponsorship offer that named this address as its sender. ` +
    `If that wasn't you, you can ignore it, or stop emails from Green Light: ${stopLink}\n` +
    `وصلتك هذه الرسالة ردًا على عرض رعاية ذُكر فيه عنوانك كمرسل. إن لم تكن أنت المرسل فتجاهلها، أو أوقف الرسائل من الرابط أعلاه.`
  );
}
