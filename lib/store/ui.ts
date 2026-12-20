"use client";

import { create } from "zustand";

interface UiState {
  toast: string;
  /** Bumped on every push so repeated identical toasts still re-animate. */
  toastKey: number;
  pushToast: (message: string) => void;
  clearToast: () => void;
}

/** Transient, session-only interface state. Never persisted. */
export const useUi = create<UiState>()((set) => ({
  toast: "",
  toastKey: 0,
  pushToast: (message) =>
    set((s) => ({ toast: message, toastKey: s.toastKey + 1 })),
  clearToast: () => set({ toast: "" }),
}));
