/**
 * Seeds food categories (always) and, in development, clearly labelled DEMO data:
 * demo restaurants (isDemo=true, names end in "(Demo)"), a demo delivery zone, a demo coupon,
 * a demo rider and an admin account. Demo phone numbers use the +88013000000xx range, which the
 * SMS sender refuses to message.
 *
 *   npm run db:seed                      → categories + demo data (dev only)
 *   SEED_DEMO=false npm run db:seed      → categories only
 *   ADMIN_PHONE=017XXXXXXXX npm run db:seed → also promotes that number to SUPER_ADMIN
 */
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
const U = (id: string) => `https://images.unsplash.com/photo-${id}?w=800&q=75`;

const CATEGORIES = [
  ["biryani", "Biryani", "বিরিয়ানি", "🍛"],
  ["bangladeshi", "Bangladeshi Food", "বাংলা খাবার", "🍚"],
  ["chinese", "Chinese", "চাইনিজ", "🥡"],
  ["fast-food", "Fast Food", "ফাস্ট ফুড", "🍟"],
  ["pizza", "Pizza", "পিৎজা", "🍕"],
  ["burgers", "Burgers", "বার্গার", "🍔"],
  ["fried-chicken", "Fried Chicken", "ফ্রাইড চিকেন", "🍗"],
  ["kebab", "Kebab", "কাবাব", "🍢"],
  ["thai", "Thai Food", "থাই", "🍜"],
  ["indian", "Indian Food", "ইন্ডিয়ান", "🫓"],
  ["desserts", "Desserts", "ডেজার্ট", "🍮"],
  ["cakes", "Cakes", "কেক", "🎂"],
  ["coffee", "Coffee", "কফি", "☕"],
  ["drinks", "Drinks", "পানীয়", "🥤"],
  ["breakfast", "Breakfast", "নাস্তা", "🍳"],
  ["snacks", "Snacks", "স্ন্যাকস", "🥟"],
] as const;

type Item = { name: string; nameBn?: string; desc: string; price: number; discount?: number; cat: string; img: string; variants?: [string, number][]; addons?: [string, number][] };
type Demo = { name: string; slug: string; area: string; lat: number; lng: number; cuisines: string[]; cover: string; desc: string; min: number; prep: number; sections: Record<string, Item[]> };

const DEMOS: Demo[] = [
  {
    name: "Surma Biryani House (Demo)", slug: "demo-surma-biryani-house", area: "Zindabazar", lat: 24.8962, lng: 91.8712,
    cuisines: ["Biryani", "Bangladeshi"], cover: U("1563379091339-03b21ab4a4f8"), desc: "Sample listing: slow-cooked kacchi and tehari.", min: 200, prep: 20,
    sections: {
      Biryani: [
        { name: "Kacchi Biryani", nameBn: "কাচ্চি বিরিয়ানি", desc: "Mutton kacchi with aloo and borhani-style raita.", price: 380, cat: "biryani", img: U("1563379091339-03b21ab4a4f8"), variants: [["Half", 0], ["Full", 320]], addons: [["Extra aloo", 30], ["Borhani", 60]] },
        { name: "Chicken Tehari", nameBn: "চিকেন তেহারি", desc: "Mustard-oil tehari with tender chicken.", price: 220, discount: 199, cat: "biryani", img: U("1631515243349-e0cb75fb8d3a") },
      ],
      "Bangladeshi Thali": [
        { name: "Beef Bhuna with Rice", nameBn: "গরুর ভুনা", desc: "Rich beef bhuna, plain rice and dal.", price: 260, cat: "bangladeshi", img: U("1585937421612-70a008356fbe") },
        { name: "Shatkora Beef", nameBn: "সাতকরা গরু", desc: "Sylheti classic with citrusy shatkora.", price: 290, cat: "bangladeshi", img: U("1574484284002-952d92456975") },
      ],
    },
  },
  {
    name: "Burger Lab Sylhet (Demo)", slug: "demo-burger-lab", area: "Ambarkhana", lat: 24.9049, lng: 91.8629,
    cuisines: ["Burgers", "Fast Food", "Fried Chicken"], cover: U("1568901346375-23c9450c58cd"), desc: "Sample listing: smash burgers and crispy chicken.", min: 150, prep: 15,
    sections: {
      Burgers: [
        { name: "Chicken Burger", nameBn: "চিকেন বার্গার", desc: "Crispy chicken fillet, lettuce, house sauce.", price: 250, cat: "burgers", img: U("1568901346375-23c9450c58cd"), variants: [["Regular", 0], ["Large", 60]], addons: [["Extra Cheese", 30], ["Extra Sauce", 15], ["Remove Onion", 0]] },
        { name: "Double Beef Smash", desc: "Two smashed patties, cheddar, pickles.", price: 420, discount: 380, cat: "burgers", img: U("1550547660-d9450f859349"), addons: [["Extra Cheese", 30], ["Jalapeños", 20]] },
      ],
      Sides: [
        { name: "Fried Chicken (2 pcs)", desc: "Spicy crispy fried chicken.", price: 240, cat: "fried-chicken", img: U("1626082927389-6cd097cdc6ec"), variants: [["2 pcs", 0], ["4 pcs", 220]] },
        { name: "Loaded Fries", desc: "Fries, cheese sauce, chicken bits.", price: 180, cat: "fast-food", img: U("1573080496219-bb080dd4f877") },
      ],
    },
  },
  {
    name: "Tea Garden Café (Demo)", slug: "demo-tea-garden-cafe", area: "Shahjalal Upashahar", lat: 24.8873, lng: 91.8838,
    cuisines: ["Coffee", "Desserts", "Breakfast"], cover: U("1509042239860-f550ce710b93"), desc: "Sample listing: seven-layer tea, coffee and cakes.", min: 100, prep: 10,
    sections: {
      Drinks: [
        { name: "Seven Layer Tea", nameBn: "সাত রঙের চা", desc: "Inspired by Sreemangal's famous layered tea.", price: 120, cat: "drinks", img: U("1544145945-f90425340c7e") },
        { name: "Cappuccino", desc: "Double shot with steamed milk.", price: 180, cat: "coffee", img: U("1509042239860-f550ce710b93"), variants: [["Regular", 0], ["Large", 40]], addons: [["Extra shot", 50], ["Hazelnut syrup", 40]] },
      ],
      "Cakes & Breakfast": [
        { name: "Chocolate Fudge Cake (slice)", desc: "Dense chocolate cake.", price: 160, cat: "cakes", img: U("1578985545062-69928b1d9587") },
        { name: "Paratha & Egg", nameBn: "পরোটা ডিম", desc: "Two parathas, egg omelette, sabji.", price: 90, cat: "breakfast", img: U("1533089860892-a7c6f0a88666") },
        { name: "Firni", nameBn: "ফিরনি", desc: "Chilled rice pudding.", price: 80, cat: "desserts", img: U("1551024601-bec78aea704b") },
      ],
    },
  },
  {
    name: "Shahi Kebab Corner (Demo)", slug: "demo-shahi-kebab-corner", area: "Chowhatta", lat: 24.9009, lng: 91.8691,
    cuisines: ["Kebab", "Indian"], cover: U("1599487488170-d11ec9c172f0"), desc: "Sample listing: charcoal kebabs and naan.", min: 250, prep: 25,
    sections: {
      Kebabs: [
        { name: "Chicken Tikka (6 pcs)", desc: "Charcoal grilled, mint chutney.", price: 320, cat: "kebab", img: U("1599487488170-d11ec9c172f0") },
        { name: "Beef Seekh Kebab", desc: "Minced beef skewers.", price: 280, cat: "kebab", img: U("1603360946369-dc9bb6258143") },
      ],
      Breads: [{ name: "Butter Naan", desc: "Tandoor baked.", price: 50, cat: "indian", img: U("1601050690597-df0568f70950"), addons: [["Garlic", 15]] }],
    },
  },
  {
    name: "Dragon Wok Sylhet (Demo)", slug: "demo-dragon-wok", area: "Mirabazar", lat: 24.8971, lng: 91.8819,
    cuisines: ["Chinese", "Thai"], cover: U("1525755662778-989d0524087e"), desc: "Sample listing: wok-fried noodles and Thai soups.", min: 300, prep: 20,
    sections: {
      Mains: [
        { name: "Chicken Chowmein", desc: "Wok-tossed noodles with vegetables.", price: 260, cat: "chinese", img: U("1525755662778-989d0524087e") },
        { name: "Thai Clear Soup", desc: "Lemongrass, galangal, prawns.", price: 300, cat: "thai", img: U("1559847844-5315695dadae"), variants: [["Single", 0], ["Family (1:3)", 350]] },
        { name: "Pepperoni Pizza 10\"", desc: "From our pizza oven.", price: 650, discount: 590, cat: "pizza", img: U("1565299624946-b28f40a0ae38") },
      ],
    },
  },
];

async function main() {
  for (const [i, [slug, name, nameBn, emoji]] of CATEGORIES.entries()) {
    await db.foodCategory.upsert({ where: { slug }, create: { slug, name, nameBn, emoji, sortOrder: i }, update: { name, nameBn, emoji, sortOrder: i } });
  }
  console.log(`✓ ${CATEGORIES.length} food categories`);

  const adminPhone = process.env.ADMIN_PHONE ? normalize(process.env.ADMIN_PHONE) : null;
  if (adminPhone) {
    await db.user.upsert({ where: { phone: adminPhone }, create: { phone: adminPhone, name: "Super Admin", role: "ADMIN", adminRole: "SUPER_ADMIN" }, update: { role: "ADMIN", adminRole: "SUPER_ADMIN" } });
    console.log(`✓ ${adminPhone} is SUPER_ADMIN`);
  }

  const seedDemo = process.env.SEED_DEMO ? process.env.SEED_DEMO === "true" : process.env.NODE_ENV !== "production";
  if (!seedDemo) return;

  if (!adminPhone) {
    await db.user.upsert({ where: { phone: "+8801300000099" }, create: { phone: "+8801300000099", name: "Demo Admin", role: "ADMIN", adminRole: "SUPER_ADMIN" }, update: {} });
    console.log("✓ demo admin: log in with 01300000099 (OTP dev mode)");
  }

  const zone =
    (await db.deliveryZone.findFirst({ where: { name: { startsWith: "Sylhet City (DEMO" } } })) ??
    (await db.deliveryZone.create({
      data: { name: "Sylhet City (DEMO fees — set real values before launch)", centerLat: 24.8949, centerLng: 91.8687, radiusKm: 8, baseFee: 30, baseKm: 2, perKmFee: 10, minFee: 30, maxKm: 10 },
    }));

  for (const [i, d] of DEMOS.entries()) {
    if (await db.restaurant.findUnique({ where: { slug: d.slug } })) continue;
    const owner = await db.user.upsert({
      where: { phone: `+88013000000${String(i + 1).padStart(2, "0")}` },
      create: { phone: `+88013000000${String(i + 1).padStart(2, "0")}`, name: `Demo Owner ${i + 1}`, role: "RESTAURANT_OWNER" },
      update: {},
    });
    const r = await db.restaurant.create({
      data: {
        slug: d.slug, ownerId: owner.id, name: d.name, description: d.desc, address: `${d.area}, Sylhet (sample address)`, area: d.area,
        lat: d.lat, lng: d.lng, phone: owner.phone, cuisines: d.cuisines, coverUrl: d.cover, logoUrl: d.cover, status: "APPROVED", isDemo: true,
        isFeatured: i < 2, minOrder: d.min, prepTimeMins: d.prep, zoneId: zone.id, commissionRate: 15,
        // Demo restaurants are open 24h so the full flow can be tested at any time.
        openingHours: { create: [0, 1, 2, 3, 4, 5, 6].map((day) => ({ dayOfWeek: day, opens: "00:00", closes: "00:00" })) },
      },
    });
    let s = 0;
    for (const [sectionName, items] of Object.entries(d.sections)) {
      const section = await db.menuSection.create({ data: { restaurantId: r.id, name: sectionName, sortOrder: s++ } });
      for (const it of items) {
        const cat = await db.foodCategory.findUnique({ where: { slug: it.cat } });
        await db.foodItem.create({
          data: {
            restaurantId: r.id, sectionId: section.id, categoryId: cat?.id, name: it.name, nameBn: it.nameBn, description: it.desc, imageUrl: it.img,
            price: it.price, discountPrice: it.discount ?? null, prepTimeMins: d.prep,
            variants: { create: (it.variants ?? []).map(([name, delta], k) => ({ name, priceDelta: delta, isDefault: k === 0 })) },
            addons: { create: (it.addons ?? []).map(([name, price]) => ({ name, price })) },
          },
        });
      }
    }
    console.log(`✓ demo restaurant ${d.name} (owner login 0${owner.phone.slice(4)})`);
  }

  await db.coupon.upsert({
    where: { code: "DEMOWELCOME" },
    create: { code: "DEMOWELCOME", description: "DEMO: 20% off your first order (max ৳100)", type: "PERCENT", value: 20, maxDiscount: 100, minOrder: 200, firstOrderOnly: true, perUserLimit: 1, fundedBy: "PLATFORM" },
    update: {},
  });

  const riderUser = await db.user.upsert({ where: { phone: "+8801300000050" }, create: { phone: "+8801300000050", name: "Demo Rider", role: "RIDER" }, update: {} });
  await db.rider.upsert({
    where: { userId: riderUser.id },
    create: { userId: riderUser.id, status: "APPROVED", address: "Sylhet (demo)", nidLast4: "0000", vehicleType: "MOTORBIKE", capacity: 2, consentAt: new Date() },
    update: {},
  });
  console.log("✓ demo rider: log in with 01300000050");
  console.log("✓ demo coupon DEMOWELCOME");
}

function normalize(p: string) {
  const d = p.replace(/\D/g, "");
  const local = d.startsWith("880") ? d.slice(2) : d;
  if (!/^01[3-9]\d{8}$/.test(local)) throw new Error(`Invalid ADMIN_PHONE ${p}`);
  return `+88${local}`;
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
