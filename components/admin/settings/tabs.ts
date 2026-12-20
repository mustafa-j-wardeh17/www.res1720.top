/** Not in settings-view.tsx: the server needs the list itself, and from a
    "use client" file it would only get a reference to it. */
export const SETTINGS_TABS = [
  "account",
  "password",
  "2fa",
  "devices",
  // The shop's, not the person's: the owner only.
  "ordering",
  "delivery",
  "discounts",
] as const;
export type SettingsTab = (typeof SETTINGS_TABS)[number];

export const OWNER_TABS: readonly SettingsTab[] = [
  "ordering",
  "delivery",
  "discounts",
];
