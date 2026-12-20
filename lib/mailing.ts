import "server-only";
import { createTranslator } from "next-intl";
import { unsubscribeToken } from "@/lib/auth/crypto";
import { Prisma } from "@/lib/generated/prisma/client";
import { deliver, renderEmail, type Block } from "@/lib/mail";
import { prisma } from "@/lib/prisma";
import en from "@/messages/en.json";
import ar from "@/messages/ar.json";

// ════════════════════════════════════════════════════════════════════════════
//  MAILING LIST — signing up, leaving, and email to every subscriber.
//
//  A campaign (one email to everyone) is a row in `mail_campaigns`. It is sent
//  in batches of BATCH, in subscriber-id order, and the row's `cursor` moves
//  after each batch: a restart in the middle carries on from the last batch
//  instead of starting over or giving up. `sweepCampaigns()` (run every two
//  minutes by instrumentation.ts) picks up anything left "sending".
//
//  The pool in lib/mail.ts spaces the messages out (SMTP_RATE_PER_SECOND), so a
//  long list takes a while and never looks like a burst to the mail provider.
// ════════════════════════════════════════════════════════════════════════════

const BATCH = 50;
/** This many refusals in a row means the mail server is down or blocking us. */
const MAX_FAILURES_IN_A_ROW = 10;
/** Only products added this recently are announced when they go live. */
const ANNOUNCE_WITHIN_DAYS = 30;

type Lang = "en" | "ar";
const lang = (locale: string): Lang => (locale === "ar" ? "ar" : "en");

const translators = {
  en: createTranslator({ locale: "en", messages: en, namespace: "email" }),
  ar: createTranslator({ locale: "ar", messages: ar, namespace: "email" }),
};

/** The site's own address, with no slash at the end. */
export function siteUrl() {
  const site = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "");
  return site && /^https?:\/\//.test(site) ? site : "https://smashfire.ps";
}

/** A site path ("/menu") made absolute for the reader's language. */
function absolute(href: string, locale: Lang) {
  if (/^https?:\/\//i.test(href)) return href;
  if (href.startsWith("/uploaded-images/") || href.startsWith("/images/")) {
    return `${siteUrl()}${href}`;
  }
  return `${siteUrl()}/${locale}${href === "/" ? "" : href}`;
}

function unsubscribeLinks(id: number, email: string, locale: Lang) {
  const query = `s=${id}&t=${unsubscribeToken(id, email)}`;
  return {
    page: `${siteUrl()}/${locale}/unsubscribe?${query}`,
    oneClick: `${siteUrl()}/api/newsletter/unsubscribe?${query}`,
  };
}

/** RFC 8058: Gmail and Yahoo show their own "Unsubscribe" button with these. */
const listHeaders = (links: { page: string; oneClick: string }) => ({
  "List-Unsubscribe": `<${links.oneClick}>`,
  "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
});

/* ── Signing up and leaving ─────────────────────────────────────────────── */

export type SubscribeOutcome = "new" | "back" | "already";

/**
 * Adds an address, or brings back one that had left. The welcome email goes
 * to new and returning subscribers only, so typing an address twice does not
 * mail it twice.
 */
export async function subscribe(input: {
  email: string;
  locale: string;
  source: string;
  ip: string;
}): Promise<{ outcome: SubscribeOutcome; id: number }> {
  const email = input.email.trim().toLowerCase();
  const locale = lang(input.locale);

  const existing = await prisma.subscriber.findUnique({ where: { email } });
  if (existing?.status === "active") {
    return { outcome: "already", id: existing.id };
  }
  if (existing) {
    await prisma.subscriber.update({
      where: { id: existing.id },
      data: { status: "active", locale, unsubscribedAt: null, ip: input.ip },
    });
    return { outcome: "back", id: existing.id };
  }
  try {
    const row = await prisma.subscriber.create({
      data: { email, locale, source: input.source, ip: input.ip },
    });
    return { outcome: "new", id: row.id };
  } catch (error) {
    // Two sign-ups for one address at the same moment: the other one won.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const row = await prisma.subscriber.findUniqueOrThrow({ where: { email } });
      return { outcome: "already", id: row.id };
    }
    throw error;
  }
}

export async function sendWelcome(id: number) {
  const row = await prisma.subscriber.findUnique({ where: { id } });
  if (!row || row.status !== "active") return;
  const locale = lang(row.locale);
  const t = translators[locale];
  const links = unsubscribeLinks(row.id, row.email, locale);
  const { html, text } = renderEmail({
    locale,
    preheader: t("welcome.preheader"),
    heading: t("welcome.heading"),
    blocks: [
      { kind: "p", text: t("welcome.body") },
      { kind: "button", label: t("welcome.button"), href: absolute("/menu", locale) },
    ],
    footer: [t("footer.why")],
    unsubscribeUrl: links.page,
    unsubscribeLabel: t("footer.unsubscribe"),
  });
  await deliver({
    to: row.email,
    subject: t("welcome.subject"),
    html,
    text,
    headers: listHeaders(links),
  });
}

/**
 * Checks an unsubscribe link. Answers the subscriber when the link is theirs,
 * whatever their status, so the page can say "you are already out".
 */
export async function subscriberFromLink(id: unknown, token: unknown) {
  if (typeof id !== "string" || typeof token !== "string") return null;
  if (!/^[1-9]\d{0,9}$/.test(id) || !/^[\w-]{32}$/.test(token)) return null;
  const row = await prisma.subscriber.findUnique({ where: { id: Number(id) } });
  if (!row) return null;
  const expected = unsubscribeToken(row.id, row.email);
  // Constant-time compare: the token is a secret.
  const { timingSafeEqual } = await import("node:crypto");
  const a = Buffer.from(expected);
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b) ? row : null;
}

export async function unsubscribe(id: number) {
  await prisma.subscriber.updateMany({
    where: { id, status: "active" },
    data: { status: "unsubscribed", unsubscribedAt: new Date() },
  });
}

/* ── Campaigns ──────────────────────────────────────────────────────────── */

export interface CampaignDraft {
  subjectEn: string;
  subjectAr: string;
  bodyEn: string;
  bodyAr: string;
  linkHref?: string | null;
  linkLabelEn?: string | null;
  linkLabelAr?: string | null;
}

/** Saves an announcement and starts sending it in the background. */
export async function startAnnouncement(draft: CampaignDraft, userId: number) {
  const recipients = await prisma.subscriber.count({ where: { status: "active" } });
  const row = await prisma.mailCampaign.create({
    data: {
      kind: "announcement",
      ...draft,
      linkHref: draft.linkHref || null,
      linkLabelEn: draft.linkHref ? draft.linkLabelEn || null : null,
      linkLabelAr: draft.linkHref ? draft.linkLabelAr || null : null,
      recipients,
      createdById: userId,
    },
  });
  kickCampaigns();
  return row.id;
}

/**
 * Tells subscribers about a product the first time it is live. Safe to call
 * after every save: a product is announced once (unique `productId`), drafts
 * and old products are skipped.
 */
export async function announceProduct(productId: number) {
  const product = await prisma.menuItem.findUnique({
    where: { id: productId },
    include: {
      images: { orderBy: [{ isDefault: "desc" }, { sortOrder: "asc" }], take: 1 },
      category: { select: { status: true } },
    },
  });
  if (!product || product.status !== "live" || product.category.status !== "live") {
    return;
  }
  const age = Date.now() - product.createdAt.getTime();
  if (age > ANNOUNCE_WITHIN_DAYS * 24 * 3600_000) return;

  const recipients = await prisma.subscriber.count({ where: { status: "active" } });
  const price = Number(product.price).toFixed(2).replace(/\.00$/, "");
  try {
    await prisma.mailCampaign.create({
      data: {
        kind: "product",
        productId,
        subjectEn: translators.en("product.subject", { name: product.nameEn }),
        subjectAr: translators.ar("product.subject", { name: product.nameAr }),
        bodyEn: [product.descriptionEn, translators.en("product.price", { price })]
          .filter(Boolean)
          .join("\n\n"),
        bodyAr: [product.descriptionAr, translators.ar("product.price", { price })]
          .filter(Boolean)
          .join("\n\n"),
        imagePath: product.images[0]?.path ?? null,
        linkHref: "/menu",
        linkLabelEn: translators.en("product.button"),
        linkLabelAr: translators.ar("product.button"),
        recipients,
      },
    });
  } catch (error) {
    // Already announced.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return;
    }
    throw error;
  }
  kickCampaigns();
}

type Campaign = Prisma.MailCampaignGetPayload<object>;

/** The email for one language; only the unsubscribe link differs per person. */
function campaignEmail(campaign: Campaign, locale: Lang) {
  const t = translators[locale];
  const ar = locale === "ar";
  const subject = ar ? campaign.subjectAr : campaign.subjectEn;
  const body = ar ? campaign.bodyAr : campaign.bodyEn;
  const label = ar ? campaign.linkLabelAr : campaign.linkLabelEn;

  const blocks: Block[] = [];
  if (campaign.imagePath) {
    blocks.push({ kind: "image", src: absolute(campaign.imagePath, locale), alt: subject });
  }
  for (const paragraph of body.split(/\n{2,}/)) {
    if (paragraph.trim()) blocks.push({ kind: "p", text: paragraph.trim() });
  }
  if (campaign.linkHref) {
    blocks.push({
      kind: "button",
      label: label || t("product.button"),
      href: absolute(campaign.linkHref, locale),
    });
  }
  return (unsubscribeUrl: string) => ({
    subject,
    ...renderEmail({
      locale,
      preheader: body.slice(0, 120),
      heading: subject,
      blocks,
      footer: [t("footer.why")],
      unsubscribeUrl,
      unsubscribeLabel: t("footer.unsubscribe"),
    }),
  });
}

async function deliverCampaign(campaign: Campaign) {
  const emails = { en: campaignEmail(campaign, "en"), ar: campaignEmail(campaign, "ar") };
  let { cursor, sent, failed } = campaign;
  let failuresInARow = 0;

  for (;;) {
    const batch = await prisma.subscriber.findMany({
      where: { status: "active", id: { gt: cursor } },
      orderBy: { id: "asc" },
      take: BATCH,
      select: { id: true, email: true, locale: true },
    });
    if (batch.length === 0) break;

    for (const person of batch) {
      const locale = lang(person.locale);
      const links = unsubscribeLinks(person.id, person.email, locale);
      const message = emails[locale](links.page);
      try {
        await deliver({
          to: person.email,
          subject: message.subject,
          html: message.html,
          text: message.text,
          headers: listHeaders(links),
        });
        sent += 1;
        failuresInARow = 0;
      } catch (error) {
        failed += 1;
        failuresInARow += 1;
        console.error(`Campaign ${campaign.id}: email to subscriber ${person.id} failed:`, error);
      }
      cursor = person.id;

      if (failuresInARow >= MAX_FAILURES_IN_A_ROW) {
        await prisma.mailCampaign.update({
          where: { id: campaign.id },
          data: { cursor, sent, failed, status: "failed", finishedAt: new Date() },
        });
        return;
      }
    }
    await prisma.mailCampaign.update({
      where: { id: campaign.id },
      data: { cursor, sent, failed },
    });
  }

  await prisma.mailCampaign.update({
    where: { id: campaign.id },
    data: { cursor, sent, failed, status: "done", finishedAt: new Date() },
  });
}

const runner = globalThis as { campaignRun?: Promise<void> | null; campaignAgain?: boolean };

async function runCampaigns() {
  do {
    runner.campaignAgain = false;
    const pending = await prisma.mailCampaign.findMany({
      where: { status: "sending" },
      orderBy: { id: "asc" },
    });
    for (const campaign of pending) {
      try {
        await deliverCampaign(campaign);
      } catch (error) {
        // The database went away mid-run: the sweep tries again later.
        console.error(`Campaign ${campaign.id} paused:`, error);
        return;
      }
    }
  } while (runner.campaignAgain);
}

/** Starts sending whatever is waiting, unless a run is already going. */
export function kickCampaigns() {
  if (runner.campaignRun) {
    runner.campaignAgain = true;
    return;
  }
  runner.campaignRun = runCampaigns()
    .catch((error) => console.error("Campaign run failed:", error))
    .finally(() => {
      runner.campaignRun = null;
    });
}

/** For the timer in instrumentation.ts: resumes campaigns cut off by a restart. */
export async function sweepCampaigns() {
  if (runner.campaignRun) return;
  const waiting = await prisma.mailCampaign.count({ where: { status: "sending" } });
  if (waiting) kickCampaigns();
}
