import { Link } from "@/i18n/navigation";

/**
 * A link whose destination was typed by the shop owner.
 *
 * "/menu" stays inside the site and keeps the visitor's language; a web address
 * opens in a new tab; `tel:` and `mailto:` are left to the device.
 */
export function ContentLink({
  href,
  ...rest
}: { href: string } & Omit<React.ComponentProps<"a">, "href" | "ref">) {
  if (href.startsWith("/")) return <Link href={href} {...rest} />;

  const newTab = /^https?:/i.test(href)
    ? { target: "_blank", rel: "noopener noreferrer" }
    : {};
  return <a href={href} {...newTab} {...rest} />;
}
