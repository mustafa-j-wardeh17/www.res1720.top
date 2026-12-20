import type { SectionContent } from "@/lib/data/pages";
import { Reveal } from "@/components/site/primitives";
import { ContentLink } from "@/components/site/content-link";

export function SocialLinks({
  social,
}: {
  social: SectionContent<"contact", "social">;
}) {
  return (
    <Reveal className="rounded-[30px] border-[5px] border-ox bg-red p-[clamp(20px,2.4vw,28px)] sh-9">
      <div className="text-[12px] font-extrabold tracking-[0.22em] text-yolk">
        {social.title}
      </div>
      <div className="mt-3.5 flex flex-wrap gap-2.5">
        {social.links.map((link, i) => (
          <ContentLink
            key={i}
            href={link.href}
            className="rounded-full border-[3px] border-ox bg-cream2 px-[18px] pt-[11px] pb-2 text-[12px] font-extrabold tracking-[0.14em] text-ox sh-3 transition-[background-color,transform] duration-200 hover:-translate-y-0.5 hover:bg-yolk"
          >
            {link.title}
          </ContentLink>
        ))}
      </div>
    </Reveal>
  );
}
