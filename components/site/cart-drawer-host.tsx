"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useCart } from "@/lib/store/cart";

/** The drawer's code arrives when the bag is first opened. */
const loadDrawer = () => import("./cart-drawer");
const CartDrawer = dynamic(loadDrawer, { ssr: false });

/**
 * Mounts the cart drawer the first time it is wanted and keeps it from then
 * on (it slides away rather than vanishing). Fetches its code while the
 * browser is idle, so that first time is instant too.
 */
export function CartDrawerHost() {
  const open = useCart((s) => s.open);
  const [wanted, setWanted] = useState(false);
  if (open && !wanted) setWanted(true);

  useEffect(() => {
    const idle = window.requestIdleCallback?.(() => void loadDrawer(), { timeout: 5000 });
    return () => {
      if (idle) window.cancelIdleCallback?.(idle);
    };
  }, []);

  return wanted ? <CartDrawer /> : null;
}
