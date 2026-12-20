import type { SitePage } from "../../lib/generated/prisma/enums";
import type { Copy } from "./pages";

/**
 * The shop's facts and the search-engine texts as they first shipped. Like
 * `pages.ts`, a starting point: what is in the database is never overwritten.
 */

export const SHOP_SEED = {
  whatsapp: "970569470288",
  phone: "+970 56 947 0288",
  email: "hello@smashfire.ps",
  address: {
    en: "Ein Sara Street, Hebron, Palestine",
    ar: "شارع عين سارة، الخليل، فلسطين",
  },
  blurb: {
    en: "Smashed-to-order burgers, made fresh in Hebron since 2019. Order online or on WhatsApp — we answer fast.",
    ar: "برجر يُسحق لحظة طلبه، طازج من الخليل منذ ٢٠١٩. اطلب من الموقع أو على واتساب — نردّ بسرعة.",
  },
  madeIn: {
    en: "MADE HOT IN HEBRON",
    ar: "صُنع بحُبّ في الخليل",
  },
};

/**
 * How the shop first takes orders: cash only (card waits for the owner's
 * Lahza keys), pickup allowed, one delivery area. Every discount starts off.
 */
export const ORDER_SEED = {
  /** ₪: delivery is free from this order total. */
  freeDeliveryOver: 120,
  areas: [{ en: "Hebron", ar: "الخليل", fee: 10 }],
};

export const META_SEED: Record<SitePage, { title: Copy; description: Copy }> = {
  home: {
    title: {
      en: "SMASHFIRE — Smashed-to-order burgers in Hebron",
      ar: "سماش فاير — برجر يُسحق لحظة طلبه في الخليل",
    },
    description: {
      en: "Two thin patties, one screaming-hot plancha, zero patience. Smashed to order, never pressed, never frozen. Order on WhatsApp.",
      ar: "قطعتان رقيقتان من اللحم على صاج ملتهب، وصفر انتظار. نسحقها لحظة طلبها — طازجة دائماً، مجمّدة أبداً. اطلب على واتساب.",
    },
  },
  menu: {
    title: {
      en: "The Menu — SMASHFIRE",
      ar: "المنيو — سماش فاير",
    },
    description: {
      en: "Browse every burger, side, combo, drink and dip. Build your order and send it to the kitchen on WhatsApp.",
      ar: "تصفّح كل البرجرات والمقبلات والوجبات والمشروبات والصوصات، وجهّز طلبك وأرسله للمطبخ على واتساب.",
    },
  },
  about: {
    title: {
      en: "About — SMASHFIRE",
      ar: "من نحن — سماش فاير",
    },
    description: {
      en: "Born on a hot plate in 2019. One plancha, one cook, and a stubborn idea about crust.",
      ar: "وُلدنا على صاج ساخن عام ٢٠١٩. صاج واحد وطبّاخ واحد وفكرة عنيدة عن القرمشة.",
    },
  },
  contact: {
    title: {
      en: "Contact — SMASHFIRE",
      ar: "تواصل معنا — سماش فاير",
    },
    description: {
      en: "WhatsApp, phone, email or walk in. One message reaches the people who actually cook your food.",
      ar: "واتساب أو هاتف أو بريد أو زيارة. رسالة واحدة توصل مباشرة للناس اللي يطبخون أكلك.",
    },
  },
  faq: {
    title: {
      en: "FAQs — SMASHFIRE",
      ar: "الأسئلة الشائعة — سماش فاير",
    },
    description: {
      en: "Ordering, delivery, allergens and everything else people ask before their first order.",
      ar: "الطلب والتوصيل والمكوّنات وكل ما يسأل عنه الناس قبل أول طلب.",
    },
  },
  terms: {
    title: {
      en: "Terms of Service — SMASHFIRE",
      ar: "شروط الخدمة — سماش فاير",
    },
    description: {
      en: "How ordering, pricing, delivery, payment and cancellations work at SMASHFIRE.",
      ar: "كيف يعمل الطلب والأسعار والتوصيل والدفع والإلغاء في سماش فاير.",
    },
  },
  privacy: {
    title: {
      en: "Privacy Policy — SMASHFIRE",
      ar: "سياسة الخصوصية — سماش فاير",
    },
    description: {
      en: "What we collect, where it goes, how long we keep it, and what we never do with it.",
      ar: "ما الذي نجمعه، وإلى أين يذهب، وكم نحتفظ به، وما الذي لا نفعله به أبداً.",
    },
  },
};
