"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { lookupPerk, recoverOrder, submitOrder } from "@/lib/actions/checkout";
import { formatAgorot } from "@/lib/money";
import { normalizePhone, displayPhone } from "@/lib/phone";
import { priceOrder } from "@/lib/pricing";
import { NAME_MAX, NOTES_MAX, type OrderDraft, type PlaceResult } from "@/lib/schemas/checkout";
import { canOrderNow, orderSlots } from "@/lib/orders/schedule";
import type { LatLng } from "@/lib/branches/geo";
import { deliveringBranches, pickupBranches, routeOrder } from "@/lib/branches/route";
import { countOf, pricedLines, useCart } from "@/lib/store/cart";
import { track } from "@/lib/funnel-client";
import { newId, useCustomer, type SavedAddress } from "@/lib/store/customer";
import { optionsLabel } from "@/lib/product-options";
import { useStyleVars } from "@/lib/hooks/use-style-vars";
import { cn, formatNumber, formatPercent, formatOrderNo } from "@/lib/utils";
import { waLink } from "@/lib/whatsapp";
import { Field, FormAlert } from "@/components/ui/field";
import {
  CardIcon,
  CashIcon,
  ClockIcon,
  LockIcon,
  ScooterIcon,
  StoreIcon,
  TagIcon,
  WarningIcon,
} from "@/components/ui/icons";
import { useCartLines } from "@/components/site/menu-provider";
import { AddressStep, blankAddress, checkAddress, type AddressErrors } from "./address-step";
import { BranchChooser, PreparedBy } from "./branch-step";
import { Choice, shopClock, shopDayLabel, shortDate, Step, TotalRow } from "./parts";
import type { CheckoutConfig } from "./types";

type Errors = Partial<Record<"name" | "phone" | "when" | "payment" | "notes" | "branchId", string>> &
  AddressErrors;

/** The phone's clock, corrected by the server's, ticking every half minute. */
function useShopNow(serverNow: number) {
  const skew = useRef(0);
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    skew.current = serverNow - Date.now();
    const tick = () => setNow(Date.now() + skew.current);
    tick();
    const timer = window.setInterval(tick, 30_000);
    return () => window.clearInterval(timer);
  }, [serverNow]);
  return now;
}

export function CheckoutView({ config }: { config: CheckoutConfig }) {
  const t = useTranslations("checkout");
  const tv = useTranslations("validation");
  const te = useTranslations("checkout.errors");
  const locale = useLocale();
  const lang = locale === "ar" ? "ar" : "en";
  const router = useRouter();
  const now = useShopNow(config.serverNow);

  const lines = useCartLines();
  const cartReady = useCart((s) => s.hydrated);
  const clearCart = useCart((s) => s.clear);
  // One more visit reached the checkout (lib/funnel.ts).
  useEffect(() => track("checkout"), []);
  const customer = useCustomer();
  const ready = cartReady && customer.hydrated;

  // ── The form ────────────────────────────────────────────────────────────
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [type, setType] = useState<"delivery" | "pickup">("delivery");
  const [payment, setPayment] = useState<"cash" | "card">("cash");
  const [chosenWhen, setWhen] = useState<"asap" | number>("asap");
  const [notes, setNotes] = useState("");
  const [editing, setEditing] = useState<SavedAddress | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  // The branch the customer picked for pickup, and for delivery to the
  // address it was picked for (another address: the nearest branch again).
  const [pickupPick, setPickupPick] = useState<number | null>(null);
  const [deliveryPick, setDeliveryPick] = useState<{ at: string; id: number } | null>(null);
  // Where the customer is, when they tapped "Find the nearest".
  const [here, setHere] = useState<LatLng | null>(null);
  const [key] = useState(newId);

  // Once the saved details have been read from this browser. Set while
  // rendering, as React advises for state that follows other state: an
  // effect would paint the empty form first.
  const [seeded, setSeeded] = useState(false);
  if (customer.hydrated && !seeded) {
    setSeeded(true);
    setName(customer.name);
    setPhone(customer.phone);
    setType(
      config.pickup && (customer.type === "pickup" || config.areas.length === 0)
        ? "pickup"
        : "delivery",
    );
    setPayment(
      customer.payment === "card" && config.card
        ? "card"
        : config.cash
          ? "cash"
          : config.card
            ? "card"
            : "cash",
    );
    if (customer.addresses.length === 0) setEditing(blankAddress());
    setPickupPick(customer.branchId);
  }

  const selected =
    customer.addresses.find((a) => a.id === customer.addressId) ??
    customer.addresses[0] ??
    null;
  const address = editing ?? selected;
  const area =
    type === "delivery"
      ? config.areas.find((a) => a.id === address?.areaId) ?? null
      : null;

  // ── Which branch cooks it ───────────────────────────────────────────────
  // The same rule the server applies (lib/branches/route.ts). With a single
  // branch none of this is shown: the page looks as it always did.
  const manyBranches = config.branches.length > 1;
  const pickupList = pickupBranches(config.branches);
  const deliveryList = deliveringBranches(config.branches);
  // Where the delivery goes: the address's pin, else where the phone is.
  const deliveryFrom = address?.location ?? here;
  const addressKey = `${address?.id ?? ""}|${address?.location?.lat ?? ""},${address?.location?.lng ?? ""}`;
  const branch = routeOrder(config.branches, {
    type,
    areaBranchId: area?.branchId ?? null,
    chosenId:
      type === "pickup"
        ? pickupPick
        : deliveryPick?.at === addressKey
          ? deliveryPick.id
          : null,
    location: type === "delivery" ? deliveryFrom : here,
  });
  /** More than one branch to choose from, for this kind of order. */
  const choosePickup = type === "pickup" && pickupList.length > 1;
  const chooseDelivery = type === "delivery" && deliveryList.length > 1;
  const pickBranch = (id: number) => {
    if (type === "pickup") setPickupPick(id);
    else setDeliveryPick({ at: addressKey, id });
    setErrors((e) => ({ ...e, branchId: undefined }));
  };
  // Times are the cooking branch's own; before one is known, the shop's.
  const hours = branch?.hours ?? config.hours;

  // ── A returning customer's own discount ─────────────────────────────────
  const normal = normalizePhone(phone);
  const [perk, setPerk] = useState<{ phone: string; percent: number } | null>(null);
  useEffect(() => {
    if (!normal || perk?.phone === normal) return;
    const timer = window.setTimeout(() => {
      lookupPerk(normal)
        .then(({ percent }) => setPerk({ phone: normal, percent }))
        .catch(() => {});
    }, 350);
    return () => window.clearTimeout(timer);
  }, [normal, perk?.phone]);
  const customerPercent = perk && perk.phone === normal ? perk.percent : 0;

  // ── Time ────────────────────────────────────────────────────────────────
  const openNow = canOrderNow(hours, now);
  const slots = useMemo(() => orderSlots(hours, now, type), [hours, now, type]);
  // What is chosen, unless the clock has moved past it: a slot that has
  // slipped into the past, or "as soon as possible" while the shop is closed,
  // becomes the nearest time that still works.
  const when: "asap" | number =
    chosenWhen !== "asap" && slots.includes(chosenWhen)
      ? chosenWhen
      : openNow
        ? "asap"
        : (slots[0] ?? "asap");
  const canOrder = openNow || slots.length > 0;

  // ── Price ───────────────────────────────────────────────────────────────
  const quote = useMemo(
    () =>
      priceOrder({
        lines: pricedLines(lines),
        rules: config.rules,
        areaFee: type === "delivery" ? (area?.fee ?? null) : null,
        customerPercent,
      }),
    [lines, config.rules, type, area, customerPercent],
  );
  const deliveryPending = type === "delivery" && !area;

  // ── Placing it ──────────────────────────────────────────────────────────
  const [state, setState] = useState<
    | { kind: "idle" }
    | { kind: "busy" }
    | { kind: "offline"; draft: OrderDraft }
    | { kind: "error"; message: string }
    | { kind: "done" }
  >({ kind: "idle" });
  const [notice, setNotice] = useState<string | null>(null);
  const [recovered, setRecovered] = useState<{ id: number; path: string } | null>(null);

  // An order sent on an earlier visit whose answer never arrived.
  useEffect(() => {
    const pending = customer.hydrated ? customer.pending : null;
    if (!pending) return;
    if (Date.now() - pending.at > 6 * 3600_000) {
      customer.setPending(null);
      return;
    }
    recoverOrder(pending.draft.key, pending.draft.phone)
      .then((found) => {
        customer.setPending(null);
        if (!found) return;
        customer.rememberOrder({ id: found.id, path: found.path, at: new Date(pending.at).toISOString(), total: found.total, items: useCart.getState().items });
        clearCart();
        setRecovered(found);
      })
      .catch(() => {});
    // Once, when the saved details arrive.
  }, [customer.hydrated]); // eslint-disable-line react-hooks/exhaustive-deps

  function validate(): Errors {
    const next: Errors = {};
    const trimmed = name.trim();
    if (!trimmed) next.name = "nameRequired";
    else if (trimmed.length < 2) next.name = "nameShort";
    if (!phone.trim()) next.phone = "phoneRequired";
    else if (!normal) next.phone = "phoneInvalid";
    if (type === "delivery") {
      if (!address) next.areaId = "areaRequired";
      else Object.assign(next, checkAddress(address, config.areas));
    }
    if (!branch) next.branchId = "branchRequired";
    if (when === "asap" ? !openNow : !slots.includes(when)) next.when = "slotRequired";
    if (notes.trim().length > NOTES_MAX) next.notes = "notesLong";
    return next;
  }

  function saveAddress() {
    if (!editing) return true;
    const found = checkAddress(editing, config.areas);
    setErrors((e) => ({ ...e, areaId: found.areaId, address: found.address }));
    if (found.areaId || found.address) return false;
    customer.saveAddress({ ...editing, details: editing.details.trim(), label: editing.label.trim() || "home" });
    setEditing(null);
    return true;
  }

  async function send(draft: OrderDraft) {
    setState({ kind: "busy" });
    customer.setPending({ draft, at: Date.now() });
    let result: PlaceResult;
    try {
      result = await submitOrder(draft);
    } catch {
      // No answer: the order may or may not be in. Sending the same one again
      // is safe — the server knows it by its key.
      setState({ kind: "offline", draft });
      return;
    }
    customer.setPending(null);

    if (result.ok) {
      setState({ kind: "done" });
      customer.rememberOrder({ id: result.orderId, path: result.path, at: new Date().toISOString(), total: draft.expectedTotal, items: useCart.getState().items });
      clearCart();
      if (result.redirect) window.location.assign(result.redirect);
      else window.location.assign(result.path);
      return;
    }
    if (result.error === "priceChanged") {
      setNotice(t("priceChanged", { total: formatAgorot(result.total ?? 0, locale) }));
      setState({ kind: "idle" });
      router.refresh();
      return;
    }
    if (result.field === "areaId") setErrors((e) => ({ ...e, areaId: "areaRequired" }));
    if (result.field === "when") setErrors((e) => ({ ...e, when: "slotRequired" }));
    if (result.field === "branchId") setErrors((e) => ({ ...e, branchId: "branchRequired" }));
    setState({ kind: "error", message: te(result.error) });
    if (["areaGone", "pickupOff", "branchGone", "cashOff", "cardOff", "paused", "itemsGone"].includes(result.error)) {
      router.refresh();
    }
  }

  function place() {
    setNotice(null);
    // The address only matters for delivery: for pickup, an unfinished one
    // (a first visit opens with an empty form) must not hold the order up.
    if (type === "delivery" && editing && !saveAddress()) {
      setState({ kind: "error", message: t("fixFields") });
      document.getElementById("step-address")?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    const found = validate();
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      // Said next to the button too: the scroll alone is easy to miss.
      setState({ kind: "error", message: t("fixFields") });
      const step =
        first === "name" || first === "phone"
          ? "step-details"
          : first === "when"
            ? "step-time"
            : first === "notes"
              ? "step-notes"
              : first === "branchId"
                ? "step-branch"
                : "step-address";
      document.getElementById(step)?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    const used = editing ?? selected;
    customer.setDetails({
      name: name.trim(),
      phone: normal ?? phone,
      type,
      payment,
      ...(type === "pickup" && branch && { branchId: branch.id }),
    });
    void send({
      key,
      locale: lang,
      lines: lines.map((line) => ({ key: line.key, qty: line.qty })),
      name: name.trim(),
      phone: normal ?? phone,
      type,
      areaId: type === "delivery" ? (used?.areaId ?? null) : null,
      branchId: branch?.id ?? null,
      address: type === "delivery" ? (used?.details ?? "") : "",
      location: type === "delivery" ? (used?.location ?? null) : null,
      when,
      notes: notes.trim(),
      payment,
      expectedTotal: quote.total,
    });
  }

  const freeShare =
    quote.toFreeDelivery !== null && config.rules.freeDeliveryOver
      ? Math.min(100, (quote.itemsTotal / config.rules.freeDeliveryOver) * 100)
      : 100;
  const meter = useStyleVars({ "--sf-w": `${freeShare}%` });
  const busy = state.kind === "busy" || state.kind === "done";

  // ── Before the bag is read ──────────────────────────────────────────────
  if (!ready) {
    return (
      <div className="grid min-h-[40vh] place-items-center" role="status">
        <span className="page-loader-ring" aria-hidden />
        <span className="sr-only">{t("loading")}</span>
      </div>
    );
  }

  if (recovered) {
    return (
      <div className="mx-auto grid max-w-[560px] justify-items-center gap-4 rounded-[28px] border-[5px] border-ox bg-cream2 p-8 text-center sh-8">
        <div className="display text-[clamp(28px,4vw,40px)] leading-none text-ox">
          {t("recoveredT", { n: formatOrderNo(recovered.id, locale) })}
        </div>
        <p className="text-[15px] font-semibold text-body">{t("recoveredSub")}</p>
        <a href={recovered.path} className="btn btn-lg bg-red text-white sh-5 btn-lift">
          {t("viewOrder")}
        </a>
      </div>
    );
  }

  if (lines.length === 0) {
    return (
      <div className="mx-auto grid max-w-[560px] justify-items-center gap-4 rounded-[28px] border-[5px] border-ox bg-cream2 p-8 text-center sh-8">
        <div className="display text-[clamp(30px,4vw,44px)] leading-none text-ox">{t("emptyT")}</div>
        <p className="text-[15px] font-semibold text-body">{t("emptySub")}</p>
        <button type="button" onClick={() => router.push("/menu")} className="btn btn-lg bg-red text-white sh-5 btn-lift">
          {t("toMenu")}
        </button>
        {customer.orders[0] && (
          <a href={customer.orders[0].path} className="text-[13px] font-extrabold text-ox underline decoration-red decoration-[3px] underline-offset-4">
            {t("lastOrder", { n: formatOrderNo(customer.orders[0].id, locale) })}
          </a>
        )}
      </div>
    );
  }

  // ── Offers running today ────────────────────────────────────────────────
  const offers: string[] = [];
  const until = (day: string | null) => (day ? t("until", { date: shortDate(day, locale) }) : "");
  const offer = config.rules.orderDiscount;
  if (offer) {
    const amount = offer.kind === "percent" ? formatPercent(offer.value, locale) : formatAgorot(offer.value, locale);
    offers.push(
      (offer.minimum
        ? t("offerOrderMin", { amount, min: formatAgorot(offer.minimum, locale) })
        : t("offerOrder", { amount })) + until(config.ends.order),
    );
  }
  if (config.rules.freeDeliveryToday) offers.push(t("offerFreeToday") + until(config.ends.freeDelivery));
  else if (config.rules.freeDeliveryOver !== null)
    offers.push(t("offerFreeOver", { min: formatAgorot(config.rules.freeDeliveryOver, locale) }));
  if (Object.keys(config.rules.productPercents).length > 0) offers.push(t("offerProducts") + until(config.ends.products));

  const paused = !config.ordersOpen || (!config.cash && !config.card);
  // Numbered in the order they show: how, who, [where], [which branch], when…
  const whenN = 3 + (type === "delivery" ? 1 : 0) + (chooseDelivery || choosePickup ? 1 : 0);

  return (
    <div className="grid gap-[clamp(18px,2.4vw,26px)]">
      {offers.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label={t("offersT")}>
          {offers.map((text) => (
            <li key={text} className="flex items-center gap-2 rounded-full border-[3px] border-ox bg-yolk px-3.5 pt-2 pb-1.5 text-[13px] font-extrabold text-ox">
              <TagIcon className="size-4 flex-none text-red" />
              {text}
            </li>
          ))}
        </ul>
      )}

      {paused && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-[22px] border-4 border-red bg-white p-4 text-ox">
          <WarningIcon className="size-6 flex-none text-red" />
          <div className="min-w-0 flex-1">
            <div className="text-[16px] font-extrabold">{t("pausedT")}</div>
            <div className="text-[14px] font-semibold text-body">{t("pausedSub")}</div>
          </div>
          <a href={waLink(config.whatsapp)} target="_blank" rel="noopener noreferrer" className="btn btn-sm bg-wa text-wa-ink">
            {t("whatsapp")}
          </a>
        </div>
      )}

      <div className="grid items-start gap-[clamp(18px,2.4vw,26px)] dt:grid-cols-[minmax(0,1fr)_minmax(320px,400px)]">
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            place();
          }}
          className="grid min-w-0 gap-[clamp(16px,2vw,22px)]"
          id="checkout"
        >
          {/* 1 — How */}
          <Step n={1} title={t("howT")} id="step-how">
            <div role="radiogroup" aria-label={t("howT")} className="grid gap-2.5 sm:grid-cols-2">
              <Choice
                name="type"
                value="delivery"
                checked={type === "delivery"}
                onChange={() => setType("delivery")}
                disabled={config.areas.length === 0}
                icon={<ScooterIcon />}
                title={t("delivery")}
                detail={config.areas.length === 0 ? t("noAreas") : t("deliveryHint")}
              />
              {config.pickup && (
                <Choice
                  name="type"
                  value="pickup"
                  checked={type === "pickup"}
                  onChange={() => setType("pickup")}
                  icon={<StoreIcon />}
                  title={t("pickup")}
                  detail={t("pickupHint")}
                />
              )}
            </div>
          </Step>

          {/* 2 — Who */}
          <Step n={2} title={t("detailsT")} id="step-details">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t("name")} error={errors.name && tv(errors.name)}>
                {(props) => (
                  <input
                    {...props}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    autoComplete="name"
                    maxLength={NAME_MAX}
                    placeholder={t("namePh")}
                  />
                )}
              </Field>
              <Field
                label={t("phone")}
                hint={normal ? t("phoneSaved", { phone: displayPhone(normal, locale) }) : t("phoneHint")}
                error={errors.phone && tv(errors.phone)}
              >
                {(props) => (
                  <input
                    {...props}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    onBlur={() => normal && setPhone(normal)}
                    inputMode="tel"
                    autoComplete="tel"
                    dir="ltr"
                    placeholder="059 123 4567"
                    className={cn(props.className, "text-start")}
                  />
                )}
              </Field>
            </div>
            {customerPercent > 0 && (
              <p className="mt-3 flex items-center gap-2 rounded-2xl bg-mint px-3.5 pt-2.5 pb-2 text-[13.5px] font-extrabold text-ox">
                <TagIcon className="size-4 flex-none text-grass" />
                {t("perk", { n: formatNumber(customerPercent, locale) })}
              </p>
            )}
          </Step>

          {/* 3 — Where */}
          {type === "delivery" && (
            <Step n={3} title={t("addressT")} id="step-address">
              <AddressStep
                areas={config.areas}
                addresses={customer.addresses}
                selectedId={selected?.id ?? null}
                onSelect={(id) => {
                  customer.pickAddress(id);
                  setErrors((e) => ({ ...e, areaId: undefined, address: undefined }));
                }}
                editing={editing}
                setEditing={(next) => {
                  setEditing(next);
                  if (!next) setErrors((e) => ({ ...e, areaId: undefined, address: undefined }));
                }}
                onSave={saveAddress}
                onRemove={(id) => {
                  customer.removeAddress(id);
                  if (customer.addresses.length <= 1) setEditing(blankAddress());
                }}
                errors={{ areaId: errors.areaId, address: errors.address }}
              />
              {manyBranches && !chooseDelivery && branch && (
                <PreparedBy branch={branch} from={deliveryFrom} className="mt-4" />
              )}
            </Step>
          )}

          {/* 4 — Which branch: the nearest is picked, any other can be */}
          {(chooseDelivery || choosePickup) && (
            <Step
              n={type === "delivery" ? 4 : 3}
              title={t(type === "delivery" ? "deliverFromT" : "branchT")}
              id="step-branch"
            >
              <BranchChooser
                branches={type === "delivery" ? deliveryList : pickupList}
                selectedId={branch?.id ?? null}
                onSelect={pickBranch}
                here={type === "delivery" ? deliveryFrom : here}
                onHere={setHere}
                now={now}
                canLocate={!(type === "delivery" && address?.location)}
                hint={
                  type === "delivery"
                    ? t(address?.location ? "deliverFromPinned" : "deliverFromHint")
                    : undefined
                }
                error={errors.branchId && tv(errors.branchId)}
              />
            </Step>
          )}
          {type === "pickup" && manyBranches && !choosePickup && branch && (
            <PreparedBy branch={branch} from={here} />
          )}

          {/* 4 — When */}
          <Step n={whenN} title={t("whenT")} id="step-time">
            {!canOrder ? (
              <p className="rounded-2xl border-[3px] border-dashed border-ox/30 p-4 text-[14px] font-bold text-body">
                {t("noSlots")}
              </p>
            ) : (
              <div role="radiogroup" aria-label={t("whenT")} className="grid gap-2.5">
                <Choice
                  name="when"
                  value="asap"
                  checked={when === "asap"}
                  onChange={() => setWhen("asap")}
                  disabled={!openNow}
                  icon={<ClockIcon />}
                  title={t("asap")}
                  detail={openNow ? t(type === "delivery" ? "asapDelivery" : "asapPickup") : t("closedNow")}
                />
                {slots.length > 0 && (
                  <div
                    className={cn(
                      "grid gap-2 rounded-[20px] border-4 p-3.5",
                      when !== "asap" ? "border-ox bg-yolk" : "border-ox/25 bg-white",
                    )}
                  >
                    <label htmlFor="slot" className="text-[15.5px] font-extrabold text-ox">
                      {t("later")}
                    </label>
                    <select
                      id="slot"
                      value={when === "asap" ? "" : String(when)}
                      onChange={(e) => setWhen(e.target.value ? Number(e.target.value) : "asap")}
                      className="field field-select"
                      aria-invalid={Boolean(errors.when)}
                    >
                      <option value="">{t("pickTime")}</option>
                      {Object.entries(
                        slots.reduce<Record<string, number[]>>((days, slot) => {
                          const label = shopDayLabel(slot, now, locale, { today: t("today"), tomorrow: t("tomorrow") });
                          (days[label] ??= []).push(slot);
                          return days;
                        }, {}),
                      ).map(([day, list]) => (
                        <optgroup key={day} label={day}>
                          {list.map((slot) => (
                            <option key={slot} value={slot}>
                              {day} — {shopClock(slot, locale)}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </div>
                )}
                {errors.when && (
                  <p role="alert" className="field-error">
                    {tv(errors.when)}
                  </p>
                )}
              </div>
            )}
          </Step>

          {/* 5 — Payment */}
          <Step
            n={whenN + 1}
            title={t("payT")}
            id="step-pay"
            aside={
              config.card && config.testMode ? (
                <span className="status-pill bg-yolk text-ox">{t("testMode")}</span>
              ) : undefined
            }
          >
            <div role="radiogroup" aria-label={t("payT")} className="grid gap-2.5 sm:grid-cols-2">
              {config.cash && (
                <Choice
                  name="payment"
                  value="cash"
                  checked={payment === "cash"}
                  onChange={() => setPayment("cash")}
                  icon={<CashIcon />}
                  title={type === "delivery" ? t("cash") : t("cashPickup")}
                  detail={t("cashHint")}
                />
              )}
              {config.card && (
                <Choice
                  name="payment"
                  value="card"
                  checked={payment === "card"}
                  onChange={() => setPayment("card")}
                  icon={<CardIcon />}
                  title={t("card")}
                  detail={t("cardHint")}
                  badge={<LockIcon className="size-4 text-grass" aria-hidden />}
                />
              )}
            </div>
          </Step>

          {/* 6 — Notes */}
          <Step n={whenN + 2} title={t("notesT")} id="step-notes">
            <Field error={errors.notes && tv(errors.notes)} hint={`${formatNumber(notes.length, locale)} / ${formatNumber(NOTES_MAX, locale)}`}>
              {(props) => (
                <textarea
                  {...props}
                  aria-label={t("notesT")}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={t("notesPh")}
                  rows={3}
                  maxLength={NOTES_MAX + 50}
                  className={cn(props.className, "field-area")}
                />
              )}
            </Field>
          </Step>
        </form>

        {/* ── Summary ───────────────────────────────────────────────── */}
        <aside aria-labelledby="summary-title" className="grid gap-4 rounded-[28px] border-[5px] border-ox bg-white p-[clamp(16px,2.2vw,24px)] sh-10 dt:sticky dt:top-28">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="summary-title" className="display text-[clamp(24px,2.6vw,30px)] leading-none text-ox">
              {t("summaryT")}
            </h2>
            <span className="text-[12px] font-extrabold tracking-[0.12em] text-body">
              {formatNumber(countOf(lines), locale)} {t("items")}
            </span>
          </div>

          {manyBranches && branch && (
            <p className="-mt-1 text-[12.5px] font-extrabold text-body">
              {t(type === "pickup" ? "summaryPickup" : "summaryFrom", { branch: branch.name[lang] })}
            </p>
          )}

          <ul className="grid max-h-[300px] gap-2.5 overflow-y-auto pe-1" data-lenis-prevent>
            {lines.map((line, i) => {
              const priced = quote.lines[i];
              return (
                <li key={line.key} className="flex items-start justify-between gap-3 text-[14px]">
                  <span className="min-w-0">
                    <span className="font-extrabold text-ox">
                      {formatNumber(line.qty, locale)}× {line.product.name[lang]}
                    </span>
                    {line.options.length > 0 && (
                      <span className="block text-[12.5px] font-semibold text-body">{optionsLabel(line.options, lang)}</span>
                    )}
                  </span>
                  <span className="flex flex-none flex-col items-end font-extrabold text-ox">
                    {formatAgorot(priced?.total ?? 0, locale)}
                    {priced && priced.percent > 0 && (
                      <s className="text-[11.5px] text-mut decoration-red decoration-2">{formatAgorot(priced.unit * priced.qty, locale)}</s>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>

          <div className="rule-dash opacity-30" />

          <div className="grid gap-2">
            <TotalRow label={t("subtotal")} value={formatAgorot(quote.itemsSubtotal, locale)} />
            {quote.productDiscount > 0 && (
              <TotalRow tone="save" label={t("productSavings")} value={`−${formatAgorot(quote.productDiscount, locale)}`} />
            )}
            {quote.orderDiscount > 0 && (
              <TotalRow
                tone="save"
                label={quote.orderDiscountSource === "customer" ? t("perkLine", { n: formatNumber(customerPercent, locale) }) : t("offerLine")}
                value={`−${formatAgorot(quote.orderDiscount, locale)}`}
              />
            )}
            {type === "delivery" && (
              <TotalRow
                label={area ? t("deliveryTo", { area: area.name[lang] }) : t("deliveryFee")}
                value={
                  deliveryPending
                    ? <span className="text-body">{t("pickArea")}</span>
                    : quote.deliveryFee === 0
                      ? <span className="text-grass">{t("free")}</span>
                      : formatAgorot(quote.deliveryFee ?? 0, locale)
                }
                was={quote.deliveryWaived ? formatAgorot(quote.deliveryWaived, locale) : undefined}
              />
            )}
          </div>

          {type === "delivery" && area && quote.toFreeDelivery !== null && (
            <div className="grid gap-1.5 rounded-2xl bg-cream2 p-3">
              <p className="text-[13px] font-extrabold text-ox">
                {t("toFree", { amount: formatAgorot(quote.toFreeDelivery, locale) })}
              </p>
              <div className="meter-track h-2.5 rounded-full bg-cream">
                <span ref={meter} className="bg-red" />
              </div>
            </div>
          )}
          {quote.freeDeliveryReason && (
            <p className="text-[13px] font-extrabold text-grass">
              {quote.freeDeliveryReason === "period" ? t("freeToday") : t("freeOver")}
            </p>
          )}

          <div className="flex items-baseline justify-between border-t-[4px] border-ox pt-3">
            <span className="display text-[26px] text-ox">{t("total")}</span>
            <span className="display text-[34px] leading-none text-red">{formatAgorot(quote.total, locale)}</span>
          </div>

          {notice && <FormAlert message={notice} />}
          {state.kind === "error" && <FormAlert message={state.message} />}

          {state.kind === "offline" ? (
            <div role="alert" className="grid gap-2.5 rounded-2xl border-[3px] border-red bg-white p-3.5">
              <p className="text-[14px] font-extrabold text-ox">{t("offlineT")}</p>
              <p className="text-[13px] font-semibold text-body">{t("offlineSub")}</p>
              <button type="button" onClick={() => void send(state.draft)} className="btn btn-md bg-red text-white">
                {t("retry")}
              </button>
            </div>
          ) : (
            <button
              type="submit"
              form="checkout"
              disabled={busy || paused || !canOrder || deliveryPending && !editing}
              aria-busy={busy}
              className="btn btn-lg w-full bg-red text-white sh-5 btn-lift disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy && (
                <span aria-hidden className="size-5 animate-spin rounded-full border-[3px] border-white border-t-transparent" />
              )}
              {busy
                ? payment === "card" ? t("toPayment") : t("placing")
                : payment === "card"
                  ? t("payNow", { total: formatAgorot(quote.total, locale) })
                  : t("place", { total: formatAgorot(quote.total, locale) })}
            </button>
          )}
          <p className="text-center text-[12px] leading-snug font-semibold text-body">
            {payment === "card" ? t("cardNote") : t("cashNote")}
          </p>
        </aside>
      </div>
    </div>
  );
}
