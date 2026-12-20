"use client";

import { useMotionMark } from "@/components/site/motion-provider";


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
