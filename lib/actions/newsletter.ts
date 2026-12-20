"use server";

import { after } from "next/server";
import { getLocale } from "next-intl/server";
import { z } from "zod";
import { allowed, requestOrigin } from "@/lib/auth/request";
import { sendWelcome, subscribe, subscriberFromLink, unsubscribe } from "@/lib/mailing";
import { newsletterSchema } from "@/lib/schemas/site";
import { silent } from "./result";

export type NewsletterResult = { ok: true } | { ok: false; error: "invalid" | "throttled" | "server" };

/**
 * The home page's newsletter box. Answers the same whether the address was new
 * or already on the list, so the form cannot be used to find out who is.
 *
 * `website` is a field people never see (a honeypot): bots fill every box.
 */
export async function joinNewsletter(values: unknown, website?: unknown): Promise<NewsletterResult> {
  const parsed = newsletterSchema(silent).safeParse(values);
  if (!parsed.success) return { ok: false, error: "invalid" };
  if (typeof website === "string" && website.trim() !== "") return { ok: true };

  const email = parsed.data.email.toLowerCase();
  if (!(await allowed(["subscribe"], ["subscribeEmail", `email:${email}`]))) {
    return { ok: false, error: "throttled" };
  }

  try {
    const { ip } = await requestOrigin();
    const { outcome, id } = await subscribe({
      email,
      locale: await getLocale(),
      source: "home",
      ip,
    });
    if (outcome !== "already") {
      // After the answer: a slow mail server never holds the page up.
      after(() => sendWelcome(id).catch((error) => console.error("Welcome email failed:", error)));
    }
    return { ok: true };
  } catch (error) {
    console.error("Newsletter sign-up failed:", error);
    return { ok: false, error: "server" };
  }
}

/** The button on the /unsubscribe page. */
export async function leaveNewsletter(id: string, token: string): Promise<{ ok: boolean }> {
  if (!z.string().max(12).safeParse(id).success || !z.string().max(64).safeParse(token).success) {
    return { ok: false };
  }
  if (!(await allowed(["unsubscribe"]))) return { ok: false };
  const row = await subscriberFromLink(id, token);
  if (!row) return { ok: false };
  await unsubscribe(row.id);
  return { ok: true };
}
