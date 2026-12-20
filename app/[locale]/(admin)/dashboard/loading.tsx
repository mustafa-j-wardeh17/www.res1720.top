import { PageLoader } from "@/components/ui/page-loader";

/** The console's pages are rendered per request too: see the storefront's. */
export default function Loading() {
  return <PageLoader className="min-h-[60vh]" />;
}
