"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { OrderDraft } from "@/lib/schemas/checkout";

/**
 * The customer's own details, kept in their browser only. There are no
 * customer accounts: what the shop knows about a customer is their orders,
 * filed under their phone number. Whatever is here just saves typing next time.
 */

export interface GeoPoint {
  lat: number;
  lng: number;
  /** Metres, as the phone reported it. */
  accuracy: number;
}

export interface SavedAddress {
  id: string;
  /** "Home", "Work", or the customer's own word. */
  label: string;
  areaId: number | null;
  /** Street, building, floor, landmark. */
  details: string;
  location: GeoPoint | null;
}

export interface RecentOrder {
  id: number;
  /** The order's own page, with its secret. */
  path: string;
  /** ISO. */
  at: string;
  /** Agorot. */
  total: number;
  /** The bag as it was sent (cart line key → quantity), for "order again".
      Only on this phone, and only for orders placed from it. */
  items?: Record<string, number>;
}

/**
 * An order on its way to the server. Kept until the server answers, so a
 * dropped connection or a phone that died mid-checkout can find out whether
 * the order went through, instead of placing it twice.
 */
export interface PendingOrder {
  draft: OrderDraft;
  at: number;
}

interface CustomerState {
  name: string;
  phone: string;
  addresses: SavedAddress[];
  /** The address used last. */
  addressId: string | null;
  type: "delivery" | "pickup";
  payment: "cash" | "card";
  /** The branch picked last, for pickup. */
  branchId: number | null;
  orders: RecentOrder[];
  pending: PendingOrder | null;
  hydrated: boolean;

  setDetails: (
    patch: Partial<Pick<CustomerState, "name" | "phone" | "type" | "payment" | "branchId">>,
  ) => void;
  saveAddress: (address: SavedAddress) => void;
  removeAddress: (id: string) => void;
  pickAddress: (id: string | null) => void;
  rememberOrder: (order: RecentOrder) => void;
  setPending: (pending: PendingOrder | null) => void;
  markHydrated: () => void;
}

const MAX_ADDRESSES = 8;
const MAX_ORDERS = 12;

export const newId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;

const text = (value: unknown, max: number) =>
  typeof value === "string" ? value.slice(0, max) : undefined;
const list = <T,>(value: unknown, ok: (item: unknown) => item is T, max: number) =>
  Array.isArray(value) ? value.filter(ok).slice(0, max) : undefined;

const isAddress = (a: unknown): a is SavedAddress => {
  const x = a as SavedAddress;
  return (
    !!x &&
    typeof x.id === "string" &&
    typeof x.label === "string" &&
    typeof x.details === "string" &&
    (x.areaId === null || typeof x.areaId === "number") &&
    (x.location === null ||
      (typeof x.location === "object" &&
        Number.isFinite(x.location.lat) &&
        Number.isFinite(x.location.lng)))
  );
};
const isBag = (items: unknown): items is Record<string, number> =>
  !!items &&
  typeof items === "object" &&
  Object.entries(items).length <= 60 &&
  Object.entries(items).every(
    ([key, qty]) =>
      /^[0-9]{1,10}(:[0-9]{1,10}){0,10}$/.test(key) &&
      Number.isInteger(qty) &&
      qty > 0 &&
      qty < 100,
  );

const isOrder = (o: unknown): o is RecentOrder => {
  const x = o as RecentOrder;
  return (
    !!x &&
    Number.isInteger(x.id) &&
    typeof x.path === "string" &&
    /^\/(ar|en)\/order\/[A-Za-z0-9_-]{32}$/.test(x.path) &&
    typeof x.at === "string" &&
    Number.isFinite(x.total) &&
    (x.items === undefined || isBag(x.items))
  );
};

function readSaved(saved: unknown): Partial<CustomerState> {
  if (!saved || typeof saved !== "object") return {};
  const s = saved as Record<string, unknown>;
  const pending = s.pending as PendingOrder | null;
  return Object.fromEntries(
    Object.entries({
      name: text(s.name, 60),
      phone: text(s.phone, 20),
      addresses: list(s.addresses, isAddress, MAX_ADDRESSES),
      addressId: typeof s.addressId === "string" ? s.addressId : null,
      type: s.type === "pickup" ? "pickup" : "delivery",
      payment: s.payment === "card" ? "card" : "cash",
      branchId:
        typeof s.branchId === "number" && Number.isInteger(s.branchId) && s.branchId > 0
          ? s.branchId
          : null,
      orders: list(s.orders, isOrder, MAX_ORDERS),
      pending:
        pending && typeof pending === "object" && typeof pending.at === "number" && pending.draft
          ? pending
          : null,
    }).filter(([, v]) => v !== undefined),
  ) as Partial<CustomerState>;
}

export const useCustomer = create<CustomerState>()(
  persist(
    (set) => ({
      name: "",
      phone: "",
      addresses: [],
      addressId: null,
      type: "delivery",
      payment: "cash",
      branchId: null,
      orders: [],
      pending: null,
      hydrated: false,

      setDetails: (patch) => set(patch),
      saveAddress: (address) =>
        set((s) => {
          const others = s.addresses.filter((a) => a.id !== address.id);
          const at = s.addresses.findIndex((a) => a.id === address.id);
          const addresses =
            at === -1
              ? [address, ...others].slice(0, MAX_ADDRESSES)
              : s.addresses.map((a) => (a.id === address.id ? address : a));
          return { addresses, addressId: address.id };
        }),
      removeAddress: (id) =>
        set((s) => ({
          addresses: s.addresses.filter((a) => a.id !== id),
          addressId: s.addressId === id ? null : s.addressId,
        })),
      pickAddress: (id) => set({ addressId: id }),
      rememberOrder: (order) =>
        set((s) => {
          // The order page remembers it again without the bag: keep the bag.
          const before = s.orders.find((o) => o.id === order.id);
          const items = order.items ?? before?.items;
          return {
            orders: [
              { ...order, ...(items && { items }) },
              ...s.orders.filter((o) => o.id !== order.id),
            ].slice(0, MAX_ORDERS),
          };
        }),
      setPending: (pending) => set({ pending }),
      markHydrated: () => set({ hydrated: true }),
    }),
    {
      name: "sf_customer",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: ({ hydrated: _, ...rest }) => {
        void _;
        return Object.fromEntries(
          Object.entries(rest).filter(([, v]) => typeof v !== "function"),
        ) as Partial<CustomerState>;
      },
      // What comes back from the browser is whatever was left there, by an
      // older version of the site or by hand: keep only what has the right shape.
      merge: (saved, current) => ({ ...current, ...readSaved(saved) }),
      // Not `useCustomer.setState`: localStorage answers at once, so this runs
      // while `useCustomer` itself is still being created.
      onRehydrateStorage: () => (state) => state?.markHydrated(),
    },
  ),
);
