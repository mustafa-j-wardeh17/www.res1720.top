# SMASHFIRE

Bilingual (Arabic / English) storefront and admin console for a smashed-burger
shop in Hebron, built on Next.js 16 (App Router) and Tailwind CSS 4.

**Everything on the storefront comes from the database**, so MySQL has to be
running: the pages from the page settings tables (see
[Page settings](#page-settings)), the menu from the menu tables (see
[Menu](#menu) and [Photos](#photos)). The console edits both. Staff accounts,
permissions and two-factor sign-in are real too (see
[Staff and sign-in](#staff-and-sign-in)). Still open: the dashboard's orders are
samples, and real orders are handed off to WhatsApp. The seams are listed under
[Wiring the backend](#wiring-the-backend).

```bash
npm run dev     # http://localhost:3000 → redirects to /ar
npm run build
npm start
npm run lint
```

---

## Routes

Every route is locale-prefixed (`/ar/…`, `/en/…`; `/` redirects to `/ar`).

**Storefront** — `app/[locale]/(site)/`

| Route       | Screen                                                    |
| ----------- | --------------------------------------------------------- |
| `/`         | Home: hero, offer band, a section per featured badge, craft, delivery map, gallery, reviews, newsletter |
| `/menu`     | Full menu with search, category filter, sort, priced options, quantity steppers |
| `/about`    | Story, stats, craft, team, locations, press               |
| `/contact`  | Contact channels, message form, response times, socials, locations |
| `/faq`      | Accordion + contact call-to-action                        |
| `/terms`    | Terms of service                                          |
| `/privacy`  | Privacy policy                                            |
| `/checkout` | Delivery or pickup, details, saved addresses, time, cash or card, live total |
| `/order/[token]` | One order: status as it changes, paying again, switching to cash |

**Console** — `app/[locale]/(admin)/`

| Route                                        | Screen                        |
| -------------------------------------------- | ----------------------------- |
| `/auth/login`                                | Sign in                       |
| `/auth/forgot-password-username`             | Request a reset code          |
| `/auth/verify-otp`                           | Six-digit code: reset email, or two-factor |
| `/auth/reset-password`                       | Choose a new password         |
| `/dashboard`                                 | Today's orders and sales against last week, waiting orders, drafts left to publish |
| `/dashboard/orders`                          | Orders: status tabs, search, filters, refreshes itself |
| `/dashboard/orders/[id]`                     | One order: next step, cancel, payments, history, print |
| `/dashboard/customers`                       | Customers, known by phone number |
| `/dashboard/customers/[id]`                  | One customer: every order, personal discount, notes |
| `/dashboard/product-categories`              | Category table: search, publish, delete |
| `/dashboard/create-product-category`         | Create category               |
| `/dashboard/product-categories/[slug]/edit`  | Edit category                 |
| `/dashboard/products`                        | Product table: search, filters and pages in the address |
| `/dashboard/create-product`                  | Create product                |
| `/dashboard/products/[slug]/edit`            | Edit product                  |
| `/dashboard/customization`                   | Page settings: a General tab, then one tab per page with one card per section |
| `/dashboard/users`                           | Staff table (owner only)      |
| `/dashboard/create-user`                     | Create a staff account (owner only) |
| `/dashboard/users/[id]/edit`                 | Edit a staff account and its permissions (owner only) |
| `/dashboard/settings`                        | Your own account: details, password, two-factor, devices. For the owner also ordering & payment, delivery, discounts |
| `/dashboard/no-access`                       | Where a page you may not open sends you |

**API** — `app/api/`

| Route                             | Returns                                  |
| --------------------------------- | ---------------------------------------- |
| `GET /api/pages/[page]?locale=ar` | One page's visible sections, in one language. Pages: `home`, `menu`, `about`, `contact`, `faq`, `terms`, `privacy` |
| `POST /api/uploads`               | For the console's forms: takes one photo as the request body, returns the name a form saves it under |
| `GET /api/orders/[token]`         | An order's status, for its page to poll |
| `GET /api/payments/lahza/callback` | Where Lahza sends the customer back; checks the payment, then opens the order |
| `POST /api/payments/lahza/webhook` | Lahza's webhook: signed, checked against Lahza before anything is trusted |
| `GET /api/cron/payments`          | Chases open card payments. Needs `Authorization: Bearer <CRON_SECRET>` |
| `GET /api/admin/orders/pulse`     | For the console's bell: orders waiting, and the newest |

`GET /uploaded-images/…` (`app/uploaded-images/`) serves the photos themselves.

---

## Three rules the codebase holds to

### 1. No `style` attributes, anywhere

`style-src` in production is `'self' 'nonce-…'` with **no `'unsafe-inline'`**, so
an inline style would simply be blocked. Everything static is a Tailwind class
or a component class in `app/globals.css`.

The handful of genuinely continuous values — scroll progress, cursor position,
the nav pill's geometry, drawer transforms, meter widths — are written as CSS
custom properties through the CSSOM in `lib/hooks/use-style-vars.ts`, which CSP
does not govern. Their `var()` consumers live in the **DYNAMIC STATE** block of
`app/globals.css`.

The single exception is `next/image`, which stamps `style="color:transparent"`
on every optimised `<img>`. That one declaration is allowed by hash in
`lib/security.ts` rather than by reopening the directive.

### 2. One container for every storefront section

`.shell` (max 1320px + fluid gutters) wraps the content of every customer-facing
section. Sections own their vertical rhythm and full-bleed backgrounds; the
shell owns width and gutters, so nothing drifts between pages. `.shell-prose`
and `.shell-tight` are reading-width columns nested *inside* it.

### 3. What the owner edits lives in the database, interface strings in `messages/`

Page content — headings, paragraphs, photos, legal copy, SEO titles — and the
shop's own facts — numbers, address, delivery fee — are in the page settings
tables. `messages/en.json` and `messages/ar.json` keep what belongs to the
software: the bag, validation messages, the console, the header, the footer's
column titles, the 404 page. Products and categories are in the menu tables.
Everywhere, both languages of a record sit in one row.

---

## Architecture

```
app/[locale]/
  layout.tsx              html/body, dir, fonts, force-dynamic (nonce needs SSR)
  (site)/layout.tsx       intro curtain, cursor, progress bar, header, footer,
                          tab bar, cart drawer, toast, motion provider
  (admin)/auth/layout.tsx split-screen auth frame
  (admin)/dashboard/…     console shell (collapsible rail + top bar)

components/
  site/                   storefront chrome and sections
  admin/                  console shell, tables, forms
  admin/catalogue/        category and product tables, forms, photo fields
  ui/                     icons, form-field plumbing

lib/
  page-settings.ts        every tab, section and field of the customization page
  security.ts             CSP builder + static hardening headers
  types.ts                domain types shared by both halves
  data/pages.ts           page settings: storefront and console readers
  data/shop.ts            contacts, delivery amounts and opening hours
  data/menu.ts            the live menu, for the storefront
  data/catalogue.ts       categories and products, for the console
  data/admin.ts           sample orders and figures for the dashboard
  data/users.ts           staff and own-account readers (server only)
  auth/                   sessions, permissions, guards, TOTP, throttling
  actions/                server actions: sign-in, own account, staff, categories,
                          products, page settings
  uploads.ts              photo files on disk (server only)
  mail.ts                 outgoing email
  schemas/                Zod schemas (localised factories)
  store/                  zustand: cart, toasts
  product-options.ts      option choice → price, label and cart line key
  prisma.ts               the database client (server only)
  hooks/use-style-vars.ts CSSOM custom-property writer
  whatsapp.ts             contact links, order / enquiry message composers

i18n/                     next-intl routing, request config, navigation
proxy.ts                  per-request nonce + CSP, next-intl locale resolution,
                          console visitors without a session → sign-in
```

### Motion

`components/site/motion-provider.tsx` owns GSAP ScrollTrigger and Lenis. It
loads both dynamically inside an effect (they touch `window` at import time).
Triggers follow `<main>` rather than the address: whenever its content is
swapped (the loading spinner, then the page streamed in after it) dead triggers
are killed and new elements get theirs, before the browser paints. Two data
attributes drive it:

- `data-reveal` — fade-and-rise entrance (use the `<Reveal>` component)
- `data-para="0.3"` — parallax depth, relative to the nearest `[data-sec]`

Smooth scrolling never fights the browser over where the window is:

- **Nothing scrolls the window on load.** Lenis starts from wherever the visitor
  already is, so scrolling before the page has finished loading is kept.
- **After a page change** Lenis adopts the position Next.js chose (the top, or
  the old spot going back) and drops any glide left from the last page.
- **Overlays freeze the page with `useScrollLock(open)`**, never by touching
  `body` themselves. Each one holds its own lock, so one closing cannot free the
  page under another. The intro curtain is also held by CSS before any script
  runs (`html:has([data-intro])`).
- **A scrollable panel over a frozen page needs `data-lenis-prevent`**, or Lenis
  swallows the wheel over it too (the cart's list has it).

`components/site/marquee.tsx` is every scrolling strip (home, intro curtain,
sign-in). It takes a list of phrases of any length, fills the window, travels
left in English and right in Arabic, and takes its `speed` in font sizes per
second. Do not write a second one with a bare `translateX(-50%)`: on an Arabic
page that pulls the text off its own edge and leaves the band empty.

Everything respects `prefers-reduced-motion`.

### Forms

Every form is react-hook-form + Zod. Schemas are **factories** that take the
translator, so error messages come from the same catalogue as the labels and
re-render in the new language when the locale changes:

```ts
const form = useForm({ resolver: zodResolver(contactSchema(t)) });
```

`components/ui/field.tsx` owns the accessibility wiring — label association,
`aria-invalid`, `aria-describedby` pointing at a live error region — so
individual forms only describe their inputs.

Admin numeric fields are typed as text and coerced by the schema, so the form is
typed `useForm<Input, unknown, Parsed>` and `onSubmit` receives numbers.

Forms that talk to the server call an action from `lib/actions/` through
`useSubmit()`. Actions parse the values again with the same schema and return
`{ error, field? }`, whose words are in `admin.errors`.

### Right-to-left

`dir` is set on `<html>` from the locale. Layout uses logical properties
throughout (`ps-*`, `-end-*`, `border-s-*`), and the mirrored pieces — progress
bar origin, tab marker direction, drawer slide — are handled by
`html[dir="rtl"]` rules in `globals.css`.

Arabic swaps the display face from Modak to Lalezar. Everything it needs is in
the unlayered **ARABIC TYPE** block near the top of `globals.css`:

- **Never tracked.** Letter-spacing pulls a joined script apart.
- **Outlined stroke-first** (`paint-order`). Arabic letters overlap where they
  join, and a stroke on top of the fill draws a line through every join. Only
  `.ink-*` type is outlined.
- **Shadowed with a filter**, not `text-shadow`, which Safari drops from
  stroke-first text.
- **Never faux-bold.** Lalezar has one weight; `font-synthesis: none` keeps it
  crisp while the ₪ it lacks comes from Baloo at 800.
- **Small labels one step larger** than the Latin ones, so the dots stay open.

The heading leading carries `!important` deliberately — without it, per-heading
`leading-*` classes win and the marks of two lines collide.

---

## Database

MySQL through Prisma 7. Locally that is XAMPP, whose "MySQL" is really MariaDB —
hence `@prisma/adapter-mariadb`, which speaks to both.

```bash
# 1. start MySQL in the XAMPP control panel, then create the database once
#    (phpMyAdmin → SQL, or the mysql CLI):
CREATE DATABASE smashfire CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

# 2. copy .env.example to .env and fill it in, then create the tables, the pages,
#    the menu and the owner's account
npm run db:deploy
npm run db:seed
```

| Command               | Does                                                      |
| --------------------- | --------------------------------------------------------- |
| `npm run db:migrate`  | After editing `prisma/schema.prisma`: writes a migration and applies it |
| `npm run db:generate` | Rebuilds the typed client in `lib/generated/` — run it after every schema change |
| `npm run db:deploy`   | Applies committed migrations (production, or a fresh clone) |
| `npm run db:seed`     | Adds the original content of every page, the original menu with its photos, and the owner's account. What already exists is left alone, so it never overwrites an edit; the menu is added only while there are no categories at all |
| `npm run db:studio`   | Browse and edit rows                                      |
| `npm run owner:reset` | For a locked-out owner: sets the password to `ADMIN_PASSWORD`, turns two-factor off, signs out every device |

### Menu

| Table                     | Holds                                                   |
| ------------------------- | ------------------------------------------------------- |
| `menu_categories`         | Category: names, descriptions, image, status, order     |
| `menu_items`              | Item: category, names, descriptions, base price, badge, status |
| `product_badges`          | The corner stickers: names, slug, colour, order, and their home-page section (switch, title, sticker, subtitle, button) |
| `menu_item_images`        | Its photos, in order. One has `is_default`: the card opens on it |
| `menu_item_option_groups` | Optional. A question about an item: "Beef weight"       |
| `menu_item_options`       | Its answers, "80g" / "200g", each with a `price_delta`  |

An option stores the **difference** from the item's base price, not a full
price: a 38 ₪ burger with a `-8 / 0 / +14` group sells at 30, 38 or 52, and
raising the base price moves all three. Both languages sit side by side in
`*_en` / `*_ar` columns.

What the console holds to, on the server as well as in the forms
(`lib/schemas/catalogue.ts`, `lib/actions/`):

- **A live product has a photo.** Without one it can only be a draft.
- **A category with products cannot be deleted.** Move or delete them first.
- **Customers see live products in live categories.** The menu is cached in
  production, and every save clears that cache, so a change shows at once.
- **Badges are made on the product form.** Its badge card lists them as chips;
  **Manage** opens a dialog to add, rename, recolour, reorder and delete them,
  and **New badge** makes one and puts it on the product in one go. Each has an
  English and an Arabic name (24 characters at most, to fit the sticker), a
  slug written from the English name until someone types their own, one of
  the brand's colours, and a "home page section" switch. Products
  permissions cover them: add needs Write, rename/recolour/reorder needs Edit,
  delete needs Delete. Deleting a badge only takes it off its products.
- **The home page's product sections come from badges.** Every badge with
  its "home page section" switch on gets one, after the offer band and in the
  badge order: up to twelve of its live products in a carousel, under a title,
  an optional sticker (the badge's name when empty), subtitle and button,
  written in both languages on the badge form. The button can lead to the menu
  showing only that badge (`/menu?badge=<slug>`, which follows the slug if it
  changes), a page, one of the shop's contacts or any address. A badge that
  no live product wears has no section. The sections alternate between the
  page's cream, with the headline in the badge's colour, and a full-width band
  in that colour. They replaced the Customization page's "Best sellers"
  section, whose words moved onto the Best seller badge.
- **The product list filters by badge** too, or by "no badge", alongside the
  category and status filters. The menu's "Featured first" sort follows the
  badge order.
- **Options keep their ids when edited.** A customer's bag remembers the id, so
  renaming "200g" does not empty anyone's bag.

### Photos

Uploads live in `uploaded-images/` at the root of the project, one folder per
record, named after its id:

```
uploaded-images/
  products/12/4b0e….webp      every photo of product 12
  categories/3/9a1c….webp     the photo of category 3
  pages/1/77de….webp          the photos of page section 1
  .incoming/                  chosen in a form that has not been saved yet
```

1. Choosing a photo sends it to `POST /api/uploads`, which checks that it really
   is a JPG, PNG, WEBP or AVIF of 10 MB at most, sets it upright, keeps it at
   2560px on its long side at most, drops the camera's data and stores it as
   WEBP in `.incoming/`, without losing quality:
   - **PNG and lossless WEBP stay lossless**: every pixel identical, in a file a
     third to two thirds smaller than the PNG.
   - **JPG, lossy WEBP and AVIF are written at WEBP quality 100**, the top, with
     colour kept at full resolution. Lossless would only copy their existing
     compression faithfully, at twice the size.

   Visitors never download this file: `next/image` sends each screen a copy at
   the size it needs. Big photos take the server a few seconds; the form says
   "Optimizing" meanwhile, and at most two are re-drawn at once so a small
   server never runs out of memory.
2. Saving the form moves it into the record's folder and adds its row.
3. Removing a photo deletes its file; deleting a product deletes its folder.
   Photos from forms nobody saved are cleared after a day.

The limits are in `lib/upload-rules.ts`. Files are never replaced, only added
under a new name, so browsers may keep them for good.

- **Back the folder up together with the database.** It is not in git, and the
  tables only hold addresses.
- **The server needs a disk that stays.** Hosts that start every release from a
  clean copy lose the folder; set `UPLOADS_DIR` to a path outside the project
  there. Hosts without a disk of their own, such as Vercel, need file storage
  instead: `lib/uploads.ts` is the only file to change.

On a VPS behind nginx (or any web server in front of `next start`):

- **Let 10 MB through.** nginx refuses anything over 1 MB by default, which
  would turn most phone photos away before they reach the site. In the
  `server` block: `client_max_body_size 12m;` (a little over the 10 MB limit).
- **Pass the host on**: `proxy_set_header Host $host;`. The upload route checks
  that a photo was sent from this site's own pages by comparing hosts.
- **Make `UPLOADS_DIR` writable** by the user the site runs as, e.g.
  `/var/lib/smashfire/uploads`, and keep it out of the release folder.
- Resized copies for visitors are cached in `.next/cache/images`. Deleting it is
  safe; it refills as pages are visited.

On the storefront, a product with several photos gets a slider
(`components/site/product-photos.tsx`) and one with a single photo stays a plain
picture.

Storefront photos go through `components/site/lazy-image.tsx`: fetched only
when they are about to scroll into view, with a shimmer (and a spinner on the
bigger ones) in their place until they land, a fade as they do, and a quiet mark
instead of a broken-image icon if they never do. The hero and the 404 burger are
the exceptions: they are the first thing seen, so they are preloaded instead.

### Loading and errors

- **Between pages**, `loading.tsx` (storefront and console) shows a spinner the
  moment a link is followed. Every page is rendered per request, so without it
  a click looked like it had done nothing until the next page was ready. The
  loader brings the window to the top (Next.js only does that once the page
  itself arrives), so a link followed from far down a page never leaves the
  spinner out of view. It needs JavaScript, like the rest of the storefront:
  the streamed page is swapped in by script.
- **The storefront's loader sits in `app/[locale]/(site)/(pages)/`**, around the
  real pages but not the `[...rest]` catch-all. A page under a loader is
  streamed, with its 200 already sent, so a mistyped address would lose its
  real 404. Put new storefront pages inside `(pages)`.
- **A page that fails** is replaced by `components/ui/error-screen.tsx` through
  `error.tsx` (storefront, console, and `app/[locale]/` behind both), with a
  "Try again" that asks the server for it afresh, instead of a blank screen.

### Page settings

What the Customization page edits. `page_sections` has one row per section of each page. It holds what nearly every
section has — badge, title, subtitle — and `visible`, the "Show in page" switch.
Whatever else a section needs hangs off that row:

| Table                                   | Holds                                     |
| --------------------------------------- | ----------------------------------------- |
| `page_heroes`, `page_stories`           | The extra fields of the home hero and the About story |
| `page_buttons`, `page_inputs`           | Links and button labels; form placeholders |
| `page_texts`, `page_entries`            | Plain lines; title + description pairs (steps, questions, legal articles) |
| `page_gallery_items`, `page_reviews`, `page_stats`, `page_team_members`, `page_locations`, `page_channels`, `page_social_links` | One table per kind of list |

Two tables stand beside the sections:

| Table           | Holds                                                              |
| --------------- | ------------------------------------------------------------------ |
| `page_meta`     | Title and description of each page, for search results and shared links |
| `shop_settings` | The General tab, in a single row: WhatsApp, phone, email, address, delivery fee, free-delivery threshold, the footer's texts |

- **Hidden means absent.** `getPageContent()` drops hidden sections before
  anything renders, so they reach neither the HTML nor the API. The spacing rules
  beside `.sec-*` in `globals.css` close the gap they leave.
- **Two sections are shared.** The craft (About and Home) and the locations
  (About and Contact) are written once, on About. The other page's row points at
  the original through `source_id` and keeps its own `visible`.
- **An empty list takes its section off the page**, as do optional texts left
  empty: no bare headings, no empty badges.
- **Contacts are written once.** A link stored as `whatsapp:`, `tel:` or
  `mailto:`, with nothing after it, stands for the shop's own and is filled in
  when the page is read. The console calls them "Our WhatsApp", "Our phone" and
  "Our email". Opening hours come from the first location on About.
- **Cached for a minute in production**, read fresh in `next dev`. Every save
  clears that cache, so a change shows at once. A change made in the database by
  hand shows within the minute.
- **The share image** (`opengraph-image.tsx`) keeps its words in `messages/`
  under `meta.og`.

Saving (`lib/actions/page-settings.ts`) holds to four things:

- **Only changed cards are sent**, and they are saved together or not at all.
- **The permission follows the change.** Changing a text, a photo, a switch or
  the order takes *edit*, a new row *write*, removing one *delete*. The action
  works out which by comparing with the database, not by trusting the form.
- **Nobody overwrites anybody.** Each card carries the time it was last saved. If
  someone else saved it since, the action says so and stores nothing.
- **Links are checked.** Web addresses, pages of this site, and phone, mail and
  WhatsApp links are accepted; anything else, such as `javascript:`, is refused.

To add a field: the column in `schema.prisma`, its line in `lib/page-settings.ts`
(which gives the console its input, its validation and its saving), its label in
`messages/` under `admin.customization`, and the place in `lib/data/pages.ts` and
the section's component where visitors see it.

### Staff

| Table              | Holds                                                          |
| ------------------ | -------------------------------------------------------------- |
| `users`            | The owner and the staff: names, username, email, password hash, encrypted two-factor secret |
| `user_permissions` | One row per person and part of the console, with four switches  |
| `sessions`         | Every signed-in browser                                        |
| `recovery_codes`   | One-time codes for a lost phone, hashed                        |
| `auth_challenges`  | Ten-minute state between two auth screens                      |
| `auth_attempts`    | Recent tries, for throttling                                   |

---

## Staff and sign-in

There is one **owner**, created by `npm run db:seed` from `ADMIN_USERNAME` and
`ADMIN_PASSWORD`. The owner may do everything and is the only one who manages
accounts. Everyone else is **staff** and starts with nothing; the owner ticks
what their job needs:

|                   | Read | Write   | Edit                 | Delete |
| ----------------- | ---- | ------- | -------------------- | ------ |
| **Orders**        | open | add new | change what is there | remove |
| **Products**      | open | add new | change what is there | remove |
| **Categories**    | open | add new | change what is there | remove |
| **Customization** | open | add new | change what is there | remove |

Write, edit and delete include read. Permissions are read from the database on
every request, so a change holds from that person's next click, and suspending
someone signs them out at once.

### Guarding something new

Every console page and every server action starts with a guard from
`lib/auth/session.ts`. The layout cannot do it: layouts do not run again when
moving between pages. Hiding a button is for looks; the guard is the lock.

```ts
export async function deleteProduct(id: number) {
  await requirePermission("products", "delete"); // also: requireUser, requireOwner
  …
}
```

In client components, `useCan()` says whether to show the button. To add a part
to the console, add it to `PermissionResource` in `schema.prisma`, to `RESOURCES`
in `lib/auth/permissions.ts`, and its name to `admin.users.resources` and
`resourceSub` in `messages/`.

### How it is kept safe

- **Sessions** live in the database; the cookie holds a random key, the table
  only its hash. They last 30 days with "Keep me signed in", 12 hours without.
- **Passwords** are bcrypt hashes. Changing one signs out the other devices.
- **Two-factor** is optional and per person, in Settings. It is standard TOTP, so
  any authenticator app works. The secret is encrypted with a key derived from
  `AUTH_SECRET`: changing that variable turns every authenticator into a
  stranger, so keep it safe and keep it the same.
- **Guessing** is throttled per account and per address.
- **Password reset** answers the same whether or not the account exists. It needs
  `SMTP_URL`; without one, `next dev` prints the email in the terminal, and
  production logs an error.

Before going live, set a new `AUTH_SECRET` and change the owner's password.

---

## Branches

The shop can run several kitchens from one console. Owner only:
**Dashboard → Branches** (`/dashboard/branches`).

- **A branch** (`branches`) has bilingual name and address, its own phone and
  WhatsApp (empty = the shop's), a map location, its own opening hours, and
  three switches: open, delivers, takes pickups. A closed branch disappears
  from the checkout and from About/Contact; a branch that ever had an order
  can only be closed, never deleted.
- **Hours.** The checkout offers times inside the hours of the branch that
  cooks the order, and `placeOrder()` checks them again. The first open
  branch's hours are the shop's (`getShop().hours`: the footer, the
  checkout before a branch is known). With every branch closed, the first
  place under About › *Where to find us* stands in.
- **Which branch gets an order** is one pure function, `routeOrder()` in
  `lib/branches/route.ts`, used by the checkout page *and* by `placeOrder()`,
  so the customer always sees where the order will go:
  - delivery → the branch the customer picked; the checkout lists every
    branch that delivers and picks the one nearest the address's pin (or
    the phone's location) for them. With no pin, the delivery area's
    *default branch* (Settings → Delivery), else the first that delivers;
  - pickup → the branch the customer picked (nearest first once they share
    their location); with a single pickup branch, that one.
  With only one branch, the checkout looks exactly as it did before branches.
- **Staff scope.** Permissions say *what* someone may do; branches say
  *where*. Each staff member gets "every branch" (`users.all_branches`, which
  also covers branches opened later) or a list (`user_branches`). Anyone who
  can read orders or customers needs at least one. The owner always sees all.
  The scope is on `CurrentUser.branches`, and every console query that reads
  orders goes through `orderScopeWhere()` (`lib/branches/where.ts`): order
  list and detail, the bell, the dashboard, customers. Another branch's order
  is a 404.
- **Handing over.** Staff with `orders: edit` on both branches can move an
  open order to another branch from its page; the timeline records it, and
  the other branch's bell rings.
- The dashboard has a branch switcher and a "Branches today" table for
  anyone who sees more than one branch.
- **About and Contact** show the open branches as cards
  (`components/site/branches.tsx`): address, hours, open-now, delivery and
  pickup, call / WhatsApp / directions, and "find my nearest branch". The
  section is still switched on and off in Customization; its written places
  are only shown while every branch is closed.

The migration `20261219120000_branches` creates a "Main branch" from the
shop's address and gives it every existing order, delivery area and staff
member. Rename it and set its map location on the Branches page.
`20261219160000_branch_hours` gives every branch the hours About showed.

## Orders and payments

No customer accounts. A customer is their phone number: `lib/phone.ts` takes
`+972`, `00970`, `5…`, spaces, dashes and Arabic digits and keeps
`05XXXXXXXX`. Their name, addresses (up to eight, each with an optional GPS
pin) and recent orders stay in their browser (`lib/store/customer.ts`). The
`customers` row is written when an order is **confirmed**: a cash order when it
is placed, a card order once it is paid. Its `discount_percent` is the owner's
personal discount for that number.

**Prices are worked out on the server, always.** The browser sends product ids,
options and quantities, and the total it showed; `lib/orders/place.ts` reprices
from the database with `lib/pricing.ts` and refuses with `priceChanged` when the
two differ. Money is kept in agorot. The order:

1. a product's sale percentage, per item;
2. one order discount: the shop's offer or the customer's own, whichever is
   bigger (they never add up);
3. delivery: the area's fee, waived over the free-delivery amount (after
   discounts) or during a free-delivery period. Pickup has no fee.

Dates are the shop's (`Asia/Hebron`). Every discount and free-delivery rule is
off until the owner turns it on, and can have a first and a last day.

**Placing an order twice is not possible.** The checkout picks a key once and
sends it with every retry; `orders.idempotency_key` is unique, so a double
click, a refresh, or a retry after the connection dropped returns the first
order. A dropped connection is also caught on the next visit: the checkout asks
whether its last key made it.

**Card payments (Lahza)** — `lib/payments/lahza.ts`, `lib/orders/payments.ts`.
A card order waits in `awaitingPayment` (the kitchen does not see it) while the
customer pays on Lahza's page. Nothing Lahza or the browser *says* is trusted:
each attempt has its own reference (`SF-<order>-<random>`), and the order is
marked paid only after `GET /transaction/verify` returns success **for the
same amount and currency**. A different amount is flagged, not accepted. The
same check is reached from three places, so a closed tab, a dead phone or a
power cut loses nothing:

- the customer coming back (`/api/payments/lahza/callback`);
- Lahza's webhook (`/api/payments/lahza/webhook`): paste
  `https://YOUR-SITE/api/payments/lahza/webhook` into the Lahza dashboard;
- a sweep every two minutes (`instrumentation.ts`), and
  `GET /api/cron/payments` for hosts that sleep.

Settling locks the order row (`SELECT … FOR UPDATE`) and claims the attempt
once, so the three can run at the same moment. A second payment for a paid
order, or one that arrives after the order was cancelled, is recorded and
shown in red on the order: refunds are made in the Lahza dashboard. A card
order not paid within an hour is cancelled, but only once Lahza confirms
nothing was paid; one where Lahza took a different amount is never closed on
its own, since money moved, and waits for the owner. The customer can retry
the card (the same Lahza page is reused, never a second charge) or switch to
cash from their order page.

A staff member's move made from an out-of-date page (someone else moved the
order first) is refused, and the page reloads to show where the order is.

Limits per phone number and per address (`lib/auth/throttle.ts`) cap orders,
payment attempts and discount look-ups.

**Keys.** The owner pastes them in Settings → Ordering & payment. The secret
key is checked with Lahza first, then saved encrypted with `AUTH_SECRET`; until
then `LAHZA_PRIVATE_KEY` / `LAHZA_PUBLIC_KEY` from `.env` apply. Card payment
stays off until the owner turns it on. With `sk_test_` keys no money moves; pay
with `4111 1111 1111 1111` (or Mastercard `5424 0000 0000 0015`), CVV `004`,
any future date. `4000 0000 0000 9995` is declined.

**Location.** A GPS pin is optional: in Palestine a phone's fix can be off by
hundreds of metres indoors, so the area and the written address are required
and the pin only helps the driver. The browser reads for up to 12 seconds and
keeps the most accurate fix; a fix outside the region is refused.

---

## Wiring the backend

Nothing in the UI reaches for data directly; each of these is a single function
or action to replace. The menu and the page settings are connected both ways.

| Seam                    | File                        | Today                     |
| ----------------------- | --------------------------- | ------------------------- |
| Contact enquiry         | `components/site/contact/contact-form.tsx` | same shape |
| Newsletter              | `components/site/home/newsletter.tsx` | `onSubmit` flips to the confirmed state |

Two things move together when images start coming from another address:
`images.remotePatterns` in `next.config.ts` **and** `img-src` in
`lib/security.ts`.

The pages and buttons already follow permissions; the new actions have to as
well, starting with `requirePermission` (see
[Guarding something new](#guarding-something-new)).

---

## Security headers

`lib/security.ts` is the single source of truth, split so no header is emitted
twice:

- **`proxy.ts`** sets `Content-Security-Policy` per request, because the nonce
  must be fresh each time. Next.js reads it off the request header during SSR
  and stamps the nonce onto every script and style tag it emits.
- **`next.config.ts`** sets the static hardening headers: HSTS,
  `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`,
  `Permissions-Policy`, and the cross-origin isolation pair.

Because the nonce needs SSR, `app/[locale]/layout.tsx` sets
`export const dynamic = "force-dynamic"`. Removing that silently breaks the
nonce on any statically rendered page.
