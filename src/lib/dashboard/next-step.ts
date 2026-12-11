/** The one thing a creator should do next, in priority order. Pure. */
export type NextStep =
  | { kind: "profile" }
  | { kind: "channel" }
  | { kind: "forward" }
  | { kind: "inbox"; count: number }
  | { kind: "done" };

export function nextStep(input: {
  profileIncomplete: boolean;
  channelConnected: boolean;
  dealCount: number;
  newDealCount: number;
}): NextStep {
  if (input.profileIncomplete) return { kind: "profile" };
  if (input.newDealCount > 0) return { kind: "inbox", count: input.newDealCount };
  if (!input.channelConnected) return { kind: "channel" };
  if (input.dealCount === 0) return { kind: "forward" };
  return { kind: "done" };
}

export const NEXT_STEP_HREF: Record<NextStep["kind"], string> = {
  profile: "/onboarding",
  channel: "/media-kit",
  forward: "/settings",
  inbox: "/inbox",
  done: "/content-plan",
};
