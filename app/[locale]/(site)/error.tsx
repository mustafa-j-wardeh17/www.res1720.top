"use client";

import { ErrorScreen } from "@/components/ui/error-screen";

/** A storefront page that failed: its place is taken, the site around it stays. */
export default function SiteError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  return <ErrorScreen error={error} retry={unstable_retry} />;
}
