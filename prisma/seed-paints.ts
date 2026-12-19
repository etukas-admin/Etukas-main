import { PrismaClient } from "@prisma/client";
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PAINTS_MASTER_SEED_CATALOG } from "@etukas/shared";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../.env") });

export async function seedPaintsMasterCatalog(prisma: PrismaClient) {
  const category = await prisma.category.upsert({
    where: { slug: "paints" },
    update: { name: "Paints", icon: "Paintbrush" },
    create: { name: "Paints", slug: "paints", icon: "Paintbrush" }
  });

  // Shared anchor product for OrderItem FK (no per-SKU StoreProduct bloat)
  await prisma.product.upsert({
    where: { slug: "paint-catalog-fulfillment" },
    update: { categoryId: category.id, name: "Paints, Putty & Waterproofing Catalog Order" },
    create: {
      categoryId: category.id,
      name: "Paints, Putty & Waterproofing Catalog Order",
      slug: "paint-catalog-fulfillment",
      description: "Anchor fulfillment product for trade master-catalog Paints SKU orders.",
      unit: "unit",
      brand: "Etukas Paints"
    }
  });

  let familyCount = 0;
  let skuCount = 0;

  for (const fam of PAINTS_MASTER_SEED_CATALOG) {
    const savedFamily = await prisma.tradeMasterFamily.upsert({
      where: { slug: fam.slug },
      update: {
        domain: "paints",
        mode: fam.mode,
        subCategory: fam.subCategory,
        brandName: fam.brandName,
        seriesName: fam.seriesName ?? null,
        tier: fam.tier,
        finishType: fam.finishType,
        baseType: fam.baseType,
        coverageSqftPerUnit: fam.coverageSqftPerUnit ?? null,
        recommendedCoats: fam.recommendedCoats ?? 2,
        warrantyYears: fam.warrantyYears ?? null,
        shadePricingMode: fam.shadePricingMode,
        isSealedFactoryPack: fam.isSealedFactoryPack ?? true,
        name: fam.name,
        specsJson: fam.specsJson as any,
        isActive: true
      },
      create: {
        domain: "paints",
        slug: fam.slug,
        mode: fam.mode,
        subCategory: fam.subCategory,
        brandName: fam.brandName,
        seriesName: fam.seriesName ?? null,
        tier: fam.tier,
        finishType: fam.finishType,
        baseType: fam.baseType,
        coverageSqftPerUnit: fam.coverageSqftPerUnit ?? null,
        recommendedCoats: fam.recommendedCoats ?? 2,
        warrantyYears: fam.warrantyYears ?? null,
        shadePricingMode: fam.shadePricingMode,
        isSealedFactoryPack: fam.isSealedFactoryPack ?? true,
        name: fam.name,
        specsJson: fam.specsJson as any,
        partnerId: null,
        isActive: true
      }
    });
    familyCount += 1;

    for (let idx = 0; idx < fam.skus.length; idx++) {
      const sku = fam.skus[idx];
      await prisma.tradeMasterSku.upsert({
        where: { skuCode: sku.skuCode },
        update: {
          familyId: savedFamily.id,
          variantLabel: sku.variantLabel,
          packSizeValue: sku.packSizeValue,
          packUnit: sku.packUnit,
          mrp: sku.mrp,
          weightKg: sku.weightKg ?? null,
          sortOrder: idx
        },
        create: {
          familyId: savedFamily.id,
          skuCode: sku.skuCode,
          variantLabel: sku.variantLabel,
          packSizeValue: sku.packSizeValue,
          packUnit: sku.packUnit,
          mrp: sku.mrp,
          weightKg: sku.weightKg ?? null,
          sortOrder: idx
        }
      });
      skuCount += 1;
    }
  }

  console.log(`[seed-paints] Seeded ${familyCount} master families and ${skuCount} pack SKUs.`);
  return { familyCount, skuCount };
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  const prisma = new PrismaClient();
  seedPaintsMasterCatalog(prisma)
    .then(async () => {
      await prisma.$disconnect();
    })
    .catch(async (err) => {
      console.error("[seed-paints] Failed:", err);
      await prisma.$disconnect();
      process.exit(1);
    });
}
