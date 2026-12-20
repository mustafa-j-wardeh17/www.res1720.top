"use client";

import { useMotionMark } from "@/components/site/motion-provider";

/**
 * Marks a block for the GSAP entrance in MotionProvider. Kept as a component so
 * the contract lives in exactly one place. `data-reveal` stays on the element
 * as a label only: what wires it up is the ref (see `useMotionMark`).
 */
export function Reveal({
  as: Tag = "div",
  className,
  children,
  ...rest
}: {
  as?: "div" | "article" | "section" | "li";
  className?: string;
  children: React.ReactNode;
} & React.HTMLAttributes<HTMLElement>) {
  const mark = useMotionMark("reveal");
  return (
    <Tag ref={mark} data-reveal="1" className={className} {...rest}>
      {children}
    </Tag>
  );
}

/**
 * A decorative colour blob that drifts behind its section (`[data-sec]`) as the
 * page scrolls. `depth` is how far: 0.25 is a slow drift, 0.5 a quick one.
 * Position, size and colour come in through `className`.
 */
export function Parallax({
  depth,
  className,
}: {
  depth: number;
  className: string;
}) {
  const mark = useMotionMark("para");
  return (
    <div ref={mark} aria-hidden data-para={depth} className={className} />
  );
}
