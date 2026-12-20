import { cn } from "@/lib/utils";

/**
 * The eyebrow pill that opens almost every section.
 *
 * Tones are named for where they sit rather than for their colour, so a section
 * that changes background does not need its kicker rewritten.
 */
const KICKER_TONES = {
  /** Solid ox on a light background. */
  ink: "bg-ox text-yolk",
  inkCream: "bg-ox text-cream",
  /** Red chip with an ink outline — the loudest one. */
  red: "bg-red text-white border-[3px] border-ox sh-3",
  yolk: "bg-yolk text-ox border-[3px] border-ox sh-3",
  amber: "bg-amber text-ox border-[3px] border-ox sh-3",
  /** Sits on the dark reviews band, so it outlines in cream. */
  onDark: "bg-yolk text-ox border-[3px] border-cream",
} as const;

export function Kicker({
  tone = "red",
  tilt = "left",
  className,
  children,
}: {
  tone?: keyof typeof KICKER_TONES;
  tilt?: "left" | "right" | "none";
  className?: string;
  children: React.ReactNode;
}) {
  // The owner may leave a badge empty.
  if (!children) return null;
  return (
    <div
      className={cn(
        "kicker",
        KICKER_TONES[tone],
        tilt === "left" && "-rotate-2",
        tilt === "right" && "rotate-2",
        className,
      )}
    >
      {children}
    </div>
  );
}

// Client components (they hand themselves to the motion layer through a ref),
// re-exported here so every section keeps importing them from one place.
export { Reveal, Parallax } from "@/components/site/motion-marks";

/** Dotted rule used to close out a label row. */
export function DashRule({ className }: { className?: string }) {
  return <span aria-hidden className={cn("rule-dash flex-1", className)} />;
}

/**
 * The scalloped divider that hands the hero over to the dark marquee band.
 * Deliberately wider than its parent so the curve never clips at the edges.
 */
export function WaveDivider() {
  return (
    <svg
      viewBox="0 0 1440 110"
      preserveAspectRatio="none"
      aria-hidden
      className="-mx-[60px] -mb-0.5 block h-[clamp(50px,7vw,110px)] w-[calc(100%+120px)]"
    >
      <path
        d="M0,60 C180,110 300,10 480,40 C660,70 780,0 960,30 C1140,60 1290,20 1440,55 L1440,120 L0,120 Z"
        fill="var(--color-ox)"
      />
    </svg>
  );
}
