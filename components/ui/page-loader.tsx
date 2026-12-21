import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { LoaderTop } from "./loader-top";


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
