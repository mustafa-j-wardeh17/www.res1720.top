import { z } from "zod";
import { cleanText, hasMarkup } from "./safe-text";
import { normalizePhone } from "@/lib/phone";

/**
 * What the checkout page sends when the customer places an order. The browser
 * checks it to show messages beside the fields; the server checks it again,
 * and works out every price itself — `expectedTotal` is only there to notice
 * that a price changed while the customer was looking.
 */

/**
 * Characters no name or note needs: control codes and direction overrides.
 * Newlines become spaces; the rest is the shared rule (./safe-text.ts).
 */
const clean = (value: string) =>
  cleanText(value).replace(/\s*\n\s*/g, " ").trim();
const plain = (value: string) => !hasMarkup(value);

export const NAME_MAX = 60;
export const ADDRESS_MAX = 300;
export const NOTES_MAX = 300;
export const LINES_MAX = 40;
export const QTY_MAX = 50;

export const orderDraftSchema = z
  .object({
    /** Chosen by the browser for this one order; see `Order.idempotencyKey`. */
    key: z.string().regex(/^[A-Za-z0-9-]{16,64}$/),
    locale: z.enum(["ar", "en"]),
    lines: z
      .array(
        z.object({
          key: z.string().min(1).max(200),
          qty: z.number().int().min(1).max(QTY_MAX),
        }),
      )
      .min(1)
      .max(LINES_MAX),
    name: z
      .string()
      .transform(clean)
      .pipe(z.string().min(2).max(NAME_MAX).refine(plain, "noMarkup")),
    phone: z
      .string()
      .max(40)
      .transform((value, ctx) => {
        const phone = normalizePhone(value);
        if (!phone) {
          ctx.addIssue({ code: "custom", message: "phoneInvalid" });
          return z.NEVER;
        }
        return phone;
      }),
    type: z.enum(["delivery", "pickup"]),
    areaId: z.number().int().positive().nullable(),
    /**
     * The branch the customer picked: for pickup, and for a delivery area left
     * to the nearest branch. The server decides in the end (lib/branches/route.ts).
     */
    branchId: z
      .number()
      .int()
      .positive()
      .nullish()
      .transform((value) => value ?? null),
    address: z
      .string()
      .max(ADDRESS_MAX * 2)
      .transform(clean)
      .refine(plain, "noMarkup"),
    /** From the phone's location, to help the driver. Roughly the region. */
    location: z
      .object({
        lat: z.number().min(29).max(34),
        lng: z.number().min(34).max(36.5),
        accuracy: z.number().min(0).max(1_000_000),
      })
      .nullable(),
    /** "asap", or the start of a slot (ms). */
    when: z.union([z.literal("asap"), z.number().int().positive()]),
    notes: z
      .string()
      .max(NOTES_MAX * 2)
      .transform(clean)
      .refine(plain, "noMarkup"),
    payment: z.enum(["cash", "card"]),
    /** Agorot, as the page showed it. */
    expectedTotal: z.number().int().min(0),
  })
  .superRefine((draft, ctx) => {
    if (draft.type !== "delivery") return;
    if (draft.areaId === null) {
      ctx.addIssue({ code: "custom", path: ["areaId"], message: "areaRequired" });
    }
    if (draft.address.length < 6) {
      ctx.addIssue({ code: "custom", path: ["address"], message: "addrShort" });
    }
    if (draft.address.length > ADDRESS_MAX) {
      ctx.addIssue({ code: "custom", path: ["address"], message: "addrLong" });
    }
  })
  .refine((draft) => draft.notes.length <= NOTES_MAX, {
    path: ["notes"],
    message: "notesLong",
  });

export type OrderDraft = z.input<typeof orderDraftSchema>;
export type CleanOrderDraft = z.output<typeof orderDraftSchema>;

/** What can go wrong, as keys of `checkout.errors`. */
export type CheckoutError =
  | "invalid"
  | "throttled"
  /** The owner switched online orders off. */
  | "paused"
  /** "As soon as possible" while the shop is closed. */
  | "closedNow"
  | "slotGone"
  | "areaGone"
  | "pickupOff"
  /** The branch picked closed, or stopped taking this kind of order. */
  | "branchGone"
  | "cashOff"
  | "cardOff"
  /** Something in the bag is no longer on the menu. */
  | "itemsGone"
  /** The total is not what the page showed: see `total`. */
  | "priceChanged"
  /** Lahza cannot take less than this. */
  | "tooSmall"
  | "server";

export type PlaceResult =
  | {
      ok: true;
      /** The customer's page for the order. */
      path: string;
      orderId: number;
      /** Lahza's payment page, for a card order. */
      redirect: string | null;
    }
  | {
      ok: false;
      error: CheckoutError;
      field?: string;
      /** The real total, with `priceChanged`. */
      total?: number;
    };
