import { LazyImage } from "@/components/site/lazy-image";
import type { SectionContent } from "@/lib/data/pages";
import { Reveal } from "@/components/site/primitives";
import { Carousel } from "@/components/site/carousel";

export function Team({ team }: { team: SectionContent<"about", "team"> }) {
  return (
    <section className="sec-b-md relative">
      <div className="shell overflow-x-clip">
        <Reveal className="mb-[clamp(24px,3vw,44px)] text-center">
          <h2 className="display ink-fluid cast-7 text-[clamp(38px,5.6vw,88px)] leading-[0.9] text-red">
            {team.title}
          </h2>
          <p className="mx-auto mt-3 max-w-[620px] text-[clamp(15px,1.4vw,18px)] font-semibold whitespace-pre-line text-ox empty:hidden">
            {team.subtitle}
          </p>
        </Reveal>

        {/* Three faces: `wide` tops out at three across, so the rail locks
            into a full-width row on a desktop and swipes below that. */}
        <Reveal>
          <Carousel label={team.title} variant="wide">
            {team.members.map((member, i) => (
              <article
                key={i}
                className="flex flex-col rounded-[24px] border-4 border-ox bg-cream2 p-3 sh-card sm:rounded-[28px] sm:border-[5px] sm:p-3.5"
              >
                <div className="aspect-square overflow-hidden rounded-[20px] border-4 border-ox bg-cream">
                  <LazyImage
                    src={member.image}
                    alt={`${member.name} — ${member.position}`}
                    width={420}
                    height={420}
                    sizes="(max-width: 640px) 90vw, (max-width: 1024px) 46vw, 380px"
                    frameClassName="size-full"
                    className="size-full object-cover"
                  />
                </div>
                <div className="px-1.5 pt-3.5 pb-1">
                  <h3 className="display text-[26px] leading-none text-ox">
                    {member.name}
                  </h3>
                  <div className="mt-1.5 text-[12px] font-extrabold tracking-[0.16em] text-red-ink">
                    {member.position}
                  </div>
                  <p className="mt-2.5 text-[14px] leading-normal font-medium whitespace-pre-line text-body empty:hidden">
                    {member.description}
                  </p>
                </div>
              </article>
            ))}
          </Carousel>
        </Reveal>
      </div>
    </section>
  );
}
