import bcrypt from "bcryptjs";

/**
 * Password hashing. No `server-only` here: the seed and the owner-reset script
 * hash passwords too, outside Next.
 */
const COST = 12;

/** A hash nothing matches, for usernames that do not exist. */
let decoy: Promise<string> | undefined;

export const hashPassword = (password: string) => bcrypt.hash(password, COST);

/**
 * Pass `null` when there is no such account: the comparison still runs, so an
 * unknown username takes as long to refuse as a wrong password.
 */
export async function checkPassword(
  password: string,
  hash: string | null,
): Promise<boolean> {
  decoy ??= hashPassword(crypto.randomUUID());
  const matches = await bcrypt.compare(password, hash ?? (await decoy));
  return matches && hash !== null;
}
