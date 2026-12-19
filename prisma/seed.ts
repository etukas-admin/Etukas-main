import { PrismaClient, Role, BusinessType, VerificationStatus } from "@prisma/client";
import bcrypt from "bcryptjs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import {
  buildTmtVariantsForBrand,
  calcTilePricePerBox,
  STANDARD_TMT_LENGTH_METERS,
  type TileMarbleMetadata,
  type TmtBrandTier,
  type TmtGrade
} from "@etukas/shared";
import { seedPlumbingMasterCatalog } from "./seed-plumbing.js";
import { seedElectricalMasterCatalog } from "./seed-electricals.js";
import { seedPaintsMasterCatalog } from "./seed-paints.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../.env") });

const prisma = new PrismaClient();

const categories = [
  ["Cement", "cement", "Package"],
  ["Bricks and blocks", "bricks-blocks", "BrickWall"],
  ["Sand and aggregates", "sand-aggregates", "Mountain"],
  ["Steel and iron bars", "steel-iron-bars", "Grip"],
  ["Tiles and flooring", "tiles-flooring", "Layers"],
  ["Paints", "paints", "Paintbrush"],
  ["Plumbing", "plumbing", "Pipes"],
  ["Electrical materials", "electrical-materials", "Cable"],
  ["Cement poles", "cement-poles", "UtilityPole"],
  ["Construction machinery", "construction-machinery", "Truck"]
] as const;

async function main() {
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_DEV_SEED_ACCOUNTS !== "true") {
    throw new Error("Refusing to seed demo accounts in production.");
  }

  const passwordHash = await bcrypt.hash("Etukas@123", 12);

  const customer = await prisma.user.upsert({
    where: { email: "customer.demo@etukas.local" },
    update: {},
    create: {
      name: "Demo Customer",
      email: "customer.demo@etukas.local",
      mobile: "9000000001",
      passwordHash,
      roles: [Role.CUSTOMER],
      customerProfile: { create: {} },
      addresses: {
        create: {
          label: "Home",
          contactName: "Demo Customer",
          mobile: "9000000001",
          line1: "Madhapur main road",
          city: "Hyderabad",
          state: "Telangana",
          postalCode: "500081",
          latitude: "17.4483",
          longitude: "78.3915",
          isDefault: true
        }
      }
    }
  });

  const seller = await prisma.user.upsert({
    where: { email: "seller.demo@etukas.local" },
    update: {},
    create: {
      name: "Sai Traders Owner",
      email: "seller.demo@etukas.local",
      mobile: "9000000002",
      passwordHash,
      roles: [Role.SELLER],
      sellerProfile: {
        create: {
          contactPerson: "Sai Kumar",
          businessName: "Sri Sai Traders",
          businessType: BusinessType.RETAILER,
          gstin: "36ABCDE1234F1Z5",
          verificationStatus: VerificationStatus.APPROVED
        }
      }
    },
    include: { sellerProfile: true }
  });

  await prisma.user.upsert({
    where: { email: "admin.demo@etukas.local" },
    update: {},
    create: {
      name: "Development Admin",
      email: "admin.demo@etukas.local",
      mobile: "9000000003",
      passwordHash,
      roles: [Role.ADMIN]
    }
  });

  for (const [name, slug, icon] of categories) {
    await prisma.category.upsert({
      where: { slug },
      update: { name, icon },
      create: { name, slug, icon }
    });
  }

  if (!seller.sellerProfile) throw new Error("Seller profile was not created");

  const store = await prisma.store.upsert({
    where: { slug: "sri-sai-traders-hyderabad" },
    update: {},
    create: {
      sellerProfileId: seller.sellerProfile.id,
      name: "Sri Sai Traders",
      slug: "sri-sai-traders-hyderabad",
      phone: "9000000002",
      addressLine1: "Kukatpally building material market",
      city: "Hyderabad",
      state: "Telangana",
      postalCode: "500072",
      latitude: "17.4849",
      longitude: "78.4138",
      serviceRadiusKm: 30
    }
  });

  const store2 = await prisma.store.upsert({
    where: { slug: "balaji-steel-and-cement-madhapur" },
    update: {},
    create: {
      sellerProfileId: seller.sellerProfile.id,
      name: "Balaji Steel & Cement Hub",
      slug: "balaji-steel-and-cement-madhapur",
      phone: "9000000004",
      addressLine1: "Near Hitec City Metro, Madhapur",
      city: "Hyderabad",
      state: "Telangana",
      postalCode: "500081",
      latitude: "17.4485",
      longitude: "78.3908",
      serviceRadiusKm: 25
    }
  });

  const store3 = await prisma.store.upsert({
    where: { slug: "deccan-ceramics-sanitary-gachibowli" },
    update: {},
    create: {
      sellerProfileId: seller.sellerProfile.id,
      name: "Deccan Ceramics & Sanitary",
      slug: "deccan-ceramics-sanitary-gachibowli",
      phone: "9000000005",
      addressLine1: "Financial District Road, Gachibowli",
      city: "Hyderabad",
      state: "Telangana",
      postalCode: "500032",
      latitude: "17.4401",
      longitude: "78.3489",
      serviceRadiusKm: 25
    }
  });

  const cement = await prisma.category.findUniqueOrThrow({ where: { slug: "cement" } });
  const bricks = await prisma.category.findUniqueOrThrow({ where: { slug: "bricks-blocks" } });
  const steel = await prisma.category.findUniqueOrThrow({ where: { slug: "steel-iron-bars" } });
  const sand = await prisma.category.findUniqueOrThrow({ where: { slug: "sand-aggregates" } });
  const tiles = await prisma.category.findUniqueOrThrow({ where: { slug: "tiles-flooring" } });
  const paints = await prisma.category.findUniqueOrThrow({ where: { slug: "paints" } });
  const plumbing = await prisma.category.findUniqueOrThrow({ where: { slug: "plumbing" } });
  const electrical = await prisma.category.findUniqueOrThrow({ where: { slug: "electrical-materials" } });

  const products = [
    // 1. Fast-Moving & Flash Deals (Cement Bags, Steel TMT Bars, Bricks, Sand)
    {
      storeId: store.id,
      categoryId: cement.id,
      name: "UltraTech Super Cement 50kg",
      slug: "ultratech-super-cement-50kg",
      unit: "bag",
      price: 38500, // ₹385
      discount: 5500, // MRP ₹440 (13% off)
      stock: 240,
      deliveryEta: "2-3 hrs",
      sku: "UTC-SUP-50KG",
      imageUrl: "https://images.unsplash.com/photo-1589939705384-5185137a7f0f?auto=format&fit=crop&w=700&q=80"
    },
    {
      storeId: store2.id,
      categoryId: cement.id,
      name: "Ramco Super Grade PPC Cement 50kg",
      slug: "ramco-super-grade-ppc-50kg",
      unit: "bag",
      price: 36500, // ₹365
      discount: 4500, // MRP ₹410 (11% off)
      stock: 180,
      deliveryEta: "2 hrs",
      sku: "RMC-PPC-50KG",
      imageUrl: "https://d91ztqmtx7u1k.cloudfront.net/ClientContent/Images/ExtraLarge/ramco-super-grade-ppc-fly-ash-cement20240102112321.png"
    },
    {
      storeId: store2.id,
      categoryId: steel.id,
      name: "Tata Tiscon 550D TMT Steel 12mm",
      slug: "tata-tiscon-550d-tmt-12mm",
      unit: "ton",
      price: 5450000, // ₹54,500
      discount: 650000, // MRP ₹61,000 (11% off)
      stock: 45,
      deliveryEta: "Same day",
      sku: "TATA-TMT-12MM",
      imageUrl: "https://images.unsplash.com/photo-1504917599217-d4dc5ebe6122?auto=format&fit=crop&w=700&q=80"
    },
    {
      storeId: store.id,
      categoryId: steel.id,
      name: "JSW Neosteel Fe 550D TMT Bars 10mm",
      slug: "jsw-neosteel-fe550d-10mm",
      unit: "ton",
      price: 5380000, // ₹53,800
      discount: 580000, // MRP ₹59,600 (10% off)
      stock: 60,
      deliveryEta: "Same day",
      sku: "JSW-TMT-10MM",
      imageUrl: "https://images.unsplash.com/photo-1535813547-99c456a41d4a?auto=format&fit=crop&w=700&q=80"
    },
    {
      storeId: store.id,
      categoryId: bricks.id,
      name: "First-Class Red Clay Wire-Cut Bricks",
      slug: "first-class-red-clay-bricks",
      unit: "piece",
      price: 850, // ₹8.50
      discount: 150, // MRP ₹10.00 (15% off)
      stock: 8000,
      deliveryEta: "3-4 hrs",
      sku: "RCB-PREM-01",
      imageUrl: "https://images.unsplash.com/photo-1584463623578-3015579a6136?auto=format&fit=crop&w=700&q=80"
    },
    {
      storeId: store2.id,
      categoryId: bricks.id,
      name: "Aerocon AAC High-Strength Thermal Blocks",
      slug: "aerocon-aac-thermal-blocks",
      unit: "block",
      price: 6500, // ₹65.00
      discount: 1200, // MRP ₹77.00 (16% off)
      stock: 1200,
      deliveryEta: "4 hrs",
      sku: "AAC-BLK-600",
      imageUrl: "https://images.unsplash.com/photo-1590381105924-c72589b9ef3f?auto=format&fit=crop&w=700&q=80"
    },
    {
      storeId: store.id,
      categoryId: sand.id,
      name: "River Washed Fine Plastering Sand",
      slug: "river-washed-plastering-sand",
      unit: "ton",
      price: 165000, // ₹1,650
      discount: 25000, // MRP ₹1,900 (13% off)
      stock: 140,
      deliveryEta: "3-5 hrs",
      sku: "SAND-RIV-PLAS",
      imageUrl: "https://images.unsplash.com/photo-1578328819058-b69f3a3b0f6b?auto=format&fit=crop&w=700&q=80"
    },
    {
      storeId: store2.id,
      categoryId: sand.id,
      name: "Blue Metal Crushed Aggregate 20mm",
      slug: "blue-metal-crushed-aggregate-20mm",
      unit: "ton",
      price: 145000, // ₹1,450
      discount: 20000, // MRP ₹1,650 (12% off)
      stock: 160,
      deliveryEta: "3-5 hrs",
      sku: "AGG-20MM-BM",
      imageUrl: "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=700&q=80"
    },

    // 2. Structured Discovery: Heavy & General Building Supplies (Paints, Plumbing, Electrical)
    // Note: Tiles & Marbles are seeded below with full dual-mode TILE/MARBLE attributes.
    {
      storeId: store.id,
      categoryId: paints.id,
      name: "Asian Paints Apex Weatherproof Exterior Emulsion 20L",
      slug: "asian-paints-apex-exterior-20l",
      unit: "bucket",
      price: 435000, // ₹4,350
      discount: 75000, // MRP ₹5,100 (15% off)
      stock: 45,
      deliveryEta: "2-4 hrs",
      sku: "AP-APEX-20L",
      imageUrl: "https://images.unsplash.com/photo-1562259949-e8e7689d7828?auto=format&fit=crop&w=700&q=80"
    },
    {
      storeId: store.id,
      categoryId: paints.id,
      name: "Birla White Wall Care Waterproof Wall Putty 40kg",
      slug: "birla-white-wall-care-putty-40kg",
      unit: "bag",
      price: 89000, // ₹890
      discount: 16000, // MRP ₹1,050 (15% off)
      stock: 110,
      deliveryEta: "2-4 hrs",
      sku: "BW-PUTTY-40KG",
      imageUrl: "https://images.unsplash.com/photo-1590069261209-f8e9b8642343?auto=format&fit=crop&w=700&q=80"
    },
    {
      storeId: store3.id,
      categoryId: plumbing.id,
      name: "Jaquar Florentine Single Lever Chrome Basin Mixer",
      slug: "jaquar-florentine-basin-mixer",
      unit: "piece",
      price: 245000, // ₹2,450
      discount: 75000, // MRP ₹3,200 (23% off)
      stock: 28,
      deliveryEta: "4 hrs",
      sku: "JAQ-FLOR-BSN",
      imageUrl: "https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=700&q=80"
    },
    {
      storeId: store3.id,
      categoryId: plumbing.id,
      name: "Ashirvad CPVC High-Pressure Water Pipe 1-inch (3m)",
      slug: "ashirvad-cpvc-water-pipe-1inch",
      unit: "piece",
      price: 39500, // ₹395
      discount: 8500, // MRP ₹480 (18% off)
      stock: 150,
      deliveryEta: "2-4 hrs",
      sku: "ASH-CPVC-1IN",
      imageUrl: "https://images.unsplash.com/photo-1542013936693-884638332954?auto=format&fit=crop&w=700&q=80"
    },
    {
      storeId: store3.id,
      categoryId: plumbing.id,
      name: "Hindware Ceramic One-Piece Western Water Closet",
      slug: "hindware-ceramic-one-piece-commode",
      unit: "piece",
      price: 649900, // ₹6,499
      discount: 170100, // MRP ₹8,200 (21% off)
      stock: 18,
      deliveryEta: "Same day",
      sku: "HIND-WCL-01",
      imageUrl: "https://images.unsplash.com/photo-1585058177579-2fa52b414f62?auto=format&fit=crop&w=700&q=80"
    },
    {
      storeId: store2.id,
      categoryId: electrical.id,
      name: "Finolex 2.5 sq mm Flame Retardant Copper Wire 90m",
      slug: "finolex-2-5-sqmm-fr-copper-wire-90m",
      unit: "coil",
      price: 285000, // ₹2,850
      discount: 55000, // MRP ₹3,400 (16% off)
      stock: 75,
      deliveryEta: "2-4 hrs",
      sku: "FIN-2.5-90M",
      imageUrl: "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=700&q=80"
    }
  ];

  for (const item of products) {
    const product = await prisma.product.upsert({
      where: { slug: item.slug },
      update: {
        categoryId: item.categoryId,
        name: item.name,
        unit: item.unit
      },
      create: {
        categoryId: item.categoryId,
        name: item.name,
        slug: item.slug,
        description: `${item.name} available from verified Etukas sellers with live price check and site delivery.`,
        unit: item.unit,
        images: {
          create: {
            url: item.imageUrl,
            altText: item.name
          }
        }
      }
    });

    await prisma.storeProduct.upsert({
      where: { storeId_productId: { storeId: item.storeId, productId: product.id } },
      update: {
        priceMinor: item.price,
        discountMinor: item.discount,
        stockQuantity: item.stock,
        deliveryEta: item.deliveryEta,
        isActive: true
      },
      create: {
        storeId: item.storeId,
        productId: product.id,
        sku: item.sku,
        priceMinor: item.price,
        discountMinor: item.discount,
        stockQuantity: item.stock,
        minOrderQuantity: 1,
        deliveryEta: item.deliveryEta,
        isActive: true
      }
    });
  }

  await prisma.cart.upsert({
    where: { userId: customer.id },
    update: {},
    create: { userId: customer.id }
  });

  // 3. Multi-size TMT Steel Brand Listings (Parent Product + product_variants rows)
  const tmtSeedSpecs: Array<{
    storeId: string;
    brandName: string;
    brandSlug: string;
    tier: TmtBrandTier;
    grade: TmtGrade;
    baseRatePerTonInr: number;
    supportsLite: boolean;
    slug: string;
    sku: string;
  }> = [
    {
      storeId: store2.id,
      brandName: "Tata Tiscon",
      brandSlug: "tata-tiscon",
      tier: "primary",
      grade: "Fe 550D",
      baseRatePerTonInr: 73500,
      supportsLite: false,
      slug: "tmt-tata-tiscon-fe-550d",
      sku: "TMT-TATA-550D"
    },
    {
      storeId: store.id,
      brandName: "JSW Neosteel",
      brandSlug: "jsw-neosteel",
      tier: "primary",
      grade: "Fe 550D",
      baseRatePerTonInr: 72500,
      supportsLite: false,
      slug: "tmt-jsw-neosteel-fe-550d",
      sku: "TMT-JSW-550D"
    },
    {
      storeId: store2.id,
      brandName: "Radha TMT",
      brandSlug: "radha-tmt",
      tier: "regional",
      grade: "Fe 500D",
      baseRatePerTonInr: 63000,
      supportsLite: true,
      slug: "tmt-radha-tmt-fe-500d",
      sku: "TMT-RADHA-500D"
    }
  ];

  for (const tmtSpec of tmtSeedSpecs) {
    const billingMode = tmtSpec.tier === "primary" ? "theoretical" : "weighbridge";
    const variants = buildTmtVariantsForBrand({
      brandSlug: tmtSpec.brandSlug,
      grade: tmtSpec.grade,
      baseRatePerTonInr: tmtSpec.baseRatePerTonInr,
      supportsLiteVariants: tmtSpec.supportsLite,
      rodLengthMeters: STANDARD_TMT_LENGTH_METERS,
      gstIncluded: true
    });

    const tmtMetadata = {
      brand_name: tmtSpec.brandName,
      brand_slug: tmtSpec.brandSlug,
      tier: tmtSpec.tier,
      grade: tmtSpec.grade,
      base_rate_per_ton_inr: tmtSpec.baseRatePerTonInr,
      supports_lite_variants: tmtSpec.supportsLite,
      logistics: {
        rod_length_meters: STANDARD_TMT_LENGTH_METERS,
        billing_mode: billingMode,
        min_order_tons: 0.5,
        free_delivery_tons: 2.5,
        loading_charge_per_ton_inr: 0,
        gst_included: true,
        extra_6mm_per_ton_inr: 2000,
        extra_8mm_per_ton_inr: 800,
        extra_8mm_lite_per_ton_inr: -1000
      },
      updated_at: new Date().toISOString()
    };

    const productName = `${tmtSpec.brandName} ${tmtSpec.grade} TMT Bars (12m)`;
    const parentProduct = await prisma.product.upsert({
      where: { slug: tmtSpec.slug },
      update: {
        categoryId: steel.id,
        name: productName,
        brand: tmtSpec.brandName,
        unit: "bundle",
        tmtMetadata: tmtMetadata as any
      },
      create: {
        categoryId: steel.id,
        name: productName,
        slug: tmtSpec.slug,
        brand: tmtSpec.brandName,
        description: `${tmtSpec.brandName} ${tmtSpec.grade} IS 1786 TMT steel bars in standard 12m (40 ft) lengths across 6mm–32mm diameters.`,
        unit: "bundle",
        tmtMetadata: tmtMetadata as any,
        images: {
          create: {
            url: "/images/pngimages/steel-iron-bars.webp",
            altText: productName
          }
        }
      }
    });

    for (const variant of variants) {
      await prisma.productVariant.upsert({
        where: {
          productId_label: {
            productId: parentProduct.id,
            label: variant.label
          }
        },
        update: {
          diameterMm: variant.diameter_mm,
          isLite: Boolean(variant.is_lite),
          piecesPerBundle: variant.pieces_per_bundle,
          weightPerMeterKg: variant.weight_per_meter_kg,
          weightPerBundleKg: variant.approx_weight_per_bundle_kg,
          pricePerBundleInr: variant.price_per_bundle_inr,
          pricePerTonInr: variant.price_per_ton_inr,
          commonUse: variant.common_use,
          stockQuantity: variant.stock_bundles,
          minOrderQuantity: variant.min_order_quantity ?? 1,
          isActive: variant.is_active ?? true
        },
        create: {
          productId: parentProduct.id,
          diameterMm: variant.diameter_mm,
          label: variant.label,
          isLite: Boolean(variant.is_lite),
          piecesPerBundle: variant.pieces_per_bundle,
          weightPerMeterKg: variant.weight_per_meter_kg,
          weightPerBundleKg: variant.approx_weight_per_bundle_kg,
          pricePerBundleInr: variant.price_per_bundle_inr,
          pricePerTonInr: variant.price_per_ton_inr,
          commonUse: variant.common_use,
          stockQuantity: variant.stock_bundles,
          minOrderQuantity: variant.min_order_quantity ?? 1,
          isActive: variant.is_active ?? true
        }
      });
    }

    const totalStockBundles = variants.reduce((sum, v) => sum + v.stock_bundles, 0);
    await prisma.storeProduct.upsert({
      where: {
        storeId_productId: {
          storeId: tmtSpec.storeId,
          productId: parentProduct.id
        }
      },
      update: {
        priceMinor: tmtSpec.baseRatePerTonInr * 100,
        stockQuantity: totalStockBundles,
        deliveryEta: "Same day",
        isActive: true
      },
      create: {
        storeId: tmtSpec.storeId,
        productId: parentProduct.id,
        sku: tmtSpec.sku,
        priceMinor: tmtSpec.baseRatePerTonInr * 100,
        discountMinor: 0,
        stockQuantity: totalStockBundles,
        minOrderQuantity: 1,
        deliveryEta: "Same day",
        isActive: true
      }
    });
  }

  // 4. Tiles & Marbles Dual-Mode Listings (TILE Box/SKU Mode & MARBLE Lot/Slab Mode)
  const tileMarbleSeeds: Array<{
    storeId: string;
    slug: string;
    sku: string;
    deliveryEta: string;
    meta: TileMarbleMetadata;
  }> = [
    {
      storeId: store3.id,
      slug: "kajaria-pietra-grey-stone-2x4",
      sku: "KAJ-PIETRA-2X4",
      deliveryEta: "Same day",
      meta: {
        _kind: "tiles_marbles",
        productMode: "TILE",
        brand: "Kajaria",
        designName: "Pietra Grey Stone",
        bodyType: "Double Charge",
        application: "Floor & Wall",
        finish: "Matte",
        sizeMm: "600x1200",
        sizeFt: "2x4 ft",
        thicknessMm: 9,
        pricePerSqFt: 68,
        gstIncluded: true,
        sqFtPerBox: 16,
        piecesPerBox: 2,
        pricePerBox: calcTilePricePerBox(68, 16),
        weightPerBoxKg: 32,
        stockBoxes: 140,
        batchCode: "KAJ-26B",
        shadeVariation: "V2",
        flatImageUrl: "https://images.unsplash.com/photo-1615874959474-d609969a20ed?auto=format&fit=crop&w=800&q=80",
        roomViewImageUrl: "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=800&q=80"
      }
    },
    {
      storeId: store3.id,
      slug: "somany-aquagrip-antiskid-bathroom",
      sku: "SOM-AQUA-1X1",
      deliveryEta: "Same day",
      meta: {
        _kind: "tiles_marbles",
        productMode: "TILE",
        brand: "Somany",
        designName: "AquaGrip Anti-Skid Bathroom",
        bodyType: "Ceramic",
        application: "Floor Only",
        finish: "Anti-Skid",
        sizeMm: "300x300",
        sizeFt: "1x1 ft",
        thicknessMm: 8,
        pricePerSqFt: 46,
        gstIncluded: true,
        sqFtPerBox: 9,
        piecesPerBox: 9,
        pricePerBox: calcTilePricePerBox(46, 9),
        weightPerBoxKg: 15,
        stockBoxes: 190,
        batchCode: "SOM-14C",
        shadeVariation: "V1",
        flatImageUrl: "https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=800&q=80",
        roomViewImageUrl: "https://images.unsplash.com/photo-1620626011761-996317b8d101?auto=format&fit=crop&w=800&q=80"
      }
    },
    {
      storeId: store.id,
      slug: "johnson-endura-parking-cobble",
      sku: "HRJ-ENDURA-PRK",
      deliveryEta: "1-2 days",
      meta: {
        _kind: "tiles_marbles",
        productMode: "TILE",
        brand: "H&R Johnson",
        designName: "Endura Heavy-Duty Parking Cobble",
        bodyType: "Full Body",
        application: "Parking / Outdoor",
        finish: "Anti-Skid",
        sizeMm: "300x450",
        sizeFt: "1x1.5 ft",
        thicknessMm: 12,
        pricePerSqFt: 58,
        gstIncluded: true,
        sqFtPerBox: 9,
        piecesPerBox: 6,
        pricePerBox: calcTilePricePerBox(58, 9),
        weightPerBoxKg: 22,
        stockBoxes: 220,
        batchCode: "HRJ-77P",
        shadeVariation: "V2",
        flatImageUrl: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?auto=format&fit=crop&w=800&q=80",
        roomViewImageUrl: "https://images.unsplash.com/photo-1564013799919-ab600027ffc6?auto=format&fit=crop&w=800&q=80"
      }
    },
    {
      storeId: store3.id,
      slug: "orientbell-carrara-bliss-light-wall",
      sku: "ORB-CAR-LIGHT",
      deliveryEta: "Same day",
      meta: {
        _kind: "tiles_marbles",
        productMode: "TILE",
        brand: "Orientbell",
        designName: "Carrara Bliss Light Wall",
        bodyType: "Ceramic",
        application: "Wall Only",
        finish: "Glossy",
        sizeMm: "300x600",
        sizeFt: "1x2 ft",
        thicknessMm: 8,
        pricePerSqFt: 42,
        gstIncluded: true,
        sqFtPerBox: 10,
        piecesPerBox: 5,
        pricePerBox: calcTilePricePerBox(42, 10),
        weightPerBoxKg: 17,
        stockBoxes: 180,
        batchCode: "ORB-101L",
        shadeVariation: "V1",
        conceptGroupId: "orientbell-carrara-set-1",
        conceptRole: "Light",
        flatImageUrl: "https://images.unsplash.com/photo-1502005229762-ee1b2b8004f8?auto=format&fit=crop&w=800&q=80",
        roomViewImageUrl: "https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?auto=format&fit=crop&w=800&q=80"
      }
    },
    {
      storeId: store3.id,
      slug: "orientbell-carrara-bliss-dark-wall",
      sku: "ORB-CAR-DARK",
      deliveryEta: "Same day",
      meta: {
        _kind: "tiles_marbles",
        productMode: "TILE",
        brand: "Orientbell",
        designName: "Carrara Bliss Dark Wall",
        bodyType: "Ceramic",
        application: "Wall Only",
        finish: "Glossy",
        sizeMm: "300x600",
        sizeFt: "1x2 ft",
        thicknessMm: 8,
        pricePerSqFt: 45,
        gstIncluded: true,
        sqFtPerBox: 10,
        piecesPerBox: 5,
        pricePerBox: calcTilePricePerBox(45, 10),
        weightPerBoxKg: 17,
        stockBoxes: 125,
        batchCode: "ORB-101D",
        shadeVariation: "V1",
        conceptGroupId: "orientbell-carrara-set-1",
        conceptRole: "Dark",
        flatImageUrl: "https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=800&q=80",
        roomViewImageUrl: "https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?auto=format&fit=crop&w=800&q=80"
      }
    },
    {
      storeId: store3.id,
      slug: "orientbell-carrara-mosaic-highlighter",
      sku: "ORB-CAR-HL",
      deliveryEta: "Same day",
      meta: {
        _kind: "tiles_marbles",
        productMode: "TILE",
        brand: "Orientbell",
        designName: "Carrara Mosaic Highlighter",
        bodyType: "Ceramic",
        application: "Wall Only",
        finish: "Carving",
        sizeMm: "300x600",
        sizeFt: "1x2 ft",
        thicknessMm: 8,
        pricePerSqFt: 54,
        gstIncluded: true,
        sqFtPerBox: 10,
        piecesPerBox: 5,
        pricePerBox: calcTilePricePerBox(54, 10),
        weightPerBoxKg: 17,
        stockBoxes: 85,
        batchCode: "ORB-101H",
        shadeVariation: "V2",
        conceptGroupId: "orientbell-carrara-set-1",
        conceptRole: "Highlighter",
        flatImageUrl: "https://images.unsplash.com/photo-1595428774223-ef52624120d2?auto=format&fit=crop&w=800&q=80",
        roomViewImageUrl: "https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?auto=format&fit=crop&w=800&q=80"
      }
    },
    {
      storeId: store.id,
      slug: "morbi-teak-plank-wood-vitrified",
      sku: "MRB-TEAK-2X4",
      deliveryEta: "Same day",
      meta: {
        _kind: "tiles_marbles",
        productMode: "TILE",
        brand: "Morbi / Local",
        designName: "Teak Plank Wood Vitrified",
        bodyType: "GVT",
        application: "Floor & Wall",
        finish: "Wood",
        sizeMm: "600x1200",
        sizeFt: "2x4 ft",
        thicknessMm: 9,
        pricePerSqFt: 52,
        gstIncluded: true,
        sqFtPerBox: 16,
        piecesPerBox: 2,
        pricePerBox: calcTilePricePerBox(52, 16),
        weightPerBoxKg: 31,
        stockBoxes: 310,
        batchCode: "MRB-408",
        shadeVariation: "V3",
        flatImageUrl: "https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=800&q=80",
        roomViewImageUrl: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=800&q=80"
      }
    },
    {
      storeId: store3.id,
      slug: "indian-marble-makrana-pure-white-lot",
      sku: "IND-MKR-108",
      deliveryEta: "1-2 days",
      meta: {
        _kind: "tiles_marbles",
        productMode: "MARBLE",
        brand: "Indian Marble",
        designName: "Makrana Pure White Classic Slab",
        bodyType: "Indian Marble",
        application: "Floor & Wall",
        finish: "Polished",
        sizeMm: "2100x1200",
        sizeFt: "Large Slabs",
        thicknessMm: 18,
        pricePerSqFt: 220,
        gstIncluded: true,
        lotNumber: "LOT-MK-108",
        availableLotSqFt: 1850,
        avgSlabSqFt: 48,
        origin: "Indian",
        flatImageUrl: "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=800&q=80",
        roomViewImageUrl: "https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?auto=format&fit=crop&w=800&q=80",
        extraImages: [
          "https://images.unsplash.com/photo-1600585152220-90363fe7e115?auto=format&fit=crop&w=800&q=80"
        ]
      }
    },
    {
      storeId: store3.id,
      slug: "italian-marble-statuario-venato-lot-402",
      sku: "ITA-STAT-402",
      deliveryEta: "1-2 days",
      meta: {
        _kind: "tiles_marbles",
        productMode: "MARBLE",
        brand: "Italian Marble",
        designName: "Statuario White Bookmatch Lot",
        bodyType: "Italian Marble",
        application: "Floor & Wall",
        finish: "Polished",
        sizeMm: "2600x1600",
        sizeFt: "Large Slabs",
        thicknessMm: 18,
        pricePerSqFt: 480,
        gstIncluded: false,
        lotNumber: "LOT-402",
        availableLotSqFt: 1600,
        avgSlabSqFt: 52,
        origin: "Italian / Imported",
        flatImageUrl: "https://images.unsplash.com/photo-1600585154526-990dced4db0d?auto=format&fit=crop&w=800&q=80",
        roomViewImageUrl: "https://images.unsplash.com/photo-1600607687644-c7171b42498f?auto=format&fit=crop&w=800&q=80",
        extraImages: [
          "https://images.unsplash.com/photo-1600573472592-401b489a3cdc?auto=format&fit=crop&w=800&q=80"
        ]
      }
    }
  ];

  for (const seed of tileMarbleSeeds) {
    const { meta } = seed;
    const isTile = meta.productMode === "TILE";
    const productName = `${meta.brand} ${meta.designName}`;
    const priceMinor = isTile
      ? (meta.pricePerBox ?? calcTilePricePerBox(meta.pricePerSqFt, meta.sqFtPerBox ?? 16)) * 100
      : Math.round(meta.pricePerSqFt * 100);
    const stockQty = isTile ? (meta.stockBoxes ?? 0) : Math.round(meta.availableLotSqFt ?? 0);
    const unit = isTile ? "box" : "sq. ft.";
    const description = isTile
      ? `${meta.brand} ${meta.designName} (${meta.bodyType}, ${meta.finish}, ${meta.sizeFt}). ${meta.sqFtPerBox} sq. ft./box.`
      : `${meta.brand} ${meta.designName} (${meta.origin ?? "Natural"} Marble, ${meta.finish}, ${meta.thicknessMm} mm). Lot ${meta.lotNumber}.`;

    const imageRows = [
      { url: meta.flatImageUrl, altText: `${productName} Flat View`, sortOrder: 0 },
      ...(meta.roomViewImageUrl
        ? [{ url: meta.roomViewImageUrl, altText: `${productName} Room View`, sortOrder: 1 }]
        : []),
      ...(meta.extraImages ?? []).map((url, idx) => ({
        url,
        altText: `${productName} Bookmatch / Full Slab`,
        sortOrder: 2 + idx
      }))
    ];

    const parentProduct = await prisma.product.upsert({
      where: { slug: seed.slug },
      update: {
        categoryId: tiles.id,
        name: productName,
        brand: meta.brand,
        description,
        unit,
        tmtMetadata: meta as any,
        tileProductMode: meta.productMode,
        tileApplication: meta.application,
        tileFinish: meta.finish,
        tileSizeFt: meta.sizeFt,
        tileConceptGroupId: meta.conceptGroupId ?? null,
        tileMarbleAttributes: meta as any
      },
      create: {
        categoryId: tiles.id,
        name: productName,
        slug: seed.slug,
        brand: meta.brand,
        description,
        unit,
        tmtMetadata: meta as any,
        tileProductMode: meta.productMode,
        tileApplication: meta.application,
        tileFinish: meta.finish,
        tileSizeFt: meta.sizeFt,
        tileConceptGroupId: meta.conceptGroupId ?? null,
        tileMarbleAttributes: meta as any,
        images: {
          create: imageRows
        }
      }
    });

    await prisma.storeProduct.upsert({
      where: {
        storeId_productId: {
          storeId: seed.storeId,
          productId: parentProduct.id
        }
      },
      update: {
        priceMinor,
        taxRateBps: meta.gstIncluded ? 0 : 1800,
        stockQuantity: stockQty,
        deliveryEta: seed.deliveryEta,
        isActive: true
      },
      create: {
        storeId: seed.storeId,
        productId: parentProduct.id,
        sku: seed.sku,
        priceMinor,
        discountMinor: 0,
        taxRateBps: meta.gstIncluded ? 0 : 1800,
        stockQuantity: stockQty,
        minOrderQuantity: 1,
        deliveryEta: seed.deliveryEta,
        isActive: true
      }
    });
  }

  await seedPlumbingMasterCatalog(prisma);
  await seedElectricalMasterCatalog(prisma);
  await seedPaintsMasterCatalog(prisma);
}

main()
  .finally(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
