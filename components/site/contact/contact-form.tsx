"use client";

import { useMemo, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { useTranslations } from "next-intl";
import type { ContactValues } from "@/lib/schemas/site";
import type { SectionContent } from "@/lib/data/pages";
import { sendContactMessage } from "@/lib/actions/contact";
import { lazyZodResolver } from "@/lib/hooks/lazy-resolver";
import { buildContactMessage, waLink } from "@/lib/whatsapp";
import { cn, openExternal } from "@/lib/utils";
import { useUi } from "@/lib/store/ui";
import { Field } from "@/components/ui/field";
import { ContentIcon } from "@/components/ui/content-icon";

/**
 * "Write it here" — the contact form.
 *
 * Validated with Zod in the browser for the messages and again on the server
 * (lib/actions/contact.ts), which emails it to the shop's inbox with the
 * visitor's address as Reply-To. If email cannot go out right now, the visitor
 * is offered the same message on WhatsApp instead, so nothing is lost.
 */
export function ContactForm({
  content,
  whatsapp,
}: {
  content: SectionContent<"contact", "form">;
  /** The number the message goes to. */
  whatsapp: string;
}) {
  const t = useTranslations("contact");
  const tv = useTranslations("validation");
  const twa = useTranslations("wa");
  const pushToast = useUi((s) => s.pushToast);
  const tToast = useTranslations("toast");

  const [status, setStatus] = useState<"idle" | "sent" | "failed" | "throttled">("idle");
  const [pending, start] = useTransition();
  const [trap, setTrap] = useState("");

  const resolver = useMemo(
    () =>
      lazyZodResolver<ContactValues>(() =>
        import("@/lib/schemas/site").then((m) => m.contactSchema(tv)),
      ),
    [tv],
  );

  const form = useForm<ContactValues>({
    resolver,
    mode: "onTouched",
    defaultValues: {
      name: "",
      phone: "",
      email: "",
      topic: content.topics[0] ?? "",
      body: "",
    },
  });

  const onSubmit = form.handleSubmit((values) =>
    start(async () => {
      const result = await sendContactMessage(values, trap);
      if (result.ok) {
        setStatus("sent");
        form.reset({ ...values, body: "" });
        pushToast(t("sentToast"));
        return;
      }
      if (result.error === "invalid") {
        setStatus("failed");
        return;
      }
      setStatus(result.error === "throttled" ? "throttled" : "failed");
    }),
  );

  /** The fallback when email is down: the same message, on WhatsApp. */
  const viaWhatsApp = () => {
    openExternal(waLink(whatsapp, buildContactMessage(twa, form.getValues())));
    pushToast(tToast("waOpened"));
  };

  return (
    <div className="rounded-[32px] border-[5px] border-ox bg-cream2 p-[clamp(22px,3vw,36px)] sh-10">
      <h2 className="display ink-3 cast-5 mb-2 text-[clamp(32px,4vw,56px)] leading-[0.94] text-red">
        {content.title}
      </h2>
      <p className="mb-5 text-[15px] leading-[1.55] font-semibold whitespace-pre-line text-body empty:hidden">
        {content.subtitle}
      </p>

      {status === "sent" && (
        <div
          role="status"
          className="mb-4 rounded-[20px] border-4 border-ox bg-yolk p-[18px] text-center text-[14px] font-extrabold tracking-[0.1em] text-ox"
        >
          {t("sent")}
        </div>
      )}

      <form noValidate onSubmit={onSubmit} onFocus={resolver.warm} className="grid gap-3">
        {/* For bots only: hidden from people and from screen readers. */}
        <input
          type="text"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          value={trap}
          onChange={(e) => setTrap(e.target.value)}
          className="hp-field"
        />
        <Field error={form.formState.errors.name?.message}>
          {(props) => (
            <input
              {...props}
              {...form.register("name")}
              placeholder={content.namePlaceholder}
              autoComplete="name"
              maxLength={60}
            />
          )}
        </Field>

        <Field error={form.formState.errors.phone?.message}>
          {(props) => (
            <input
              {...props}
              {...form.register("phone")}
              placeholder={content.phonePlaceholder}
              inputMode="tel"
              autoComplete="tel"
              dir="ltr"
              className={cn(props.className, "text-start")}
            />
          )}
        </Field>

        <Field error={form.formState.errors.email?.message}>
          {(props) => (
            <input
              {...props}
              {...form.register("email")}
              type="email"
              placeholder={content.emailPlaceholder}
              inputMode="email"
              autoComplete="email"
            />
          )}
        </Field>

        {content.topics.length > 0 && (
          <Field label={<span className="sr-only">{t("topic")}</span>}>
            {(props) => (
              <select
                {...props}
                {...form.register("topic")}
                className={cn(
                  props.className,
                  "field-select bg-yolk text-[13px] font-extrabold tracking-[0.08em]",
                )}
              >
                {content.topics.map((topic, i) => (
                  <option key={i} value={topic}>
                    {topic}
                  </option>
                ))}
              </select>
            )}
          </Field>
        )}

        <Field error={form.formState.errors.body?.message}>
          {(props) => (
            <textarea
              {...props}
              {...form.register("body")}
              placeholder={content.messagePlaceholder}
              rows={5}
              maxLength={2000}
              className={cn(props.className, "field-area")}
            />
          )}
        </Field>

        <button
          type="submit"
          disabled={pending}
          data-magnet="1"
          className="btn btn-lg bg-red text-white sh-6 btn-lift disabled:opacity-60"
        >
          {content.buttonIcon && (
            <ContentIcon
              name={content.buttonIcon}
              className="size-[21px] shrink-0"
            />
          )}
          {pending ? t("sending") : content.buttonLabel}
        </button>

        {(status === "failed" || status === "throttled") && (
          <div role="alert" className="grid gap-2 text-center">
            <p className="text-[14px] font-bold text-red">
              {t(status === "throttled" ? "throttled" : "failed")}
            </p>
            {status === "failed" && (
              <button
                type="button"
                onClick={viaWhatsApp}
                className="mx-auto text-[13px] font-extrabold tracking-[0.1em] text-ox underline underline-offset-4"
              >
                {t("useWhatsApp")}
              </button>
            )}
          </div>
        )}
      </form>
    </div>
  );
}
