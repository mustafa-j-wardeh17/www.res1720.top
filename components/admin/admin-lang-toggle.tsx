"use client";

import { useLocale } from "next-intl";
import { usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/**
 * EN / ع pair used in the auth panel and at the foot of the sidebar.
 *
 * Both options are real links to the current route under each locale, so the
 * console keeps you where you were when you switch language.
 */
export function AdminLangToggle({
  variant = "outline",
  className,
}: {
  variant?: "outline" | "rail";
  className?: string;
}) {
  const locale = useLocale();
  const pathname = usePathname();
  const href = (target: string) =>
    `/${target}${pathname === "/" ? "" : pathname}`;

  const options = [
    { code: "en", label: "EN" },
    { code: "ar", label: "ع" },
  ];

  if (variant === "rail") {
    return (
      <div className={cn("flex gap-1.5 rounded-full bg-cream/12 p-1", className)}>
        {options.map((option) => (
          <a
            key={option.code}
            href={href(option.code)}
            hrefLang={option.code}
            aria-current={locale === option.code ? "true" : undefined}
            className={cn(
              "flex-1 rounded-full px-1.5 pt-[9px] pb-1.5 text-center text-[11.5px] font-extrabold tracking-[0.14em] text-cream transition-colors",
              locale === option.code ? "bg-red" : "hover:bg-cream/10",
            )}
          >
            {option.label}
          </a>
        ))}
      </div>
    );
  }

  return (
    <div className={cn("flex justify-end gap-2", className)}>
      {options.map((option) => (
        <a
          key={option.code}
          href={href(option.code)}
          hrefLang={option.code}
          aria-current={locale === option.code ? "true" : undefined}
          className={cn(
            "rounded-full border-[3px] border-ox px-4 pt-[9px] pb-1.5 text-[12px] font-extrabold tracking-[0.14em] transition-colors",
            locale === option.code
              ? "bg-ox text-cream"
              : "bg-transparent text-ox hover:bg-cream2",
          )}
        >
          {option.label}
        </a>
      ))}
    </div>
  );
}
