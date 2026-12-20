import { readFile } from "node:fs/promises";
import type { createPrisma } from "../../lib/create-prisma";
import { toWebp, writeUpload } from "../../lib/uploads";

/**
 * The menu the site was designed with, so that a new database has something to
 * show. From then on the console owns it.
 */

interface Copy {
  en: string;
  ar: string;
}

interface OptionGroupSeed {
  name: Copy;
  /** The option that is picked to begin with has `isDefault`. */
  options: { name: Copy; priceDelta: number; isDefault?: boolean }[];
}

interface ProductSeed {
  slug: string;
  name: Copy;
  description: Copy;
  price: number;
  /** The slug of one of the badges the first migration makes. */
  badge?: "best-seller" | "new" | "extra-hot";
  /** The first is the default. Without any, the product starts as a draft. */
  photos: string[];
  options?: OptionGroupSeed[];
}

interface CategorySeed {
  slug: string;
  name: Copy;
  description: Copy;
  photo: string | null;
  products: ProductSeed[];
}

const BACON = "public/images/bacon-backfire.webp";
const BEEF = "public/images/biofuel-double.webp";
const CHICKEN = "public/images/flamethrower.png";
const TOFU = "public/images/combustion-tofu.png";
const FRIES = "public/images/devil-skins.png";
const COMBO = "public/images/studnut-combo.webp";
const DIP = "public/images/devil-skins-thumb.webp";
const HANDS = "public/images/meltallica.webp";

/** 120g is the listed price; the other two move it. */
const BEEF_WEIGHT: OptionGroupSeed = {
  name: { en: "Beef weight", ar: "وزن اللحم" },
  options: [
    { name: { en: "80g", ar: "٨٠غ" }, priceDelta: -8 },
    { name: { en: "120g", ar: "١٢٠غ" }, priceDelta: 0, isDefault: true },
    { name: { en: "200g", ar: "٢٠٠غ" }, priceDelta: 14 },
  ],
};

const MENU_SEED: CategorySeed[] = [
  {
    slug: "smash-beef",
    name: { en: "Smash Beef", ar: "سماش لحم" },
    description: {
      en: "Fresh-ground brisket and chuck, smashed thin on a 260°C plancha.",
      ar: "لحم طازج مفروم يومياً، يُسحق رقيقاً على صاج بحرارة ٢٦٠°.",
    },
    photo: BACON,
    products: [
      {
        slug: "bacon-backfire",
        name: { en: "Bacon Backfire", ar: "بيكون باكفاير" },
        description: {
          en: "Double smashed patty, streaky bacon, molten cheddar, backfire sauce.",
          ar: "قطعتا لحم مسحوقة، بيكون مقرمش، شيدر ذائب، وصوص باكفاير.",
        },
        price: 52,
        badge: "best-seller",
        photos: [BACON],
        options: [BEEF_WEIGHT],
      },
      {
        slug: "meltallica",
        name: { en: "Meltallica", ar: "ميلتاليكا" },
        description: {
          en: "Triple cheese blanket, caramelised onion, pickle crunch.",
          ar: "ثلاث طبقات جبنة، بصل مكرمل، ومخلل مقرمش.",
        },
        price: 48,
        badge: "best-seller",
        photos: [BEEF, HANDS],
        options: [BEEF_WEIGHT],
      },
      {
        slug: "biofuel-double",
        name: { en: "Biofuel Double", ar: "بايوفيول دوبل" },
        description: {
          en: "Two 110g patties, fried egg, smoked mayo, beetroot relish.",
          ar: "قطعتا لحم ١١٠غ، بيضة مقلية، مايونيز مدخن، ومربى الشمندر.",
        },
        price: 56,
        badge: "new",
        photos: [BEEF],
      },
      {
        slug: "ol-smokey",
        name: { en: "Ol’ Smokey", ar: "أولد سموكي" },
        description: {
          en: "Hickory BBQ, crispy onions, smoked gouda.",
          ar: "باربكيو هيكوري، بصل مقرمش، وجودة مدخنة.",
        },
        price: 44,
        photos: [BACON],
        options: [BEEF_WEIGHT],
      },
      {
        slug: "doomsday-triple",
        name: { en: "Doomsday Triple", ar: "دومزداي تريبل" },
        description: {
          en: "Three patties. Habanero jam. Signed waiver optional.",
          ar: "ثلاث قطع لحم، مربى هبانيرو، وشجاعة على مسؤوليتك.",
        },
        price: 62,
        badge: "extra-hot",
        photos: [BEEF],
      },
      {
        slug: "classic-smash",
        name: { en: "Classic Smash", ar: "سماش كلاسيك" },
        description: {
          en: "The original: patty, cheese, onion, mustard, pickle.",
          ar: "الأصلية: لحمة، جبنة، بصل، مسطردة، ومخلل.",
        },
        price: 38,
        photos: [BACON],
        options: [BEEF_WEIGHT],
      },
    ],
  },
  {
    slug: "chicken",
    name: { en: "Chicken", ar: "دجاج" },
    description: {
      en: "Buttermilk-brined thighs and grilled breast, always halal.",
      ar: "أفخاذ متبّلة باللبن وصدور مشوية، حلال دائماً.",
    },
    photo: CHICKEN,
    products: [
      {
        slug: "flamethrower",
        name: { en: "Flamethrower", ar: "فليمثروار" },
        description: {
          en: "Grilled chicken, chipotle salsa, guacamole, jalapeño.",
          ar: "دجاج مشوي، صلصة شيبوتلي، غواكامولي، وهالبينو.",
        },
        price: 46,
        badge: "extra-hot",
        photos: [CHICKEN],
      },
      {
        slug: "cluck-norris",
        name: { en: "Cluck Norris", ar: "كلاك نوريس" },
        description: {
          en: "Buttermilk-brined thigh, garlic aioli, slaw.",
          ar: "فخذ دجاج متبّل باللبن، أيولي ثوم، وسلو.",
        },
        price: 42,
        badge: "best-seller",
        photos: [BACON],
      },
      {
        slug: "buffalo-riot",
        name: { en: "Buffalo Riot", ar: "بوفالو رايوت" },
        description: {
          en: "Crispy tenders tossed in buffalo, blue-cheese drizzle.",
          ar: "أصابع مقرمشة بصوص البوفالو ورشة جبنة بلو.",
        },
        price: 44,
        badge: "extra-hot",
        photos: [CHICKEN],
      },
      {
        slug: "halloumi-cluck",
        name: { en: "Halloumi Cluck", ar: "هالومي كلاك" },
        description: {
          en: "Chicken breast, grilled halloumi, hot honey, rocket.",
          ar: "صدر دجاج، حلوم مشوي، عسل حار، وجرجير.",
        },
        price: 48,
        badge: "new",
        photos: [BACON],
      },
      {
        slug: "honey-rush",
        name: { en: "Honey Rush", ar: "هوني رَش" },
        description: {
          en: "Sweet chilli honey glaze, sesame slaw, soft bun.",
          ar: "صوص عسل وفلفل حلو، سلو بالسمسم، وخبز طري.",
        },
        price: 40,
        photos: [CHICKEN],
      },
    ],
  },
  {
    slug: "plant-based",
    name: { en: "Plant-Based", ar: "نباتي" },
    description: {
      en: "Tofu, falafel and beetroot patties for the plant crowd.",
      ar: "توفو وفلافل وأقراص شمندر لمحبّي النباتي.",
    },
    photo: TOFU,
    products: [
      {
        slug: "combustion-tofu",
        name: { en: "Combustion Tofu", ar: "كومبستشن توفو" },
        description: {
          en: "Crispy tofu slab, satay, avocado, chilli jam.",
          ar: "توفو مقرمش، صوص ساتاي، أفوكادو، ومربى الفلفل.",
        },
        price: 44,
        badge: "best-seller",
        photos: [TOFU],
      },
      {
        slug: "green-machine",
        name: { en: "Green Machine", ar: "جرين ماشين" },
        description: {
          en: "Falafel-spiced patty, tahini, pickled turnip.",
          ar: "قرص بتوابل الفلافل، طحينة، ولفت مخلل.",
        },
        price: 40,
        photos: [TOFU],
      },
      {
        slug: "falafel-smash",
        name: { en: "Falafel Smash", ar: "فلافل سماش" },
        description: {
          en: "Hebron falafel, smashed flat, sumac onion.",
          ar: "فلافل خليلية مسحوقة، وبصل بالسماق.",
        },
        price: 36,
        photos: [TOFU],
      },
      {
        slug: "beetroot-bomb",
        name: { en: "Beetroot Bomb", ar: "بيتروت بومب" },
        description: {
          en: "Beet & quinoa patty, vegan aioli, rocket.",
          ar: "قرص شمندر وكينوا، أيولي نباتي، وجرجير.",
        },
        price: 42,
        badge: "new",
        photos: [TOFU],
      },
    ],
  },
  {
    slug: "fries-sides",
    name: { en: "Fries & Sides", ar: "بطاطا ومقبلات" },
    description: {
      en: "Devil-spiced wedges, loaded fries, rings and tenders.",
      ar: "بطاطا بتوابل الشيطان، محمّلة، حلقات بصل وأصابع دجاج.",
    },
    photo: FRIES,
    products: [
      {
        slug: "devil-skins",
        name: { en: "Devil Skins", ar: "ديفل سكينز" },
        description: {
          en: "Skin-on wedges dusted with our devil spice + dip.",
          ar: "بطاطا مقشرة بتوابل الشيطان مع الصوص.",
        },
        price: 22,
        badge: "extra-hot",
        photos: [FRIES, DIP],
      },
      {
        slug: "loaded-fries",
        name: { en: "Loaded Fries", ar: "بطاطا محمّلة" },
        description: {
          en: "Fries under cheese sauce, beef crumble, jalapeño.",
          ar: "بطاطا بصوص الجبنة، لحمة مفرومة، وهالبينو.",
        },
        price: 24,
        badge: "best-seller",
        photos: [FRIES],
      },
      {
        slug: "onion-rings",
        name: { en: "Onion Rings", ar: "حلقات بصل" },
        description: {
          en: "Six thick beer-battered rings, aioli on the side.",
          ar: "ست حلقات سميكة مقرمشة مع الأيولي.",
        },
        price: 18,
        photos: [FRIES],
      },
      {
        slug: "chicken-tenders",
        name: { en: "Chicken Tenders", ar: "أصابع دجاج" },
        description: {
          en: "Five buttermilk tenders, choice of dip.",
          ar: "خمس أصابع دجاج مقرمشة مع صوص تختاره.",
        },
        price: 26,
        photos: [FRIES],
      },
    ],
  },
  {
    slug: "combos",
    name: { en: "Combos", ar: "وجبات كومبو" },
    description: {
      en: "Burger plus side plus drink, priced for the hungry.",
      ar: "برجر مع مقبلات ومشروب، بسعر يناسب الجوع.",
    },
    photo: COMBO,
    products: [
      {
        slug: "backfire-combo",
        name: { en: "Backfire Combo", ar: "كومبو باكفاير" },
        description: {
          en: "Bacon Backfire + Devil Skins + any drink.",
          ar: "بيكون باكفاير + ديفل سكينز + أي مشروب.",
        },
        price: 78,
        badge: "best-seller",
        photos: [COMBO, BACON, FRIES],
      },
      {
        slug: "flamethrower-combo",
        name: { en: "Flamethrower Combo", ar: "كومبو فليمثروار" },
        description: {
          en: "Flamethrower + fries + lemon mint cooler.",
          ar: "فليمثروار + بطاطا + ليمون بالنعنع.",
        },
        price: 72,
        photos: [HANDS, CHICKEN, FRIES],
      },
      {
        slug: "family-smash-box",
        name: { en: "Family Smash Box", ar: "بوكس العائلة" },
        description: {
          en: "Four burgers, two big sides, four drinks.",
          ar: "أربع برجرات، مقبلتان كبيرتان، وأربعة مشروبات.",
        },
        price: 165,
        badge: "new",
        photos: [COMBO],
      },
      {
        slug: "plant-combo",
        name: { en: "Plant Combo", ar: "كومبو نباتي" },
        description: {
          en: "Any plant-based burger + fries + drink.",
          ar: "أي برجر نباتي + بطاطا + مشروب.",
        },
        price: 68,
        photos: [HANDS, TOFU],
      },
    ],
  },
  {
    slug: "drinks",
    name: { en: "Drinks", ar: "مشروبات" },
    description: {
      en: "Shakes, coolers and the very Hebron mint ayran.",
      ar: "شيكات وعصائر وعيران بالنعنع الخليلي.",
    },
    photo: null,
    products: [
      {
        slug: "fire-cola",
        name: { en: "Fire Cola", ar: "فاير كولا" },
        description: {
          en: "Ice-cold cola, 330ml can.",
          ar: "كولا مثلجة، علبة ٣٣٠مل.",
        },
        price: 10,
        photos: [],
      },
      {
        slug: "lemon-mint-cooler",
        name: { en: "Lemon Mint Cooler", ar: "ليمون بالنعنع" },
        description: {
          en: "Fresh-pressed, blitzed with mint and ice.",
          ar: "ليمون طازج مخفوق بالنعنع والثلج.",
        },
        price: 14,
        badge: "best-seller",
        photos: [],
      },
      {
        slug: "salted-caramel-shake",
        name: { en: "Salted Caramel Shake", ar: "شيك كراميل مملح" },
        description: {
          en: "Thick shake, real caramel, sea salt.",
          ar: "شيك سميك بالكراميل الحقيقي وملح البحر.",
        },
        price: 22,
        badge: "new",
        photos: [],
      },
      {
        slug: "mint-ayran",
        name: { en: "Mint Ayran", ar: "عيران بالنعنع" },
        description: {
          en: "Salted yoghurt drink, very Hebron.",
          ar: "لبن مملح بالنعنع، خليلي أصلي.",
        },
        price: 12,
        photos: [],
      },
    ],
  },
  {
    slug: "dips",
    name: { en: "Dips", ar: "صوصات" },
    description: {
      en: "Backfire sauce, smoky aioli and devil hot honey.",
      ar: "صوص باكفاير، أيولي مدخن، وعسل حار.",
    },
    photo: DIP,
    products: [
      {
        slug: "backfire-sauce",
        name: { en: "Backfire Sauce", ar: "صوص باكفاير" },
        description: {
          en: "Our house hot sauce. Bring a napkin.",
          ar: "الصوص الحار الخاص بنا. جهّز المناديل.",
        },
        price: 7,
        badge: "extra-hot",
        photos: [DIP],
      },
      {
        slug: "smoky-garlic-aioli",
        name: { en: "Smoky Garlic Aioli", ar: "أيولي ثوم مدخن" },
        description: {
          en: "Garlic, lemon, a whisper of smoke.",
          ar: "ثوم، ليمون، ولمسة دخان.",
        },
        price: 7,
        photos: [DIP],
      },
      {
        slug: "devil-hot-honey",
        name: { en: "Devil Hot Honey", ar: "عسل حار" },
        description: {
          en: "Local honey infused with chilli.",
          ar: "عسل محلي منقوع بالفلفل الحار.",
        },
        price: 9,
        badge: "new",
        photos: [DIP],
      },
    ],
  },
];

const names = ({ name }: { name: Copy }) => ({
  nameEn: name.en,
  nameAr: name.ar,
});

/** Returns how many products it made: none, if there is a menu already. */
export async function seedMenu(
  prisma: ReturnType<typeof createPrisma>,
): Promise<number> {
  if (await prisma.menuCategory.count()) return 0;

  // Many products share a picture here, and each gets a copy of its own.
  const pictures = new Map<string, Buffer>();
  for (const { photo, products } of MENU_SEED) {
    for (const file of [photo, ...products.flatMap((p) => p.photos)]) {
      if (!file || pictures.has(file)) continue;
      const webp = await toWebp(await readFile(file));
      if (!webp) throw new Error(`${file} is not a picture.`);
      pictures.set(file, webp);
    }
  }
  const picture = (file: string) => pictures.get(file)!;

  // The migration that made the badge table put the first three in it. One
  // that has been deleted since is simply left off.
  const badgeIds = new Map(
    (await prisma.productBadge.findMany({ select: { id: true, slug: true } })).map(
      ({ id, slug }) => [slug, id],
    ),
  );

  // All of it or none of it: half a menu would count as one the next time.
  await prisma.$transaction(
    async (tx) => {
      for (const [index, category] of MENU_SEED.entries()) {
        const { id: categoryId } = await tx.menuCategory.create({
          data: {
            slug: category.slug,
            ...names(category),
            descriptionEn: category.description.en,
            descriptionAr: category.description.ar,
            status: "live",
            sortOrder: index + 1,
          },
        });
        if (category.photo) {
          await tx.menuCategory.update({
            where: { id: categoryId },
            data: {
              image: await writeUpload(
                "categories",
                categoryId,
                picture(category.photo),
              ),
            },
          });
        }

        for (const product of category.products) {
          const { id: menuItemId } = await tx.menuItem.create({
            data: {
              categoryId,
              slug: product.slug,
              ...names(product),
              descriptionEn: product.description.en,
              descriptionAr: product.description.ar,
              price: product.price,
              badgeId: (product.badge && badgeIds.get(product.badge)) ?? null,
              status: product.photos.length > 0 ? "live" : "draft",
              optionGroups: {
                create: product.options?.map((group, sortOrder) => ({
                  ...names(group),
                  sortOrder,
                  options: {
                    create: group.options.map((option, order) => ({
                      ...names(option),
                      priceDelta: option.priceDelta,
                      isDefault: option.isDefault ?? false,
                      sortOrder: order,
                    })),
                  },
                })),
              },
            },
          });
          for (const [sortOrder, photo] of product.photos.entries()) {
            await tx.menuItemImage.create({
              data: {
                menuItemId,
                path: await writeUpload("products", menuItemId, picture(photo)),
                isDefault: sortOrder === 0,
                sortOrder,
              },
            });
          }
        }
      }
    },
    { timeout: 120_000 },
  );

  return MENU_SEED.reduce((sum, { products }) => sum + products.length, 0);
}
