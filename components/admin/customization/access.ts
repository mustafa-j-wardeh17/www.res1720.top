"use client";

import { createContext, useContext } from "react";
import type { Grant } from "@/lib/auth/permissions";

/** What may be done with the fields below this point of the form. */
export type Access = Omit<Grant, "read">;

export const AccessContext = createContext<Access>({
  write: false,
  edit: false,
  delete: false,
});

export const useAccess = () => useContext(AccessContext);
