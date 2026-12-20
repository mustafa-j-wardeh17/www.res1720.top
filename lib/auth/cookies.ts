/**
 * Auth cookie names. On their own, with no imports, because proxy.ts needs them
 * too. `__Host-` makes the browser refuse the cookie unless it is Secure and
 * belongs to this exact host; it cannot be used over http in development.
 */
const secure = process.env.NODE_ENV === "production";
const prefix = secure ? "__Host-" : "";

export const SESSION_COOKIE = `${prefix}sf_session`;
export const CHALLENGE_COOKIE = `${prefix}sf_challenge`;

export const COOKIE_OPTIONS = {
  httpOnly: true,
  secure,
  sameSite: "lax",
  path: "/",
} as const;
