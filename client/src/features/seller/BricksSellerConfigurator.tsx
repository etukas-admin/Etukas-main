import { useMemo, useRef, useState } from "react";
import {
  Calculator,
  Image as ImageIcon,
  MapPin,
  Plus,
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
  Truck,
  Upload,
  X
} from "lucide-react";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import {
  getProductImageUrl,
  type SellerProductListing
} from "../../services/api";
import {
  BRICKS_SUBCATEGORIES,
  buildDefaultVariantsForSubCategory,
  defaultBulkSlabsForSubCategory,
  getBricksSubCategoryInfo,
  type BricksPricingUnit,
  type BricksSubCategory,
  type SellerBricksListingInput,
  type UnloadingChargeMode
} from "../../types/bricks";
import { ImageCropModal } from "./ImageCropModal";
import { cn } from "../../lib/utils";

interface VariantRowState {
  label: string;
  shortLabel: string;
  dimensionsLabel: string;
  thicknessMm?: number;
  blocksPerCbm: number;
  weightPerPieceKg: number;
  pricePerPieceInr: number;
  pricePerCbmInr: number;
  commonUse: string;
  stockQuantity: number;
  minOrderQuantity: number;
  isActive: boolean;
}

interface BulkSlabRowState {
  minQty: number;
  unit: "pieces" | "cbm";
  discountPercent: number;
  label: string;
}

interface BricksSellerConfiguratorProps {
  editingListing?: SellerProductListing | null;
  storeCity?: string;
  hasStoreCoords?: boolean;
  isSaving: boolean;
  errorMessage?: string | null;
  onCancel: () => void;
  onSubmit: (payload: SellerBricksListingInput) => Promise<void> | void;
}

const DELIVERY_RADIUS_PRESETS = [25, 40, 60, 100, 250, 500, 1000] as const;

function buildInitialVariantRows(
  subCategory: BricksSubCategory,
  editingListing?: SellerProductListing | null
): VariantRowState[] {
  const existing = editingListing?.product?.bricksMetadata?.variants;
  if (existing && existing.length > 0 && editingListing?.product?.bricksMetadata?.sub_category === subCategory) {
    return existing.map((v) => ({
      label: v.label,
      shortLabel: v.short_label,
      dimensionsLabel: v.dimensions_label,
      thicknessMm: v.thickness_mm,
      blocksPerCbm: v.blocks_per_cbm,
      weightPerPieceKg: v.weight_per_piece_kg,
      pricePerPieceInr: v.price_per_piece_inr,
      pricePerCbmInr: v.price_per_cbm_inr,
      commonUse: v.common_use,
      stockQuantity: v.stock_quantity,
      minOrderQuantity: v.min_order_quantity ?? 1,
      isActive: v.is_active !== false
    }));
  }

  const defaults = buildDefaultVariantsForSubCategory({
    subCategory,
    slug: subCategory,
    basePiecePriceInr:
      subCategory === "red-clay-bricks"
        ? 10
        : subCategory === "fly-ash-bricks"
        ? 8
        : subCategory === "concrete-blocks"
        ? 42
        : undefined,
    baseCbmPriceInr: subCategory === "aac-blocks" ? 4500 : undefined
  });

  return defaults.map((v) => ({
    label: v.label,
    shortLabel: v.short_label,
    dimensionsLabel: v.dimensions_label,
    thicknessMm: v.thickness_mm,
    blocksPerCbm: v.blocks_per_cbm,
    weightPerPieceKg: v.weight_per_piece_kg,
    pricePerPieceInr: v.price_per_piece_inr,
    pricePerCbmInr: v.price_per_cbm_inr,
    commonUse: v.common_use,
    stockQuantity: v.stock_quantity,
    minOrderQuantity: v.min_order_quantity,
    isActive: v.is_active !== false
  }));
}

export function BricksSellerConfigurator({
  editingListing,
  storeCity,
  hasStoreCoords = true,
  isSaving,
  errorMessage,
  onCancel,
  onSubmit
}: BricksSellerConfiguratorProps) {
  const existingMeta = editingListing?.product?.bricksMetadata;
  const initialSubCategory: BricksSubCategory =
    existingMeta?.sub_category ?? "red-clay-bricks";
  const initialSubInfo = getBricksSubCategoryInfo(initialSubCategory);

  const [subCategory, setSubCategory] =
    useState<BricksSubCategory>(initialSubCategory);
  const [title, setTitle] = useState<string>(
    editingListing?.product?.name ?? ""
  );
  const [originOrBrand, setOriginOrBrand] = useState<string>(
    existingMeta?.origin_or_brand ?? ""
  );
  const [areaName, setAreaName] = useState<string>(
    existingMeta?.area_name ?? storeCity ?? ""
  );
  const [kilnMark, setKilnMark] = useState<string>(
    existingMeta?.kiln_mark ?? ""
  );
  const [isCode, setIsCode] = useState<string>(
    existingMeta?.is_code ?? initialSubInfo.isCode
  );
  const [compressiveStrength, setCompressiveStrength] = useState<string>(
    existingMeta?.compressive_strength_mpa ?? "7.5 MPa"
  );
  const [pricingUnit, setPricingUnit] = useState<BricksPricingUnit>(
    existingMeta?.pricing_unit ?? initialSubInfo.defaultPricingUnit
  );
  const [baseRateInr, setBaseRateInr] = useState<string>(
    String(
      existingMeta
        ? existingMeta.pricing_unit === "cbm"
          ? existingMeta.variants[0]?.price_per_cbm_inr ?? 4500
          : existingMeta.variants[0]?.price_per_piece_inr ?? 10
        : initialSubInfo.defaultPricingUnit === "cbm"
        ? 4500
        : 10
    )
  );
  const [gstPercent, setGstPercent] = useState<string>(
    String(existingMeta?.gst_percent ?? (initialSubCategory === "red-clay-bricks" ? 12 : 18))
  );
  const [gstIncluded, setGstIncluded] = useState<boolean>(
    existingMeta?.gst_included ?? true
  );
  const [moq, setMoq] = useState<string>(
    String(existingMeta?.moq ?? initialSubInfo.defaultMoq)
  );
  const [moqUnit, setMoqUnit] = useState<"Bricks" | "CBM" | "Blocks">(
    existingMeta?.moq_unit ?? initialSubInfo.defaultMoqUnit
  );
  const [unloadingMode, setUnloadingMode] = useState<UnloadingChargeMode>(
    existingMeta?.unloading?.mode ?? "extra"
  );
  const [unloadingChargePer1000, setUnloadingChargePer1000] = useState<string>(
    String(existingMeta?.unloading?.charge_per_1000_bricks_inr ?? 500)
  );
  const [deliveryChargePerBrickPerKm, setDeliveryChargePerBrickPerKm] =
    useState<string>(
      String(existingMeta?.delivery_charge_per_brick_per_km_inr ?? 0)
    );
  const [includeBreakageNote, setIncludeBreakageNote] = useState<boolean>(
    existingMeta ? Boolean(existingMeta.breakage_allowance_note) : initialSubInfo.showBreakageNote
  );
  const [deliveryRadiusKm, setDeliveryRadiusKm] = useState<string>(
    String(editingListing?.deliveryRadiusKm ?? 30)
  );
  const [description, setDescription] = useState<string>(
    editingListing?.product?.description ?? ""
  );

  const [bulkSlabs, setBulkSlabs] = useState<BulkSlabRowState[]>(() => {
    if (existingMeta?.bulk_slabs) {
      return existingMeta.bulk_slabs.map((s) => ({
        minQty: s.min_qty,
        unit: s.unit,
        discountPercent: s.discount_percent,
        label: s.label
      }));
    }
    return defaultBulkSlabsForSubCategory(initialSubCategory).map((s) => ({
      minQty: s.min_qty,
      unit: s.unit,
      discountPercent: s.discount_percent,
      label: s.label
    }));
  });

  const [rows, setRows] = useState<VariantRowState[]>(() =>
    buildInitialVariantRows(initialSubCategory, editingListing)
  );

  const [imageBase64, setImageBase64] = useState<string | undefined>(undefined);
  const [imagePreview, setImagePreview] = useState<string | null>(() => {
    const firstImg = editingListing?.product?.images?.[0];
    if (!firstImg) return null;
    if (firstImg.url?.trim() === "/images/pngimages/bricks-blocks.webp") return null;
    const resolved = getProductImageUrl(
      firstImg,
      editingListing?.product?.id,
      ""
    );
    return resolved || null;
  });
  const [rawImage, setRawImage] = useState<string | null>(null);
  const [showCropModal, setShowCropModal] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSubCategoryChange = (nextSub: BricksSubCategory) => {
    setSubCategory(nextSub);
    const info = getBricksSubCategoryInfo(nextSub);
    setIsCode(info.isCode);
    setPricingUnit(info.defaultPricingUnit);
    setMoq(String(info.defaultMoq));
    setMoqUnit(info.defaultMoqUnit);
    setIncludeBreakageNote(info.showBreakageNote);
    setGstPercent(nextSub === "red-clay-bricks" ? "12" : "18");

    if (!editingListing) {
      const defaultRate =
        nextSub === "aac-blocks"
          ? 4500
          : nextSub === "concrete-blocks"
          ? 42
          : nextSub === "fly-ash-bricks"
          ? 8
          : 10;
      setBaseRateInr(String(defaultRate));
      setCompressiveStrength(
        nextSub === "aac-blocks" || nextSub === "concrete-blocks"
          ? "4.0 – 5.0 MPa"
          : "7.5 MPa"
      );
      setUnloadingMode(
        nextSub === "aac-blocks" ? "included" : "extra"
      );
      setUnloadingChargePer1000(
        nextSub === "concrete-blocks" ? "1000" : nextSub === "aac-blocks" ? "0" : "500"
      );
    }

    setBulkSlabs(
      defaultBulkSlabsForSubCategory(nextSub).map((s) => ({
        minQty: s.min_qty,
        unit: s.unit,
        discountPercent: s.discount_percent,
        label: s.label
      }))
    );
    setRows(buildInitialVariantRows(nextSub, null));
  };

  const handleAutoCalculatePrices = () => {
    const effectiveRate = Math.max(1, Number(baseRateInr) || 1);

    setRows((prev) =>
      prev.map((row, idx) => {
        if (pricingUnit === "cbm") {
          const cbmPrice = Math.round(effectiveRate);
          const pcPrice =
            Math.round((cbmPrice / Math.max(1, row.blocksPerCbm)) * 100) / 100;
          return {
            ...row,
            pricePerCbmInr: cbmPrice,
            pricePerPieceInr: Math.max(1, pcPrice)
          };
        }

        // Piece pricing: keep slight multiplier on thicker rows for concrete blocks / 3.5" bricks
        const factor =
          subCategory === "concrete-blocks"
            ? idx === 0
              ? 0.85
              : idx === 1
              ? 1
              : idx === 2
              ? 1.24
              : 1.38
            : idx === 1 && subCategory !== "aac-blocks"
            ? 1.12
            : 1;
        const pcPrice = Math.max(1, Math.round(effectiveRate * factor * 10) / 10);
        const cbmPrice = Math.round(pcPrice * row.blocksPerCbm);
        return {
          ...row,
          pricePerPieceInr: pcPrice,
          pricePerCbmInr: cbmPrice
        };
      })
    );
  };

  const updateRow = (label: string, patch: Partial<VariantRowState>) => {
    setRows((prev) =>
      prev.map((row) => {
        if (row.label !== label) return row;
        const next = { ...row, ...patch };
        if (patch.pricePerPieceInr !== undefined) {
          next.pricePerCbmInr = Math.round(
            Math.max(0.5, patch.pricePerPieceInr) * next.blocksPerCbm
          );
        } else if (patch.pricePerCbmInr !== undefined) {
          next.pricePerPieceInr =
            Math.round(
              (Math.max(1, patch.pricePerCbmInr) / Math.max(1, next.blocksPerCbm)) *
                100
            ) / 100;
        }
        return next;
      })
    );
  };

  const handleImageFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    setImageError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setImageError("Only JPG, PNG, or WebP images are allowed.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setImageError("Image must be under 10 MB before cropping.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setRawImage(reader.result as string);
      setShowCropModal(true);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const activeRowCount = rows.filter((r) => r.isActive).length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (activeRowCount === 0) return;

    const payload: SellerBricksListingInput = {
      subCategory,
      title: title.trim(),
      originOrBrand: originOrBrand.trim(),
      areaName: areaName.trim() || undefined,
      kilnMark: kilnMark.trim() || undefined,
      isCode: isCode.trim() || "IS 1077",
      compressiveStrengthMpa: compressiveStrength.trim() || "7.5 MPa",
      pricingUnit,
      baseRateInr: Math.max(1, Number(baseRateInr) || 1),
      gstPercent: Math.min(28, Math.max(0, Number(gstPercent) || 12)),
      gstIncluded,
      moq: Math.max(1, Number(moq) || 1),
      moqUnit,
      unloadingMode,
      unloadingChargePer1000Inr:
        unloadingMode === "extra"
          ? Math.max(0, Math.round(Number(unloadingChargePer1000) || 0))
          : 0,
      deliveryChargePerBrickPerKmInr: Math.min(
        1000,
        Math.max(0, Number(deliveryChargePerBrickPerKm) || 0)
      ),
      includeBreakageNote,
      deliveryRadiusKm: Math.min(
        5000,
        Math.max(1, Math.round(Number(deliveryRadiusKm) || 30))
      ),
      description: description.trim() || undefined,
      imageBase64,
      suggestedImageUrl: undefined,
      bulkSlabs: bulkSlabs
        .filter((s) => s.minQty > 0 && s.discountPercent > 0 && s.label.trim())
        .map((s) => ({
          minQty: Number(s.minQty),
          unit: s.unit,
          discountPercent: Number(s.discountPercent),
          label: s.label.trim()
        })),
      variants: rows.map((r) => ({
        label: r.label,
        shortLabel: r.shortLabel,
        dimensionsLabel: r.dimensionsLabel,
        thicknessMm: r.thicknessMm,
        blocksPerCbm: r.blocksPerCbm,
        weightPerPieceKg: r.weightPerPieceKg,
        pricePerPieceInr: Math.max(0.5, Number(r.pricePerPieceInr)),
        pricePerCbmInr: Math.max(1, Math.round(r.pricePerCbmInr)),
        commonUse: r.commonUse,
        stockQuantity: Math.max(0, Math.round(r.stockQuantity)),
        minOrderQuantity: Math.max(1, Math.round(r.minOrderQuantity)),
        isActive: r.isActive
      }))
    };

    await onSubmit(payload);
  };

  const isBlockSubCat =
    subCategory === "aac-blocks" || subCategory === "concrete-blocks";
  const areaTrimmed = areaName.trim();
  const canAppendAreaToTitle =
    Boolean(areaTrimmed) &&
    !title.toLowerCase().includes(areaTrimmed.toLowerCase());
  const deliveryRateNum = Math.max(0, Number(deliveryChargePerBrickPerKm) || 0);

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* 1. Bricks Category & Product Details */}
      <section className="space-y-4 rounded-2xl border border-gray-200 bg-gray-50/70 p-4">
        <div>
          <h4 className="text-sm font-black text-gray-900">
            1. Bricks Category &amp; Product Details
          </h4>
          <p className="text-xs text-gray-500">
            Select a Brick/Block category and include your area name in the product title
          </p>
        </div>

        {/* 5 Core Bricks & Blocks Category Selector */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {BRICKS_SUBCATEGORIES.map((sc) => {
            const active = subCategory === sc.slug;
            return (
              <button
                key={sc.slug}
                type="button"
                onClick={() => handleSubCategoryChange(sc.slug)}
                className={cn(
                  "rounded-xl border p-2.5 text-left transition",
                  active
                    ? "border-orange-500 bg-orange-50 ring-2 ring-orange-500/20"
                    : "border-gray-200 bg-white hover:border-gray-300"
                )}
              >
                <span
                  className={cn(
                    "block text-xs font-black",
                    active ? "text-orange-700" : "text-gray-900"
                  )}
                >
                  {sc.shortName}
                </span>
                <span className="block text-[10px] font-semibold text-gray-500">
                  {sc.isCode}
                </span>
              </button>
            );
          })}
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <div className="flex items-center justify-between gap-2">
              <label className="block text-xs font-bold uppercase text-gray-700">
                Product Title (Include Area Name) *
              </label>
              {canAppendAreaToTitle ? (
                <button
                  type="button"
                  onClick={() =>
                    setTitle((prev) =>
                      prev.trim()
                        ? `${prev.trim()} - ${areaTrimmed}`
                        : `${areaTrimmed} ${getBricksSubCategoryInfo(subCategory).shortName}`
                    )
                  }
                  className="text-[10px] font-extrabold text-orange-700 hover:underline"
                >
                  + Add &ldquo;{areaTrimmed}&rdquo; to Title
                </button>
              ) : null}
            </div>
            <Input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={`e.g. ${areaTrimmed || "Kakinada"} 1st Class ${getBricksSubCategoryInfo(subCategory).shortName}`}
              className="mt-1 h-9 bg-white text-xs font-bold"
            />
            <p className="mt-1 text-[10px] text-gray-500">
              Tip: Add your area/locality name in the title so nearby buyers recognize your kiln or yard.
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-gray-700">
              Area / Kiln Location
            </label>
            <Input
              value={areaName}
              onChange={(e) => setAreaName(e.target.value)}
              placeholder="e.g. Kakinada, Vijayawada, Patancheru"
              className="mt-1 h-9 bg-white text-xs font-bold"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-gray-700">
              Brand / Kiln / Yard Name *
            </label>
            <Input
              required
              value={originOrBrand}
              onChange={(e) => setOriginOrBrand(e.target.value)}
              placeholder="e.g. Sri Lakshmi Kilns, UltraTech, or Own Yard"
              className="mt-1 h-9 bg-white text-xs font-bold"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-[11px] font-bold uppercase text-gray-700">
                Kiln Mark
              </label>
              <Input
                value={kilnMark}
                onChange={(e) => setKilnMark(e.target.value)}
                placeholder="e.g. SLK"
                className="mt-1 h-9 bg-white text-xs font-bold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-gray-700">
                IS Code *
              </label>
              <Input
                required
                value={isCode}
                onChange={(e) => setIsCode(e.target.value)}
                className="mt-1 h-9 bg-white text-xs font-bold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-gray-700">
                Strength
              </label>
              <Input
                value={compressiveStrength}
                onChange={(e) => setCompressiveStrength(e.target.value)}
                placeholder="7.5 MPa"
                className="mt-1 h-9 bg-white text-xs font-bold"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 2. Base Rate, MOQ, Bulk Discounts & Unloading Labor Charges */}
      <section className="space-y-4 rounded-2xl border border-orange-200 bg-gradient-to-r from-orange-50 via-amber-50/50 to-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-500 text-white">
              <Calculator size={16} />
            </div>
            <div>
              <h4 className="text-sm font-black text-gray-900">
                2. Base Rate, MOQ, Bulk Discounts &amp; Unloading Charges
              </h4>
              <p className="text-[11px] text-gray-600">
                Set ₹/pc or ₹/CBM base rate, MOQ, volume slab discounts, and unloading labor policy
              </p>
            </div>
          </div>

          <div className="inline-flex rounded-lg border border-orange-200 bg-white p-0.5 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setPricingUnit("piece")}
              className={cn(
                "rounded-md px-2.5 py-1 transition",
                pricingUnit === "piece" ? "bg-orange-500 text-white" : "text-gray-600"
              )}
            >
              Rate in ₹ / Piece
            </button>
            <button
              type="button"
              onClick={() => setPricingUnit("cbm")}
              className={cn(
                "rounded-md px-2.5 py-1 transition",
                pricingUnit === "cbm" ? "bg-orange-500 text-white" : "text-gray-600"
              )}
            >
              Rate in ₹ / CBM
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div>
            <label className="block text-[11px] font-bold uppercase text-gray-700">
              Base Rate (₹ / {pricingUnit === "cbm" ? "CBM" : "Piece"}) *
            </label>
            <Input
              required
              type="number"
              min="1"
              step="0.5"
              value={baseRateInr}
              onChange={(e) => setBaseRateInr(e.target.value)}
              className="mt-1 h-9 bg-white font-black"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase text-gray-700">
              MOQ *
            </label>
            <Input
              required
              type="number"
              min="1"
              value={moq}
              onChange={(e) => setMoq(e.target.value)}
              className="mt-1 h-9 bg-white font-bold"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase text-gray-700">
              MOQ Unit
            </label>
            <select
              value={moqUnit}
              onChange={(e) =>
                setMoqUnit(e.target.value as "Bricks" | "CBM" | "Blocks")
              }
              className="mt-1 h-9 w-full rounded-md border border-gray-300 bg-white px-2 text-xs font-bold text-gray-800"
            >
              <option value="Bricks">Bricks</option>
              <option value="CBM">CBM</option>
              <option value="Blocks">Blocks</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase text-gray-700">
              GST (%)
            </label>
            <Input
              type="number"
              min="0"
              max="28"
              value={gstPercent}
              onChange={(e) => setGstPercent(e.target.value)}
              className="mt-1 h-9 bg-white font-bold"
            />
          </div>

          <div className="flex items-end">
            <button
              type="button"
              onClick={handleAutoCalculatePrices}
              className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-gray-900 px-3 text-xs font-extrabold text-white transition hover:bg-black"
            >
              <Sparkles size={13} className="text-amber-300" />
              <span>Auto-Fill Rates</span>
            </button>
          </div>
        </div>

        {/* Unloading Labor Charges Toggle + Breakage Note */}
        <div className="grid gap-3 rounded-xl border border-orange-200/80 bg-white p-3 md:grid-cols-2">
          <div>
            <span className="block text-xs font-extrabold text-gray-800">
              Unloading Labor Charges
            </span>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setUnloadingMode("included")}
                className={cn(
                  "rounded-lg border px-3 py-1.5 text-xs font-extrabold transition",
                  unloadingMode === "included"
                    ? "border-emerald-600 bg-emerald-600 text-white"
                    : "border-gray-200 bg-gray-50 text-gray-700"
                )}
              >
                Included in Price
              </button>
              <button
                type="button"
                onClick={() => setUnloadingMode("extra")}
                className={cn(
                  "rounded-lg border px-3 py-1.5 text-xs font-extrabold transition",
                  unloadingMode === "extra"
                    ? "border-orange-500 bg-orange-500 text-white"
                    : "border-gray-200 bg-gray-50 text-gray-700"
                )}
              >
                Extra per 1,000 bricks
              </button>
              {unloadingMode === "extra" ? (
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-gray-600">₹</span>
                  <input
                    type="number"
                    min={0}
                    step={50}
                    value={unloadingChargePer1000}
                    onChange={(e) => setUnloadingChargePer1000(e.target.value)}
                    className="h-8 w-24 rounded-lg border border-gray-300 px-2 text-xs font-black"
                  />
                  <span className="text-[11px] font-semibold text-gray-500">
                    / 1,000 pcs
                  </span>
                </div>
              ) : null}
            </div>
          </div>

          <div className="flex flex-col justify-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-gray-800">
              <input
                type="checkbox"
                checked={gstIncluded}
                onChange={(e) => setGstIncluded(e.target.checked)}
                className="h-4 w-4 accent-orange-500"
              />
              <span>Entered rates are already GST-inclusive</span>
            </label>
            {!gstIncluded ? (
              <p className="rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1.5 text-[11px] font-semibold text-amber-900">
                Ex-kiln rates will automatically include +{Number(gstPercent) || 0}% GST on buyer pages &amp; checkout (e.g.{" "}
                {pricingUnit === "cbm"
                  ? `₹${Math.round((Number(baseRateInr) || 0) * (1 + (Number(gstPercent) || 0) / 100)).toLocaleString("en-IN")}/CBM`
                  : `₹${(Math.round((Number(baseRateInr) || 0) * (1 + (Number(gstPercent) || 0) / 100) * 100) / 100).toFixed(2)}/pc`}
                ).
              </p>
            ) : null}
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-gray-800">
              <input
                type="checkbox"
                checked={includeBreakageNote}
                onChange={(e) => setIncludeBreakageNote(e.target.checked)}
                className="h-4 w-4 accent-orange-500"
              />
              <span>Display 2%–5% standard unloading breakage allowance note</span>
            </label>
          </div>

          {/* Delivery Charge by Distance per Brick / Block */}
          <div className="md:col-span-2 rounded-xl border border-orange-200 bg-orange-50/40 p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-1.5 text-xs font-extrabold text-gray-900">
                <Truck size={14} className="text-orange-600" />
                <span>
                  Delivery Charge by Distance (₹ / {isBlockSubCat ? "Block" : "Brick"} / km)
                </span>
              </label>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-black text-orange-700 ring-1 ring-orange-200">
                {deliveryRateNum > 0
                  ? `₹${deliveryRateNum} / ${isBlockSubCat ? "block" : "brick"} / km`
                  : "Free / Included"}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-gray-700">₹</span>
                <Input
                  type="number"
                  min="0"
                  max="1000"
                  step="0.01"
                  value={deliveryChargePerBrickPerKm}
                  onChange={(e) => setDeliveryChargePerBrickPerKm(e.target.value)}
                  placeholder="e.g. 0.10"
                  className="h-9 w-32 bg-white text-xs font-black"
                />
                <span className="text-xs font-semibold text-gray-600">
                  per {isBlockSubCat ? "block" : "brick"} per km
                </span>
              </div>
            </div>
            <p className="text-[11px] text-gray-600">
              {deliveryRateNum > 0 ? (
                <>
                  Displayed to customers in Product Details while ordering. Example: 1,000{" "}
                  {isBlockSubCat ? "blocks" : "bricks"} × 20 km ={" "}
                  <strong className="text-gray-900">
                    ₹{Math.round(1000 * 20 * deliveryRateNum).toLocaleString("en-IN")}
                  </strong>{" "}
                  delivery charge (₹{(20 * deliveryRateNum).toFixed(2)}/
                  {isBlockSubCat ? "block" : "brick"}).
                </>
              ) : (
                "Enter 0 if delivery is included in the unit rate, or enter per-brick per-km transport charge."
              )}
            </p>
          </div>
        </div>

        {/* Bulk Slab Discounts Editor */}
        <div className="rounded-xl border border-orange-200/80 bg-white p-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-gray-800">
              <Tag size={13} className="text-orange-500" />
              Bulk Slab Discounts (e.g. 1,000+ pcs, 3,000+ pcs)
            </span>
            <button
              type="button"
              onClick={() =>
                setBulkSlabs((prev) => [
                  ...prev,
                  {
                    minQty: subCategory === "aac-blocks" ? 15 : 2000,
                    unit: subCategory === "aac-blocks" ? "cbm" : "pieces",
                    discountPercent: 3,
                    label:
                      subCategory === "aac-blocks" ? "15+ CBM Load" : "2,000+ pcs Load"
                  }
                ])
              }
              className="inline-flex items-center gap-1 rounded-lg border border-orange-200 bg-orange-50 px-2.5 py-1 text-[11px] font-bold text-orange-700 hover:bg-orange-100"
            >
              <Plus size={12} /> Add Slab
            </button>
          </div>

          {bulkSlabs.length === 0 ? (
            <p className="text-[11px] text-gray-500">
              No bulk slab discounts added. Click &ldquo;Add Slab&rdquo; to reward large loads.
            </p>
          ) : (
            <div className="space-y-2">
              {bulkSlabs.map((slab, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-12 items-center gap-2 rounded-lg bg-gray-50 p-2 text-xs"
                >
                  <input
                    type="text"
                    value={slab.label}
                    onChange={(e) =>
                      setBulkSlabs((prev) =>
                        prev.map((s, i) =>
                          i === idx ? { ...s, label: e.target.value } : s
                        )
                      )
                    }
                    placeholder="Slab label"
                    className="col-span-4 h-8 rounded-md border border-gray-300 bg-white px-2 font-bold"
                  />
                  <input
                    type="number"
                    min={1}
                    value={slab.minQty}
                    onChange={(e) =>
                      setBulkSlabs((prev) =>
                        prev.map((s, i) =>
                          i === idx
                            ? { ...s, minQty: parseFloat(e.target.value || "1") || 1 }
                            : s
                        )
                      )
                    }
                    className="col-span-3 h-8 rounded-md border border-gray-300 bg-white px-2 font-bold"
                  />
                  <select
                    value={slab.unit}
                    onChange={(e) =>
                      setBulkSlabs((prev) =>
                        prev.map((s, i) =>
                          i === idx
                            ? { ...s, unit: e.target.value as "pieces" | "cbm" }
                            : s
                        )
                      )
                    }
                    className="col-span-2 h-8 rounded-md border border-gray-300 bg-white px-1 font-bold"
                  >
                    <option value="pieces">pcs</option>
                    <option value="cbm">CBM</option>
                  </select>
                  <div className="col-span-2 flex items-center gap-1">
                    <input
                      type="number"
                      min={0.5}
                      max={50}
                      step="0.5"
                      value={slab.discountPercent}
                      onChange={(e) =>
                        setBulkSlabs((prev) =>
                          prev.map((s, i) =>
                            i === idx
                              ? {
                                  ...s,
                                  discountPercent:
                                    parseFloat(e.target.value || "0") || 0
                                }
                              : s
                          )
                        )
                      }
                      className="h-8 w-full rounded-md border border-gray-300 bg-white px-2 font-black text-emerald-700"
                    />
                    <span className="font-bold text-gray-500">%</span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setBulkSlabs((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="col-span-1 flex h-8 items-center justify-center rounded-md text-gray-400 hover:bg-red-50 hover:text-red-600"
                    aria-label="Remove bulk slab"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 3. Size & Thickness Pricing Table */}
      <section className="space-y-3">
        <div>
          <h4 className="text-sm font-black text-gray-900">
            3. Size &amp; Thickness Pricing Table ({activeRowCount} of {rows.length} sizes active)
          </h4>
          <p className="text-[11px] text-gray-500">
            Enable sizes stocked at your kiln/depot and fine-tune per-piece or per-CBM selling rates
          </p>
        </div>

        {/* Mobile Cards (< md) */}
        <div className="space-y-2.5 md:hidden">
          {rows.map((row) => (
            <div
              key={row.label}
              className={cn(
                "rounded-xl border p-3 transition",
                row.isActive
                  ? "border-orange-300 bg-white shadow-xs"
                  : "border-gray-200 bg-gray-100/70 opacity-75"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-sm font-black text-gray-900">{row.label}</span>
                  <span className="block text-[11px] text-gray-500">
                    {row.dimensionsLabel} • {row.blocksPerCbm}/CBM
                  </span>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold">
                  <input
                    type="checkbox"
                    checked={row.isActive}
                    onChange={(e) =>
                      updateRow(row.label, { isActive: e.target.checked })
                    }
                    className="h-4 w-4 accent-orange-500"
                  />
                  <span>{row.isActive ? "Active" : "Off"}</span>
                </label>
              </div>

              {row.isActive ? (
                <div className="mt-2.5 grid grid-cols-3 gap-2 text-xs">
                  <label>
                    <span className="text-[10px] font-bold text-gray-500">₹ / Piece</span>
                    <input
                      type="number"
                      min={0.5}
                      step="0.5"
                      value={row.pricePerPieceInr}
                      onChange={(e) =>
                        updateRow(row.label, {
                          pricePerPieceInr: parseFloat(e.target.value || "1") || 1
                        })
                      }
                      className="mt-0.5 h-8 w-full rounded-lg border border-gray-300 px-2 font-black text-orange-700"
                    />
                  </label>
                  <label>
                    <span className="text-[10px] font-bold text-gray-500">₹ / CBM</span>
                    <input
                      type="number"
                      min={1}
                      value={row.pricePerCbmInr}
                      onChange={(e) =>
                        updateRow(row.label, {
                          pricePerCbmInr: parseInt(e.target.value || "1", 10) || 1
                        })
                      }
                      className="mt-0.5 h-8 w-full rounded-lg border border-gray-300 px-2 font-bold"
                    />
                  </label>
                  <label>
                    <span className="text-[10px] font-bold text-gray-500">Stock (pcs)</span>
                    <input
                      type="number"
                      min={0}
                      value={row.stockQuantity}
                      onChange={(e) =>
                        updateRow(row.label, {
                          stockQuantity: parseInt(e.target.value || "0", 10) || 0
                        })
                      }
                      className="mt-0.5 h-8 w-full rounded-lg border border-gray-300 px-2 font-bold"
                    />
                  </label>
                </div>
              ) : null}
            </div>
          ))}
        </div>

        {/* Desktop Table (md+) */}
        <div className="hidden overflow-x-auto rounded-xl border border-gray-200 bg-white md:block">
          <table className="min-w-[760px] w-full divide-y divide-gray-200 text-left text-xs">
            <thead className="bg-gray-50 font-extrabold uppercase text-gray-600">
              <tr>
                <th className="px-3 py-2.5">Active</th>
                <th className="px-3 py-2.5">Size / Thickness</th>
                <th className="px-3 py-2.5">Pcs / CBM</th>
                <th className="px-3 py-2.5">Wt / Pc (kg)</th>
                <th className="px-3 py-2.5">Rate (₹ / Piece)</th>
                <th className="px-3 py-2.5">Rate (₹ / CBM)</th>
                <th className="px-3 py-2.5">Stock (Pcs)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map((row) => (
                <tr
                  key={row.label}
                  className={row.isActive ? "bg-white" : "bg-gray-50/70 opacity-60"}
                >
                  <td className="px-3 py-2">
                    <input
                      type="checkbox"
                      aria-label={`Sell ${row.label}`}
                      checked={row.isActive}
                      onChange={(e) =>
                        updateRow(row.label, { isActive: e.target.checked })
                      }
                      className="h-4 w-4 accent-orange-500 cursor-pointer"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <div className="font-black text-gray-900">{row.label}</div>
                    <div className="text-[10px] text-gray-500">
                      {row.dimensionsLabel} • {row.commonUse}
                    </div>
                  </td>
                  <td className="px-3 py-2 font-bold text-gray-700">
                    {row.blocksPerCbm}
                  </td>
                  <td className="px-3 py-2 font-bold text-gray-700">
                    {row.weightPerPieceKg}
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      min={0.5}
                      step="0.5"
                      disabled={!row.isActive}
                      value={row.pricePerPieceInr}
                      onChange={(e) =>
                        updateRow(row.label, {
                          pricePerPieceInr: parseFloat(e.target.value || "1") || 1
                        })
                      }
                      className="h-8 w-24 rounded-lg border border-gray-300 px-2 font-black text-orange-700 disabled:bg-gray-100"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      min={1}
                      disabled={!row.isActive}
                      value={row.pricePerCbmInr}
                      onChange={(e) =>
                        updateRow(row.label, {
                          pricePerCbmInr: parseInt(e.target.value || "1", 10) || 1
                        })
                      }
                      className="h-8 w-24 rounded-lg border border-gray-300 px-2 font-bold disabled:bg-gray-100"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      min={0}
                      disabled={!row.isActive}
                      value={row.stockQuantity}
                      onChange={(e) =>
                        updateRow(row.label, {
                          stockQuantity: parseInt(e.target.value || "0", 10) || 0
                        })
                      }
                      className="h-8 w-24 rounded-lg border border-gray-300 px-2 font-bold disabled:bg-gray-100"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 4. Delivery Radius & Photo */}
      <section className="grid gap-4 md:grid-cols-2">
        <div className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4">
          <h4 className="flex items-center gap-1.5 text-xs font-black uppercase text-gray-800">
            <Truck size={14} className="text-orange-500" />
            <span>4. Delivery Radius</span>
          </h4>
          <div className="space-y-2 rounded-xl border border-orange-200 bg-orange-50/50 p-3">
            <div className="flex items-center justify-between text-xs font-bold text-orange-900">
              <span className="flex items-center gap-1">
                <MapPin size={13} className="text-orange-600" /> Delivery Radius (km)
              </span>
              <span>{Number(deliveryRadiusKm) || 30} km</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {DELIVERY_RADIUS_PRESETS.map((km) => (
                <button
                  key={km}
                  type="button"
                  onClick={() => setDeliveryRadiusKm(String(km))}
                  className={cn(
                    "rounded-lg px-2.5 py-1 text-[11px] font-bold transition",
                    Number(deliveryRadiusKm) === km
                      ? "bg-orange-500 text-white"
                      : "border border-orange-200 bg-white text-gray-700"
                  )}
                >
                  {km} km
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 pt-1">
              <Input
                required
                type="number"
                min="1"
                max="5000"
                step="1"
                value={deliveryRadiusKm}
                onChange={(e) => setDeliveryRadiusKm(e.target.value)}
                placeholder="Enter radius (1 - 5000 km)"
                className="h-9 bg-white text-xs font-bold"
              />
              <span className="shrink-0 text-xs font-bold text-gray-700">
                km (supports 500+ km)
              </span>
            </div>
            {!hasStoreCoords && storeCity ? (
              <p className="text-[10px] text-amber-800">
                Using city-level matching for {storeCity} until store GPS coordinates are saved.
              </p>
            ) : null}
          </div>
        </div>

        <div className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4">
          <h4 className="flex items-center gap-1.5 text-xs font-black uppercase text-gray-800">
            <ShieldCheck size={14} className="text-orange-500" />
            <span>Photo &amp; Description</span>
          </h4>

          <div className="flex items-center gap-3 rounded-xl border border-gray-200 bg-gray-50 p-3">
            {imagePreview ? (
              <img
                src={imagePreview}
                alt={title || "Yard photo"}
                className="h-16 w-16 rounded-xl border border-gray-200 bg-white object-cover"
              />
            ) : (
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-dashed border-gray-300 bg-white text-gray-400">
                <ImageIcon size={20} />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-gray-900">
                {originOrBrand || title}
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-lg border border-gray-300 bg-white px-2.5 py-1 text-[11px] font-bold text-gray-700 hover:border-orange-400"
                >
                  <Upload size={11} /> Upload Yard Photo
                </button>
                {imagePreview ? (
                  <button
                    type="button"
                    onClick={() => {
                      setImageBase64(undefined);
                      setImagePreview(null);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2 py-1 text-[11px] font-semibold text-red-600"
                  >
                    <X size={11} /> Reset
                  </button>
                ) : null}
              </div>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={handleImageFileSelect}
            />
          </div>
          {imageError ? (
            <p className="text-xs font-semibold text-red-600">{imageError}</p>
          ) : null}

          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            maxLength={1000}
            placeholder="Optional kiln/plant note: e.g. Wire-cut 1st class chamber bricks, tractor & 6-wheeler tipper available..."
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs outline-none focus:border-orange-500"
          />
        </div>
      </section>

      {activeRowCount === 0 ? (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800">
          Activate at least one size before saving.
        </p>
      ) : null}

      {errorMessage ? (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-xs font-bold text-red-700">
          {errorMessage}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-gray-200 pt-3">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={isSaving || activeRowCount === 0}
          className="bg-orange-500 hover:bg-orange-600"
        >
          {isSaving
            ? "Saving Bricks & Blocks Listing..."
            : editingListing
            ? "Update Bricks & Blocks Listing"
            : "Publish Bricks & Blocks Listing"}
        </Button>
      </div>

      <ImageCropModal
        isOpen={showCropModal}
        imageSrc={rawImage}
        onCropComplete={(cropped) => {
          setImageBase64(cropped);
          setImagePreview(cropped);
          setShowCropModal(false);
        }}
        onCancel={() => setShowCropModal(false)}
      />
    </form>
  );
}
