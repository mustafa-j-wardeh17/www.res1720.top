import type { SectionContent } from "@/lib/data/pages";
import { Kicker, Reveal } from "@/components/site/primitives";
import { Carousel } from "@/components/site/carousel";
import { LazyImage } from "@/components/site/lazy-image";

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
            // A print: white border, the photo, its caption under it. Straight,
            // so a page of them lines up edge to edge with nothing clipped.
            <figure
              key={i}
              className="group flex flex-col rounded-[18px] border-[3px] border-ox bg-white p-1.5 sh-card sm:rounded-[24px] sm:border-[5px] sm:p-2.5 dt:transition-transform dt:duration-300 dt:hover:-translate-y-2"
            >
              <div className="aspect-[4/5] overflow-hidden rounded-[12px] bg-cream sm:rounded-[16px]">
                <LazyImage
                  src={item.image}
                  alt={item.title}
                  width={300}
                  height={375}
                  sizes="(max-width: 640px) 46vw, (max-width: 1024px) 31vw, 300px"
                  frameClassName="size-full"
                  className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.06]"
                />
              </div>
              <figcaption className="flex min-h-[38px] flex-1 items-center justify-center px-1 pt-2 pb-0.5 text-center text-[10.5px] leading-tight font-extrabold tracking-[0.12em] text-ox text-balance sm:min-h-[48px] sm:pt-3 sm:text-[12px] sm:tracking-[0.16em]">
                {item.title}
              </figcaption>
            </figure>
          ))}
        </Carousel>
      </div>
    </section>
  );
}
