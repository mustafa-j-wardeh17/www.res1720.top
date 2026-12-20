import type { SectionContent } from "@/lib/data/pages";
import type { ContentIcon as IconName } from "@/lib/generated/prisma/enums";
import { DashRule, Reveal } from "@/components/site/primitives";
import { ContentLink } from "@/components/site/content-link";
import { ContentIcon } from "@/components/ui/content-icon";

/**
 * Card colours follow the icon rather than the position, so WhatsApp stays the
 * green one wherever the owner moves it.
 */
const TONES = {
  whatsapp: {
    card: "bg-wa card-hover-l",
    badge: "bg-ox text-wa",
    title: "text-ox",
    body: "text-wa-ink",
    link: "bg-ox text-cream hover:bg-white hover:text-ox",
  },
  phone: {
    card: "bg-red card-hover-r",
    badge: "bg-yolk text-ox border-[3px] border-ox",
    title: "text-yolk ink-2",
    body: "text-white",
    link: "bg-ox text-cream hover:bg-yolk hover:text-ox",
  },
  mail: {
    card: "bg-yolk card-hover-l",
    badge: "bg-ox text-yolk",
    title: "text-ox",
    body: "text-body",
    link: "bg-ox text-cream hover:bg-red hover:text-white",
  },
  pin: {
    card: "bg-cream2 card-hover-r",
    badge: "bg-red text-white border-[3px] border-ox",
    title: "text-ox",
    body: "text-body",
    link: "bg-ox text-cream hover:bg-red hover:text-white",
  },
  chat: {
    card: "bg-amber card-hover-l",
    badge: "bg-ox text-amber",
    title: "text-ox",
    body: "text-ox",
    link: "bg-ox text-cream hover:bg-white hover:text-ox",
  },
} satisfies Record<IconName, Record<string, string>>;

export function Channels({
  channels,
}: {
  channels: SectionContent<"contact", "channels">;
}) {
  return (
    <section className="sec-t-md">
      <div className="shell">
        <div className="mb-[clamp(18px,2.4vw,28px)] flex items-center gap-3.5">
          <h2 className="text-[12px] font-extrabold tracking-[0.22em] text-ox">
            {channels.title}
          </h2>
          <DashRule />
        </div>

        <ul className="grid gap-[clamp(16px,2vw,24px)] [grid-template-columns:repeat(auto-fit,minmax(250px,1fr))]">
          {channels.items.map((channel, i) => {
            const tone = TONES[channel.icon];
            return (
              <Reveal
                as="li"
                key={i}
                className={`card-hover grid content-start gap-3 rounded-[28px] border-[5px] border-ox p-6 sh-8 ${tone.card}`}
              >
                <span
                  className={`grid size-[52px] place-items-center rounded-full ${tone.badge}`}
                >
                  <ContentIcon name={channel.icon} className="size-[26px]" />
                </span>
                <h3
                  className={`display text-[28px] leading-none ${tone.title}`}
                >
                  {channel.title}
                </h3>
                <p
                  className={`min-h-[42px] text-[14px] leading-normal font-semibold whitespace-pre-line ${tone.body}`}
                >
                  {channel.subtitle}
                </p>
                <ContentLink
                  href={channel.href}
                  data-magnet="1"
                  className={`btn-xs justify-self-start transition-colors ${tone.link}`}
                >
                  {channel.linkLabel}
                </ContentLink>
              </Reveal>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
