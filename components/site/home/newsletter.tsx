"use client";

import { useMemo, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { useTranslations } from "next-intl";
import type { SectionContent } from "@/lib/data/pages";
import { joinNewsletter } from "@/lib/actions/newsletter";
import type { NewsletterValues } from "@/lib/schemas/site";
import { lazyZodResolver } from "@/lib/hooks/lazy-resolver";
import { cn } from "@/lib/utils";
import { Field } from "@/components/ui/field";

/**
 * Newsletter sign-up. Checked with Zod in the browser for the messages, and
 * again on the server (lib/actions/newsletter.ts), which saves the address to
 * `subscribers` and sends a welcome email. From then on the address hears about
 * new products and announcements, until it unsubscribes.
 */
export function NewsletterForm({
  newsletter,
}: {
  newsletter: SectionContent<"home", "newsletter">;
}) {
  const t = useTranslations("home.news");
  const tv = useTranslations("validation");
  const [subscribed, setSubscribed] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [trap, setTrap] = useState("");

  const resolver = useMemo(
    () =>
      lazyZodResolver<NewsletterValues>(() =>
        import("@/lib/schemas/site").then((m) => m.newsletterSchema(tv)),
      ),
    [tv],
  );

  const form = useForm<NewsletterValues>({
    resolver,
    mode: "onSubmit",
    defaultValues: { email: "" },
  });

  if (subscribed) {
    return (
      <div
        role="status"
        className="rounded-[20px] border-4 border-ox bg-yolk p-[22px] text-center text-[14px] font-extrabold tracking-[0.14em] text-ox"
      >
        {t("ok")}
      </div>
    );
  }

  const onSubmit = form.handleSubmit((values) =>
    start(async () => {
      setFailure(null);
      const result = await joinNewsletter(values, trap);
      if (result.ok) setSubscribed(true);
      else setFailure(t(result.error === "throttled" ? "throttled" : "failed"));
    }),
  );

  return (
    <form noValidate onSubmit={onSubmit} className="grid gap-3">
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
      <div className="flex flex-wrap gap-3">
        <Field
          className="min-w-0 flex-[1_1_190px] gap-1"
          error={form.formState.errors.email?.message}
        >
          {(props) => (
            <input
              {...props}
              {...form.register("email")}
              onFocus={resolver.warm}
              type="email"
              inputMode="email"
              autoComplete="email"
              maxLength={254}
              aria-label={newsletter.emailPlaceholder}
              placeholder={newsletter.emailPlaceholder}
              className={cn(props.className, "field-round")}
            />
          )}
        </Field>
        <button
          type="submit"
          disabled={pending}
          data-magnet="1"
          className="btn h-fit rounded-full border-4 border-ox bg-ox px-[26px] pt-[15px] pb-3 text-[13px] font-extrabold tracking-[0.14em] text-cream sh-5 shc-yolk transition-colors hover:bg-yolk hover:text-ox disabled:opacity-60"
        >
          {pending ? t("sending") : newsletter.buttonLabel}
        </button>
      </div>
      {failure && (
        <p role="alert" className="text-[13px] font-bold text-yolk">
          {failure}
        </p>
      )}
    </form>
  );
}
