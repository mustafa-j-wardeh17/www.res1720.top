import "server-only";
import { createTransport, type Transporter } from "nodemailer";
import type SMTPPool from "nodemailer/lib/smtp-pool";

// ════════════════════════════════════════════════════════════════════════════
//  EMAIL — one SMTP connection pool for the whole site.
//
//  Where the mail goes out is read from the environment, in this order, so a
//  move to another provider is a change to .env and nothing else:
//
//    1. SMTP_URL                       smtps://user:pass@host:465 (or smtp:// :587)
//    2. SMTP_HOST + SMTP_PORT + SMTP_USER + SMTP_PASS (+ SMTP_SECURE)
//                                      any provider: Gmail, Zoho, Brevo, SES, Mailgun…
//    3. CONTACT_EMAIL + CONTACT_PASSWORD
//                                      a Gmail / Google Workspace address and an
//                                      *app password* (Google Account → Security
//                                      → 2-Step Verification → App passwords).
//                                      Sent through smtp.gmail.com:465 over TLS.
//
//  Never the account's real password: Google refuses it for SMTP, and an app
//  password can be revoked on its own without touching the account.
//
//  The pool keeps a few connections open and spaces messages out, which is what
//  stops Gmail from treating a newsletter run as a burst of spam.
// ════════════════════════════════════════════════════════════════════════════

type Config = SMTPPool.Options & { from: string; inbox: string | null };

const clean = (value: string | undefined) => value?.trim() || undefined;

function readConfig(): Config | null {
  const contact = clean(process.env.CONTACT_EMAIL);
  // Google shows app passwords in four groups of four: the spaces are not part of it.
  const contactPass = clean(process.env.CONTACT_PASSWORD)?.replace(/\s+/g, "");

  const pool = {
    pool: true as const,
    maxConnections: Number(process.env.SMTP_MAX_CONNECTIONS) || 3,
    maxMessages: 100,
    // At most this many messages per second across the pool.
    rateDelta: 1000,
    rateLimit: Number(process.env.SMTP_RATE_PER_SECOND) || 5,
    connectionTimeout: 15_000,
    greetingTimeout: 10_000,
    socketTimeout: 30_000,
  };

  let transport: SMTPPool.Options | null = null;
  let user: string | undefined;

  const url = clean(process.env.SMTP_URL);
  const host = clean(process.env.SMTP_HOST);

  if (url) {
    const parsed = URL.parse(url);
    user = parsed?.username ? decodeURIComponent(parsed.username) : undefined;
    // nodemailer reads every connection setting out of the URL.
    transport = { ...pool, url } as SMTPPool.Options;
  } else if (host) {
    const port = Number(process.env.SMTP_PORT) || 587;
    user = clean(process.env.SMTP_USER);
    transport = {
      ...pool,
      host,
      port,
      // 465 is TLS from the first byte; 587 and 25 upgrade with STARTTLS.
      secure: process.env.SMTP_SECURE
        ? process.env.SMTP_SECURE === "true"
        : port === 465,
      requireTLS: port !== 465,
      auth: user ? { user, pass: process.env.SMTP_PASS ?? "" } : undefined,
    };
  } else if (contact && contactPass) {
    user = contact;
    transport = {
      ...pool,
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: { user: contact, pass: contactPass },
    };
  }

  if (!transport) return null;

  const address = contact ?? user ?? "no-reply@localhost";
  return {
    ...transport,
    tls: { minVersion: "TLSv1.2" },
    from: clean(process.env.MAIL_FROM) ?? `"SMASHFIRE" <${address}>`,
    // Where the contact form's messages land.
    inbox: clean(process.env.CONTACT_INBOX) ?? contact ?? user ?? null,
  };
}

const state = globalThis as {
  mailer?: { transport: Transporter; config: Config } | null;
};

function mailer() {
  if (state.mailer === undefined) {
    const config = readConfig();
    state.mailer = config
      ? { config, transport: createTransport(config) }
      : null;
  }
  return state.mailer;
}

/** Whether email can actually leave the server. */
export const mailConfigured = () => mailer() !== null;

/** The address contact messages are delivered to, or null without email. */
export const contactInbox = () => mailer()?.config.inbox ?? null;

/* ── Message ────────────────────────────────────────────────────────────── */

export interface Envelope {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  headers?: Record<string, string>;
}

/**
 * Sends one message. Without any mail settings it is printed in the terminal in
 * development, and refused loudly in production.
 */
export async function deliver(message: Envelope): Promise<void> {
  const active = mailer();
  if (!active) {
    if (process.env.NODE_ENV === "development") {
      console.info(`\n── Email to ${message.to} ──\n${message.subject}\n\n${message.text}\n`);
      return;
    }
    throw new Error("Email is not configured — set SMTP_* or CONTACT_EMAIL/CONTACT_PASSWORD.");
  }
  await active.transport.sendMail({
    from: active.config.from,
    ...message,
    // Every header line is a single line: no injection through a subject.
    subject: oneLine(message.subject).slice(0, 200),
  });
}

/** Checks the login with the SMTP server, for the status line in the console. */
export async function verifyMail(): Promise<boolean> {
  const active = mailer();
  if (!active) return false;
  try {
    return await active.transport.verify();
  } catch (error) {
    console.error("SMTP check failed:", error);
    return false;
  }
}

/* ── Template ───────────────────────────────────────────────────────────── */

export const escapeHtml = (text: string) =>
  text.replace(/[&<>"'`=]/g, (c) => `&#${c.charCodeAt(0)};`);

const oneLine = (text: string) => text.replace(/[\r\n\t]+/g, " ").trim();

/** Only http(s) links ever go into an email. */
const safeUrl = (url: string) =>
  /^https?:\/\//i.test(url) ? escapeHtml(url) : "#";

export type Block =
  | { kind: "p"; text: string }
  /** A six-digit code, set large. */
  | { kind: "code"; text: string }
  | { kind: "button"; label: string; href: string }
  | { kind: "image"; src: string; alt: string }
  /** Label / value rows, e.g. the fields of a contact message. */
  | { kind: "rows"; rows: [string, string][] }
  /** A quoted block of the visitor's own words. */
  | { kind: "quote"; text: string };

export interface Layout {
  locale: string;
  /** The grey line inboxes show after the subject. */
  preheader?: string;
  heading?: string;
  blocks: Block[];
  /** Small print under the card, e.g. why they got it. */
  footer?: string[];
  /** Adds an unsubscribe link to the footer. */
  unsubscribeUrl?: string;
  unsubscribeLabel?: string;
}

const paragraphs = (text: string) =>
  escapeHtml(text).replace(/\r?\n/g, "<br>");

function blockHtml(block: Block): string {
  switch (block.kind) {
    case "p":
      return `<p style="margin:0 0 14px;font-size:16px;line-height:1.6">${paragraphs(block.text)}</p>`;
    case "code":
      return `<p dir="ltr" style="margin:24px 0;font-size:34px;font-weight:800;letter-spacing:10px;color:#eb1612">${escapeHtml(block.text)}</p>`;
    case "button":
      return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:22px 0"><tr><td style="background:#eb1612;border:3px solid #4c0016;border-radius:999px"><a href="${safeUrl(block.href)}" style="display:inline-block;padding:13px 26px;font-size:15px;font-weight:800;letter-spacing:1px;color:#ffffff;text-decoration:none">${escapeHtml(block.label)}</a></td></tr></table>`;
    case "image":
      return `<img src="${safeUrl(block.src)}" alt="${escapeHtml(block.alt)}" width="404" style="display:block;width:100%;max-width:404px;height:auto;margin:0 0 18px;border:3px solid #4c0016;border-radius:18px">`;
    case "rows":
      return `<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin:0 0 16px;border-collapse:collapse">${block.rows
        .map(
          ([label, value]) =>
            `<tr><td style="padding:8px 0;border-bottom:1px solid #e6cdb0;font-size:13px;font-weight:800;color:#8a4a3a;white-space:nowrap;vertical-align:top;width:1%">${escapeHtml(label)}</td><td style="padding:8px 12px;border-bottom:1px solid #e6cdb0;font-size:15px">${paragraphs(value)}</td></tr>`,
        )
        .join("")}</table>`;
    case "quote":
      return `<div style="margin:0 0 16px;padding:14px 16px;background:#ffffff;border-inline-start:5px solid #eb1612;border-radius:10px;font-size:15px;line-height:1.6">${paragraphs(block.text)}</div>`;
  }
}

function blockText(block: Block): string {
  switch (block.kind) {
    case "p":
    case "code":
    case "quote":
      return block.text;
    case "button":
      return `${block.label}: ${block.href}`;
    case "image":
      return "";
    case "rows":
      return block.rows.map(([l, v]) => `${l}: ${v}`).join("\n");
  }
}

/** A branded, table-based email that renders the same in Gmail, Outlook and phones. */
export function renderEmail(layout: Layout): { html: string; text: string } {
  const rtl = layout.locale === "ar";
  const dir = rtl ? "rtl" : "ltr";
  const footer = [...(layout.footer ?? [])];

  const footerHtml =
    footer.map((line) => `<p style="margin:0 0 6px">${escapeHtml(line)}</p>`).join("") +
    (layout.unsubscribeUrl
      ? `<p style="margin:8px 0 0"><a href="${safeUrl(layout.unsubscribeUrl)}" style="color:#8a4a3a">${escapeHtml(layout.unsubscribeLabel ?? "Unsubscribe")}</a></p>`
      : "");

  const html = `<!doctype html><html lang="${layout.locale}" dir="${dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${escapeHtml(layout.heading ?? "SMASHFIRE")}</title></head><body style="margin:0;padding:0;background:#f5e3cd">${
    layout.preheader
      ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(layout.preheader)}</div>`
      : ""
  }<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5e3cd"><tr><td align="center" style="padding:28px 14px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;text-align:${rtl ? "right" : "left"};font-family:Tahoma,Arial,sans-serif;color:#4c0016" dir="${dir}"><tr><td style="padding:0 0 14px;text-align:center"><span style="display:inline-block;padding:9px 20px;background:#eb1612;border:3px solid #4c0016;border-radius:999px;font-size:20px;font-weight:900;letter-spacing:2px;color:#ffffff">SMASHFIRE</span></td></tr><tr><td style="padding:28px;background:#faf0e1;border:4px solid #4c0016;border-radius:24px">${
    layout.heading
      ? `<h1 style="margin:0 0 16px;font-size:24px;line-height:1.25;color:#4c0016">${escapeHtml(layout.heading)}</h1>`
      : ""
  }${layout.blocks.map(blockHtml).join("")}</td></tr><tr><td style="padding:16px 8px 0;font-size:12px;line-height:1.5;color:#8a4a3a;text-align:center">${footerHtml}</td></tr></table></td></tr></table></body></html>`;

  const text = [
    layout.heading,
    ...layout.blocks.map(blockText),
    "",
    ...footer,
    layout.unsubscribeUrl
      ? `${layout.unsubscribeLabel ?? "Unsubscribe"}: ${layout.unsubscribeUrl}`
      : undefined,
  ]
    .filter((line) => line !== undefined && line !== "")
    .join("\n\n");

  return { html, text };
}

/* ── Short helper kept for the sign-in screens ──────────────────────────── */

interface Mail {
  to: string;
  subject: string;
  /** Paragraphs, in order. One holding only a six-digit code is set large. */
  lines: string[];
  locale: string;
}

export async function sendMail({ to, subject, lines, locale }: Mail) {
  const { html, text } = renderEmail({
    locale,
    blocks: lines.map((line) =>
      /^\d{6}$/.test(line) ? { kind: "code", text: line } : { kind: "p", text: line },
    ),
  });
  await deliver({ to, subject, html, text });
}
