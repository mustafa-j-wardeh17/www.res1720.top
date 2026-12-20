"use client";

import { createContext, useContext } from "react";
import { isAllowed, type Action, type Resource } from "@/lib/auth/permissions";
import type { CurrentUser } from "@/lib/auth/session";

const CurrentUserContext = createContext<CurrentUser | null>(null);

/** Filled once by the dashboard layout. */
export function CurrentUserProvider({
  user,
  children,
}: {
  user: CurrentUser;
  children: React.ReactNode;
}) {
  return <CurrentUserContext value={user}>{children}</CurrentUserContext>;
}

export function useCurrentUser(): CurrentUser {
  const user = useContext(CurrentUserContext);
  if (!user) throw new Error("useCurrentUser needs the dashboard layout.");
  return user;
}

/**
 * `const can = useCan(); can("products", "edit")` — for leaving out buttons
 * that would be refused. Hiding is not protecting: the server checks again.
 */
export function useCan() {
  const user = useCurrentUser();
  return (resource: Resource, action: Action) =>
    isAllowed(user, resource, action);
}
