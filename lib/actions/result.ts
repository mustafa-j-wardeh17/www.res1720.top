/**
 * What an action answers with. `error` is a key of `admin.errors` in the
 * message files, so the browser shows it in its own language.
 *
 * Thrown errors are for bugs and outages; anything the person can do something
 * about comes back as one of these.
 */
export type ActionError =
  | "invalid"
  | "credentials"
  | "suspended"
  | "throttled"
  | "codeWrong"
  | "codeExpired"
  | "passwordWrong"
  | "usernameTaken"
  | "emailTaken"
  | "notFound"
  | "slugTaken"
  | "categoryInUse"
  | "categoryGone"
  /** The badge picked for a product was deleted while its form was open. */
  | "badgeGone"
  | "photoNeeded"
  | "photoExpired"
  | "stale"
  | "notAllowed"
  /** An order cannot go from where it is to where it was asked to go. */
  | "badMove"
  /** Lahza refused the key. */
  | "keyRejected"
  /** Lahza did not answer. */
  | "keyUnreachable"
  /** Every way to pay switched off. */
  | "noPayment"
  /** A date range that ends before it starts. */
  | "badRange"
  /** Card payment needs a Lahza secret key, and there is none. */
  | "noKey"
  /** Not shaped like a Lahza key at all. */
  | "keyShape"
  /** One test key and one live key. */
  | "keyMismatch"
  /** No email settings on the server (SMTP_* or CONTACT_EMAIL/PASSWORD). */
  | "noMail"
  /** A branch with orders: close it instead of deleting it. */
  | "branchInUse"
  /** Staff who see orders need at least one branch, or all of them. */
  | "branchRequired"
  /** The branch picked was deleted or closed meanwhile. */
  | "branchGone"
  /** Another branch already has that name. */
  | "branchNameTaken";

export interface Failure {
  error: ActionError;
  /** The form field to show it under. Absent = above the button. */
  field?: string;
}

export type Result<T extends object = object> =
  ({ error?: undefined } & T) | Failure;

/** For checking a form again on the server, where nobody reads the messages. */
export const silent = (key: string) => key;
