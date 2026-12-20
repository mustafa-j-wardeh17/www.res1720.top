"use client";

import { useEffect, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { signOut } from "@/lib/actions/auth";
import { isAllowed, type Resource } from "@/lib/auth/permissions";
import { cn, personInitials } from "@/lib/utils";
import {
  BagIcon,
  BoxIcon,
  GridIcon,
  ListIcon,
  LogoutIcon,
  MailIcon,
  MenuIcon,
  PencilIcon,
  SearchIcon,
  SettingsIcon,
  StarIcon,
  StoreIcon,
  UsersIcon,
} from "@/components/ui/icons";
import { OrderBell } from "@/components/admin/orders/order-bell";
import { ToastHost } from "@/components/site/toast-host";
import { AdminLangToggle } from "./admin-lang-toggle";
import { useCurrentUser } from "./current-user";
import { AdminRoutePath } from "./route-path";

/**
 * The menu. `needs` is what someone must be able to open to see the entry:
 * a part of the console, or being the owner. Without it, everyone does.
 */
const SECTIONS: {
  key: string;
  href: string;
  Icon: typeof GridIcon;
  match: RegExp;
  needs?: Resource | "owner";
}[] = [
  { key: "dash", href: "/dashboard", Icon: GridIcon, match: /^\/dashboard$/ },
  {
    key: "orders",
    needs: "orders",
    href: "/dashboard/orders",
    Icon: BagIcon,
    match: /^\/dashboard\/orders/,
  },
  {
    key: "customers",
    needs: "customers",
    href: "/dashboard/customers",
    Icon: StarIcon,
    match: /^\/dashboard\/customers/,
  },
  {
    key: "cats",
    needs: "categories",
    href: "/dashboard/product-categories",
    Icon: ListIcon,
    match: /^\/dashboard\/(product-categories|create-product-category)/,
  },
  {
    key: "prods",
    needs: "products",
    href: "/dashboard/products",
    Icon: BoxIcon,
    match: /^\/dashboard\/(products|create-product)$|^\/dashboard\/products\//,
  },
  {
    key: "cust",
    needs: "customization",
    href: "/dashboard/customization",
    Icon: PencilIcon,
    match: /^\/dashboard\/customization/,
  },
  {
    key: "subs",
    needs: "subscribers",
    href: "/dashboard/subscribers",
    Icon: MailIcon,
    match: /^\/dashboard\/subscribers/,
  },
  {
    key: "branches",
    needs: "owner",
    href: "/dashboard/branches",
    Icon: StoreIcon,
    match: /^\/dashboard\/branches/,
  },
  {
    key: "users",
    needs: "owner",
    href: "/dashboard/users",
    Icon: UsersIcon,
    match: /^\/dashboard\/(users|create-user)/,
  },
  {
    key: "settings",
    href: "/dashboard/settings",
    Icon: SettingsIcon,
    match: /^\/dashboard\/settings/,
  },
];

/**
 * Console chrome: collapsible rail, sticky top bar with breadcrumbs, and the
 * route echo the design carried for whoever wires the API.
 *
 * The rail collapses to icons rather than disappearing, so the console keeps
 * its navigation on narrow laptops. A phone has no room even for that: there it
 * starts closed and slides in over the page (see `.side-rail` in globals.css).
 */
export function AdminShell({
  children,
  pulse,
}: {
  children: React.ReactNode;
  /** Orders waiting, for the bell; null for someone who may not see orders. */
  pulse: { waiting: number; latest: number } | null;
}) {
  const t = useTranslations("admin");
  const brand = useTranslations();
  const locale = useLocale();
  const lang = locale === "ar" ? "ar" : "en";
  const pathname = usePathname();
  const [open, setOpen] = useState(true);
  const [drawer, setDrawer] = useState(false);
  const closeDrawer = () => setDrawer(false);
  const [leaving, startLeaving] = useTransition();

  const user = useCurrentUser();
  const isOwner = user.role === "owner";
  const sections = SECTIONS.filter(
    ({ needs }) =>
      !needs ||
      (needs === "owner" ? isOwner : isAllowed(user, needs, "read")),
  );
  const name = user.name[lang];
  const initials = personInitials(name, locale);

  useEffect(() => {
    if (!drawer) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDrawer(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawer]);

  const activeKey = SECTIONS.find((s) => s.match.test(pathname))?.key ?? "dash";

  /** Breadcrumbs: always Dashboard, then the section, then the form if any. */
  const crumbs: { label: string; href?: string }[] = [
    { label: t("nav.dash"), href: "/dashboard" },
  ];
  if (activeKey === "orders")
    crumbs.push({ label: t("nav.orders"), href: "/dashboard/orders" });
  if (activeKey === "customers")
    crumbs.push({ label: t("nav.customers"), href: "/dashboard/customers" });
  if (/^\/dashboard\/orders\/\d+$/.test(pathname))
    crumbs.push({ label: t("orders.detailT") });
  if (/^\/dashboard\/customers\/\d+$/.test(pathname))
    crumbs.push({ label: t("customers.detailT") });
  if (activeKey === "cats")
    crumbs.push({ label: t("nav.cats"), href: "/dashboard/product-categories" });
  if (activeKey === "prods")
    crumbs.push({ label: t("nav.prods"), href: "/dashboard/products" });
  if (activeKey === "cust") crumbs.push({ label: t("nav.cust") });
  if (activeKey === "subs") crumbs.push({ label: t("nav.subs") });
  if (activeKey === "branches") crumbs.push({ label: t("nav.branches") });
  if (activeKey === "users")
    crumbs.push({ label: t("nav.users"), href: "/dashboard/users" });
  if (activeKey === "settings") crumbs.push({ label: t("nav.settings") });
  if (pathname === "/dashboard/create-user")
    crumbs.push({ label: t("users.newT") });
  if (pathname.startsWith("/dashboard/users/"))
    crumbs.push({ label: t("users.editT") });
  if (pathname === "/dashboard/create-product-category")
    crumbs.push({ label: t("catF.newT") });
  if (pathname.startsWith("/dashboard/product-categories/"))
    crumbs.push({ label: t("catF.editT") });
  if (pathname === "/dashboard/create-product")
    crumbs.push({ label: t("prodF.newT") });
  if (/^\/dashboard\/products\/.+\/edit$/.test(pathname))
    crumbs.push({ label: t("prodF.editT") });

  return (
    <div className="flex min-h-screen items-stretch bg-cream">
      {/* ── Rail ────────────────────────────────────────────────────────── */}
      <aside
        data-collapsed={!open}
        data-drawer={drawer}
        className="side-rail top-0 flex print:hidden flex-none flex-col gap-[18px] bg-ox px-3.5 py-5 text-cream max-dt:fixed max-dt:start-0 max-dt:z-[80] max-dt:h-dvh max-dt:overflow-y-auto dt:sticky dt:h-screen dt:overflow-hidden"
      >
        <Link
          href="/dashboard"
          onClick={closeDrawer}
          className="flex items-center gap-[11px] px-1.5 py-1"
        >
          <span className="display grid size-[42px] flex-none place-items-center rounded-full border-[3px] border-cream bg-yolk pt-[5px] text-[24px] leading-none text-ox">
            S
          </span>
          {open && (
            <span className="grid text-start">
              <span className="display pt-[3px] text-[22px] leading-none whitespace-nowrap text-cream">
                {brand("brand")}
              </span>
              <span className="text-[9.5px] font-extrabold tracking-[0.26em] whitespace-nowrap text-yolk">
                {t("auth.console")}
              </span>
            </span>
          )}
        </Link>

        <nav className="grid gap-1.5">
          {open && (
            <div className="px-2.5 pt-2 pb-0.5 text-[10px] font-extrabold tracking-[0.26em] text-cream/45">
              {t("nav.gManage")}
            </div>
          )}

          {sections.map(({ key, href, Icon }) => {
            const on = activeKey === key;
            return (
              <Link
                key={key}
                href={href}
                onClick={closeDrawer}
                title={t(`nav.${key}`)}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-2xl px-3 pt-3 pb-2.5 transition-colors duration-250",
                  on
                    ? "bg-red text-white shadow-[0_4px_0_rgb(0_0_0_/_0.35)]"
                    : "text-cream hover:bg-cream/10",
                )}
              >
                <Icon className="size-[21px] flex-none" />
                {open && (
                  <span className="text-[13px] font-extrabold tracking-[0.1em] whitespace-nowrap">
                    {t(`nav.${key}`)}
                  </span>
                )}
              </Link>
            );
          })}

        </nav>

        <div className="mt-auto grid gap-3">
          <AdminLangToggle variant="rail" />
          <div className="flex items-center gap-[11px] rounded-[18px] bg-cream/10 p-2.5">
            <span className="grid size-[38px] flex-none place-items-center rounded-full border-[3px] border-cream bg-red text-[15px] font-extrabold text-white">
              {initials}
            </span>
            {open && (
              <span className="grid min-w-0 flex-1">
                <span className="truncate text-[13px] font-extrabold">
                  {name}
                </span>
                <span className="text-[10.5px] font-bold tracking-[0.14em] text-yolk">
                  {t(`users.roles.${user.role}`)}
                </span>
              </span>
            )}
            <button
              type="button"
              onClick={() => startLeaving(() => signOut())}
              disabled={leaving}
              title={t("c.logout")}
              aria-label={t("c.logout")}
              className="grid size-8 flex-none place-items-center rounded-[10px] bg-red/25 text-cream transition-colors hover:bg-red"
            >
              <LogoutIcon className="size-4" />
            </button>
          </div>
        </div>
      </aside>

      {drawer && (
        <div
          aria-hidden
          onClick={closeDrawer}
          className="fixed inset-0 z-[70] bg-ox/55 dt:hidden"
        />
      )}

      {/* ── Work area ───────────────────────────────────────────────────── */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-[60] flex print:hidden items-center gap-4 border-b-4 border-ox bg-cream2 px-[clamp(16px,2vw,28px)] py-3.5">
          <MenuButton
            expanded={open}
            onClick={() => setOpen((v) => !v)}
            className="max-dt:hidden"
          />
          <MenuButton
            expanded={drawer}
            onClick={() => setDrawer((v) => !v)}
            className="dt:hidden"
          />

          <div className="grid min-w-0 gap-[3px]">
            <nav aria-label={t("c.breadcrumb")} className="flex flex-wrap items-center gap-2">
              {crumbs.map((crumb, i) =>
                crumb.href && i < crumbs.length - 1 ? (
                  <Link
                    key={crumb.label}
                    href={crumb.href}
                    className="text-[12px] font-extrabold tracking-[0.14em] whitespace-nowrap text-mut hover:text-ox"
                  >
                    {crumb.label}
                  </Link>
                ) : (
                  <span
                    key={crumb.label}
                    aria-current="page"
                    className="text-[12px] font-extrabold tracking-[0.14em] whitespace-nowrap text-ox"
                  >
                    {crumb.label}
                  </span>
                ),
              )}
            </nav>
            <AdminRoutePath className="truncate text-[11px] font-bold tracking-[0.06em] text-mut" />
          </div>

          <div className="flex-1" />

          <div className="flex min-w-0 flex-[0_1_260px] items-center gap-2.5 rounded-full border-[3px] border-ox bg-cream px-3.5 py-2 max-dt:hidden">
            <SearchIcon className="size-[17px] flex-none text-ox" />
            <input
              type="search"
              placeholder={t("c.searchAll")}
              aria-label={t("c.searchAll")}
              className="min-w-0 flex-1 border-0 bg-transparent pt-1 pb-0.5 text-[13px] font-semibold outline-none"
            />
            <span className="flex-none rounded-[7px] border-2 border-ox/30 px-[5px] pt-0.5 pb-px text-[10px] font-extrabold tracking-[0.1em] text-mut">
              ⌘K
            </span>
          </div>

          {pulse && <OrderBell initial={pulse} />}

          <Link
            href="/dashboard/settings"
            className="flex flex-none items-center gap-2.5 rounded-full bg-ox py-[5px] pe-3.5 ps-[5px] transition-colors hover:bg-red max-dt:hidden"
          >
            <span className="grid size-8 place-items-center rounded-full bg-yolk text-[13px] font-extrabold text-ox">
              {initials}
            </span>
            <span className="max-w-[180px] truncate text-[12px] font-extrabold tracking-[0.1em] text-cream">
              {name}
            </span>
          </Link>
        </header>

        <main className="flex-1 px-[clamp(16px,2.4vw,32px)] pt-[clamp(18px,2.4vw,32px)] pb-15">
          <div className="mx-auto">{children}</div>
        </main>
      </div>

      {/* Save / delete / status-toggle confirmations land here. */}
      <ToastHost variant="admin" />
    </div>
  );
}

/** One for the rail, one for the phone's drawer; only ever one on screen. */
function MenuButton({
  expanded,
  onClick,
  className,
}: {
  expanded: boolean;
  onClick: () => void;
  className: string;
}) {
  const t = useTranslations("admin.c");
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={t("toggleSidebar")}
      aria-expanded={expanded}
      className={cn(
        "grid size-10 flex-none place-items-center rounded-[13px] border-[3px] border-ox bg-cream text-ox transition-colors hover:bg-yolk",
        className,
      )}
    >
      <MenuIcon />
    </button>
  );
}
