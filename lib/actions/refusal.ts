import "server-only";
import { Prisma } from "@/lib/generated/prisma/client";
import { UploadExpired } from "@/lib/uploads";
import type { Failure } from "./result";

/** Prisma's names for the two refusals that mean something to a person. */
export const DUPLICATE = "P2002";
export const BROKEN_LINK = "P2003";

/** An update or a delete that found nothing to change. */
const GONE = "P2025";

/** Thrown inside a transaction to undo it and answer with `failure`. */
export class Refused extends Error {
  constructor(readonly failure: Failure) {
    super(failure.error);
  }
}

/**
 * Turns what the database said no to into something a form can show. Asking it
 * first whether a save would work leaves a gap for someone else to save in;
 * asking forgiveness does not. Anything unexpected is thrown on.
 */
export function refusal(
  error: unknown,
  meanings: Record<string, Failure> = {},
): Failure {
  if (error instanceof Refused) return error.failure;
  if (error instanceof UploadExpired) return { error: "photoExpired" };
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code in meanings) return meanings[error.code];
    if (error.code === GONE) return { error: "stale" };
  }
  throw error;
}

export const SLUG_TAKEN: Failure = { error: "slugTaken", field: "slug" };
