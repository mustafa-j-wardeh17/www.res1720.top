import { getLocale, getTranslations } from "next-intl/server";
import { openBranchesHot } from "@/lib/data/branches";
import type { SectionContent } from "@/lib/data/pages";
import { getShop } from "@/lib/data/shop";
import { formatNumber } from "@/lib/utils";
import { Kicker, Reveal } from "@/components/site/primitives";
import { Locations } from "@/components/site/locations";
import { BranchCards } from "./branch-cards";

/**
 * "Where to find us" on About and Contact: the open branches, straight from
 * Dashboard → Branches. Shown or hidden from Customization like any section.
 *
 * With every branch closed it falls back to the places written on About
 * before branches existed, so the page never loses its addresses.
 */
export async function Branches({
  fallback,
}: {
  fallback: SectionContent<"about", "locations">;
}) {
  const locale = await getLocale();
  const [branches, shop, t] = await Promise.all([
    openBranchesHot(),
    getShop(locale),
    getTranslations("branches"),
  ]);

  if (branches.length === 0) {
    return fallback.items.length > 0 ? <Locations locations={fallback} /> : null;
  }

  return (
    <section className="sec-b-md">
      <div className="shell grid gap-[clamp(22px,3vw,40px)]">
        <Reveal className="grid justify-items-center gap-3 text-center">
          <Kicker tone="red" tilt="left">
            {t("kicker")}
          </Kicker>
          <h2 className="display ink-fluid cast-7 text-[clamp(38px,5.6vw,88px)] leading-[0.9] text-red">
            {t(branches.length === 1 ? "titleOne" : "title")}
          </h2>
          <p className="max-w-[620px] text-[clamp(15px,1.4vw,18px)] font-semibold text-ox">
            {branches.length === 1
              ? t("subOne")
              : t("sub", { n: formatNumber(branches.length, locale) })}
          </p>
        </Reveal>

        <BranchCards
          branches={branches.map((branch) => ({
            id: branch.id,
            name: branch.name,
            address: branch.address,
            phone: branch.phone ?? shop.phone,
            whatsapp: branch.whatsapp ?? shop.whatsapp,
            location: branch.location,
            delivery: branch.delivery,
            pickup: branch.pickup,
            hours: branch.hours,
          }))}
        />
      </div>
    </section>
  );
}
