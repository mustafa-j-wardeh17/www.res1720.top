"use client";
import { ErrorScreen } from "@/components/ui/error-screen";


export default function LocaleError({
  error, // The error that was thrown
  unstable_retry, // this used to retry the page rendering when the error is fixed, for example when the database is back online
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  return <ErrorScreen error={error} retry={unstable_retry} />;
}
