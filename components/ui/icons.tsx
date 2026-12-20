import type { SVGProps } from "react";

/**
 * Every icon in the product, traced from the source design.
 *
 * They paint with `currentColor` so colour is a Tailwind text utility on the
 * parent rather than a hard-coded attribute — that is what lets the same glyph
 * sit on cream, ox and red backgrounds without duplicate components.
 */

type IconProps = SVGProps<SVGSVGElement>;

const stroked = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

export function SearchIcon({ className = "size-[19px]", ...rest }: IconProps) {
  return (
    <svg {...stroked} strokeWidth={2.6} className={className} {...rest}>
      <circle cx="11" cy="11" r="7" />
      <path d="M16.5 16.5 21 21" />
    </svg>
  );
}

export function WhatsappIcon({ className = "size-[21px]", ...rest }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} {...rest}>
      <path d="M12.04 2C6.6 2 2.2 6.4 2.2 11.84c0 1.94.55 3.75 1.5 5.28L2 22l5.03-1.64a9.8 9.8 0 0 0 5.01 1.37c5.44 0 9.84-4.4 9.84-9.84S17.48 2 12.04 2Zm5.72 13.9c-.24.68-1.4 1.3-1.93 1.35-.53.05-1.03.24-3.48-.96-2.45-1.2-3.98-3.86-4.1-4.04-.12-.18-.96-1.42-.9-2.66.05-1.24.72-1.83.97-2.08.25-.25.53-.31.7-.31h.5c.16 0 .38-.06.58.46l.8 1.98c.07.16.11.35 0 .55l-.36.55c-.12.17-.25.26-.11.5.14.24.62 1.07 1.33 1.73.91.85 1.68 1.11 1.92 1.23.24.12.38.1.53-.06l.75-.87c.19-.22.35-.15.58-.06l1.65.78c.24.12.4.17.46.27.06.1.06.6-.18 1.28Z" />
    </svg>
  );
}

export function PhoneIcon({ className = "size-[25px]", ...rest }: IconProps) {
  return (
    <svg {...stroked} strokeWidth={2.4} className={className} {...rest}>
      <path d="M4 5c0-1 1-2 2-2h1.6c.7 0 1.3.5 1.5 1.2l.7 2.6c.2.7-.1 1.4-.7 1.8l-1 .7a12 12 0 0 0 5.6 5.6l.7-1c.4-.6 1.1-.9 1.8-.7l2.6.7c.7.2 1.2.8 1.2 1.5V18c0 1.1-.9 2-2 2h-.5C10.6 20 4 13.4 4 5.5Z" />
    </svg>
  );
}

export function MailIcon({ className = "size-[25px]", ...rest }: IconProps) {
  return (
    <svg {...stroked} strokeWidth={2.2} className={className} {...rest}>
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <path d="m4 7 8 6 8-6" />
    </svg>
  );
}

export function PinIcon({ className = "size-[25px]", ...rest }: IconProps) {
  return (
    <svg {...stroked} strokeWidth={2.4} className={className} {...rest}>
      <path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11Z" />
      <circle cx="12" cy="10" r="2.6" />
    </svg>
  );
}

export function HomeIcon({ className = "size-[23px]", ...rest }: IconProps) {
  return (
    <svg {...stroked} strokeWidth={2.4} className={className} {...rest}>
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5.5 9.5V21h13V9.5" />
    </svg>
  );
}

export function BagIcon({ className = "size-[23px]", ...rest }: IconProps) {
  return (
    <svg {...stroked} strokeWidth={2.4} className={className} {...rest}>
      <path d="M3 8h18l-1.5 12H4.5L3 8Z" />
      <path d="M8 8a4 4 0 0 1 8 0" />
    </svg>
  );
}

export function CartIcon({ className = "size-[27px]", ...rest }: IconProps) {
  return (
    <svg {...stroked} strokeWidth={2.6} className={className} {...rest}>
      <circle cx="9" cy="20" r="1.6" />
      <circle cx="18" cy="20" r="1.6" />
      <path d="M2 3h3l2.6 12h11.2l1.9-8H6" />
    </svg>
  );
}

export function InfoIcon({ className = "size-[23px]", ...rest }: IconProps) {
  return (
    <svg {...stroked} strokeWidth={2.4} className={className} {...rest}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v6" />
      <path d="M12 7.6h.01" />
    </svg>
  );
}

export function ChatIcon({ className = "size-[23px]", ...rest }: IconProps) {
  return (
    <svg {...stroked} strokeWidth={2.4} className={className} {...rest}>
      <path d="M21 12a8 8 0 0 1-8 8H7l-4 3V12a8 8 0 0 1 8-8h2a8 8 0 0 1 8 8Z" />
      <path d="M9 11h7M9 15h4" />
    </svg>
  );
}

/* ── Admin ───────────────────────────────────────────────────────────────── */

export function CheckIcon({ className = "size-[16px]", ...rest }: IconProps) {
  return (
    <svg {...stroked} strokeWidth={3.2} className={className} {...rest}>
      <path d="m4 12.5 5 5L20 6.5" />
    </svg>
  );
}

export function GridIcon({ className = "size-[21px]", ...rest }: IconProps) {
  return (
    <svg {...stroked} strokeWidth={2.3} className={className} {...rest}>
      <rect x="3" y="3" width="7.5" height="7.5" rx="2" />
      <rect x="13.5" y="3" width="7.5" height="7.5" rx="2" />
      <rect x="3" y="13.5" width="7.5" height="7.5" rx="2" />
      <rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2" />
    </svg>
  );
}

export function ListIcon({ className = "size-[21px]", ...rest }: IconProps) {
  return (
    <svg {...stroked} strokeWidth={2.3} className={className} {...rest}>
      <path d="M4 7h16M4 12h16M4 17h9" />
      <circle cx="18.5" cy="17" r="2.2" />
    </svg>
  );
}

export function BoxIcon({ className = "size-[21px]", ...rest }: IconProps) {
  return (
    <svg {...stroked} strokeWidth={2.3} className={className} {...rest}>
      <path d="M3 8.5 12 4l9 4.5-9 4.5z" />
      <path d="M3 8.5V16l9 4.5 9-4.5V8.5" />
    </svg>
  );
}

export function UsersIcon({ className = "size-[21px]", ...rest }: IconProps) {
  return (
    <svg {...stroked} strokeWidth={2.4} className={className} {...rest}>
      <circle cx="9" cy="8" r="3.6" />
      <path d="M2.8 20c.4-3.6 2.9-5.6 6.2-5.6s5.8 2 6.2 5.6" />
      <path d="M15.6 4.8a3.6 3.6 0 0 1 0 6.4M17.8 14.9c2 .8 3.2 2.6 3.4 5.1" />
    </svg>
  );
}

export function SettingsIcon({ className = "size-[21px]", ...rest }: IconProps) {
  return (
    <svg {...stroked} strokeWidth={2.4} className={className} {...rest}>
      <path d="M4 7h9M19 7h1M4 17h1M11 17h9" />
      <circle cx="16" cy="7" r="2.8" />
      <circle cx="8" cy="17" r="2.8" />
    </svg>
  );
}

export function LockIcon({ className = "size-[21px]", ...rest }: IconProps) {
  return (
    <svg {...stroked} strokeWidth={2.4} className={className} {...rest}>
      <rect x="4.5" y="10.5" width="15" height="10" rx="3" />
      <path d="M8 10.5V7.6a4 4 0 0 1 8 0v2.9M12 14.4v2.2" />
    </svg>
  );
}

export function LogoutIcon({ className = "size-[16px]", ...rest }: IconProps) {
  return (
    <svg {...stroked} strokeWidth={2.4} className={className} {...rest}>
      <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" />
      <path d="M10 8 6 12l4 4M6 12h9" />
    </svg>
  );
}

export function MenuIcon({ className = "size-[19px]", ...rest }: IconProps) {
  return (
    <svg {...stroked} strokeWidth={2.6} className={className} {...rest}>
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  );
}

export function BellIcon({ className = "size-[19px]", ...rest }: IconProps) {
  return (
    <svg {...stroked} strokeWidth={2.4} className={className} {...rest}>
      <path d="M18 15V10a6 6 0 1 0-12 0v5l-1.5 3h15z" />
      <path d="M10 21h4" />
    </svg>
  );
}

export function EyeIcon({ className = "size-[15px]", ...rest }: IconProps) {
  return (
    <svg {...stroked} strokeWidth={2.4} className={className} {...rest}>
      <path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6-10-6-10-6Z" />
      <circle cx="12" cy="12" r="2.4" />
    </svg>
  );
}

export function PencilIcon({ className = "size-[15px]", ...rest }: IconProps) {
  return (
    <svg {...stroked} strokeWidth={2.4} className={className} {...rest}>
      <path d="M4 20h4L20 8l-4-4L4 16z" />
    </svg>
  );
}

export function TrashIcon({ className = "size-[15px]", ...rest }: IconProps) {
  return (
    <svg {...stroked} strokeWidth={2.4} className={className} {...rest}>
      <path d="M5 7h14M9 7V5h6v2M7 7l1 13h8l1-13" />
    </svg>
  );
}

export function PlusIcon({ className = "size-[16px]", ...rest }: IconProps) {
  return (
    <svg {...stroked} strokeWidth={3} className={className} {...rest}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

/** Points forward in reading order — flipped for RTL by `rtl:-scale-x-100`. */
export function ArrowIcon({ className = "size-[16px]", ...rest }: IconProps) {
  return (
    <svg {...stroked} strokeWidth={3} className={className} {...rest}>
      <path d="M10 6l6 6-6 6" />
    </svg>
  );
}

/** Points down; turn it to show something is open. */
export function ChevronIcon({ className = "size-[16px]", ...rest }: IconProps) {
  return (
    <svg {...stroked} strokeWidth={3.4} className={className} {...rest}>
      <path d="m5 9 7 7 7-7" />
    </svg>
  );
}

/** Points back in reading order. */
export function BackIcon({ className = "size-[16px]", ...rest }: IconProps) {
  return (
    <svg {...stroked} strokeWidth={3} className={className} {...rest}>
      <path d="M14 6l-6 6 6 6" />
    </svg>
  );
}

export function AlertIcon({ className = "size-[18px]", ...rest }: IconProps) {
  return (
    <svg {...stroked} strokeWidth={2.6} className={className} {...rest}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v5M12 16h.01" />
    </svg>
  );
}

export function WarningIcon({ className = "size-[20px]", ...rest }: IconProps) {
  return (
    <svg {...stroked} strokeWidth={2.6} className={className} {...rest}>
      <path d="M12 4 3 19h18z" />
      <path d="M12 10v4M12 16.5h.01" />
    </svg>
  );
}

export function ImageIcon({ className = "size-[34px]", ...rest }: IconProps) {
  return (
    <svg {...stroked} strokeWidth={2.2} className={className} {...rest}>
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <path d="m5 17 4.5-5 3.5 3.5 2.5-2.5L20 17" />
      <circle cx="15" cy="9" r="1.4" />
    </svg>
  );
}

export function StarIcon({ className = "size-[15px]", ...rest }: IconProps) {
  return (
    <svg {...stroked} strokeWidth={2.4} className={className} {...rest}>
      <path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8Z" />
    </svg>
  );
}

/**
 * iOS Share — the tray with an arrow leaving it.
 *
 * Both of these are quotations of Apple's own chrome, so unlike every other
 * glyph here they are drawn to match the button the visitor is being sent to
 * look for rather than to match this icon set. They are never mirrored in RTL
 * for the same reason: the real button does not move.
 */
export function ShareIosIcon({ className = "size-[20px]", ...rest }: IconProps) {
  return (
    <svg {...stroked} strokeWidth={2.2} className={className} {...rest}>
      <path d="M12 15V4" />
      <path d="M8.5 7.5 12 4l3.5 3.5" />
      <path d="M6 11.5H5a2 2 0 0 0-2 2V19a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5.5a2 2 0 0 0-2-2h-1" />
    </svg>
  );
}

/** iOS "Add to Home Screen" — a rounded tile with a plus in it. */
export function AddSquareIcon({ className = "size-[20px]", ...rest }: IconProps) {
  return (
    <svg {...stroked} strokeWidth={2.2} className={className} {...rest}>
      <rect x="4" y="4" width="16" height="16" rx="4" />
      <path d="M12 8.5v7M8.5 12h7" />
    </svg>
  );
}

/** A horizontal "•••" — Safari 26's page menu, and most in-app browsers'. */
export function MoreDotsIcon({ className = "size-[20px]", ...rest }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} {...rest}>
      <circle cx="5" cy="12" r="2.1" />
      <circle cx="12" cy="12" r="2.1" />
      <circle cx="19" cy="12" r="2.1" />
    </svg>
  );
}

/** A vertical "⋮" — the overflow menu in Android browsers. */
export function KebabIcon({ className = "size-[20px]", ...rest }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} {...rest}>
      <circle cx="12" cy="5" r="2.1" />
      <circle cx="12" cy="12" r="2.1" />
      <circle cx="12" cy="19" r="2.1" />
    </svg>
  );
}

/** "Open in browser" — a window with an arrow leaving it. */
export function ExternalIcon({ className = "size-[20px]", ...rest }: IconProps) {
  return (
    <svg {...stroked} strokeWidth={2.2} className={className} {...rest}>
      <path d="M14 4h6v6" />
      <path d="M20 4 11 13" />
      <path d="M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4" />
    </svg>
  );
}

export function LinkIcon({ className = "size-[18px]", ...rest }: IconProps) {
  return (
    <svg {...stroked} strokeWidth={2.4} className={className} {...rest}>
      <path d="M10 14a4.5 4.5 0 0 0 6.4 0l3.2-3.2a4.5 4.5 0 0 0-6.4-6.4L12 5.6" />
      <path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3.2 3.2a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2" />
    </svg>
  );
}

/** A chunky arrow pointing down, for the "it is right here" cue. */
export function PointerArrowIcon({ className = "size-[30px]", ...rest }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      stroke="var(--color-ox)"
      strokeWidth={1.8}
      strokeLinejoin="round"
      className={className}
      {...rest}
    >
      <path d="M9 2.5h6v9.5h4.5L12 21.5 4.5 12H9z" />
    </svg>
  );
}

/* ── Ordering ───────────────────────────────────────────────────────────── */

export function LocateIcon({ className = "size-[19px]", ...rest }: IconProps) {
  return (
    <svg {...stroked} strokeWidth={2.4} className={className} {...rest}>
      <circle cx="12" cy="12" r="7" />
      <circle cx="12" cy="12" r="2.2" fill="currentColor" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
    </svg>
  );
}

export function ClockIcon({ className = "size-[19px]", ...rest }: IconProps) {
  return (
    <svg {...stroked} strokeWidth={2.4} className={className} {...rest}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3.2 2" />
    </svg>
  );
}

export function CardIcon({ className = "size-[22px]", ...rest }: IconProps) {
  return (
    <svg {...stroked} strokeWidth={2.2} className={className} {...rest}>
      <rect x="2.5" y="5" width="19" height="14" rx="2.5" />
      <path d="M2.5 10h19M6.5 15h4" />
    </svg>
  );
}

export function CashIcon({ className = "size-[22px]", ...rest }: IconProps) {
  return (
    <svg {...stroked} strokeWidth={2.2} className={className} {...rest}>
      <rect x="2.5" y="6" width="19" height="12" rx="2" />
      <circle cx="12" cy="12" r="2.6" />
      <path d="M6 9.5v5M18 9.5v5" />
    </svg>
  );
}

export function ScooterIcon({ className = "size-[22px]", ...rest }: IconProps) {
  return (
    <svg {...stroked} strokeWidth={2.2} className={className} {...rest}>
      <circle cx="6" cy="17" r="2.6" />
      <circle cx="18" cy="17" r="2.6" />
      <path d="M8.6 17h6.8M14 17l-2-7h-3M16 7h2l2.4 7.4M12 10h4" />
    </svg>
  );
}

export function StoreIcon({ className = "size-[22px]", ...rest }: IconProps) {
  return (
    <svg {...stroked} strokeWidth={2.2} className={className} {...rest}>
      <path d="M4 10v10h16V10M3 10l1.6-6h14.8L21 10M3 10h18" />
      <path d="M10 20v-5h4v5" />
    </svg>
  );
}

export function RefreshIcon({ className = "size-[16px]", ...rest }: IconProps) {
  return (
    <svg {...stroked} strokeWidth={2.6} className={className} {...rest}>
      <path d="M20 11a8 8 0 0 0-14.3-4.6L4 8M4 4v4h4M4 13a8 8 0 0 0 14.3 4.6L20 16M20 20v-4h-4" />
    </svg>
  );
}

export function PrinterIcon({ className = "size-[16px]", ...rest }: IconProps) {
  return (
    <svg {...stroked} strokeWidth={2.4} className={className} {...rest}>
      <path d="M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7z" />
    </svg>
  );
}

export function TagIcon({ className = "size-[16px]", ...rest }: IconProps) {
  return (
    <svg {...stroked} strokeWidth={2.4} className={className} {...rest}>
      <path d="M3 12V4h8l10 10-8 8L3 12Z" />
      <circle cx="7.5" cy="8.5" r="1.4" fill="currentColor" />
    </svg>
  );
}
