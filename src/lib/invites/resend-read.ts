/**
 * Read-only calls to Resend for /admin/replies (lib/invites/tracking.ts):
 * the sent-email list, one sent email, the received-email list and one
 * received email. Nothing here sends, changes or deletes anything at Resend.
 *
 * Resend allows a few requests per second per team, so calls go one at a
 * time with a short gap, and a 429 is retried once after the wait it asks
 * for. Kept free of `server-only`, Supabase and the logger so it can be
 * tested with a stub fetch (resend-read.test.ts). Failures report a status
 * code or a short reason, never the provider's error text (it can quote
 * addresses).
 */

import {
  deliveryEvent,
  type DeliveryEvent,
  type ReceivedEmail,
  type SentEmail,
} from "./replies.ts";

export const RESEND_API = "https://api.resend.com";

export type ReadFailure = { ok: false; reason: string; status: number | null };
export type ReadResult<T> = { ok: true; value: T } | ReadFailure;

export type ReaderOptions = {
  apiKey: string;
  fetchImpl?: typeof fetch;
  /** Minimum gap between two requests. */
  gapMs?: number;
  timeoutMs?: number;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
  /** Absolute instant (ms) after which no new request starts. */
  deadlineAt?: number;
};

const ID = /^[A-Za-z0-9-]{1,100}$/;

const str = (v: unknown): string => (typeof v === "string" ? v : "");
const strs = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : typeof v === "string" ? [v] : []);

export function toSentEmail(raw: unknown): SentEmail | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (!str(r.id)) return null;
  return {
    id: str(r.id),
    to: strs(r.to),
    from: str(r.from),
    subject: str(r.subject),
    created_at: str(r.created_at),
    last_event: str(r.last_event) || null,
    message_id: str(r.message_id) || null,
  };
}

export function toReceivedEmail(raw: unknown): ReceivedEmail | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (!str(r.id)) return null;
  return {
    id: str(r.id),
    from: str(r.from),
    to: strs(r.to),
    subject: str(r.subject),
    created_at: str(r.created_at),
    message_id: str(r.message_id) || null,
    attachments: Array.isArray(r.attachments) ? r.attachments.length : 0,
  };
}

export type SentEmailDetail = SentEmail & { html: string | null; text: string | null; event: DeliveryEvent | null };
export type ReceivedEmailDetail = ReceivedEmail & { html: string | null; text: string | null; headers: unknown };

export function createResendReader(options: ReaderOptions) {
  const doFetch = options.fetchImpl ?? fetch;
  const gapMs = options.gapMs ?? 550;
  const timeoutMs = options.timeoutMs ?? 6_000;
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const now = options.now ?? Date.now;
  const deadlineAt = options.deadlineAt ?? Number.POSITIVE_INFINITY;
  let last = 0;
  let requests = 0;

  async function once(path: string): Promise<{ status: number; body: unknown; retryAfterMs: number }> {
    const wait = last + gapMs - now();
    if (wait > 0) await sleep(wait);
    last = now();
    requests++;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await doFetch(`${RESEND_API}${path}`, {
        method: "GET",
        headers: { authorization: `Bearer ${options.apiKey}`, accept: "application/json" },
        signal: controller.signal,
        cache: "no-store",
      });
      const retryAfter = Number(res.headers.get("retry-after"));
      const body = res.ok ? await res.json().catch(() => null) : null;
      return { status: res.status, body, retryAfterMs: Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 1000 };
    } finally {
      clearTimeout(timer);
    }
  }

  async function get(path: string): Promise<ReadResult<Record<string, unknown>>> {
    if (now() >= deadlineAt) return { ok: false, reason: "time budget exhausted", status: null };
    try {
      let r = await once(path);
      if (r.status === 429 && now() + Math.min(r.retryAfterMs, 2_000) < deadlineAt) {
        await sleep(Math.min(r.retryAfterMs, 2_000));
        r = await once(path);
      }
      if (r.status < 200 || r.status >= 300) return { ok: false, reason: `Resend returned ${r.status}`, status: r.status };
      if (!r.body || typeof r.body !== "object") return { ok: false, reason: "unreadable response", status: r.status };
      return { ok: true, value: r.body as Record<string, unknown> };
    } catch (e) {
      return { ok: false, reason: e instanceof Error && e.name === "AbortError" ? "timeout" : "network error", status: null };
    }
  }

  return {
    requestCount: () => requests,

    /** One page of sent emails, newest first. */
    async listSent(after?: string): Promise<ReadResult<{ items: SentEmail[]; hasMore: boolean }>> {
      if (after && !ID.test(after)) return { ok: false, reason: "invalid cursor", status: null };
      const q = new URLSearchParams({ limit: "100" });
      if (after) q.set("after", after);
      const r = await get(`/emails?${q}`);
      if (!r.ok) return r;
      const items = (Array.isArray(r.value.data) ? r.value.data : []).map(toSentEmail).filter((x): x is SentEmail => x !== null);
      return { ok: true, value: { items, hasMore: r.value.has_more === true } };
    },

    async getSent(id: string): Promise<ReadResult<SentEmailDetail>> {
      if (!ID.test(id)) return { ok: false, reason: "invalid id", status: null };
      const r = await get(`/emails/${encodeURIComponent(id)}`);
      if (!r.ok) return r;
      const base = toSentEmail(r.value);
      if (!base) return { ok: false, reason: "unreadable response", status: 200 };
      return {
        ok: true,
        value: { ...base, html: str(r.value.html) || null, text: str(r.value.text) || null, event: deliveryEvent(base.last_event) },
      };
    },

    /** One page of received emails since `startDate` (YYYY-MM-DD), newest first. */
    async listReceived(startDate: string, after?: string): Promise<ReadResult<{ items: ReceivedEmail[]; hasMore: boolean }>> {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return { ok: false, reason: "invalid date", status: null };
      if (after && !ID.test(after)) return { ok: false, reason: "invalid cursor", status: null };
      const q = new URLSearchParams({ limit: "100", start_date: startDate });
      if (after) q.set("after", after);
      const r = await get(`/emails/receiving?${q}`);
      if (!r.ok) return r;
      const items = (Array.isArray(r.value.data) ? r.value.data : []).map(toReceivedEmail).filter((x): x is ReceivedEmail => x !== null);
      return { ok: true, value: { items, hasMore: r.value.has_more === true } };
    },

    async getReceived(id: string): Promise<ReadResult<ReceivedEmailDetail>> {
      if (!ID.test(id)) return { ok: false, reason: "invalid id", status: null };
      const r = await get(`/emails/receiving/${encodeURIComponent(id)}`);
      if (!r.ok) return r;
      const base = toReceivedEmail(r.value);
      if (!base) return { ok: false, reason: "unreadable response", status: 200 };
      return { ok: true, value: { ...base, html: str(r.value.html) || null, text: str(r.value.text) || null, headers: r.value.headers } };
    },
  };
}

export type ResendReader = ReturnType<typeof createResendReader>;
