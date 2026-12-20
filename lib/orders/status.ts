import type { OrderStatus, OrderType } from "@/lib/generated/prisma/enums";

/**
 * The way an order moves through the shop. Shared by the console, which offers
 * the next steps as buttons, and the server, which refuses anything else.
 */

export const ORDER_STATUSES: OrderStatus[] = [
  "awaitingPayment",
  "new",
  "preparing",
  "outForDelivery",
  "ready",
  "completed",
  "cancelled",
];

/** The kitchen's to-do list. */
export const ACTIVE_STATUSES: OrderStatus[] = [
  "new",
  "preparing",
  "outForDelivery",
  "ready",
];

export function flowOf(type: OrderType): OrderStatus[] {
  return type === "delivery"
    ? ["new", "preparing", "outForDelivery", "completed"]
    : ["new", "preparing", "ready", "completed"];
}

/**
 * Where an order can go from here: any later step (a busy kitchen skips
 * buttons), one step back (a mis-tap), or cancelled. A card order that is not
 * paid can only be cancelled: it must not reach the kitchen unpaid.
 */
export function allowedMoves(type: OrderType, from: OrderStatus): OrderStatus[] {
  if (from === "awaitingPayment") return ["cancelled"];
  if (from === "completed" || from === "cancelled") return [];
  const flow = flowOf(type);
  const at = flow.indexOf(from);
  return [
    ...flow.slice(at + 1),
    ...(at > 0 ? [flow[at - 1]] : []),
    "cancelled",
  ];
}

/** Chip colours. */
export const STATUS_TONE: Record<OrderStatus, string> = {
  awaitingPayment: "bg-white text-ox border-dashed",
  new: "bg-yolk text-ox",
  preparing: "bg-red text-white",
  outForDelivery: "bg-lime text-ox",
  ready: "bg-lime text-ox",
  completed: "bg-mint text-ox",
  cancelled: "bg-cream text-mut line-through",
};
