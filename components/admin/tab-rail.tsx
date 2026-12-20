"use client";

import { useEffect, useRef } from "react";
import { useLocale } from "next-intl";
import { cn } from "@/lib/utils";

export const tabId = (key: string) => `tab-${key}`;
export const panelId = (key: string) => `panel-${key}`;

/**
 * The console's tab bar. The panel it controls needs `role="tabpanel"`,
 * `id={panelId(key)}` and `aria-labelledby={tabId(key)}`.
 */
export function TabRail<K extends string>({
  tabs,
  active,
  label,
  onSelect,
}: {
  tabs: {
    key: K;
    label: string;
    /** A dot after the label, and what it means. */
    mark?: { label: string; urgent?: boolean };
  }[];
  active: K;
  /** Names the tab list for screen readers. */
  label: string;
  onSelect: (key: K) => void;
}) {
  const rtl = useLocale() === "ar";
  const rail = useRef<HTMLDivElement>(null);

  // On a phone the tabs overflow: bring the selected one to the middle. Moves
  // the rail only, never the page.
  useEffect(() => {
    const tab = document.getElementById(tabId(active));
    if (!rail.current || !tab) return;
    const box = rail.current.getBoundingClientRect();
    const at = tab.getBoundingClientRect();
    rail.current.scrollBy({
      left: at.left + at.width / 2 - (box.left + box.width / 2),
    });
  }, [active]);

  const onKeyDown = (event: React.KeyboardEvent) => {
    const i = tabs.findIndex((tab) => tab.key === active);
    const last = tabs.length - 1;
    const to = {
      [rtl ? "ArrowLeft" : "ArrowRight"]: i === last ? 0 : i + 1,
      [rtl ? "ArrowRight" : "ArrowLeft"]: i === 0 ? last : i - 1,
      Home: 0,
      End: last,
    }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    onSelect(tabs[to].key);
    document.getElementById(tabId(tabs[to].key))?.focus();
  };

  // The frame draws the border, corners and shadow and clips; the scroller
  // inside it moves. A scrollbar on the framed box itself pokes out past the
  // rounded corners.
  return (
    <div className="min-w-0 overflow-hidden rounded-[22px] border-4 border-ox bg-cream2 sh-5">
      <div ref={rail} className="overflow-x-auto p-2">
        <div
          role="tablist"
          aria-label={label}
          onKeyDown={onKeyDown}
          className="flex min-w-max gap-1.5"
        >
          {tabs.map((tab) => {
            const on = tab.key === active;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                id={tabId(tab.key)}
                aria-selected={on}
                aria-controls={on ? panelId(tab.key) : undefined}
                tabIndex={on ? 0 : -1}
                onClick={() => onSelect(tab.key)}
                className={cn(
                  "rounded-[14px] px-5 pt-3 pb-2.5 text-[13px] font-extrabold tracking-[0.12em] whitespace-nowrap transition-colors",
                  on ? "bg-red text-white" : "text-ox hover:bg-yolk",
                )}
              >
                {tab.label}
                {tab.mark && (
                  <span
                    title={tab.mark.label}
                    className={cn(
                      "ms-2 inline-block size-2.5 rounded-full border-2 border-ox align-[1px]",
                      tab.mark.urgent ? "bg-red" : "bg-yolk",
                      tab.mark.urgent && on && "border-white",
                    )}
                  >
                    <span className="sr-only">{tab.mark.label}</span>
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
