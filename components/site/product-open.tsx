"use client";

import { useUi } from "@/lib/store/ui";
import { cn } from "@/lib/utils";

/**
 * A product card's name, as the button that opens the dish's sheet. Its
 * `::after` is stretched over the whole card (which must be `relative`), so
 * tapping anywhere on the card opens it; the card's own controls sit above it
 * on `z-[2]`.
 */
export function ProductOpen({
  id,
  className,
  children,
}: {
  id: string;
  className?: string;
  children: React.ReactNode;
}) {
  const openProduct = useUi((s) => s.openProduct);
  return (
    <button
      type="button"
      onClick={() => openProduct(id)}
      aria-haspopup="dialog"
      className={cn(
        "text-start after:absolute after:inset-0 after:z-[1] after:rounded-[20px] sm:after:rounded-[30px] after:content-[''] focus-visible:outline-none focus-visible:after:outline-[3px] focus-visible:after:outline-offset-4 focus-visible:after:outline-red",
        className,
      )}
    >
      {children}
    </button>
  );
}
