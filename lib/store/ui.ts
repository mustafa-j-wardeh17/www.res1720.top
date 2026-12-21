"use client";

import { create } from "zustand";

interface UiState {
  toast: string;
  /** Bumped on every push so repeated identical toasts still re-animate. */
  toastKey: number;
  pushToast: (message: string) => void;
  clearToast: () => void;

  /** The product whose sheet is open (components/site/product-sheet.tsx). */
  sheet: string | null;
  /** Whether opening it added a history entry, which closing then takes back. */
  sheetPushed: boolean;
  openProduct: (id: string) => void;
  closeProduct: () => void;
}

/** The product sheet's place in the address: /menu?item=12. */
export const SHEET_PARAM = "item";

/** Transient, session-only interface state. Never persisted. */
export const useUi = create<UiState>()((set, get) => ({
  toast: "",
  toastKey: 0,
  pushToast: (message) =>
    set((s) => ({ toast: message, toastKey: s.toastKey + 1 })),
  clearToast: () => set({ toast: "" }),

  sheet: null,
  sheetPushed: false,
  openProduct: (id) => {
    if (get().sheet === id) return;
    // A history entry of its own, so the phone's back button or gesture
    // closes the sheet instead of leaving the page.
    const url = new URL(window.location.href);
    url.searchParams.set(SHEET_PARAM, id);
    const pushed = !get().sheet;
    if (pushed) window.history.pushState(null, "", url);
    else window.history.replaceState(null, "", url);
    set((s) => ({ sheet: id, sheetPushed: s.sheetPushed || pushed }));
  },
  closeProduct: () => {
    const { sheet, sheetPushed } = get();
    if (!sheet) return;
    set({ sheet: null, sheetPushed: false });
    if (sheetPushed) {
      window.history.back();
    } else {
      // Opened from a shared link: there is no entry of ours to go back over.
      const url = new URL(window.location.href);
      url.searchParams.delete(SHEET_PARAM);
      window.history.replaceState(null, "", url);
    }
  },
}));
