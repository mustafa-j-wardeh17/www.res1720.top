"use client";

import { ErrorScreen } from "@/components/ui/error-screen";

/** A console page that failed: the menu around it stays usable. */
export default function DashboardError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  return <ErrorScreen console error={error} retry={unstable_retry} />;
}
