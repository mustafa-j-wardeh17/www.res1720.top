import { PageLoader } from "@/components/ui/page-loader";

export default function Loading() {
  return (
    <PageLoader className="min-h-[calc(100svh-70px)] pb-[var(--tabbar-h)] dt:min-h-[calc(100svh-96px)]" />
  );
}
