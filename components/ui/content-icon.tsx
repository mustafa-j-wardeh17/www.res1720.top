import type { ContentIcon as IconName } from "@/lib/generated/prisma/enums";
import { ChatIcon, MailIcon, PhoneIcon, PinIcon, WhatsappIcon } from "./icons";

const ICONS = {
  whatsapp: WhatsappIcon,
  phone: PhoneIcon,
  mail: MailIcon,
  pin: PinIcon,
  chat: ChatIcon,
} satisfies Record<IconName, unknown>;

/** Draws the glyph the owner picked for a button or a channel card. */
export function ContentIcon({
  name,
  className,
}: {
  name: IconName;
  className?: string;
}) {
  const Icon = ICONS[name];
  return <Icon aria-hidden className={className} />;
}
