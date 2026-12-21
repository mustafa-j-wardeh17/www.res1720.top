"use client";

import { useLayoutEffect } from "react";
import { useMotion } from "@/components/site/motion-provider";


export function LoaderTop() {
  const { scrollTo } = useMotion();
  useLayoutEffect(() => {
    if (window.scrollY === 0) return;
    scrollTo(0, { smooth: false });
    if (window.scrollY !== 0) window.scrollTo({ top: 0, behavior: "instant" });
  }, [scrollTo]);
  return null;
}
