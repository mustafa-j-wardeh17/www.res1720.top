import { getLocale } from "next-intl/server";
import { getShelves, type Shelf } from "@/lib/data/menu";
import type { BadgeTone } from "@/lib/generated/prisma/enums";
import { BADGE_BLOB, BADGE_TITLE, BADGE_TONE } from "@/lib/badges";
import { unitPrice } from "@/lib/product-options";
import { cn } from "@/lib/utils";
import { Price } from "@/components/site/price";
import { ContentLink } from "@/components/site/content-link";
import { Kicker, Parallax, Reveal } from "@/components/site/primitives";
import { Carousel } from "@/components/site/carousel";
import { ProductBadge } from "@/components/site/product-badge";
import { ProductPhotos } from "@/components/site/product-photos";
import { AddToCart } from "@/components/site/add-to-cart";
import { QuickAdd } from "@/components/site/quick-add";
import { ProductOpen } from "@/components/site/product-open";

type KickerTone = NonNullable<React.ComponentProps<typeof Kicker>["tone"]>;


interface Band {
  section: string;
  /** The headline's fill. Its outline and shadow are the ink's. */
  title: string;
  subtitle: string;
  kicker: KickerTone;
  button: string;
  /** The ink band: cream outlines instead of ink, like the reviews band. */
  dark?: boolean;
}

/** On a band: the colour goes behind everything, and the type answers it. */
const INK_ON_LIGHT = {
  subtitle: "text-ox",
  kicker: "ink",
  button: "bg-ox text-cream sh-5 shc-white hover:bg-red hover:text-white",
} as const;
const BAND: Record<BadgeTone, Band> = {
  yolk: { section: "bg-yolk", title: "text-white", ...INK_ON_LIGHT },
  amber: { section: "bg-amber", title: "text-white", ...INK_ON_LIGHT },
  lime: { section: "bg-lime", title: "text-yolk", ...INK_ON_LIGHT },
  grass: { section: "bg-grass", title: "text-yolk", ...INK_ON_LIGHT },
  white: { section: "bg-white", title: "text-red", ...INK_ON_LIGHT },
  red: {
    section: "bg-red",
    title: "text-yolk",
    subtitle: "text-white",
    kicker: "yolk",
    button: "bg-yolk text-ox sh-5 hover:bg-cream2",
  },
  ox: {
    section: "bg-ox",
    title: "text-yolk",
    subtitle: "text-cream",
    kicker: "onDark",
    button: "bg-yolk text-ox sh-5 shc-red hover:bg-cream2",
    dark: true,
  },
};

const OPEN_BUTTON = "bg-cream2 text-ox sh-5 hover:bg-yolk";

/** The home page's product sections: one for every badge marked for it. */
export async function BadgeShelves() {
  const locale = await getLocale();
  const shelves = await getShelves(locale);
  const lang = locale === "ar" ? "ar" : "en";

  return shelves.map((shelf, index) => (
    <BadgeShelf
      key={shelf.slug}
      shelf={shelf}
      lang={lang}
      banded={index % 2 === 1}
    />
  ));
}

function BadgeShelf({
  shelf,
  lang,
  banded,
}: {
  shelf: Shelf;
  lang: "en" | "ar";
  banded: boolean;
}) {
  const band = banded ? BAND[shelf.tone] : null;
  const headingId = `shelf-${shelf.slug}`;

  return (
    <section
      data-sec={`shelf-${shelf.slug}`}
      aria-labelledby={headingId}
      className={cn(
        "sec relative overflow-hidden",
        band && ["band band-ruled border-y-[5px] border-ox", band.section],
      )}
    >
      {!band && (
        <Parallax
          depth={0.3}
          className={cn(
            "absolute top-[18%] -end-24 size-[260px] rounded-full opacity-25",
            BADGE_BLOB[shelf.tone],
          )}
        />
      )}

      <div className="shell relative overflow-x-clip">
        <Reveal className="mb-[clamp(28px,4vw,52px)] flex flex-wrap items-end justify-between gap-6">
          <div className="min-w-0">
            {/* The badge itself, as the products wear it. On its own band it
                turns to ink instead, or it would melt into its colour. */}
            <Kicker
              tone={band?.kicker ?? "yolk"}
              tilt={band ? "right" : "left"}
              // Uppercase like every sticker on the site, for when it falls
              // back on a name typed in mixed case.
              className={cn("uppercase", !band && BADGE_TONE[shelf.tone])}
            >
              {shelf.eyebrow || shelf.name}
            </Kicker>
            <h2
              id={headingId}
              className={cn(
                "display mt-4 mb-2 text-[clamp(46px,7vw,110px)] leading-[0.86] text-balance",
                band?.dark ? "ink-cream-fluid cast-cream-8" : "ink-fluid cast-8",
                band?.title ?? BADGE_TITLE[shelf.tone],
              )}
            >
              {shelf.title}
            </h2>
            <p
              className={cn(
                "max-w-[460px] text-[clamp(15px,1.4vw,19px)] font-semibold whitespace-pre-line empty:hidden",
                band?.subtitle ?? "text-ox",
              )}
            >
              {shelf.subtitle}
            </p>
          </div>

          {shelf.link && (
            <ContentLink
              href={shelf.link.href}
              data-magnet="1"
              className={cn(
                "btn btn-md btn-lift",
                band?.button ?? OPEN_BUTTON,
              )}
            >
              <span>
                {shelf.link.label}{" "}
                <span aria-hidden className="inline-block rtl:-scale-x-100">
                  →
                </span>
              </span>
            </ContentLink>
          )}
        </Reveal>

        <Reveal>
          <Carousel
            label={shelf.title}
            variant="cards"
            tone={band?.dark ? "dark" : "light"}
          >
            {shelf.products.map((product) => (
              <article
                key={product.id}
                className={cn(
                  "card pcard card-hover card-hover-l",
                  band?.dark && "border-cream shc-red",
                )}
              >
                <ProductBadge badge={product.badge} lang={lang} compact />

                <ProductPhotos
                  open={product.id}
                  images={product.images}
                  name={product.name[lang]}
                  sizes="(max-width: 640px) 46vw, (max-width: 1180px) 32vw, 300px"
                  className="aspect-[1.1] max-sm:rounded-[14px] max-sm:border-[3px] sm:aspect-[1.15]"
                />

                <h3 className="display line-clamp-2 text-[17px] leading-[1.05] text-ox sm:text-[clamp(24px,2.2vw,32px)] sm:leading-none">
                  <ProductOpen id={product.id}>{product.name[lang]}</ProductOpen>
                </h3>
                <p className="line-clamp-2 text-[12px] leading-[1.4] font-medium text-body sm:line-clamp-none sm:text-[14px] sm:leading-[1.45]">
                  {product.desc[lang]}
                </p>

                {/* A round "+" while two share a row, the full button once
                    there is room. The rest of the card opens the dish. */}
                <div className="mt-auto flex items-center justify-between gap-2 pt-0.5 sm:gap-2.5 sm:pt-1">
                  <span className="display min-w-0 text-[20px] leading-none text-red sm:text-[30px]">
                    <Price
                      productId={product.id}
                      amount={unitPrice(product)}
                      badge
                    />
                  </span>
                  <QuickAdd product={product} className="sm:hidden" />
                  <AddToCart product={product} className="relative z-[2] max-sm:hidden" />
                </div>
              </article>
            ))}
          </Carousel>
        </Reveal>
      </div>
    </section>
  );
}
