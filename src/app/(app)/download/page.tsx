import type { Metadata } from "next";
import { DownloadView } from "@/components/pwa/DownloadView";
import { requireProfile } from "@/lib/auth";

export const metadata: Metadata = { title: "Get the app" };

export default async function DownloadPage() {
  await requireProfile();
  return <DownloadView />;
}
