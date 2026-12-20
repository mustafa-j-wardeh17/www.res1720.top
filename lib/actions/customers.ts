"use server";

import { z } from "zod";
import { adminAllowed, requirePermission } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { orderScopeWhere } from "@/lib/branches/where";
import type { Result } from "./result";

const customerSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().trim().min(2).max(60),
  /** Off each of their future orders. */
  discountPercent: z.number().int().min(0).max(90),
  notes: z.string().trim().max(500),
});

/** The shop's own notes about a customer, and their personal discount. */
export async function updateCustomer(
  input: z.input<typeof customerSchema>,
): Promise<Result> {
  const user = await requirePermission("customers", "edit");
  if (!(await adminAllowed())) return { error: "throttled" };
  const parsed = customerSchema.safeParse(input);
  if (!parsed.success) return { error: "invalid", field: String(parsed.error.issues[0]?.path[0] ?? "") || undefined };
  const { id, name, discountPercent, notes } = parsed.data;
  const changed = await prisma.customer.updateMany({
    // Only customers of the person's own branches.
    where: {
      id,
      ...(!user.branches.all && {
        orders: { some: orderScopeWhere(user.branches) },
      }),
    },
    data: { name, discountPercent, notes: notes || null },
  });
  return changed.count ? {} : { error: "notFound" };
}
