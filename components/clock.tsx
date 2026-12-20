"use client";

import { createContext, useContext, useSyncExternalStore } from "react";

/**
 * One clock for every "today · 7:42 PM" label, ticking each half minute.
 *
 * The server renders with its own time; while hydrating, React reads that same
 * time back from `ClockProvider`, so the first client render matches the
 * server's to the letter. It moves to the phone's clock straight after.
 */

const ServerTime = createContext(0);

export function ClockProvider({
  now,
  children,
}: {
  now: number;
  children: React.ReactNode;
}) {
  return <ServerTime value={now}>{children}</ServerTime>;
}

let now = 0;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!timer) {
    timer = setInterval(() => {
      now = Date.now();
      listeners.forEach((l) => l());
    }, 30_000);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      clearInterval(timer);
      timer = undefined;
      now = 0;
    }
  };
}

function snapshot() {
  if (!now) now = Date.now();
  return now;
}

/** Milliseconds since 1970, the same on server and client while hydrating. */
export function useNow(): number {
  const server = useContext(ServerTime);
  return useSyncExternalStore(subscribe, snapshot, () => server || Date.now());
}
