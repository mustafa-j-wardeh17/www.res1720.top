"use client";

import { useId, useState } from "react";
import type { SectionContent } from "@/lib/data/pages";
import { cn } from "@/lib/utils";

/**
 * Single-open accordion.
 *
 * Buttons rather than `<details>` because the design opens exactly one panel at
 * a time; `aria-expanded` + `aria-controls` carry that to assistive tech.
 */
export function FaqAccordion({
  items,
}: {
  items: SectionContent<"faq", "faqs">["items"];
}) {
  const baseId = useId();
  const [open, setOpen] = useState(0);

  return (
    <div className="grid gap-3.5">
      {items.map((item, i) => {
        const isOpen = open === i;
        const panelId = `${baseId}-panel-${i}`;
        const buttonId = `${baseId}-button-${i}`;

        return (
          <div
            key={i}
            className="overflow-hidden rounded-[22px] border-4 border-ox bg-cream2 sh-6"
          >
            <h3>
              <button
                type="button"
                id={buttonId}
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpen(isOpen ? -1 : i)}
                className="flex w-full items-center justify-between gap-4 px-[22px] pt-5 pb-4 text-start text-[clamp(14px,1.4vw,18px)] font-extrabold tracking-[0.02em] text-ox"
              >
                {item.title}
                <span
                  aria-hidden
                  className={cn(
                    "display grid size-8 flex-none place-items-center rounded-full border-[3px] border-ox pt-0.5 text-[20px] leading-none transition-colors",
                    isOpen ? "bg-red text-white" : "bg-yolk text-ox",
                  )}
                >
                  {isOpen ? "−" : "+"}
                </span>
              </button>
            </h3>

            {isOpen && (
              <p
                id={panelId}
                role="region"
                aria-labelledby={buttonId}
                className="animate-[pop_0.3s_ease_both] px-[22px] pb-[22px] text-[clamp(14px,1.3vw,16px)] leading-relaxed font-medium whitespace-pre-line text-body"
              >
                {item.description}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
