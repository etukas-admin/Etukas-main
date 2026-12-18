import { PrismaClient } from "@prisma/client";
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PLUMBING_MASTER_SEED_CATALOG } from "@etukas/shared";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../.env") });

export async function seedPlumbingMasterCatalog(prisma: PrismaClient) {
  await prisma.category.upsert({
    where: { slug: "plumbing" },
    update: { name: "Plumbing", icon: "Pipes" },
    create: { name: "Plumbing", slug: "plumbing", icon: "Pipes" }
  });

  // Ensure single shared anchor product for OrderItem FK (no per-SKU StoreProduct bloat)
  const plumbingCategory = await prisma.category.findUnique({ where: { slug: "plumbing" } });
  if (plumbingCategory) {
    await prisma.product.upsert({
      where: { slug: "plumbing-catalog-fulfillment" },
      update: { categoryId: plumbingCategory.id, name: "Plumbing & Bathware Catalog Order" },
      create: {
        categoryId: plumbingCategory.id,
        name: "Plumbing & Bathware Catalog Order",
        slug: "plumbing-catalog-fulfillment",
        description: "Anchor fulfillment product for master-catalog Plumbing & Bathware SKU orders.",
        unit: "unit",
        brand: "Etukas Plumbing"
      }
    });
  }

  let familyCount = 0;
  let skuCount = 0;

  for (const fam of PLUMBING_MASTER_SEED_CATALOG) {
    const savedFamily = await prisma.plumbingMasterFamily.upsert({
      where: { slug: fam.slug },
      update: {
        mode: fam.mode,
        subCategory: fam.subCategory,
        brandName: fam.brandName,
        systemType: fam.systemType,
        name: fam.name,
        collectionSeries: fam.collectionSeries ?? null,
        standardCode: fam.standardCode ?? null,
        imageUrl: fam.imageUrl ?? null,
        specsJson: fam.specsJson as any,
        isActive: true
      },
      create: {
        slug: fam.slug,
        mode: fam.mode,
        subCategory: fam.subCategory,
        brandName: fam.brandName,
        systemType: fam.systemType,
        name: fam.name,
        collectionSeries: fam.collectionSeries ?? null,
        standardCode: fam.standardCode ?? null,
        imageUrl: fam.imageUrl ?? null,
        specsJson: fam.specsJson as any,
        partnerId: null,
        isActive: true
      }
    });
    familyCount += 1;

    for (let idx = 0; idx < fam.skus.length; idx++) {
      const sku = fam.skus[idx];
      await prisma.plumbingMasterSku.upsert({
        where: { skuCode: sku.skuCode },
        update: {
          familyId: savedFamily.id,
          variantLabel: sku.variantLabel,
          sizeInch: sku.sizeInch ?? null,
          sizeMm: sku.sizeMm ?? null,
          pressureClass: sku.pressureClass ?? "NA",
          lengthM: sku.lengthM ?? null,
          capacityLiters: sku.capacityLiters ?? null,
          layersCount: sku.layersCount ?? null,
          unitLabel: sku.unitLabel,
          mrp: sku.mrp,
          weightKg: sku.weightKg ?? null,
          isResidentialStandard: sku.isResidentialStandard,
          sortOrder: idx
        },
        create: {
          familyId: savedFamily.id,
          skuCode: sku.skuCode,
          variantLabel: sku.variantLabel,
          sizeInch: sku.sizeInch ?? null,
          sizeMm: sku.sizeMm ?? null,
          pressureClass: sku.pressureClass ?? "NA",
          lengthM: sku.lengthM ?? null,
          capacityLiters: sku.capacityLiters ?? null,
          layersCount: sku.layersCount ?? null,
          unitLabel: sku.unitLabel,
          mrp: sku.mrp,
          weightKg: sku.weightKg ?? null,
          isResidentialStandard: sku.isResidentialStandard,
          sortOrder: idx
        }
      });
      skuCount += 1;
    }
  }

  console.log(`[seed-plumbing] Seeded ${familyCount} master families and ${skuCount} child SKUs.`);
  return { familyCount, skuCount };
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  const prisma = new PrismaClient();
  seedPlumbingMasterCatalog(prisma)
    .then(async () => {
      await prisma.$disconnect();
    })
    .catch(async (err) => {
      console.error("[seed-plumbing] Failed:", err);
      await prisma.$disconnect();
      process.exit(1);
    });
}
