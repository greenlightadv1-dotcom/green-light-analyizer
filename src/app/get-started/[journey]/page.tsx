import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GetStartedShell } from "@/components/get-started/GetStartedShell";
import { JourneyPage } from "@/components/get-started/JourneyPage";
import { JOURNEYS, isJourney } from "@/lib/access-requests";
import { federatedProviders } from "@/lib/auth/federated";
import { isFederatedError } from "@/lib/auth/federated-core";

export const metadata: Metadata = { title: "Apply" };

export function generateStaticParams() {
  return JOURNEYS.map((journey) => ({ journey }));
}

export default async function JourneyRoute({ params, searchParams }: { params: Promise<{ journey: string }>; searchParams: Promise<{ error?: string }> }) {
  const { journey } = await params;
  const { error } = await searchParams;
  if (!isJourney(journey)) notFound();
  return (
    <GetStartedShell>
      <JourneyPage journey={journey} providers={federatedProviders()} error={isFederatedError(error) ? error : null} />
    </GetStartedShell>
  );
}
