import type { SectionContent } from "@/lib/data/pages";
import { Kicker, Reveal } from "@/components/site/primitives";
import { Carousel } from "@/components/site/carousel";
import { LazyImage } from "@/components/site/lazy-image";

const CARD_TILT = [
  "-rotate-[2.5deg]",
  "rotate-[1.8deg]",
  "-rotate-[1.2deg]",
  "rotate-[2.4deg]",
  "-rotate-[2deg]",
  "rotate-[1.4deg]",
];

/**
 * "Caught on camera" — a rail of polaroids, each pinned at its own angle.
 *
 * It drifts on its own until someone touches it, which is the one place on the
 * page where autoplay earns its keep: nothing here is being read, so the motion
 * is an invitation rather than an interruption.
 */
export function GalleryRail({
  gallery,
}: {
  gallery: SectionContent<"home", "gallery">;
}) {
  return (
    <section data-sec="gram" className="sec-b">
      <div className="shell">
        <Reveal className="pb-[clamp(24px,3vw,40px)] text-center">
          <Kicker tone="red" tilt="right">
            {gallery.badge}
          </Kicker>
          <h2 className="display ink-fluid cast-7 mt-3.5 text-[clamp(38px,6vw,92px)] leading-[0.9] text-cream2">
            {gallery.title}
          </h2>
        </Reveal>

        <Carousel label={gallery.title} variant="gallery" autoplay={3400}>
          {gallery.items.map((item, i) => (
            <figure
              key={i}
              className={`rounded-[22px] border-[5px] border-ox bg-white p-2.5 pb-[34px] sh-8 transition-transform duration-[350ms] hover:scale-[1.04] hover:rotate-0 ${CARD_TILT[i % CARD_TILT.length]}`}
            >
              <div className="aspect-[0.86] overflow-hidden rounded-[14px] bg-cream">
                <LazyImage
                  src={item.image}
                  alt={item.title}
                  width={300}
                  height={349}
                  sizes="(max-width: 480px) 62vw, (max-width: 1100px) 30vw, 300px"
                  frameClassName="size-full"
                  className="size-full object-cover"
                />
              </div>
              <figcaption className="pt-3 text-center text-[12px] font-extrabold tracking-[0.16em] text-ox">
                {item.title}
              </figcaption>
            </figure>
          ))}
        </Carousel>
      </div>
    </section>
  );
}
