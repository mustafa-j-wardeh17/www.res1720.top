import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { LoaderTop } from "./loader-top";

/**
 * What stands in for a page while it is on its way, in the storefront and in
 * the console (their `loading.tsx`). The CSS holds it back a moment, so a page
 * that arrives at once never flashes a spinner. See the LOADING block of
 * app/globals.css. It also brings the window to the top, so it is in view.
 */
export function PageLoader({ className }: { className?: string }) {
  const t = useTranslations("common");
  return (
    <div role="status" className={cn("page-loader", className)}>
      <span aria-hidden className="page-loader-ring" />
      <span className="page-loader-label">{t("loading")}</span>
      <LoaderTop />
    </div>
  );
}
