import { BADGE_TONE } from "@/lib/badges";
import type { MenuBadge } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * The rotated corner sticker on a product card, in the badge's own colour and
 * in the page's language. Its card has to be `relative`.
 */
export function ProductBadge({
  badge,
  lang,
  compact = false,
  className,
}: {
  badge: Pick<MenuBadge, "name" | "tone"> | null;
  lang: "en" | "ar";
  /** Smaller below 640px, for a card that shares its row (`.pcard`). */
  compact?: boolean;
  className?: string;
}) {
  if (!badge) return null;
  return (
    <div
      className={cn(
        "absolute -top-3.5 z-[3] max-w-[calc(100%-28px)] rotate-6 truncate rounded-full border-[3px] border-ox px-3.5 pt-1.5 pb-[3px] text-[11px] font-extrabold tracking-[0.16em] uppercase end-3.5",
        BADGE_TONE[badge.tone],
        compact &&
          "max-sm:-top-2.5 max-sm:end-2 max-sm:max-w-[calc(100%-16px)] max-sm:border-2 max-sm:px-2 max-sm:pt-1 max-sm:pb-0.5 max-sm:text-[9px] max-sm:tracking-[0.1em]",
        className,
      )}
    >
      {badge.name[lang]}
    </div>
  );
}
