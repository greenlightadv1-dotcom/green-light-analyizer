import { PageLoading } from "@/components/ui/PageLoading";

/** The wallet had no loading state: the page sat blank while balances loaded. */
export default function Loading() {
  return <PageLoading variant="grid" />;
}
