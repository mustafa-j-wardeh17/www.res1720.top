import type { FunnelStep } from "@/lib/generated/prisma/enums";

/** In the order a visit goes through them. */
export const FUNNEL_STEPS: FunnelStep[] = ["visit", "view", "add", "checkout"];
