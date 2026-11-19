/**
 * Development seed: business settings, an owner account, demo menu, tables and expense categories.
 *
 * - Safe to re-run: existing records are matched by name and left alone.
 * - In production the owner credentials MUST come from SEED_OWNER_EMAIL / SEED_OWNER_PASSWORD,
 *   and demo menu data is skipped unless SEED_DEMO_DATA=true.
 */
import "dotenv/config";
import { fileURLToPath } from "node:url";
import { config } from "dotenv";
import bcrypt from "bcryptjs";
import { PrismaClient, type OrderType } from "@prisma/client";

// Share only owner credentials with Compose; keep backend/.env settings local.
// In Docker the root file is absent, so Compose supplies these variables instead.
const sharedOwnerEnvironment = config({
  path: fileURLToPath(new URL("../../.env", import.meta.url)),
  processEnv: {},
  quiet: true,
}).parsed;
for (const key of ["SEED_OWNER_EMAIL", "SEED_OWNER_PASSWORD"]) {
  if (sharedOwnerEnvironment?.[key] !== undefined) process.env[key] = sharedOwnerEnvironment[key];
}

const prisma = new PrismaClient();
const isProduction = process.env.NODE_ENV === "production";

const DEV_OWNER_PASSWORD = "ChangeMe123!";

async function seedOwner() {
  const ownerEmail = (process.env.SEED_OWNER_EMAIL ?? "").trim().toLowerCase();
  const ownerPassword = process.env.SEED_OWNER_PASSWORD ?? "";

  if (!ownerEmail || !ownerPassword) {
    throw new Error(
      "Set SEED_OWNER_EMAIL and SEED_OWNER_PASSWORD in the root .env before seeding.",
    );
  }
  if (
    isProduction &&
    (ownerPassword === DEV_OWNER_PASSWORD || ownerPassword.length < 12 || ownerPassword.includes("CHANGE_ME"))
  ) {
    throw new Error(
      "Refusing to seed production with a weak or default owner password (min 12 chars).",
    );
  }

  const existingOwner = await prisma.user.findUnique({ where: { email: ownerEmail } });
  if (existingOwner) {
    console.log(`• Owner ${ownerEmail} already exists — skipped`);
    return existingOwner;
  }
  const owner = await prisma.user.create({
    data: {
      name: "Café Owner",
      email: ownerEmail,
      role: "OWNER",
      passwordHash: await bcrypt.hash(ownerPassword, 12),
    },
  });
  console.log(`• Created owner ${ownerEmail}`);
  return owner;
}

async function seedSettings() {
  await prisma.businessSetting.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      businessName: "Chaubato Cafe",
      address: "Tintoliya, Biratnagar",
      phone: "+977-1-4000000",
      currency: "NPR",
      currencySymbol: "Rs.",
      timezone: "Asia/Kathmandu",
      // Off by default; the rates are demo values ready for when they're switched on in Settings.
      // Verify local tax law before production use.
      taxEnabled: false,
      taxName: "VAT",
      taxRate: "13.00",
      taxOnServiceCharge: true,
      serviceChargeEnabled: false,
      serviceChargeRate: "10.00",
      serviceChargeOrderTypes: ["DINE_IN"],
      defaultDeliveryFee: "100.00",
      cashierMaxDiscountPercent: "5.00",
      receiptHeader: "Thank you for visiting!",
      receiptFooter: "Thank you! Please come again.",
      orderNumberPrefix: "ORD",
    },
  });
  console.log("• Business settings ready");
}

async function upsertCategory(name: string, displayOrder: number, description?: string) {
  const nameKey = name.toLowerCase();
  const existingCategory = await prisma.category.findFirst({ where: { nameKey, archivedAt: null } });
  return existingCategory ?? prisma.category.create({ data: { name, nameKey, displayOrder, description } });
}

async function upsertAddon(name: string, price: string) {
  const existingAddon = await prisma.addon.findFirst({ where: { name, archivedAt: null } });
  return existingAddon ?? prisma.addon.create({ data: { name, price } });
}

async function upsertAddonGroup(
  name: string,
  rules: {
    selectionType: "SINGLE" | "MULTIPLE";
    isRequired: boolean;
    minSelections: number;
    maxSelections: number | null;
  },
  items: { addonId: string; isDefault?: boolean }[],
) {
  const existingAddonGroup = await prisma.addonGroup.findFirst({ where: { name, archivedAt: null } });
  if (existingAddonGroup) return existingAddonGroup;
  return prisma.addonGroup.create({
    data: {
      name,
      ...rules,
      items: {
        create: items.map((addonGroupItem, displayOrder) => ({
          addonId: addonGroupItem.addonId,
          isDefault: addonGroupItem.isDefault ?? false,
          displayOrder,
        })),
      },
    },
  });
}

interface DemoProduct {
  name: string;
  description: string;
  basePrice: string;
  variants?: { name: string; price: string; isDefault?: boolean }[];
  groups?: string[];
  isTaxable?: boolean;
  orderTypes?: OrderType[];
}

async function seedMenu() {
  const coffee = await upsertCategory("Coffee", 1, "Espresso-based drinks");
  const tea = await upsertCategory("Tea", 2, "Hot and iced teas");
  const bakery = await upsertCategory("Bakery", 3, "Fresh-baked every morning");
  const meals = await upsertCategory("Meals", 4, "Breakfast and light meals");
  const drinks = await upsertCategory("Cold Drinks", 5, "Juices, sodas and water");

  const shot = await upsertAddon("Extra espresso shot", "60.00");
  const oat = await upsertAddon("Oat milk", "80.00");
  const almond = await upsertAddon("Almond milk", "90.00");
  const soy = await upsertAddon("Soy milk", "60.00");
  const vanilla = await upsertAddon("Vanilla syrup", "50.00");
  const caramel = await upsertAddon("Caramel syrup", "50.00");
  const hazelnut = await upsertAddon("Hazelnut syrup", "50.00");
  const cheese = await upsertAddon("Extra cheese", "70.00");
  const egg = await upsertAddon("Fried egg", "60.00");
  const avocado = await upsertAddon("Avocado", "120.00");
  const regularMilk = await upsertAddon("Regular milk", "0.00");

  const groups = {
    milk: await upsertAddonGroup(
      "Milk choice",
      { selectionType: "SINGLE", isRequired: true, minSelections: 1, maxSelections: 1 },
      [
        { addonId: regularMilk.id, isDefault: true },
        { addonId: oat.id },
        { addonId: almond.id },
        { addonId: soy.id },
      ],
    ),
    extras: await upsertAddonGroup(
      "Coffee extras",
      { selectionType: "MULTIPLE", isRequired: false, minSelections: 0, maxSelections: 3 },
      [
        { addonId: shot.id },
        { addonId: vanilla.id },
        { addonId: caramel.id },
        { addonId: hazelnut.id },
      ],
    ),
    toppings: await upsertAddonGroup(
      "Meal add-ons",
      { selectionType: "MULTIPLE", isRequired: false, minSelections: 0, maxSelections: null },
      [{ addonId: cheese.id }, { addonId: egg.id }, { addonId: avocado.id }],
    ),
  };

  const createSizeVariants = (smallPrice: string, mediumPrice: string, largePrice: string) => [
    { name: "Small", price: smallPrice },
    { name: "Medium", price: mediumPrice, isDefault: true },
    { name: "Large", price: largePrice },
  ];

  const menu: [string, DemoProduct[]][] = [
    [
      coffee.id,
      [
        { name: "Espresso", description: "Double shot", basePrice: "150.00", groups: ["extras"] },
        {
          name: "Americano",
          description: "Espresso with hot water",
          basePrice: "0",
          variants: createSizeVariants("180.00", "220.00", "260.00"),
          groups: ["extras"],
        },
        {
          name: "Cappuccino",
          description: "Espresso, steamed milk, foam",
          basePrice: "0",
          variants: createSizeVariants("220.00", "260.00", "300.00"),
          groups: ["milk", "extras"],
        },
        {
          name: "Café Latte",
          description: "Espresso with lots of steamed milk",
          basePrice: "0",
          variants: createSizeVariants("230.00", "270.00", "310.00"),
          groups: ["milk", "extras"],
        },
        {
          name: "Iced Mocha",
          description: "Chocolate, espresso, milk over ice",
          basePrice: "0",
          variants: [
            { name: "Regular", price: "320.00", isDefault: true },
            { name: "Large", price: "380.00" },
          ],
          groups: ["milk", "extras"],
        },
      ],
    ],
    [
      tea.id,
      [
        { name: "Masala Chiya", description: "Spiced milk tea", basePrice: "80.00" },
        { name: "Green Tea", description: "Ilam green tea", basePrice: "120.00" },
        {
          name: "Lemon Ginger Honey",
          description: "Hot lemon, ginger and honey",
          basePrice: "150.00",
        },
      ],
    ],
    [
      bakery.id,
      [
        {
          name: "Butter Croissant",
          description: "Flaky and buttery",
          basePrice: "180.00",
          orderTypes: ["DINE_IN", "TAKEAWAY", "DELIVERY"],
        },
        { name: "Chocolate Muffin", description: "Double chocolate", basePrice: "160.00" },
        { name: "Banana Bread", description: "Slice, served warm", basePrice: "170.00" },
      ],
    ],
    [
      meals.id,
      [
        {
          name: "Avocado Toast",
          description: "Sourdough, smashed avocado, chili flakes",
          basePrice: "450.00",
          groups: ["toppings"],
        },
        {
          name: "Chicken Club Sandwich",
          description: "Grilled chicken, bacon, lettuce, tomato",
          basePrice: "520.00",
          groups: ["toppings"],
        },
        {
          name: "Veg Momo",
          description: "10 pcs steamed dumplings",
          basePrice: "280.00",
          orderTypes: ["DINE_IN", "TAKEAWAY"],
        },
      ],
    ],
    [
      drinks.id,
      [
        { name: "Fresh Orange Juice", description: "Freshly squeezed", basePrice: "250.00" },
        { name: "Mineral Water", description: "500 ml", basePrice: "40.00", isTaxable: false },
      ],
    ],
  ];

  let createdProductCount = 0;
  for (const [categoryId, products] of menu) {
    for (const [index, demoProduct] of products.entries()) {
      const existingProduct = await prisma.product.findFirst({ where: { name: demoProduct.name, archivedAt: null } });
      if (existingProduct) continue;
      await prisma.product.create({
        data: {
          name: demoProduct.name,
          description: demoProduct.description,
          categoryId,
          basePrice: demoProduct.basePrice,
          pricingMode: demoProduct.variants ? "VARIANT_REQUIRED" : "BASE_PRICE",
          isTaxable: demoProduct.isTaxable ?? true,
          availableOrderTypes: demoProduct.orderTypes ?? ["DINE_IN", "TAKEAWAY", "DELIVERY"],
          displayOrder: index,
          variants: demoProduct.variants
            ? {
                create: demoProduct.variants.map((variant, variantIndex) => ({
                  name: variant.name,
                  price: variant.price,
                  isDefault: variant.isDefault ?? false,
                  displayOrder: variantIndex,
                })),
              }
            : undefined,
          addonGroups: demoProduct.groups
            ? {
                create: demoProduct.groups.map((addonGroupKey, groupIndex) => ({
                  addonGroupId: groups[addonGroupKey as keyof typeof groups].id,
                  displayOrder: groupIndex,
                })),
              }
            : undefined,
        },
      });
      createdProductCount++;
    }
  }
  console.log(`• Menu ready (${createdProductCount} new products)`);
}

async function seedTables() {
  const tables = [
    ...Array.from({ length: 6 }, (_, tableIndex) => ({
      name: `T${tableIndex + 1}`,
      section: "Indoor",
      capacity: tableIndex < 4 ? 2 : 4,
      sortOrder: tableIndex,
    })),
    ...Array.from({ length: 4 }, (_, tableIndex) => ({
      name: `C${tableIndex + 1}`,
      section: "Cabin",
      capacity: 4,
      sortOrder: tableIndex,
    })),
    ...Array.from({ length: 4 }, (_, tableIndex) => ({
      name: `O${tableIndex + 1}`,
      section: "Outside",
      capacity: 4,
      sortOrder: tableIndex,
    })),
  ];
  for (const table of tables) {
    const floor = await prisma.floor.upsert({
      where: { nameKey: table.section.toLowerCase() },
      update: {},
      create: { name: table.section, nameKey: table.section.toLowerCase() },
    });
    await prisma.restaurantTable.upsert({
      where: { name: table.name }, update: {}, create: { ...table, section: floor.name },
    });
  }
  console.log(`• ${tables.length} tables ready`);
}

async function seedExpenseCategories() {
  for (const name of [
    "Rent",
    "Utilities",
    "Salaries",
    "Supplies",
    "Maintenance",
    "Marketing",
    "Miscellaneous",
  ]) {
    await prisma.expenseCategory.upsert({ where: { name }, update: {}, create: { name } });
  }
  console.log("• Expense categories ready");
}

async function seedDatabase() {
  console.log(`Seeding (${isProduction ? "production" : "development"})…`);
  await seedSettings();
  await seedOwner();
  await seedExpenseCategories();
  if (!isProduction || process.env.SEED_DEMO_DATA === "true") {
    await seedMenu();
    await seedTables();
  } else {
    console.log("• Demo menu and tables skipped (set SEED_DEMO_DATA=true to include)");
  }
  console.log("\nSign in with the owner credentials configured in the root .env.");
}

seedDatabase()
  .catch((seedError) => {
    console.error("Seed failed:", seedError instanceof Error ? seedError.message : seedError);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
