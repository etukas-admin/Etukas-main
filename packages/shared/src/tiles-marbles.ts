import { z } from "zod";

export const TILES_MARBLES_CATEGORY_SLUG = "tiles-flooring" as const;

export type TileMarbleProductMode = "TILE" | "MARBLE";

export type TileMarbleBodyType =
  | "Ceramic"
  | "GVT"
  | "PGVT"
  | "Double Charge"
  | "Full Body"
  | "Indian Marble"
  | "Italian Marble";

export type TileMarbleApplication =
  | "Floor & Wall"
  | "Wall Only"
  | "Floor Only"
  | "Parking / Outdoor"
  | "Cool Roof"
  | "Steps & Risers";

export type TileMarbleFinish =
  | "Matte"
  | "Glossy"
  | "Anti-Skid"
  | "Sugar"
  | "Carving"
  | "Wood"
  | "Polished";

export type TileShadeVariation = "V1" | "V2" | "V3" | "V4";

export type MarbleOrigin = "Indian" | "Italian / Imported";

export type TileConceptRole = "Light" | "Dark" | "Highlighter" | "Floor";

export type TileMarbleRoomFilterId =
  | "All"
  | "Floor"
  | "Bathroom"
  | "Kitchen"
  | "Wall"
  | "Parking"
  | "Stairs";

export interface TileMarbleMetadata {
  _kind?: "tiles_marbles";
  productMode: TileMarbleProductMode;
  brand: string;
  designName: string;
  bodyType: TileMarbleBodyType;
  application: TileMarbleApplication;
  finish: TileMarbleFinish;
  sizeMm: string;
  sizeFt: string;
  thicknessMm: number;
  pricePerSqFt: number;
  gstIncluded: boolean;
  // Tile-specific fields
  sqFtPerBox?: number;
  piecesPerBox?: number;
  pricePerBox?: number;
  weightPerBoxKg?: number;
  stockBoxes?: number;
  batchCode?: string | null;
  shadeVariation?: TileShadeVariation;
  conceptGroupId?: string | null;
  conceptRole?: TileConceptRole | null;
  // Marble-specific fields
  lotNumber?: string | null;
  availableLotSqFt?: number;
  avgSlabSqFt?: number;
  origin?: MarbleOrigin;
  // Media
  flatImageUrl: string;
  roomViewImageUrl?: string | null;
  extraImages?: string[];
  updatedAt?: string;
}

export const TILE_MARBLE_BRAND_PRESETS = [
  "Kajaria",
  "H&R Johnson",
  "Orientbell",
  "Somany",
  "Nitco",
  "Morbi / Local",
  "Indian Marble",
  "Italian Marble"
] as const;

export const TILE_BODY_TYPES: readonly TileMarbleBodyType[] = [
  "Ceramic",
  "GVT",
  "PGVT",
  "Double Charge",
  "Full Body"
];

export const MARBLE_BODY_TYPES: readonly TileMarbleBodyType[] = [
  "Indian Marble",
  "Italian Marble"
];

export const ALL_TILE_MARBLE_BODY_TYPES: readonly TileMarbleBodyType[] = [
  ...TILE_BODY_TYPES,
  ...MARBLE_BODY_TYPES
];

export const TILE_MARBLE_APPLICATIONS: readonly TileMarbleApplication[] = [
  "Floor & Wall",
  "Wall Only",
  "Floor Only",
  "Parking / Outdoor",
  "Cool Roof",
  "Steps & Risers"
];

export const TILE_MARBLE_FINISHES: readonly TileMarbleFinish[] = [
  "Matte",
  "Glossy",
  "Anti-Skid",
  "Sugar",
  "Carving",
  "Wood",
  "Polished"
];

export const TILE_SHADE_VARIATIONS: ReadonlyArray<{
  id: TileShadeVariation;
  label: string;
}> = [
  { id: "V1", label: "V1 (Uniform)" },
  { id: "V2", label: "V2 (Slight)" },
  { id: "V3", label: "V3 (Moderate)" },
  { id: "V4", label: "V4 (Random)" }
];

export const TILE_CONCEPT_ROLES: readonly TileConceptRole[] = [
  "Light",
  "Dark",
  "Highlighter",
  "Floor"
];

export interface TileSizePreset {
  sizeFt: string;
  sizeMm: string;
  displayFt: string;
  label: string;
  sqFtPerBox: number;
  piecesPerBox: number;
  weightPerBoxKg: number;
  thicknessMm: number;
  filterKey: string;
}

export const TILE_SIZE_PRESETS: readonly TileSizePreset[] = [
  {
    sizeFt: "2x4 ft",
    sizeMm: "600x1200",
    displayFt: "2×4 ft",
    label: "2×4 ft (600×1200 mm)",
    sqFtPerBox: 16,
    piecesPerBox: 2,
    weightPerBoxKg: 32,
    thicknessMm: 9,
    filterKey: "2x4 ft"
  },
  {
    sizeFt: "2x2 ft",
    sizeMm: "600x600",
    displayFt: "2×2 ft",
    label: "2×2 ft (600×600 mm)",
    sqFtPerBox: 16,
    piecesPerBox: 4,
    weightPerBoxKg: 28,
    thicknessMm: 8.5,
    filterKey: "2x2 ft"
  },
  {
    sizeFt: "1x2 ft",
    sizeMm: "300x600",
    displayFt: "1×2 ft",
    label: "1×2 ft (300×600 mm)",
    sqFtPerBox: 10,
    piecesPerBox: 5,
    weightPerBoxKg: 17,
    thicknessMm: 8,
    filterKey: "1x2 ft"
  },
  {
    sizeFt: "1x1.5 ft",
    sizeMm: "300x450",
    displayFt: "1×1.5 ft",
    label: "1×1.5 ft (300×450 mm)",
    sqFtPerBox: 9,
    piecesPerBox: 6,
    weightPerBoxKg: 14,
    thicknessMm: 7.5,
    filterKey: "1x1.5 ft"
  },
  {
    sizeFt: "1x1 ft",
    sizeMm: "300x300",
    displayFt: "1×1 ft",
    label: "1×1 ft (300×300 mm)",
    sqFtPerBox: 9,
    piecesPerBox: 9,
    weightPerBoxKg: 15,
    thicknessMm: 8,
    filterKey: "1x1 ft"
  },
  {
    sizeFt: "2.6x5.3 ft",
    sizeMm: "800x1600",
    displayFt: "2.6×5.3 ft",
    label: "2.6×5.3 ft (800×1600 mm)",
    sqFtPerBox: 27.5,
    piecesPerBox: 2,
    weightPerBoxKg: 56,
    thicknessMm: 9.5,
    filterKey: "2.6x5.3 ft"
  },
  {
    sizeFt: "4x8 ft",
    sizeMm: "1200x2400",
    displayFt: "4×8 ft",
    label: "4×8 ft (1200×2400 mm)",
    sqFtPerBox: 32,
    piecesPerBox: 1,
    weightPerBoxKg: 65,
    thicknessMm: 9,
    filterKey: "4x8 ft"
  }
] as const;

export const MARBLE_DEFAULT_SIZE_PRESET = {
  sizeFt: "Large Slabs",
  sizeMm: "2400x1500",
  thicknessMm: 18,
  avgSlabSqFt: 50
} as const;

export const TILE_MARBLE_ROOM_FILTERS: ReadonlyArray<{
  id: TileMarbleRoomFilterId;
  label: string;
}> = [
  { id: "All", label: "All Rooms" },
  { id: "Floor", label: "Floor" },
  { id: "Bathroom", label: "Bathroom" },
  { id: "Kitchen", label: "Kitchen" },
  { id: "Wall", label: "Wall" },
  { id: "Parking", label: "Parking" },
  { id: "Stairs", label: "Stairs" }
];

export const TILE_MARBLE_SIZE_FILTERS: ReadonlyArray<{
  id: string;
  label: string;
}> = [
  { id: "all", label: "All Sizes" },
  { id: "2x2 ft", label: "2×2 ft" },
  { id: "2x4 ft", label: "2×4 ft" },
  { id: "1x1.5 ft", label: "1×1.5 ft" },
  { id: "1x2 ft", label: "1×2 ft" },
  { id: "Large Slabs", label: "Large Slabs" }
];

export const TILE_MARBLE_QUICK_FINISH_FILTERS: ReadonlyArray<{
  id: string;
  label: string;
}> = [
  { id: "all", label: "All Finishes" },
  { id: "Matte", label: "Matte" },
  { id: "Glossy", label: "Glossy" },
  { id: "Anti-Skid", label: "Anti-Skid" },
  { id: "Polished", label: "Polished" },
  { id: "Wood", label: "Wood" },
  { id: "Carving", label: "Carving" },
  { id: "Sugar", label: "Sugar" }
];

// ─── Pure Calculation & Formatting Helpers ────────────────────────────────────

export function calcTilePricePerBox(
  pricePerSqFt: number,
  sqFtPerBox: number
): number {
  const rate = Math.max(0, Number(pricePerSqFt) || 0);
  const coverage = Math.max(0, Number(sqFtPerBox) || 0);
  if (rate <= 0 || coverage <= 0) return 0;
  return Math.round(rate * coverage);
}

export function findTileSizePreset(sizeFtOrMm: string): TileSizePreset | undefined {
  const norm = sizeFtOrMm.trim().toLowerCase().replace(/×/g, "x");
  return TILE_SIZE_PRESETS.find(
    (p) =>
      p.sizeFt.toLowerCase() === norm ||
      p.sizeMm.toLowerCase() === norm ||
      p.filterKey.toLowerCase() === norm
  );
}

export function formatSizeDisplay(sizeFt: string, sizeMm?: string): string {
  const cleanFt = (sizeFt || "").trim().replace(/x/gi, "×");
  const cleanMm = (sizeMm || "").trim().replace(/x/gi, "×");
  if (!cleanFt && !cleanMm) return "";
  if (cleanFt.toLowerCase().includes("large slab")) {
    return cleanMm ? `Large Slabs (${cleanMm} mm)` : "Large Slabs";
  }
  if (cleanFt && cleanMm) {
    return `${cleanFt} (${cleanMm} mm)`;
  }
  return cleanFt || `${cleanMm} mm`;
}

export interface TileRequirementInput {
  areaSqFt: number;
  sqFtPerBox: number;
  pricePerSqFt: number;
  weightPerBoxKg?: number;
  addWastage?: boolean;
  wastagePercent?: number;
}

export interface TileRequirementResult {
  baseAreaSqFt: number;
  wastageSqFt: number;
  requiredSqFt: number;
  boxesNeeded: number;
  totalCoverageSqFt: number;
  approxWeightKg: number;
  pricePerBox: number;
  totalPriceInr: number;
}

export function calculateTileRequirement(
  input: TileRequirementInput
): TileRequirementResult {
  const baseAreaSqFt = Math.max(0, Number(input.areaSqFt) || 0);
  const sqFtPerBox = Math.max(1, Number(input.sqFtPerBox) || 16);
  const pricePerSqFt = Math.max(0, Number(input.pricePerSqFt) || 0);
  const weightPerBoxKg = Math.max(0, Number(input.weightPerBoxKg) || 0);
  const addWastage = input.addWastage ?? true;
  const wastagePercent = input.wastagePercent ?? 10;

  if (baseAreaSqFt <= 0) {
    const pricePerBox = calcTilePricePerBox(pricePerSqFt, sqFtPerBox);
    return {
      baseAreaSqFt: 0,
      wastageSqFt: 0,
      requiredSqFt: 0,
      boxesNeeded: 0,
      totalCoverageSqFt: 0,
      approxWeightKg: 0,
      pricePerBox,
      totalPriceInr: 0
    };
  }

  const wastageSqFt = addWastage
    ? Math.round(baseAreaSqFt * (wastagePercent / 100) * 10) / 10
    : 0;
  const requiredSqFt = Math.round((baseAreaSqFt + wastageSqFt) * 10) / 10;
  const boxesNeeded = Math.max(1, Math.ceil(requiredSqFt / sqFtPerBox));
  const totalCoverageSqFt = Math.round(boxesNeeded * sqFtPerBox * 10) / 10;
  const approxWeightKg = Math.round(boxesNeeded * weightPerBoxKg * 10) / 10;
  const pricePerBox = calcTilePricePerBox(pricePerSqFt, sqFtPerBox);
  const totalPriceInr = boxesNeeded * pricePerBox;

  return {
    baseAreaSqFt,
    wastageSqFt,
    requiredSqFt,
    boxesNeeded,
    totalCoverageSqFt,
    approxWeightKg,
    pricePerBox,
    totalPriceInr
  };
}

export interface MarbleRequirementInput {
  areaSqFt: number;
  pricePerSqFt: number;
  avgSlabSqFt?: number;
  availableLotSqFt?: number;
  addWastage?: boolean;
  wastagePercent?: number;
  addSkirting?: boolean;
  skirtingPercent?: number;
}

export interface MarbleRequirementResult {
  baseAreaSqFt: number;
  wastageSqFt: number;
  skirtingSqFt: number;
  totalSqFtToOrder: number;
  approxSlabs: number;
  totalPriceInr: number;
  singleLotSufficient: boolean;
  shortfallSqFt: number;
}

export function calculateMarbleRequirement(
  input: MarbleRequirementInput
): MarbleRequirementResult {
  const baseAreaSqFt = Math.max(0, Number(input.areaSqFt) || 0);
  const pricePerSqFt = Math.max(0, Number(input.pricePerSqFt) || 0);
  const avgSlabSqFt = Math.max(10, Number(input.avgSlabSqFt) || 50);
  const availableLotSqFt = Math.max(0, Number(input.availableLotSqFt) || 0);
  const addWastage = input.addWastage ?? true;
  const wastagePercent = input.wastagePercent ?? 15;
  const addSkirting = input.addSkirting ?? false;
  const skirtingPercent = input.skirtingPercent ?? 7;

  if (baseAreaSqFt <= 0) {
    return {
      baseAreaSqFt: 0,
      wastageSqFt: 0,
      skirtingSqFt: 0,
      totalSqFtToOrder: 0,
      approxSlabs: 0,
      totalPriceInr: 0,
      singleLotSufficient: availableLotSqFt > 0,
      shortfallSqFt: 0
    };
  }

  const wastageSqFt = addWastage
    ? Math.round(baseAreaSqFt * (wastagePercent / 100))
    : 0;
  const skirtingSqFt = addSkirting
    ? Math.round(baseAreaSqFt * (skirtingPercent / 100))
    : 0;
  const totalSqFtToOrder = Math.ceil(baseAreaSqFt + wastageSqFt + skirtingSqFt);
  const approxSlabs = Math.max(1, Math.ceil(totalSqFtToOrder / avgSlabSqFt));
  const totalPriceInr = Math.round(totalSqFtToOrder * pricePerSqFt);
  const singleLotSufficient =
    availableLotSqFt > 0 && totalSqFtToOrder <= availableLotSqFt;
  const shortfallSqFt =
    availableLotSqFt > 0 && totalSqFtToOrder > availableLotSqFt
      ? totalSqFtToOrder - availableLotSqFt
      : 0;

  return {
    baseAreaSqFt,
    wastageSqFt,
    skirtingSqFt,
    totalSqFtToOrder,
    approxSlabs,
    totalPriceInr,
    singleLotSufficient,
    shortfallSqFt
  };
}

export interface TileMarbleSafetyBannerInfo {
  tone: "amber" | "emerald" | "blue";
  title: string;
  message: string;
}

export function getTileMarbleSafetyBanner(
  meta: Pick<TileMarbleMetadata, "productMode" | "finish" | "application">
): TileMarbleSafetyBannerInfo {
  if (meta.productMode === "MARBLE") {
    return {
      tone: "blue",
      title: "Natural Stone Lot Notice",
      message:
        "Natural marble veins vary per block—verify a live WhatsApp video of this exact lot and plan +15% extra for vein matching & cutting."
    };
  }

  if (meta.finish === "Glossy") {
    return {
      tone: "amber",
      title: "Slip & Usage Tip",
      message:
        "Best for walls & dry rooms. Use Anti-Skid or Matte tiles for wet bathrooms, balconies, and outdoor parking."
    };
  }

  if (
    meta.finish === "Anti-Skid" ||
    meta.application === "Parking / Outdoor" ||
    meta.application === "Steps & Risers"
  ) {
    return {
      tone: "emerald",
      title: "High-Grip Safe Surface",
      message:
        "Safe grip for wet areas, bathrooms, balconies, stairs, and heavy vehicle driveways."
    };
  }

  return {
    tone: "emerald",
    title: "Versatile Everyday Finish",
    message:
      meta.application === "Wall Only"
        ? "Designed for interior & exterior walls. Pair with Matte or Anti-Skid floor tiles."
        : "Low-glare comfortable grip suitable for living rooms, bedrooms, kitchens, and covered corridors."
  };
}

export interface TileMarbleFilterCriteria {
  productMode?: "ALL" | TileMarbleProductMode | string;
  roomUse?: string;
  sizeFt?: string;
  finish?: string;
  brand?: string;
  q?: string;
}

export function matchesTileMarbleFilters(
  meta: TileMarbleMetadata | null | undefined,
  searchableText: string,
  filters: TileMarbleFilterCriteria
): boolean {
  const text = searchableText.toLowerCase();

  if (
    filters.productMode &&
    filters.productMode !== "ALL" &&
    filters.productMode !== "all"
  ) {
    if (meta?.productMode) {
      if (meta.productMode !== filters.productMode) return false;
    } else if (filters.productMode === "MARBLE") {
      if (!text.includes("marble") && !text.includes("slab")) return false;
    } else if (filters.productMode === "TILE") {
      if (text.includes("marble")) return false;
    }
  }

  if (filters.roomUse && filters.roomUse !== "All" && filters.roomUse !== "all") {
    const room = filters.roomUse.toLowerCase();
    const app = (meta?.application || "").toLowerCase();
    const finish = (meta?.finish || "").toLowerCase();
    const mode = meta?.productMode;

    if (room === "floor") {
      if (
        meta &&
        app !== "floor & wall" &&
        app !== "floor only" &&
        !text.includes("floor")
      ) {
        return false;
      }
    } else if (room === "wall") {
      if (
        meta &&
        app !== "floor & wall" &&
        app !== "wall only" &&
        !text.includes("wall")
      ) {
        return false;
      }
    } else if (room === "bathroom") {
      const ok =
        finish === "anti-skid" ||
        finish === "matte" ||
        app === "wall only" ||
        app === "floor & wall" ||
        text.includes("bathroom");
      if (meta && !ok) return false;
      if (mode === "TILE" && finish === "glossy" && app === "floor only") {
        return false;
      }
    } else if (room === "kitchen") {
      const ok =
        app === "floor & wall" ||
        app === "wall only" ||
        app === "floor only" ||
        text.includes("kitchen");
      if (meta && !ok) return false;
    } else if (room === "parking") {
      const ok =
        app === "parking / outdoor" ||
        text.includes("parking") ||
        text.includes("outdoor") ||
        meta?.bodyType === "Full Body";
      if (meta && !ok) return false;
    } else if (room === "stairs") {
      const ok =
        app === "steps & risers" ||
        app === "floor & wall" ||
        mode === "MARBLE" ||
        text.includes("stair") ||
        text.includes("step");
      if (meta && !ok) return false;
    }
  }

  if (filters.sizeFt && filters.sizeFt !== "all" && filters.sizeFt !== "All") {
    const target = filters.sizeFt.toLowerCase().replace(/×/g, "x").trim();
    const metaSizeFt = (meta?.sizeFt || "").toLowerCase().replace(/×/g, "x").trim();
    if (target === "large slabs") {
      const isSlab =
        meta?.productMode === "MARBLE" ||
        metaSizeFt.includes("large slab") ||
        metaSizeFt === "4x8 ft" ||
        text.includes("slab") ||
        text.includes("marble");
      if (!isSlab) return false;
    } else if (metaSizeFt) {
      if (metaSizeFt !== target) return false;
    } else if (!text.includes(target)) {
      return false;
    }
  }

  if (filters.finish && filters.finish !== "all" && filters.finish !== "All") {
    const targetFinish = filters.finish.toLowerCase();
    if (meta?.finish) {
      if (meta.finish.toLowerCase() !== targetFinish) return false;
    } else if (!text.includes(targetFinish)) {
      return false;
    }
  }

  if (filters.brand && filters.brand !== "all" && filters.brand !== "All") {
    const targetBrand = filters.brand.toLowerCase();
    const metaBrand = (meta?.brand || "").toLowerCase();
    if (metaBrand) {
      if (!metaBrand.includes(targetBrand)) return false;
    } else if (!text.includes(targetBrand)) {
      return false;
    }
  }

  if (filters.q && filters.q.trim()) {
    const needle = filters.q.trim().toLowerCase();
    if (!text.includes(needle)) return false;
  }

  return true;
}

// ─── Zod Validation Schemas ───────────────────────────────────────────────────

export const sellerTileMarbleProductSchema = z
  .object({
    productMode: z.enum(["TILE", "MARBLE"]),
    brand: z.string().trim().min(2, "Select or enter a Brand name").max(80),
    designName: z
      .string()
      .trim()
      .min(2, "Enter a Design / Color name (at least 2 chars)")
      .max(120),
    bodyType: z.enum([
      "Ceramic",
      "GVT",
      "PGVT",
      "Double Charge",
      "Full Body",
      "Indian Marble",
      "Italian Marble"
    ]),
    application: z.enum([
      "Floor & Wall",
      "Wall Only",
      "Floor Only",
      "Parking / Outdoor",
      "Cool Roof",
      "Steps & Risers"
    ]),
    finish: z.enum([
      "Matte",
      "Glossy",
      "Anti-Skid",
      "Sugar",
      "Carving",
      "Wood",
      "Polished"
    ]),
    sizeMm: z.string().trim().min(3).max(40),
    sizeFt: z.string().trim().min(2).max(40),
    thicknessMm: z.coerce.number().min(3).max(50).default(9),
    pricePerSqFt: z.coerce
      .number()
      .positive("Enter Price per Sq. Ft. (₹)")
      .max(100_000),
    gstIncluded: z.boolean().default(true),
    // Tile fields
    sqFtPerBox: z.coerce.number().min(1).max(200).optional(),
    piecesPerBox: z.coerce.number().int().min(1).max(100).optional(),
    weightPerBoxKg: z.coerce.number().min(0).max(250).optional(),
    stockBoxes: z.coerce.number().int().min(0).max(1_000_000).optional(),
    batchCode: z.string().trim().max(60).optional().nullable(),
    shadeVariation: z.enum(["V1", "V2", "V3", "V4"]).optional(),
    conceptGroupId: z.string().trim().max(80).optional().nullable(),
    conceptRole: z
      .enum(["Light", "Dark", "Highlighter", "Floor"])
      .optional()
      .nullable(),
    // Marble fields
    lotNumber: z.string().trim().max(60).optional().nullable(),
    availableLotSqFt: z.coerce.number().min(0).max(1_000_000).optional(),
    avgSlabSqFt: z.coerce.number().min(5).max(500).optional(),
    origin: z.enum(["Indian", "Italian / Imported"]).optional(),
    // Media & logistics
    flatImageBase64: z.string().optional(),
    flatImageUrl: z.string().trim().max(500).optional(),
    roomViewImageBase64: z.string().optional(),
    removeRoomViewImage: z.boolean().optional(),
    extraImagesBase64: z.array(z.string()).max(3).optional(),
    deliveryRadiusKm: z.coerce.number().int().min(1).max(1000).default(30),
    deliveryEta: z.string().trim().min(2).max(40).default("Same / Next Day"),
    inStock: z.boolean().default(true),
    isUpdate: z.boolean().optional()
  })
  .superRefine((data, ctx) => {
    if (data.productMode === "TILE") {
      if (!data.sqFtPerBox || data.sqFtPerBox <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["sqFtPerBox"],
          message: "Enter Sq. Ft. per Box for tiles"
        });
      }
      if (!data.piecesPerBox || data.piecesPerBox < 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["piecesPerBox"],
          message: "Enter Pieces per Box for tiles"
        });
      }
      if (data.stockBoxes === undefined || data.stockBoxes < 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["stockBoxes"],
          message: "Enter Boxes in Stock"
        });
      }
    } else {
      if (!data.lotNumber || !data.lotNumber.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["lotNumber"],
          message: "Enter Lot / Block Number for marble slabs"
        });
      }
      if (data.availableLotSqFt === undefined || data.availableLotSqFt < 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["availableLotSqFt"],
          message: "Enter Available Lot Sq. Ft."
        });
      }
    }

    if (!data.isUpdate && !data.flatImageBase64 && !data.flatImageUrl) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["flatImageBase64"],
        message: "Upload a Flat Tile/Slab photo"
      });
    }
  });

export type SellerTileMarbleProductInput = z.infer<
  typeof sellerTileMarbleProductSchema
>;

export const sellerTileMarbleQuickUpdateSchema = z.object({
  pricePerSqFt: z.coerce.number().positive().max(100_000).optional(),
  stockBoxes: z.coerce.number().int().min(0).max(1_000_000).optional(),
  availableLotSqFt: z.coerce.number().min(0).max(1_000_000).optional(),
  gstIncluded: z.boolean().optional(),
  isActive: z.boolean().optional()
});

export type SellerTileMarbleQuickUpdateInput = z.infer<
  typeof sellerTileMarbleQuickUpdateSchema
>;
