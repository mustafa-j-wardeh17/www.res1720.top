"use client";

import { useId } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useWatch } from "react-hook-form";
import type { SectionDef, TabDef } from "@/lib/page-settings";
import { cn, formatNumber } from "@/lib/utils";
import { CheckIcon, ChevronIcon, SearchIcon } from "@/components/ui/icons";
import { StatusPill } from "@/components/admin/ui";
import { useAccess } from "./access";
import { useEditor } from "./editor";
import { FieldView } from "./fields";
import { basePath, cardId } from "./form-state";
import { useValue } from "./inputs";

type Source = NonNullable<SectionDef["from"]>;

/** One card: a header that is always there, and its inputs. */
export function SectionCard({
  tab,
  section,
  index,
  state,
  open,
  onToggle,
  onOpenSource,
}: {
  tab: TabDef;
  section: SectionDef;
  index: number;
  state?: "edited" | "wrong";
  open: boolean;
  onToggle: () => void;
  /** Jump to the tab a shared section is written on. */
  onOpenSource: (source: Source) => void;
}) {
  const t = useTranslations("admin.cust");
  const locale = useLocale();
  const baseId = useId();
  const base = basePath(tab.key, section);
  // Undefined on the cards that are not a section of a page.
  const visible = useWatch({ name: `${base}.visible` }) as boolean | undefined;
  const name = t(`sections.${section.key}`);
  const { from, alsoOn } = section;

  return (
    <section
      id={cardId(tab.key, section)}
      aria-labelledby={`${baseId}-title`}
      className="min-w-0 scroll-mt-28 overflow-hidden rounded-3xl border-4 border-ox bg-cream2 sh-6"
    >
      {/* The title's button stretches over the whole bar, so the bar is the
          target; the checkbox sits above it and keeps its own clicks. */}
      <header
        className={cn(
          "relative flex flex-wrap items-center gap-x-4 gap-y-2.5 px-[clamp(14px,1.8vw,22px)] py-3.5 transition-colors has-[button:focus-visible]:bg-yolk has-[button:hover]:bg-yolk/45",
          open && "border-b-4 border-ox bg-yolk/45",
        )}
      >
        <span
          aria-hidden
          className={cn(
            "display grid size-10 flex-none place-items-center rounded-full border-[3px] border-ox text-[19px] leading-none",
            section.key === "seo" ? "bg-yolk text-ox" : "pt-1",
            section.key !== "seo" &&
              (visible === false ? "bg-cream text-mut" : "bg-red text-white"),
          )}
        >
          {section.key === "seo" ? (
            <SearchIcon className="size-[18px]" />
          ) : (
            formatNumber(index + 1, locale)
          )}
        </span>

        <h3
          id={`${baseId}-title`}
          className={cn(
            "display min-w-0 flex-1 basis-0 sm:basis-[140px] text-[24px] leading-none text-ox",
            visible === false && "opacity-55",
          )}
        >
          <button
            type="button"
            aria-expanded={open}
            aria-controls={`${baseId}-body`}
            onClick={onToggle}
            className="text-start after:absolute after:inset-0"
          >
            {name}
          </button>
        </h3>

        {state && (
          <span
            className={cn(
              "rounded-full border-[2.5px] border-ox px-2.5 pt-1.5 pb-1 text-[10.5px] leading-none font-extrabold tracking-[0.12em]",
              state === "wrong" ? "bg-red text-white" : "bg-yolk text-ox",
            )}
          >
            {t(state === "wrong" ? "needsFixing" : "edited")}
          </span>
        )}

        {visible === false && (
          <span className="max-sm:hidden">
            <StatusPill live={false} label={t("hidden")} />
          </span>
        )}

        {visible !== undefined && (
          <ShowSwitch
            name={`${base}.visible`}
            label={t("show")}
            context={name}
            // On a phone it takes a line of its own, under title and arrow.
            className="relative z-[1] max-sm:order-1 max-sm:w-full"
          />
        )}

        <span
          aria-hidden
          className={cn(
            "pointer-events-none grid size-9 flex-none place-items-center rounded-full border-[3px] border-ox transition-[transform,background-color] duration-300",
            open ? "rotate-180 bg-red text-white" : "bg-yolk text-ox",
          )}
        >
          <ChevronIcon className="size-4" />
        </span>
      </header>

      {open && (
        <div
          id={`${baseId}-body`}
          className="grid animate-[pop_0.25s_ease_both] grid-cols-1 gap-5 p-[clamp(16px,2vw,26px)]"
        >
          {section.hint && (
            <p className="max-w-[680px] text-[13.5px] leading-relaxed font-semibold text-body">
              {t(`hints.${section.hint}`)}
            </p>
          )}

          {alsoOn && (
            <div className="rounded-[18px] border-[3px] border-dashed border-ox bg-cream px-4 py-3.5">
              <ShowSwitch
                name={`${alsoOn.page}.${alsoOn.key}.visible`}
                label={t(`alsoOn.${alsoOn.page}`)}
                context={name}
              />
            </div>
          )}

          {from && (
            <div className="grid justify-items-start gap-4">
              <p className="max-w-[560px] text-[14px] leading-relaxed font-semibold text-body">
                {t("shared", { page: t(`pages.${from.page}`) })}
              </p>
              <button
                type="button"
                onClick={() => onOpenSource(from)}
                className="btn btn-sm bg-yolk text-ox sh-4 hover:bg-ox hover:text-yolk"
              >
                {t("openSource")}
              </button>
            </div>
          )}

          {section.fields.map((field, i) => (
            <FieldView key={i} field={field} base={base} />
          ))}

          {section.key === "seo" && (
            <SearchPreview base={base} path={tab.path} />
          )}
        </div>
      )}
    </section>
  );
}

/** How a page looks among search results, in both languages. */
function SearchPreview({ base, path }: { base: string; path: string }) {
  const t = useTranslations("admin.cust");
  const { siteHost } = useEditor();
  const values = useWatch({
    name: ["titleEn", "descriptionEn", "titleAr", "descriptionAr"].map(
      (name) => `${base}.${name}`,
    ),
  }) as string[];

  return (
    <div className="grid gap-[7px]">
      <span className="field-label">{t("preview")}</span>
      <div className="grid gap-3.5 [grid-template-columns:repeat(auto-fit,minmax(min(230px,100%),1fr))]">
        {(["en", "ar"] as const).map((lang, i) => (
          <div
            key={lang}
            lang={lang}
            dir={lang === "ar" ? "rtl" : "ltr"}
            className="min-w-0 rounded-[18px] border-[3px] border-ox/25 bg-white p-4"
          >
            <bdi dir="ltr" className="block truncate text-[12px] text-mut">
              {siteHost} › {lang}
              {path === "/" ? "" : ` › ${path.slice(1)}`}
            </bdi>
            <p className="mt-1 line-clamp-1 text-[17px] leading-snug font-bold text-red">
              {values[i * 2]}
            </p>
            <p className="mt-1 line-clamp-2 text-[13px] leading-normal text-body">
              {values[i * 2 + 1]}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

/** The "Show in page" checkbox. */
function ShowSwitch({
  name,
  label,
  context,
  className,
}: {
  name: string;
  label: string;
  /** Section name, for anyone who hears the checkbox without its card. */
  context: string;
  className?: string;
}) {
  const [checked, setChecked] = useValue<boolean>(name);
  const { edit } = useAccess();
  return (
    <label
      className={cn(
        "inline-flex items-center gap-2.5 text-[12px] font-extrabold tracking-[0.1em] text-ox",
        edit ? "cursor-pointer" : "opacity-60",
        className,
      )}
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={!edit}
        onChange={(event) => setChecked(event.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden
        className="grid size-[26px] flex-none place-items-center rounded-[9px] border-[3px] border-ox bg-white text-transparent transition-colors peer-checked:bg-grass peer-checked:text-ox peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-red"
      >
        <CheckIcon className="size-[15px]" />
      </span>
      {label}
      <span className="sr-only"> — {context}</span>
    </label>
  );
}
