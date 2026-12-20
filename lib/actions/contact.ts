"use server";

import { after } from "next/server";
import { getLocale } from "next-intl/server";
import { createTranslator } from "next-intl";
import { allowed, requestOrigin } from "@/lib/auth/request";
import { contactInbox, deliver, mailConfigured, renderEmail } from "@/lib/mail";
import { normalizePhone } from "@/lib/phone";
import { contactSchema } from "@/lib/schemas/site";
import en from "@/messages/en.json";
import ar from "@/messages/ar.json";
import { silent } from "./result";

export type ContactResult =
  | { ok: true }
  | { ok: false; error: "invalid" | "throttled" | "server" | "unavailable" };

/**
 * The contact form: the message goes to the shop's inbox (CONTACT_INBOX, or
 * CONTACT_EMAIL), with the visitor's email as Reply-To so the owner can simply
 * press Reply. A visitor who left an email also gets a short "we got it".
 *
 * `website` is a field people never see (a honeypot): bots fill every box.
 */
export async function sendContactMessage(values: unknown, website?: unknown): Promise<ContactResult> {
  const parsed = contactSchema(silent).safeParse(values);
  if (!parsed.success) return { ok: false, error: "invalid" };
  // Pretend it went: a bot that learns it was caught simply tries harder.
  if (typeof website === "string" && website.trim() !== "") return { ok: true };

  if (!(await allowed(["contact"], ["contactDaily"]))) {
    return { ok: false, error: "throttled" };
  }

  const inbox = contactInbox();
  if (!inbox || !mailConfigured()) return { ok: false, error: "unavailable" };

  const locale = (await getLocale()) === "ar" ? "ar" : "en";
  const { ip } = await requestOrigin();
  const { name, phone, email, topic, body } = parsed.data;
  const shop = createTranslator({ locale: "en", messages: en, namespace: "email.contact" });
  const visitor = createTranslator({
    locale,
    messages: locale === "ar" ? ar : en,
    namespace: "email.contact",
  });
  const when = new Date().toLocaleString("en-GB", { timeZone: "Asia/Hebron" });

  const toShop = renderEmail({
    locale: "en",
    preheader: body.slice(0, 120),
    heading: shop("inboxHeading"),
    blocks: [
      {
        kind: "rows",
        rows: [
          [shop("name"), name],
          [shop("phone"), normalizePhone(phone) ?? phone],
          [shop("email"), email || "—"],
          [shop("topic"), topic || "—"],
          [shop("language"), locale === "ar" ? "العربية" : "English"],
          [shop("sent"), `${when} (Palestine)`],
        ],
      },
      { kind: "quote", text: body },
      ...(email
        ? [{ kind: "p" as const, text: shop("replyHint") }]
        : [{ kind: "p" as const, text: shop("noEmailHint") }]),
    ],
    footer: [shop("footer", { ip })],
  });

  try {
    await deliver({
      to: inbox,
      subject: shop("inboxSubject", { name, topic: topic || shop("general") }),
      ...toShop,
      replyTo: email || undefined,
    });
  } catch (error) {
    console.error("Contact email failed:", error);
    return { ok: false, error: "server" };
  }

  if (email) {
    const receipt = renderEmail({
      locale,
      heading: visitor("receiptHeading", { name }),
      // Their own words are not repeated back: anyone can type any address in
      // the box, and this must never carry a stranger's text to it.
      blocks: [{ kind: "p", text: visitor("receiptBody") }],
      footer: [visitor("receiptFooter")],
    });
    after(() =>
      deliver({ to: email, subject: visitor("receiptSubject"), ...receipt }).catch((error) =>
        console.error("Contact receipt failed:", error),
      ),
    );
  }
  return { ok: true };
}
