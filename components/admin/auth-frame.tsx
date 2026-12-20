import { Link } from "@/i18n/navigation";
import { BackIcon } from "@/components/ui/icons";

/** Heading of the auth screens after the first: way back, title, one line. */
export function AuthHead({
  back,
  title,
  subtitle,
}: {
  back: { href: string; label: string };
  title: string;
  subtitle: string;
}) {
  return (
    <>
      <Link
        href={back.href}
        className="mb-[18px] inline-flex items-center gap-2 text-[12px] font-extrabold tracking-[0.16em] text-ox transition-colors hover:text-red"
      >
        <BackIcon className="size-4 rtl:-scale-x-100" />
        {back.label}
      </Link>
      <h2 className="display mb-2 text-[clamp(34px,4vw,52px)] leading-[0.94] text-ox">
        {title}
      </h2>
      <p className="mb-6 text-[15px] leading-[1.55] font-semibold text-body">
        {subtitle}
      </p>
    </>
  );
}
