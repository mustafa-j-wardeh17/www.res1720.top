/** The four destinations that appear in the header pill and the footer list. */
export const PRIMARY_NAV = [
  { href: "/", key: "home" },
  { href: "/menu", key: "shop" },
  { href: "/about", key: "about" },
  { href: "/contact", key: "contact" },
] as const;

export type NavKey = (typeof PRIMARY_NAV)[number]["key"];

/**
 * Column index of each tab in the five-slot mobile bar. Slot 2 is the raised
 * cart button, which the sliding marker skips.
 */
export const MOBILE_TAB_INDEX: Record<NavKey, number> = {
  home: 0,
  shop: 1,
  about: 3,
  contact: 4,
};

/** Which nav entry owns a given pathname (locale prefix already stripped). */
export function activeNavKey(pathname: string): NavKey | null {
  if (pathname === "/") return "home";
  const match = PRIMARY_NAV.find(
    (item) => item.href !== "/" && pathname.startsWith(item.href),
  );
  return match ? match.key : null;
}
