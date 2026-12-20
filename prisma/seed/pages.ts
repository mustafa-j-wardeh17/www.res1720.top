import type {
  ContentIcon,
  InputField,
  SectionKey,
  SitePage,
  WeekDay,
} from "../../lib/generated/prisma/enums";

/**
 * The storefront copy as it first shipped.
 *
 * This is the starting point of the page settings, not a live source: once a
 * section is in the database, the database is what the site shows and this file
 * is only read again to fill in sections that are missing.
 */

export interface Copy {
  en: string;
  ar: string;
}

export interface SectionSeed {
  key: SectionKey;
  /** Re-use another page's section; such a row carries no copy of its own. */
  source?: { page: SitePage; key: SectionKey };
  badge?: Copy;
  title?: Copy;
  subtitle?: Copy;
  /** ISO date. */
  revisedOn?: string;
  hero?: {
    image: string;
    imageAlt: Copy;
    posterOne: Copy;
    posterTwo: Copy;
    titleLineOne: Copy;
    titleLineTwo: Copy;
    word: Copy;
    secondarySubtitle: Copy;
  };
  story?: { image: string; imageAlt: Copy; sinceYear: number; details: Copy };
  buttons?: { label: Copy; href?: string; icon?: ContentIcon }[];
  inputs?: Partial<Record<InputField, Copy>>;
  texts?: Copy[];
  entries?: { title: Copy; description: Copy }[];
  galleryItems?: { image: string; title: Copy }[];
  reviews?: { rating: number; comment: Copy; owner: Copy }[];
  stats?: { value: Copy; title: Copy }[];
  teamMembers?: {
    image: string;
    name: Copy;
    position: Copy;
    description: Copy;
  }[];
  locations?: {
    city: Copy;
    address: Copy;
    dayStart: WeekDay;
    dayEnd: WeekDay;
    opensAt: string;
    closesAt: string;
  }[];
  channels?: {
    icon: ContentIcon;
    title: Copy;
    subtitle: Copy;
    linkLabel: Copy;
    /** "whatsapp:", "tel:" and "mailto:" alone are the shop's own. */
    href: string;
  }[];
  socialLinks?: { title: Copy; href: string }[];
}

export const PAGE_SEED: Record<SitePage, SectionSeed[]> = {
  home: [
    {
      key: "hero",
      badge: {
        en: "EST. 2019 · HEBRON, PALESTINE",
        ar: "تأسّسنا ٢٠١٩ · الخليل، فلسطين",
      },
      subtitle: {
        en: "Two thin patties, one screaming-hot plancha, zero patience. Smashed to order, never pressed, never frozen.",
        ar: "قطعتان رقيقتان من اللحم على صاج ملتهب، وصفر انتظار. نسحقها لحظة طلبها — طازجة دائماً، مجمّدة أبداً.",
      },
      hero: {
        image: "/burgerH.webp",
        imageAlt: {
          en: "Our signature smashed burger",
          ar: "برجر سماش فاير المميّز",
        },
        posterOne: { en: "SMASHED FRESH DAILY", ar: "تُسحق طازجة كل يوم" },
        posterTwo: { en: "BOLD FLAVOR", ar: "طعم جسور" },
        titleLineOne: { en: "SMASH", ar: "سماش" },
        titleLineTwo: { en: "FIRE", ar: "فاير" },
        word: { en: "JUICY", ar: "شهيّ" },
        secondarySubtitle: {
          en: "Ground every morning, seared in ninety seconds. Out the door and across Hebron before it stops steaming.",
          ar: "نفرم اللحم كل صباح، ونشويه في تسعين ثانية. يخرج من المطبخ ويصل الخليل قبل أن يبرد.",
        },
      },
      buttons: [
        {
          label: { en: "ORDER NOW", ar: "اطلب الآن" },
          href: "/menu",
        },
        {
          label: { en: "SEE THE MENU", ar: "شوف المنيو" },
          href: "/menu",
        },
      ],
    },
    {
      key: "marquee",
      texts: [
        { en: "SMASHED FRESH", ar: "طازج على الصاج" },
        { en: "CRISPY EDGES", ar: "حواف مقرمشة" },
        { en: "NO FREEZERS", ar: "بدون فريزر" },
        { en: "MADE IN HEBRON", ar: "صُنع في الخليل" },
      ],
    },
    {
      key: "loyalty",
      badge: { en: "LOYALTY", ar: "ولاء" },
      title: {
        en: "BUY 5 BURGERS — THE 6TH IS ON US",
        ar: "اشترِ ٥ برجر والسادس علينا",
      },
      subtitle: {
        en: "Order on WhatsApp every time and we keep the count for you.",
        ar: "اطلب من واتساب كل مرة ونحن نحفظ لك العدد.",
      },
      buttons: [
        {
          label: { en: "GET THE DEAL", ar: "خذ العرض" },
          href: "/menu",
        },
      ],
    },
    {
      key: "craft",
      source: { page: "about", key: "craft" },
    },
    {
      key: "coverage",
      badge: { en: "WE DELIVER", ar: "نوصّل لعندك" },
      title: {
        en: "FROM OUR PLANCHA TO YOUR DOOR",
        ar: "من صاجنا إلى باب بيتك",
      },
      subtitle: {
        en: "Free delivery over 120 ₪ anywhere inside Hebron.",
        ar: "توصيل مجاني للطلبات فوق ١٢٠ ₪ داخل الخليل.",
      },
      texts: [
        { en: "HEBRON", ar: "الخليل" },
        { en: "HALHUL", ar: "حلحول" },
        { en: "DURA", ar: "دورا" },
        { en: "BEIT UMMAR", ar: "بيت أمّر" },
        { en: "YATTA", ar: "يطّا" },
        { en: "SA'IR", ar: "سعير" },
      ],
    },
    {
      key: "gallery",
      badge: { en: "@SMASHFIRE", ar: "على إنستغرام" },
      title: { en: "CAUGHT ON CAMERA", ar: "لحظات من المحل" },
      galleryItems: [
        {
          image: "/images/studnut-combo.webp",
          title: { en: "CHEESE PULL", ar: "شدّة الجبنة" },
        },
        {
          image: "/images/meltallica.webp",
          title: { en: "DIP GAME", ar: "لعبة الصوص" },
        },
        {
          image: "/images/devil-skins-thumb.webp",
          title: { en: "ONE HAND ONLY", ar: "بيد واحدة" },
        },
        {
          image: "/images/bacon-backfire.webp",
          title: { en: "GOLDEN HOUR", ar: "ساعة الغروب" },
        },
        {
          image: "/images/devil-skins.png",
          title: { en: "DOUBLE STACK", ar: "دوبل ستاك" },
        },
        {
          image: "/images/flamethrower.png",
          title: { en: "SPICE DUST", ar: "غبار البهار" },
        },
      ],
    },
    {
      key: "reviews",
      badge: { en: "THE VERDICT", ar: "الحكم النهائي" },
      title: { en: "PEOPLE ARE YELLING", ar: "الناس عمّالة تصيح" },
      reviews: [
        {
          rating: 5,
          comment: {
            en: "The crust on that patty is criminal. I have stopped ordering anything else.",
            ar: "قرمشة اللحمة عندهم جريمة. صرت ما أطلب شي غيرها.",
          },
          owner: { en: "Rami A. · Hebron", ar: "رامي ع. · الخليل" },
        },
        {
          rating: 5,
          comment: {
            en: "Sent one WhatsApp message at 9pm and food was at the door in 22 minutes. Still hot.",
            ar: "بعتت رسالة واتساب الساعة ٩ والأكل وصل بعد ٢٢ دقيقة. وما زال ساخناً.",
          },
          owner: { en: "Lina H. · Halhul", ar: "لينا ح. · حلحول" },
        },
        {
          rating: 5,
          comment: {
            en: "Doomsday Triple destroyed me and I would do it again tomorrow.",
            ar: "دومزداي تريبل دمّرتني، وبكرة برجع أطلبها.",
          },
          owner: { en: "Mohammed Q. · Dura", ar: "محمد ق. · دورا" },
        },
        {
          rating: 5,
          comment: {
            en: "The tofu one converted my meat-eating brother. Actual family scandal.",
            ar: "برجر التوفو خلّى أخي آكل اللحمة يتحوّل. فضيحة عائلية حقيقية.",
          },
          owner: { en: "Sara N. · Hebron", ar: "سارة ن. · الخليل" },
        },
      ],
    },
    {
      key: "newsletter",
      title: { en: "GET THE DROPS", ar: "خلّيك أول من يعرف" },
      subtitle: {
        en: "New burgers, secret specials, nothing else. Ever.",
        ar: "برجرات جديدة وعروض سرية فقط. لا شيء آخر.",
      },
      inputs: {
        email: { en: "your@email.com", ar: "بريدك الإلكتروني" },
      },
      buttons: [
        {
          label: { en: "SIGN ME UP", ar: "سجّلني" },
        },
      ],
    },
  ],
  menu: [
    {
      key: "hero",
      badge: { en: "THE MENU", ar: "المنيو" },
      title: { en: "BUILD YOUR ORDER", ar: "جهّز طلبك" },
      subtitle: {
        en: "Pick your quantities, drop them in the bag, and send the whole order to us on WhatsApp.",
        ar: "اختر الكميات، ضعها في السلة، وأرسل الطلب كامل عبر واتساب.",
      },
      inputs: {
        search: { en: "Search the menu…", ar: "ابحث في المنيو…" },
      },
    },
  ],
  about: [
    {
      key: "lede",
      badge: { en: "WHO WE ARE", ar: "من نحن" },
      title: { en: "BORN ON A HOT PLATE", ar: "وُلدنا على صاج ساخن" },
      subtitle: {
        en: "SMASHFIRE started as one plancha, one cook and a stubborn idea: a burger is only as good as its crust.",
        ar: "بدأت سماش فاير بصاج واحد وطبّاخ واحد وفكرة عنيدة: البرجر بقدر قرمشة قشرته.",
      },
    },
    {
      key: "story",
      title: { en: "THE STORY", ar: "الحكاية" },
      story: {
        image: "/images/studnut-combo.webp",
        imageAlt: {
          en: "Our counter on Ein Sara Street",
          ar: "الكاشير في شارع عين سارة",
        },
        sinceYear: 2019,
        details: {
          en: "In 2019 we rented a narrow shop on Ein Sara Street with a second-hand flat-top and a hand-painted sign. We sold forty burgers on day one, ran out of buns by 9pm, and went home smelling of beef fat and victory.\n\nSeven years later we still grind our beef every morning, still bake our buns down the road, and still refuse to own a freezer. The queue is longer. The recipe is not.",
          ar: "في عام ٢٠١٩ استأجرنا دكاناً ضيقاً في شارع عين سارة، بصاج مستعمل ولوحة مرسومة باليد. بعنا أربعين برجر في اليوم الأول، وخلصت أرغفتنا الساعة التاسعة، ورجعنا للبيت بريحة اللحمة والانتصار.\n\nبعد سبع سنوات ما زلنا نفرم اللحمة كل صباح، وما زلنا نخبز أرغفتنا في الحارة، وما زلنا نرفض امتلاك فريزر. الطابور صار أطول. الوصفة ما تغيّرت.",
        },
      },
    },
    {
      key: "stats",
      stats: [
        {
          value: { en: "7", ar: "٧" },
          title: { en: "YEARS ON THE PLANCHA", ar: "سنوات على الصاج" },
        },
        {
          value: { en: "312K", ar: "٣١٢ ألف" },
          title: { en: "BURGERS SMASHED", ar: "برجر مسحوق" },
        },
        {
          value: { en: "1", ar: "صفر" },
          title: { en: "FREEZER (WE OWN ZERO)", ar: "فريزر في المطبخ" },
        },
        {
          value: { en: "4.9", ar: "٤.٩" },
          title: { en: "AVERAGE RATING", ar: "متوسط التقييم" },
        },
      ],
    },
    {
      key: "craft",
      badge: { en: "THE CRAFT", ar: "الحرفة" },
      title: { en: "HOW WE SMASH", ar: "كيف نسحق البرجر" },
      subtitle: {
        en: "Four steps, no shortcuts, every single burger.",
        ar: "أربع خطوات بلا اختصارات، لكل برجر.",
      },
      entries: [
        {
          title: { en: "BALL IT", ar: "نكوّرها" },
          description: {
            en: "110g of fresh-ground brisket and chuck, rolled loose and never pressed.",
            ar: "١١٠ غرام لحم طازج مفروم يومياً، تُكوَّر بلطف ولا تُضغط أبداً.",
          },
        },
        {
          title: { en: "SMASH IT", ar: "نسحقها" },
          description: {
            en: "Twelve seconds on a 260°C plancha under a heavy iron press.",
            ar: "اثنتا عشرة ثانية على صاج بحرارة ٢٦٠° تحت مكبس حديدي ثقيل.",
          },
        },
        {
          title: { en: "CRUST IT", ar: "نُقرمشها" },
          description: {
            en: "One flip only. That dark lacy edge is the entire point.",
            ar: "قلبة واحدة فقط. تلك الحافة الداكنة المخرّمة هي الهدف كله.",
          },
        },
        {
          title: { en: "STACK IT", ar: "نرتّبها" },
          description: {
            en: "Cheese on while it screams, then bun, sauce, and straight out.",
            ar: "الجبنة فوقها وهي ساخنة، ثم الخبز والصوص، وتخرج فوراً.",
          },
        },
      ],
    },
    {
      key: "team",
      title: { en: "THE FACES", ar: "الوجوه" },
      subtitle: {
        en: "Three people who have not taken a Friday off in years.",
        ar: "ثلاثة أشخاص لم يأخذوا يوم جمعة راحة منذ سنوات.",
      },
      teamMembers: [
        {
          image: "/images/studnut-combo.webp",
          name: { en: "Yousef Abu Rayya", ar: "يوسف أبو ريّا" },
          position: { en: "HEAD COOK", ar: "رئيس الطهاة" },
          description: {
            en: "Owns the plancha. Has burned his forearm in the same spot four times.",
            ar: "صاحب الصاج. حرق ساعده في نفس المكان أربع مرات.",
          },
        },
        {
          image: "/images/meltallica.webp",
          name: { en: "Dalia Qawasmi", ar: "داليا قواسمي" },
          position: { en: "SAUCE & PREP", ar: "الصوصات والتجهيز" },
          description: {
            en: "Invented Backfire sauce during a power cut and never wrote it down.",
            ar: "اخترعت صوص باكفاير خلال انقطاع كهرباء ولم تكتب الوصفة أبداً.",
          },
        },
        {
          image: "/images/devil-skins-thumb.webp",
          name: { en: "Kareem Salah", ar: "كريم صلاح" },
          position: { en: "FRONT OF HOUSE", ar: "خدمة الصالة" },
          description: {
            en: "Remembers your order, your cousin's order, and your allergy.",
            ar: "يتذكّر طلبك، وطلب ابن عمك، وحساسيتك من المكسّرات.",
          },
        },
      ],
    },
    {
      key: "locations",
      locations: [
        {
          city: { en: "HEBRON · MAIN", ar: "الخليل · الفرع الرئيسي" },
          address: {
            en: "Ein Sara Street, next to the old bakery. Twelve seats, one very loud plancha.",
            ar: "شارع عين سارة، بجانب الفرن القديم. اثنا عشر مقعداً وصاج صوته عالٍ جداً.",
          },
          dayStart: "saturday",
          dayEnd: "thursday",
          opensAt: "10:00",
          closesAt: "00:00",
        },
        {
          city: { en: "HALHUL · KIOSK", ar: "حلحول · كشك" },
          address: {
            en: "Main road kiosk, takeaway and delivery only.",
            ar: "كشك الشارع الرئيسي، سفري وتوصيل فقط.",
          },
          dayStart: "saturday",
          dayEnd: "thursday",
          opensAt: "12:00",
          closesAt: "23:00",
        },
      ],
    },
    {
      key: "press",
      title: { en: "MENTIONED BY", ar: "تحدّثوا عنّا" },
      texts: [
        { en: "HEBRON EATS", ar: "الخليل تأكل" },
        { en: "STREET FOOD PS", ar: "ستريت فود فلسطين" },
        { en: "THE LOCAL LIST", ar: "الدليل المحلي" },
        { en: "TASTE PALESTINE", ar: "مذاق فلسطين" },
      ],
    },
  ],
  contact: [
    {
      key: "lede",
      badge: { en: "SAY HELLO", ar: "قول مرحبا" },
      title: { en: "TALK TO THE KITCHEN", ar: "تكلّم مع المطبخ" },
      subtitle: {
        en: "One message reaches the people who actually cook your food. No call centre, no ticket number — just us, between orders.",
        ar: "رسالة واحدة توصل مباشرة للناس اللي يطبخون أكلك. لا مركز اتصال ولا رقم تذكرة — نحن فقط، بين طلب وطلب.",
      },
    },
    {
      key: "channels",
      title: { en: "PICK YOUR CHANNEL", ar: "اختر قناتك" },
      channels: [
        {
          icon: "whatsapp",
          title: { en: "WHATSAPP", ar: "واتساب" },
          subtitle: {
            en: "Orders, changes, complaints. Fastest by far.",
            ar: "الطلبات والتعديلات والشكاوى. الأسرع بلا منافس.",
          },
          linkLabel: { en: "OPEN CHAT", ar: "افتح المحادثة" },
          href: "whatsapp:",
        },
        {
          icon: "phone",
          title: { en: "CALL THE SHOP", ar: "اتصل بالمحل" },
          subtitle: {
            en: "Ring the counter during opening hours.",
            ar: "رنّ على الكاشير خلال ساعات العمل.",
          },
          linkLabel: { en: "CALL NOW", ar: "اتصل الآن" },
          href: "tel:",
        },
        {
          icon: "mail",
          title: { en: "EMAIL", ar: "البريد الإلكتروني" },
          subtitle: {
            en: "Catering, press, wholesale and boring paperwork.",
            ar: "الحفلات والصحافة والجملة والأوراق المملة.",
          },
          linkLabel: { en: "WRITE TO US", ar: "اكتب لنا" },
          href: "mailto:",
        },
        {
          icon: "pin",
          title: { en: "WALK IN", ar: "زورنا" },
          subtitle: {
            en: "Ein Sara Street, next to the old bakery.",
            ar: "شارع عين سارة، بجانب الفرن القديم.",
          },
          linkLabel: { en: "GET DIRECTIONS", ar: "دلّني على المكان" },
          href: "https://maps.google.com/?q=Ein+Sara+Street+Hebron",
        },
      ],
    },
    {
      key: "form",
      title: { en: "WRITE IT HERE", ar: "اكتبها هنا" },
      subtitle: {
        en: "Fill this in and it lands straight in our inbox — we answer by email or phone.",
        ar: "املأ الحقول وتوصل رسالتك مباشرة لبريدنا — ونرد عليك بالإيميل أو الهاتف.",
      },
      inputs: {
        name: { en: "Your name", ar: "اسمك" },
        phone: { en: "Your phone number", ar: "رقم هاتفك" },
        email: {
          en: "Your email (optional)",
          ar: "بريدك الإلكتروني (اختياري)",
        },
        message: { en: "Tell us everything…", ar: "احكِ لنا كل شي…" },
      },
      buttons: [
        {
          label: { en: "SEND MESSAGE", ar: "أرسل الرسالة" },
          icon: "mail",
        },
      ],
      texts: [
        { en: "An order I placed", ar: "طلب قدّمته" },
        { en: "Catering / big group", ar: "حفلة / مجموعة كبيرة" },
        { en: "Feedback or a complaint", ar: "ملاحظة أو شكوى" },
        { en: "I want to work here", ar: "أريد العمل معكم" },
        { en: "Something else", ar: "شيء آخر" },
      ],
    },
    {
      key: "responseTimes",
      title: { en: "RESPONSE TIME", ar: "وقت الاستجابة" },
      texts: [
        {
          en: "WhatsApp — under 10 minutes while open",
          ar: "واتساب — أقل من ١٠ دقائق خلال العمل",
        },
        {
          en: "Email — same working day",
          ar: "البريد الإلكتروني — في نفس يوم العمل",
        },
        {
          en: "Catering quotes — within 24 hours",
          ar: "عروض الحفلات — خلال ٢٤ ساعة",
        },
      ],
    },
    {
      key: "social",
      title: { en: "FOLLOW THE SMOKE", ar: "تابع الدخان" },
      socialLinks: [
        {
          title: { en: "INSTAGRAM", ar: "إنستغرام" },
          href: "https://instagram.com",
        },
        {
          title: { en: "TIKTOK", ar: "تيك توك" },
          href: "https://tiktok.com",
        },
        {
          title: { en: "FACEBOOK", ar: "فيسبوك" },
          href: "https://facebook.com",
        },
      ],
    },
    {
      key: "locations",
      source: { page: "about", key: "locations" },
    },
  ],
  faq: [
    {
      key: "hero",
      badge: { en: "QUESTIONS", ar: "أسئلة" },
      title: { en: "ASK AWAY", ar: "اسأل براحتك" },
      subtitle: {
        en: "Everything people ask us before their first order — ordering, delivery, allergens and the rest.",
        ar: "كل ما يسألنا عنه الناس قبل أول طلب — الطلب والتوصيل والمكوّنات وغيرها.",
      },
    },
    {
      key: "faqs",
      entries: [
        {
          title: { en: "How do I actually order?", ar: "كيف أطلب فعلياً؟" },
          description: {
            en: "Add what you want to the bag, fill in your name, phone and address, then press the WhatsApp button. Your full order arrives to us as a written message and we reply with a confirmation and a time.",
            ar: "أضف ما تريد إلى السلة، اكتب اسمك ورقمك وعنوانك، ثم اضغط زر واتساب. يوصلنا طلبك مكتوباً بالتفصيل ونردّ عليك بالتأكيد والوقت المتوقع.",
          },
        },
        {
          title: { en: "Is everything halal?", ar: "هل كل شيء حلال؟" },
          description: {
            en: "Yes. All our beef and chicken are 100% halal, sourced from local Hebron suppliers and ground fresh every morning.",
            ar: "نعم. كل اللحم البقري والدجاج حلال ١٠٠٪، من موردين محليين في الخليل، ويُفرم طازجاً كل صباح.",
          },
        },
        {
          title: {
            en: "How long does delivery take?",
            ar: "كم يستغرق التوصيل؟",
          },
          description: {
            en: "Inside Hebron, 20 to 35 minutes depending on the hour. Surrounding towns take 35 to 50 minutes. Fridays we are closed.",
            ar: "داخل الخليل من ٢٠ إلى ٣٥ دقيقة حسب الوقت. البلدات المجاورة من ٣٥ إلى ٥٠ دقيقة. الجمعة مغلق.",
          },
        },
        {
          title: { en: "Do you charge for delivery?", ar: "هل التوصيل مدفوع؟" },
          description: {
            en: "Delivery inside Hebron is 10 ₪ and free on orders over 120 ₪. Pickup is always free — choose PICKUP in the bag.",
            ar: "التوصيل داخل الخليل ١٠ ₪، ومجاني للطلبات فوق ١٢٠ ₪. الاستلام من المحل مجاني دائماً — اختر «استلام» في السلة.",
          },
        },
        {
          title: { en: "Can I change a burger?", ar: "أقدر أعدّل على البرجر؟" },
          description: {
            en: "Write it in the notes box: no onions, extra sauce, no bun, double patty. If it costs extra we will tell you on WhatsApp before we cook.",
            ar: "اكتب طلبك في خانة الملاحظات: بدون بصل، صوص زيادة، بدون خبز، لحمة دوبل. إذا كان هناك فرق سعر سنخبرك على واتساب قبل التحضير.",
          },
        },
        {
          title: {
            en: "Do you cater for groups?",
            ar: "هل تجهّزون طلبات المجموعات؟",
          },
          description: {
            en: "Yes. Message us on WhatsApp at least a day ahead for boxes of 10 burgers or more and we will build you a price.",
            ar: "نعم. راسلنا على واتساب قبل يوم على الأقل للطلبات من ١٠ برجرات وأكثر ونجهّز لك سعراً خاصاً.",
          },
        },
      ],
    },
    {
      key: "cta",
      title: { en: "STILL WONDERING?", ar: "ما زال عندك سؤال؟" },
      subtitle: {
        en: "Message the kitchen directly. We answer between orders, usually in minutes.",
        ar: "راسل المطبخ مباشرة. نردّ بين الطلبات، وغالباً خلال دقائق.",
      },
      buttons: [
        {
          label: { en: "CONTACT US", ar: "تواصل معنا" },
          href: "/contact",
        },
        {
          label: { en: "CHAT ON WHATSAPP", ar: "محادثة واتساب" },
          href: "whatsapp:",
        },
      ],
    },
  ],
  terms: [
    {
      key: "hero",
      badge: { en: "THE SMALL PRINT", ar: "التفاصيل الصغيرة" },
      title: { en: "TERMS OF SERVICE", ar: "شروط الخدمة" },
      revisedOn: "2026-07-01",
    },
    {
      key: "articles",
      entries: [
        {
          title: {
            en: "Ordering through this site",
            ar: "الطلب من خلال هذا الموقع",
          },
          description: {
            en: "This website is a menu and an order builder, not a payment gateway. When you press the WhatsApp button we generate a written message containing your items, quantities, totals and contact details, and open it in WhatsApp. Your order is only confirmed once a member of our team replies to that message.",
            ar: "هذا الموقع منيو وأداة لتجهيز الطلب، وليس بوابة دفع. عند الضغط على زر واتساب نُنشئ رسالة مكتوبة تحتوي على أصنافك وكمياتها والمجموع وبيانات التواصل، ونفتحها في واتساب. طلبك لا يُعتبر مؤكداً إلا بعد ردّ أحد أفراد فريقنا على تلك الرسالة.",
          },
        },
        {
          title: { en: "Prices and availability", ar: "الأسعار والتوفّر" },
          description: {
            en: "All prices are shown in Israeli new shekels (₪) and include tax. Menu items depend on daily fresh supply — if something has sold out we will tell you on WhatsApp and offer an alternative or remove it from the order. We may adjust prices at any time; the price confirmed in your WhatsApp thread is the price you pay.",
            ar: "جميع الأسعار بالشيكل الإسرائيلي الجديد (₪) وتشمل الضريبة. تعتمد الأصناف على التوريد الطازج اليومي — إذا نفد صنف سنخبرك على واتساب ونقترح بديلاً أو نحذفه من الطلب. قد نعدّل الأسعار في أي وقت، والسعر المؤكَّد في محادثة واتساب هو ما تدفعه.",
          },
        },
        {
          title: { en: "Delivery and pickup", ar: "التوصيل والاستلام" },
          description: {
            en: "Delivery is available inside Hebron and nearby towns during opening hours: Saturday to Thursday, 10:00 to 00:00. Fridays we are closed. Delivery inside Hebron is 10 ₪ and free above 120 ₪. Estimated times are estimates, not guarantees — weather, checkpoints and busy hours affect them.",
            ar: "التوصيل متاح داخل الخليل والبلدات المجاورة خلال ساعات العمل: من السبت إلى الخميس، ١٠:٠٠ حتى ٠٠:٠٠. الجمعة مغلق. التوصيل داخل الخليل ١٠ ₪ ومجاني فوق ١٢٠ ₪. الأوقات المذكورة تقديرية وليست وعداً — الطقس والحواجز وساعات الذروة تؤثّر عليها.",
          },
        },
        {
          title: { en: "Payment", ar: "الدفع" },
          description: {
            en: "Payment is made in cash on delivery or at the counter unless we agree otherwise in your WhatsApp thread. Nothing is charged through this website and we never ask for card details over chat.",
            ar: "الدفع نقداً عند الاستلام أو على الكاشير، إلا إذا اتفقنا على غير ذلك في محادثة واتساب. لا يتم أي خصم من خلال هذا الموقع، ولن نطلب منك أبداً بيانات بطاقة بنكية في المحادثة.",
          },
        },
        {
          title: { en: "Cancellations and problems", ar: "الإلغاء والمشاكل" },
          description: {
            en: "You can cancel free of charge until we tell you the order has gone on the plancha. If something arrives wrong, cold, or missing, send us a photo on WhatsApp within one hour and we will remake it or refund that item — no argument.",
            ar: "يمكنك الإلغاء مجاناً حتى نخبرك بأن الطلب دخل على الصاج. إذا وصلك صنف خاطئ أو بارد أو ناقص، أرسل لنا صورة على واتساب خلال ساعة وسنعيد تحضيره أو نعيد قيمته — بدون جدال.",
          },
        },
        {
          title: { en: "Allergies and content", ar: "الحساسية والمكوّنات" },
          description: {
            en: "Our kitchen handles gluten, dairy, egg, sesame, nuts and soy in one small space, so we cannot guarantee any dish is free of traces. Tell us about an allergy in the notes field and we will tell you honestly whether we can serve you safely.",
            ar: "مطبخنا صغير ونتعامل فيه مع الغلوتين ومنتجات الحليب والبيض والسمسم والمكسّرات والصويا، لذلك لا نضمن خلو أي طبق من الآثار. أخبرنا عن أي حساسية في خانة الملاحظات وسنجيبك بصراحة إن كنا قادرين على تقديم الطلب بأمان.",
          },
        },
      ],
    },
  ],
  privacy: [
    {
      key: "hero",
      badge: { en: "YOUR DATA", ar: "بياناتك" },
      title: { en: "PRIVACY POLICY", ar: "سياسة الخصوصية" },
      revisedOn: "2026-07-01",
    },
    {
      key: "articles",
      entries: [
        {
          title: { en: "What we collect", ar: "ما الذي نجمعه" },
          description: {
            en: "Only what you type into the order form: your name, phone number, delivery address if you choose delivery, and any notes you add. We also keep your language choice and your bag contents in your own browser so the site remembers them.",
            ar: "فقط ما تكتبه في نموذج الطلب: اسمك، رقم هاتفك، عنوان التوصيل إذا اخترت التوصيل، وأي ملاحظات تضيفها. نحفظ أيضاً اختيارك للغة ومحتويات سلتك داخل متصفحك أنت، ليتذكّرها الموقع.",
          },
        },
        {
          title: { en: "Where it goes", ar: "إلى أين تذهب" },
          description: {
            en: "Your order details travel to us inside a normal WhatsApp message. WhatsApp is operated by Meta and its own privacy terms apply to that message. We do not upload your details to any other service, advertising network or analytics tool.",
            ar: "تصل تفاصيل طلبك إلينا داخل رسالة واتساب عادية. واتساب تُديره شركة ميتا وتنطبق سياسة الخصوصية الخاصة بها على تلك الرسالة. نحن لا نرفع بياناتك إلى أي خدمة أخرى أو شبكة إعلانات أو أداة تحليلات.",
          },
        },
        {
          title: { en: "What stays on your device", ar: "ما يبقى على جهازك" },
          description: {
            en: "Your bag, your language preference and the fact you have already seen the intro animation are stored locally in your browser. Nothing in that storage is sent anywhere. Clearing your browser data erases all of it, and closing the browser resets the intro.",
            ar: "سلتك، ولغتك المفضّلة، وكونك شاهدت مقدمة الموقع، تُحفظ محلياً في متصفحك. لا يُرسل أي شيء من هذا التخزين إلى أي مكان. حذف بيانات المتصفح يمحوها كلها، وإغلاق المتصفح يعيد تشغيل المقدمة.",
          },
        },
        {
          title: { en: "How long we keep it", ar: "مدة الاحتفاظ" },
          description: {
            en: "WhatsApp order threads stay in our business account so we can handle repeat orders, loyalty counts and complaints. We delete threads older than twenty-four months. We do not keep any separate customer database.",
            ar: "تبقى محادثات الطلبات في حساب واتساب الخاص بالعمل حتى نتمكّن من متابعة الطلبات المتكررة وعدّ نقاط الولاء ومعالجة الشكاوى. نحذف المحادثات الأقدم من أربعة وعشرين شهراً، ولا نحتفظ بقاعدة بيانات عملاء منفصلة.",
          },
        },
        {
          title: { en: "What we never do", ar: "ما لا نفعله أبداً" },
          description: {
            en: "We never sell, rent or share your phone number or address with anyone. We do not send marketing messages to numbers that only ordered food. The newsletter is separate and only receives the email address you type into it.",
            ar: "لا نبيع ولا نؤجّر ولا نشارك رقم هاتفك أو عنوانك مع أي جهة. ولا نرسل رسائل تسويقية إلى أرقام طلبت أكلاً فقط. النشرة البريدية منفصلة ولا تتلقى سوى البريد الإلكتروني الذي تكتبه فيها.",
          },
        },
        {
          title: { en: "Your rights and contact", ar: "حقوقك والتواصل" },
          description: {
            en: "You can ask us at any time what we hold about you, ask for it to be corrected, or ask us to delete your WhatsApp thread and email address. One message on WhatsApp is enough and we action it within seven days.",
            ar: "يمكنك أن تسألنا في أي وقت عمّا نحفظه عنك، أو تطلب تصحيحه، أو تطلب حذف محادثتك على واتساب وبريدك الإلكتروني. رسالة واحدة على واتساب تكفي، وننفّذ الطلب خلال سبعة أيام.",
          },
        },
      ],
    },
  ],
};
