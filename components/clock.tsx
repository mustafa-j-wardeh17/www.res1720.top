"use client";

import { createContext, useContext, useSyncExternalStore } from "react";

// we will use it tp prevent hydration errors because the difference between server time and client site
// and to prevent memory leak because of usage tens of setInterval

const ServerTime = createContext(0);


// ClockProvider servertime value is the value of time from the server so pass the clock time to all components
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
