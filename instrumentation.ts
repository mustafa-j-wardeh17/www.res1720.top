/**
 * Runs once when the server starts. Starts the background payment check
 * (lib/orders/payments.ts → `sweepPayments`) every two minutes: it settles card
 * payments whose news never arrived and closes card orders nobody paid for. The
 * same timer resumes newsletter emails a restart cut off (lib/mailing.ts).
 *
 * Needs a server that stays up, like `next start` on the VPS. On a host that
 * only wakes for requests, call /api/cron/payments from a scheduler instead.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;

  // `next dev` can run this again after an edit; one timer is enough.
  const state = globalThis as { paymentSweep?: ReturnType<typeof setInterval> };
  if (state.paymentSweep) return;

  const { sweepSoon } = await import("./lib/orders/payments");
  // Newsletter emails cut off by a restart carry on where they stopped.
  const { sweepCampaigns } = await import("./lib/mailing");
  const sweep = () => {
    void sweepSoon();
    sweepCampaigns().catch((error) => console.error("Campaign sweep failed:", error));
  };
  state.paymentSweep = setInterval(sweep, 2 * 60_000);
  // Never the reason the process stays alive.
  state.paymentSweep.unref?.();
  // A first look shortly after starting: the server may be back from a power cut.
  setTimeout(sweep, 20_000).unref?.();
}
