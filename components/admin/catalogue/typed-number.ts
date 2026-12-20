import { signedMoney } from "@/lib/schemas/catalogue";

/** What a number box holds so far, or null while it is not a number yet. */
export function typedNumber(text: string | undefined): number | null {
  const { success, data } = signedMoney.safeParse(text);
  return success ? data : null;
}
