import { cn } from "@/lib/utils";

/** The card every settings tab is made of. */
export function Panel({
  title,
  subtitle,
  aside,
  className,
  children,
}: {
  title: string;
  subtitle?: string;
  /** Sits at the end of the title's line. */
  aside?: React.ReactNode;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <section
      className={cn(
        "min-w-0 rounded-3xl border-4 border-ox bg-cream2 p-[clamp(18px,2vw,26px)] sh-6",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="display text-[26px] leading-none text-ox">{title}</h2>
        {aside}
      </div>
      {subtitle && (
        <p className="mt-2 max-w-[600px] text-[13.5px] leading-relaxed font-semibold text-body">
          {subtitle}
        </p>
      )}
      {children && <div className="mt-5">{children}</div>}
    </section>
  );
}
