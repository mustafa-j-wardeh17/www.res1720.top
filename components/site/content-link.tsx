import { Link } from "@/i18n/navigation";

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
