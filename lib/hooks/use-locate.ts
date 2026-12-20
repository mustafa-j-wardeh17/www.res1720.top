"use client";

import { useCallback, useRef, useState } from "react";
import type { GeoPoint } from "@/lib/store/customer";

/**
 * "Use my location", done carefully. A phone's first fix is often a guess from
 * the network, hundreds of metres off, and here GPS is frequently worse than
 * elsewhere. So this listens for a while and keeps the best reading, stopping
 * early once one is good enough. The pin only ever helps the driver: the area
 * and the written address are still what the order goes by.
 */

const GOOD_ENOUGH = 25; // metres
const LISTEN_FOR = 12_000;

export type LocateError = "denied" | "unavailable" | "insecure" | "outside";

/** Roughly Palestine and its neighbours; anything else is a wrong reading. */
const inRegion = ({ lat, lng }: GeoPoint) =>
  lat >= 29 && lat <= 34 && lng >= 34 && lng <= 36.5;

export function useLocate() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<LocateError | null>(null);
  const stop = useRef<() => void>(() => {});

  const locate = useCallback(
    (onFix: (point: GeoPoint) => void) => {
      setError(null);
      if (!window.isSecureContext || !("geolocation" in navigator)) {
        setError(window.isSecureContext ? "unavailable" : "insecure");
        return;
      }
      stop.current();
      setBusy(true);

      let best: GeoPoint | null = null;
      let watch = 0;
      let timer = 0;
      const finish = (failure?: LocateError) => {
        navigator.geolocation.clearWatch(watch);
        window.clearTimeout(timer);
        stop.current = () => {};
        setBusy(false);
        if (best && inRegion(best)) onFix(best);
        else setError(best ? "outside" : (failure ?? "unavailable"));
      };

      watch = navigator.geolocation.watchPosition(
        ({ coords }) => {
          const point = {
            lat: Number(coords.latitude.toFixed(6)),
            lng: Number(coords.longitude.toFixed(6)),
            accuracy: Math.max(1, Math.round(coords.accuracy)),
          };
          if (!best || point.accuracy < best.accuracy) best = point;
          if (best.accuracy <= GOOD_ENOUGH) finish();
        },
        (failure) => {
          if (failure.code === failure.PERMISSION_DENIED) finish("denied");
          // Timeouts and lost signals: keep listening until the time is up.
        },
        { enableHighAccuracy: true, maximumAge: 0, timeout: LISTEN_FOR },
      );
      timer = window.setTimeout(() => finish(), LISTEN_FOR);
      stop.current = () => {
        navigator.geolocation.clearWatch(watch);
        window.clearTimeout(timer);
        setBusy(false);
      };
    },
    [],
  );

  return { locate, busy, error, cancel: () => stop.current() };
}

/** Opens the pin in the customer's or driver's map app. */
export const mapLink = ({ lat, lng }: { lat: number; lng: number }) =>
  `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
