"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Keeps unsaved work from being lost to a click on a link.
 *
 * Closing the tab or reloading gets the browser's own question. A link inside
 * the page is held back, and its address is in `wanted` until the person says
 * `stay` or `leave`.
 */
export function useLeaveGuard(unsaved: boolean) {
  const [wanted, setWanted] = useState<string>();
  const leaving = useRef(false);

  useEffect(() => {
    if (!unsaved) return;

    const onUnload = (event: BeforeUnloadEvent) => {
      if (!leaving.current) event.preventDefault();
    };
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element).closest("a");
      if (
        !link?.href ||
        link.origin !== window.location.origin ||
        // These open next to this page, not instead of it.
        (link.target && link.target !== "_self") ||
        event.button !== 0 ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      setWanted(link.href);
    };

    window.addEventListener("beforeunload", onUnload);
    // On the way down, before the router hears of it.
    window.addEventListener("click", onClick, { capture: true });
    return () => {
      window.removeEventListener("beforeunload", onUnload);
      window.removeEventListener("click", onClick, { capture: true });
    };
  }, [unsaved]);

  return {
    wanted,
    stay: () => setWanted(undefined),
    leave: () => {
      leaving.current = true;
      window.location.assign(wanted ?? window.location.href);
    },
  };
}
