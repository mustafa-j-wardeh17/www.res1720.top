import { NextResponse, type NextRequest } from "next/server";
import { refreshOrderPayments } from "@/lib/orders/payments";
import { orderIdByToken } from "@/lib/orders/track";
import { prisma } from "@/lib/prisma";

/**
 * What the order's page polls: just enough to know whether to reload. While
 * a card payment is open it also asks Lahza, at most every eight seconds per
 * payment, however many tabs are polling.
 */
export async function GET(
  _request: NextRequest,
  { params }: RouteContext<"/api/orders/[token]">,
) {
  const { token } = await params;
  const id = await orderIdByToken(token);
  if (!id) return NextResponse.json({ ok: false }, { status: 404 });

  const before = await prisma.order.findUniqueOrThrow({
    where: { id },
    select: { status: true },
  });
  if (before.status === "awaitingPayment") {
    await refreshOrderPayments(id, { notCheckedFor: 8_000 }).catch((error) =>
      console.error("Payment check failed:", error),
    );
  }
  const order = await prisma.order.findUniqueOrThrow({
    where: { id },
    select: {
      status: true,
      paymentStatus: true,
      updatedAt: true,
      payments: { orderBy: { id: "desc" }, take: 1, select: { status: true } },
    },
  });
  return NextResponse.json(
    {
      ok: true,
      version: `${order.status}|${order.paymentStatus}|${order.payments[0]?.status ?? ""}|${order.updatedAt.getTime()}`,
      status: order.status,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
