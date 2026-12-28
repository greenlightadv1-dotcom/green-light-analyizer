import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { dealHarm } from "@/lib/deals/harm";
import { unreplyableReason } from "@/lib/email/newsletter-filter";
import { log } from "@/lib/log";
import type { Database } from "@/lib/types/database";
import { remindersFor, type Reminder, type ReminderCollab, type ReminderRoom } from "./rules.ts";

/**
 * The rows behind follow-up reminders (rules.ts), for one person.
 *
 * The dashboard passes the person's own client, so RLS decides what they see;
 * the morning cron passes the service role. Either way every query is also
 * filtered to rooms and collaborations where this profile is a party, so the
 * service role reads nothing of anyone else's. Only the fields rules.ts needs
 * are read; no message text leaves this file except to spot the Co-Pilot's
 * own summary. A read error gives an empty list, never a wrong one.
 */
const ROOM_LIMIT = 100;
const COLLAB_LIMIT = 50;

type Client = SupabaseClient<Database>;

export async function loadReminders(client: Client, profileId: string, now: Date = new Date()): Promise<Reminder[]> {
  if (!/^[0-9a-f-]{36}$/i.test(profileId)) return [];
  try {
    const party = `creator_id.eq.${profileId},company_id.eq.${profileId}`;
    const [roomsRes, collabRes] = await Promise.all([
      client
        .from("deal_chats")
        .select("id, creator_id, company_id, sender_email, deal_status, ai_evaluation, security_check")
        .or(party)
        .in("deal_status", ["new", "negotiating"])
        .order("created_at", { ascending: false })
        .limit(ROOM_LIMIT),
      client
        .from("collaborations")
        .select("id, creator_id, company_id, brief_id, deal_chat_id, status, fee_paid_at, payment_proof_at, payment_disputed_at, payment_received_at, published_at")
        .or(party)
        .eq("status", "active")
        .limit(COLLAB_LIMIT),
    ]);
    if (roomsRes.error) log.error("reminders.rooms_failed", { error: roomsRes.error });
    if (collabRes.error) log.error("reminders.collabs_failed", { error: collabRes.error });

    type RoomRow = { id: string; creator_id: string | null; company_id: string | null; sender_email: string; deal_status: ReminderRoom["deal_status"]; ai_evaluation: string | null; security_check: unknown };
    type CollabRow = Omit<ReminderCollab, "label" | "deliverables"> & { brief_id: string; deal_chat_id: string | null };
    const rooms = ((roomsRes.data ?? []) as unknown as RoomRow[]);
    const collabs = ((collabRes.data ?? []) as unknown as CollabRow[]);

    const roomIds = rooms.map((r) => r.id);
    const collabIds = collabs.map((c) => c.id);
    const briefIds = [...new Set(collabs.map((c) => c.brief_id))];
    const [msgRes, delRes, briefRes] = await Promise.all([
      roomIds.length
        ? client.from("messages").select("chat_id, sender_id, created_at, message_text").in("chat_id", roomIds).order("created_at", { ascending: false }).limit(1000)
        : Promise.resolve({ data: [], error: null }),
      collabIds.length
        ? client.from("deliverables").select("id, collaboration_id, title, status, due_date, submitted_at, approved_at").in("collaboration_id", collabIds)
        : Promise.resolve({ data: [], error: null }),
      briefIds.length ? client.from("briefs").select("id, title").in("id", briefIds) : Promise.resolve({ data: [], error: null }),
    ]);

    // The newest message per room that someone wrote: the Co-Pilot's own
    // summary is the platform talking, not a word to answer.
    const last = new Map<string, { sender_id: string | null; created_at: string | null }>();
    for (const m of (msgRes.data ?? []) as { chat_id: string; sender_id: string | null; created_at: string | null; message_text: string }[]) {
      if (last.has(m.chat_id)) continue;
      if (m.sender_id === null && m.message_text.startsWith("Deal Co-Pilot")) continue;
      last.set(m.chat_id, { sender_id: m.sender_id, created_at: m.created_at });
    }
    const linked = new Set(collabs.map((c) => c.deal_chat_id).filter(Boolean) as string[]);
    const titles = new Map(((briefRes.data ?? []) as { id: string; title: string }[]).map((b) => [b.id, b.title]));
    const deliverables = (delRes.data ?? []) as (ReminderCollab["deliverables"][number] & { collaboration_id: string })[];

    const reminderRooms: ReminderRoom[] = rooms.map((r) => ({
      id: r.id,
      creator_id: r.creator_id,
      company_id: r.company_id,
      sender_email: r.sender_email,
      deal_status: r.deal_status,
      last: last.get(r.id) ?? null,
      hasCollaboration: linked.has(r.id),
      noReply: (!r.company_id && unreplyableReason(r.sender_email) !== null) || dealHarm(r)?.level === "harmful",
    }));
    const reminderCollabs: ReminderCollab[] = collabs.map((c) => ({
      ...c,
      label: titles.get(c.brief_id) ?? "",
      deliverables: deliverables.filter((d) => d.collaboration_id === c.id),
    }));
    return remindersFor(profileId, reminderRooms, reminderCollabs, now);
  } catch (error) {
    log.error("reminders.load_failed", { error });
    return [];
  }
}
