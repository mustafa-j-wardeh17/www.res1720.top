import "server-only";
import { headers } from "next/headers";
import { clientIp, hit, hitAll, type PolicyName } from "@/lib/rate-limit";

/**
 * Where a request came from. The address is only as honest as the server in
 * front of the app: behind nginx or a host such as Vercel it is the visitor's,
 * because those overwrite the header. It is used to slow guessing down and to
 * label devices, never to let anyone in.
 */
export async function requestOrigin() {
  const list = await headers();
  return {
    // See `clientIp`: the address nginx saw, never one the client wrote.
    ip: clientIp((name) => list.get(name)),
    userAgent: list.get("user-agent")?.slice(0, 255) ?? null,
  };
}

/**
 * `https://smashfire.ps`, or `http://localhost:3000` in development: the site
 * as the visitor reached it, for addresses that leave the site and come back,
 * such as the card company's return address.
 */
export async function requestBaseUrl(): Promise<string> {
  // On the live site its configured address beats whatever a request claims:
  // payment return links are built from this. Development keeps localhost.
  const site = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "");
  if (
    process.env.NODE_ENV === "production" &&
    site &&
    /^https?:\/\/[a-z0-9.-]+(:\d+)?$/i.test(site)
  ) {
    return site;
  }
  const list = await headers();
  const host = (list.get("x-forwarded-host") ?? list.get("host") ?? "")
    .split(",")[0]
    .trim();
  if (!/^[a-z0-9.-]+(:\d+)?$/i.test(host)) {
    return "https://smashfire.ps";
  }
  const forwarded = list.get("x-forwarded-proto")?.split(",")[0].trim();
  const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
  return `${forwarded ?? (local ? "http" : "https")}://${host}`;
}

/**
 * Takes one request from each named limit (lib/rate-limit.ts) for this
 * visitor, or for the key given with it. False means "too many — refuse".
 *
 *   if (!(await allowed(["contact"], ["contactDaily"]))) return { error: "throttled" };
 *   if (!(await allowed(["adminWrite", `user:${user.id}`]))) …
 */
export async function allowed(
  ...checks: ([PolicyName] | [PolicyName, string])[]
): Promise<boolean> {
  const { ip } = await requestOrigin();
  if (checks.length === 1) {
    const [name, key] = checks[0];
    return hit(name, key ?? ip).ok;
  }
  return hitAll(checks.map(([name, key]) => [name, key ?? ip])).ok;
}
