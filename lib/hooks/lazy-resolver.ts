"use client";

import type { FieldValues, Resolver } from "react-hook-form";
import type { ZodType } from "zod";

/**
 * A react-hook-form resolver that loads Zod the first time it is needed.
 *
 * Zod is the biggest library on the storefront, and the public forms (the
 * newsletter box, the contact form) sit far down their pages. Loading it on
 * first focus instead of with the page keeps it off the critical path, while
 * the browser still checks with the very schema the server checks with.
 *
 * Call `warm()` on focus so the first keystroke never waits for the download.
 */
export function lazyZodResolver<T extends FieldValues>(
  load: () => Promise<ZodType>,
): Resolver<T> & { warm: () => void } {
  let ready: Promise<Resolver<T>> | null = null;
  const get = () =>
    (ready ??= Promise.all([import("@hookform/resolvers/zod"), load()]).then(
      ([{ zodResolver }, schema]) =>
        // The schemas are typed loosely here; the form's own generic is the contract.
        zodResolver(schema as never) as unknown as Resolver<T>,
    ));
  const resolver = (async (values, context, options) =>
    (await get())(values, context, options)) as Resolver<T> & { warm: () => void };
  resolver.warm = () => void get();
  return resolver;
}
