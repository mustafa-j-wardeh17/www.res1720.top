import { OWN_CONTACTS } from "@/lib/page-settings";

/**
 * Where a button may lead, for every form that sets one: the customization
 * page's buttons and the home sections on the badge form.
 */

export const WEB = /^https?:\/\/[^\s/?#]+\.[^\s/?#]+\S*$/i;

/** "instagram.com/smashfire", the way people write it. */
const BARE_DOMAIN = /^[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}(?:[/?#]\S*)?$/i;

/** Adds the "https://" people leave off. */
export const withScheme = (v: string) =>
  BARE_DOMAIN.test(v) ? `https://${v}` : v;

/**
 * Everything a button may point at. A list of what is allowed rather than of
 * what is not: the address ends up in an `href`, where "javascript:" would run.
 */
export const leadsSomewhere = (v: string) =>
  Object.values<string>(OWN_CONTACTS).includes(v) ||
  /^\/(?![/\\])\S*$/.test(v) ||
  WEB.test(v) ||
  /^tel:\+?[\d\s().-]{5,}$/.test(v) ||
  /^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
