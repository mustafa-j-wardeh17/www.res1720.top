import { BADGE_TONE } from "@/lib/badges";
import type { BadgeTone } from "@/lib/generated/prisma/enums";
import { cn } from "@/lib/utils";

/**
 * A badge lying flat, in its colour: in the product table, the badge picker and
 * the badge list. The tilted sticker on the menu card is
 * components/site/product-badge.tsx.
 */
export function BadgeChip({
  name,
  tone,
  small,
  className,
}: {
  name: string;
  tone: BadgeTone;
  small?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-block max-w-full truncate rounded-full border-ox align-middle font-extrabold whitespace-nowrap uppercase",
        small
          ? "border-2 px-[7px] pt-[3px] pb-px text-[9px] tracking-[0.12em]"
          : "border-[3px] px-3 pt-[5px] pb-[3px] text-[11px] tracking-[0.14em]",
        BADGE_TONE[tone],
        className,
      )}
    >
      {name}
    </span>
  );
}
