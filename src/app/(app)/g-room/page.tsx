import type { Metadata } from "next";
import { GRoomView } from "@/components/views/GRoomView";
import { requireRole, requireToolUnlocked } from "@/lib/auth";
import { buildRoom } from "@/lib/g-room/server";

export const metadata: Metadata = { title: "G room" };
// Reading stale YouTube Analytics curves can take a few platform calls.
export const maxDuration = 60;

/** G room (CLAUDE.md §54): the creator's own numbers, the last video against their usual, and a weekly lesson. */
export default async function GRoomPage() {
  const profile = await requireRole("creator");
  requireToolUnlocked(profile, "/g-room");
  const data = await buildRoom(profile.id);
  return <GRoomView data={data} />;
}
