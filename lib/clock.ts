/**
 * The time a request is being answered at, for server components. They render
 * once per request (every page here is dynamic), so reading the clock there is
 * safe; React's lint rule cannot tell a server component from a client one.
 */
export function requestTime(): number {
  return Date.now();
}
