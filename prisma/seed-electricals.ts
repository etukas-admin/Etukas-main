import { PrismaClient } from "@prisma/client";
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ELECTRICAL_MASTER_SEED_CATALOG } from "@etukas/shared";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../.env") });

export async function seedElectricalMasterCatalog(prisma: PrismaClient) {
  const category = await prisma.category.upsert({
    where: { slug: "electrical-materials" },
    update: { name: "Electrical materials", icon: "Cable" },
    create: { name: "Electrical materials", slug: "electrical-materials", icon: "Cable" }
  });

  // Shared anchor product for OrderItem FK (no per-SKU StoreProduct bloat)
  await prisma.product.upsert({
    where: { slug: "electrical-catalog-fulfillment" },
    update: { categoryId: category.id, name: "Electricals & Lighting Catalog Order" },
    create: {
      categoryId: category.id,
      name: "Electricals & Lighting Catalog Order",
      slug: "electrical-catalog-fulfillment",
      description: "Anchor fulfillment product for master-catalog Electricals SKU orders.",
      unit: "unit",
      brand: "Etukas Electricals"
    }
  });

  let familyCount = 0;
  let skuCount = 0;

  for (const fam of ELECTRICAL_MASTER_SEED_CATALOG) {
    const savedFamily = await prisma.electricalMasterFamily.upsert({
      where: { slug: fam.slug },
      update: {
        domain: "electricals",
        mode: fam.mode,
        subCategory: fam.subCategory,
        brandName: fam.brandName,
        seriesName: fam.seriesName ?? null,
        insulationOrGrade: fam.insulationOrGrade,
        standardCode: fam.standardCode ?? null,
        name: fam.name,
        imageUrl: fam.imageUrl ?? null,
        specsJson: fam.specsJson as any,
        isActive: true
      },
      create: {
        domain: "electricals",
        slug: fam.slug,
        mode: fam.mode,
        subCategory: fam.subCategory,
        brandName: fam.brandName,
        seriesName: fam.seriesName ?? null,
        insulationOrGrade: fam.insulationOrGrade,
        standardCode: fam.standardCode ?? null,
        name: fam.name,
        imageUrl: fam.imageUrl ?? null,
        specsJson: fam.specsJson as any,
        partnerId: null,
        isActive: true
      }
    });
    familyCount += 1;

    for (let idx = 0; idx < fam.skus.length; idx++) {
      const sku = fam.skus[idx];
      await prisma.electricalMasterSku.upsert({
        where: { skuCode: sku.skuCode },
        update: {
          familyId: savedFamily.id,
          variantLabel: sku.variantLabel,
          sizeSqmm: sku.sizeSqmm ?? null,
          conduitSizeMm: sku.conduitSizeMm ?? null,
          ampRating: sku.ampRating ?? null,
          poles: sku.poles ?? null,
          moduleCount: sku.moduleCount ?? null,
          wattage: sku.wattage ?? null,
          sweepMm: sku.sweepMm ?? null,
          coilLengthM: sku.coilLengthM ?? null,
          unitLabel: sku.unitLabel,
          usageHint: sku.usageHint ?? null,
          mrp: sku.mrp,
          isResidentialStandard: sku.isResidentialStandard,
          sortOrder: idx
        },
        create: {
          familyId: savedFamily.id,
          skuCode: sku.skuCode,
          variantLabel: sku.variantLabel,
          sizeSqmm: sku.sizeSqmm ?? null,
          conduitSizeMm: sku.conduitSizeMm ?? null,
          ampRating: sku.ampRating ?? null,
          poles: sku.poles ?? null,
          moduleCount: sku.moduleCount ?? null,
          wattage: sku.wattage ?? null,
          sweepMm: sku.sweepMm ?? null,
          coilLengthM: sku.coilLengthM ?? null,
          unitLabel: sku.unitLabel,
          usageHint: sku.usageHint ?? null,
          mrp: sku.mrp,
          isResidentialStandard: sku.isResidentialStandard,
          sortOrder: idx
        }
      });
      skuCount += 1;
    }
  }

  console.log(`[seed-electricals] Seeded ${familyCount} master families and ${skuCount} child SKUs.`);
  return { familyCount, skuCount };
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  const prisma = new PrismaClient();
  seedElectricalMasterCatalog(prisma)
    .then(async () => {
      await prisma.$disconnect();
    })
    .catch(async (err) => {
      console.error("[seed-electricals] Failed:", err);
      await prisma.$disconnect();
      process.exit(1);
    });
}
