import type { Metadata } from "next";
import { JourneyPage } from "@/components/get-started/JourneyPage";

export const metadata: Metadata = { title: "Verify it's you · Preview" };

/** Get Started's "Verify it's you" step with both buttons shown (no provider is called from here). */
export default function PreviewIdentity() {
  return <JourneyPage journey="creator" providers={["google", "apple"]} error={null} />;
}
