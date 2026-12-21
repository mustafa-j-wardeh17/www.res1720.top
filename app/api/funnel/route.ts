import { headers } from "next/headers";
import { countStep } from "@/lib/funnel";
import { FUNNEL_STEPS } from "@/lib/funnel-steps";
import { allowed } from "@/lib/auth/request";
import type { FunnelStep } from "@/lib/generated/prisma/enums";

/**
 * POST /api/funnel {"step":"add"} — one more visit reached a step of the way
 * to an order (lib/funnel-client.ts). From this site's own pages only, and a
 * handful per visitor, so the counts cannot be pumped. Throttled by proxy.ts
 * as well, like every API route.
 */
export async function POST(request: Request) {
  const list = await headers();
  // Browsers say where a request comes from; a page elsewhere cannot count.
  const site = list.get("sec-fetch-site");
  if (site && site !== "same-origin") return new Response(null, { status: 403 });

  let step: unknown;
  try {
    ({ step } = await request.json());
  } catch {
    return new Response(null, { status: 400 });
  }
  if (!FUNNEL_STEPS.includes(step as FunnelStep)) {
    return new Response(null, { status: 400 });
  }
  if (!(await allowed(["funnel"]))) return new Response(null, { status: 429 });

  await countStep(step as FunnelStep);
  return new Response(null, { status: 204 });
}
