import { useEffect, useMemo, useRef, useState } from "react";
import {
  Calculator,
  CalendarCheck,
  Check,
  MapPin,
  Plus,
  Search,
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
import type { SellerProductListing } from "../../services/api";
import {
  CEMENT_DEFAULT_GST_PERCENT,
  CEMENT_MASTER_BRANDS,
  defaultCementBulkSlabs,
  findMasterCementBrandBySlug,
  getDefaultOpc53PriceForBrand,
  isBatchDateFresh,
  normalizeCementBulkSlabs,
  type CementBrandTier,
  type CementGrade,
  type CementPackaging,
  type CementPackagingSupport,
  type CementUnloadingMode,
  type SellerCementListingInput
} from "../../types/cement";
import { ImageCropModal } from "./ImageCropModal";
import { cn } from "../../lib/utils";

interface VariantFormRow {
  grade: CementGrade;
  name: string;
  isCode: string;
  bestFor: string;
  stageTags: Array<"rcc" | "brickwork" | "waterproof">;
  basePricePerBagInr: number;
  laminatedExtraPerBagInr: number;
  packagingSupport: CementPackagingSupport;
  defaultPackaging: CementPackaging;
  stockBags: number;
  minOrderBags: number;
  isActive: boolean;
}

interface BulkSlabRowState {
  minBags: number;
  maxBags: number | null;
  discountPerBagInr: number;
  label: string;
}

interface CementSellerConfiguratorProps {
  editingListing?: SellerProductListing | null;
  storeCity?: string;
  hasStoreCoords?: boolean;
  isSaving: boolean;
  errorMessage?: string | null;
  onCancel: () => void;
  onSubmit: (payload: SellerCementListingInput) => Promise<void> | void;
}

const DELIVERY_RADIUS_PRESETS = [5, 10, 25, 50, 100] as const;

function buildInitialRows(
  brandSlug: string,
  editingListing?: SellerProductListing | null
): VariantFormRow[] {
  const existing = editingListing?.product?.cementMetadata;
  if (existing && existing.brand_slug === brandSlug && existing.variants.length > 0) {
    return existing.variants.map((v) => ({
      grade: v.grade,
      name: v.name,
      isCode: v.is_code,
      bestFor: v.best_for,
      stageTags: v.stage_tags,
      basePricePerBagInr: v.base_price_per_bag_inr,
      laminatedExtraPerBagInr: v.laminated_extra_per_bag_inr,
      packagingSupport: v.packaging_support,
      defaultPackaging: v.default_packaging,
      stockBags: v.stock_bags,
      minOrderBags: v.min_order_bags,
      isActive: v.is_active !== false
    }));
  }

  const master =
    findMasterCementBrandBySlug(brandSlug) ?? CEMENT_MASTER_BRANDS[0];
  return master.variants.map((v) => ({
    grade: v.grade,
    name: v.name,
    isCode: v.is_code,
    bestFor: v.best_for,
    stageTags: v.stage_tags,
    basePricePerBagInr: v.base_price_per_bag_inr,
    laminatedExtraPerBagInr: v.laminated_extra_per_bag_inr,
    packagingSupport: v.packaging_support,
    defaultPackaging: v.default_packaging,
    stockBags: v.stock_bags,
    minOrderBags: v.min_order_bags,
    isActive: v.is_active !== false
  }));
}

export function CementSellerConfigurator({
  editingListing,
  storeCity,
  hasStoreCoords = true,
  isSaving,
  errorMessage,
  onCancel,
  onSubmit
}: CementSellerConfiguratorProps) {
  const existingMeta = editingListing?.product?.cementMetadata;
  const defaultBrand =
    findMasterCementBrandBySlug(existingMeta?.brand_slug ?? "ultratech-cement") ??
    CEMENT_MASTER_BRANDS[0];

  const [brandSearch, setBrandSearch] = useState("");
  const [selectedBrandSlug, setSelectedBrandSlug] = useState(
    existingMeta?.brand_slug ?? defaultBrand.slug
  );
  const [baseBagPrice, setBaseBagPrice] = useState<string>(
    String(existingMeta?.base_bag_price_inr ?? getDefaultOpc53PriceForBrand(defaultBrand))
  );
  const [gstIncluded, setGstIncluded] = useState<boolean>(
    existingMeta?.gst_included ?? true
  );
  const [gstPercent, setGstPercent] = useState<string>(
    String(existingMeta?.gst_percent ?? CEMENT_DEFAULT_GST_PERCENT)
  );
  const [moqBags, setMoqBags] = useState<string>(
    String(existingMeta?.moq_bags ?? defaultBrand.moq_bags)
  );
  const [batchDate, setBatchDate] = useState<string>(
    existingMeta?.batch_date ?? defaultBrand.batch_date
  );
  const [unloadingMode, setUnloadingMode] = useState<CementUnloadingMode>(
    existingMeta?.unloading?.mode ?? "included"
  );
  const [unloadingChargePerBag, setUnloadingChargePerBag] = useState<string>(
    String(existingMeta?.unloading?.charge_per_bag_inr ?? 3)
  );
  const [upperFloorExtraPerBag, setUpperFloorExtraPerBag] = useState<string>(
    String(existingMeta?.unloading?.upper_floor_extra_per_bag_inr ?? 4)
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
        minBags: s.min_bags,
        maxBags: s.max_bags ?? null,
        discountPerBagInr: s.discount_per_bag_inr,
        label: s.label
      }));
    }
    return defaultCementBulkSlabs().map((s) => ({
      minBags: s.min_bags,
      maxBags: s.max_bags ?? null,
      discountPerBagInr: s.discount_per_bag_inr,
      label: s.label
    }));
  });

  const [rows, setRows] = useState<VariantFormRow[]>(() =>
    buildInitialRows(existingMeta?.brand_slug ?? defaultBrand.slug, editingListing)
  );

  const [imageBase64, setImageBase64] = useState<string | undefined>(undefined);
  const [imagePreview, setImagePreview] = useState<string | null>(
    editingListing?.product?.images?.[0]?.url ?? null
  );
  const [rawImage, setRawImage] = useState<string | null>(null);
  const [showCropModal, setShowCropModal] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedBrand = useMemo(
    () => findMasterCementBrandBySlug(selectedBrandSlug) ?? defaultBrand,
    [selectedBrandSlug, defaultBrand]
  );

  const filteredBrands = useMemo(() => {
    const q = brandSearch.trim().toLowerCase();
    if (!q) return CEMENT_MASTER_BRANDS;
    return CEMENT_MASTER_BRANDS.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        b.manufacturer.toLowerCase().includes(q) ||
        b.origin_region.toLowerCase().includes(q)
    );
  }, [brandSearch]);

  const handleSelectBrand = (slug: string) => {
    setSelectedBrandSlug(slug);
    const brand = findMasterCementBrandBySlug(slug);
    if (!brand) return;
    setBaseBagPrice(String(getDefaultOpc53PriceForBrand(brand)));
    setMoqBags(String(brand.moq_bags));
    setRows(buildInitialRows(slug, null));
  };

  useEffect(() => {
    if (
      filteredBrands.length > 0 &&
      !filteredBrands.some((b) => b.slug === selectedBrandSlug)
    ) {
      handleSelectBrand(filteredBrands[0].slug);
    }
  }, [filteredBrands, selectedBrandSlug]);

  const handleAutoCalculatePrices = () => {
    const effectiveOpcPrice = Math.max(100, Math.round(Number(baseBagPrice) || 300));

    setRows((prev) =>
      prev.map((row) => {
        const offset =
          row.grade === "OPC 53"
            ? 0
            : row.grade === "PPC"
            ? -15
            : row.grade === "PSC"
            ? -10
            : 22;
        return {
          ...row,
          basePricePerBagInr: Math.max(150, effectiveOpcPrice + offset)
        };
      })
    );
  };

  const updateRow = (grade: CementGrade, patch: Partial<VariantFormRow>) => {
    setRows((prev) =>
      prev.map((row) => {
        if (row.grade !== grade) return row;
        const next = { ...row, ...patch };
        if (patch.packagingSupport === "laminated") {
          next.defaultPackaging = "laminated";
        } else if (patch.packagingSupport === "hdpe") {
          next.defaultPackaging = "hdpe";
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
  const isFreshBatch = isBatchDateFresh(batchDate);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (activeRowCount === 0) return;

    const normalizedSlabs = normalizeCementBulkSlabs(
      bulkSlabs
        .filter((s) => s.minBags > 0)
        .map((s) => ({
          min_bags: Math.round(s.minBags),
          max_bags: s.maxBags ? Math.round(s.maxBags) : null,
          discount_per_bag_inr: Math.max(0, Math.round(s.discountPerBagInr)),
          label: s.label.trim()
        }))
    );

    const payload: SellerCementListingInput = {
      brandSlug: selectedBrand.slug,
      brandName: selectedBrand.name,
      tier: selectedBrand.tier as CementBrandTier,
      baseBagPriceInr: Math.max(100, Math.round(Number(baseBagPrice) || 300)),
      gstIncluded,
      gstPercent: Math.min(28, Math.max(0, Number(gstPercent) || 28)),
      moqBags: Math.max(1, Math.round(Number(moqBags) || 10)),
      batchDate,
      unloadingMode,
      unloadingChargePerBagInr:
        unloadingMode === "extra"
          ? Math.max(0, Math.round(Number(unloadingChargePerBag) || 0))
          : 0,
      upperFloorExtraPerBagInr: Math.max(
        0,
        Math.round(Number(upperFloorExtraPerBag) || 4)
      ),
      deliveryRadiusKm: Math.min(
        500,
        Math.max(1, Math.round(Number(deliveryRadiusKm) || 30))
      ),
      description: description.trim() || undefined,
      imageBase64,
      suggestedImageUrl: imageBase64 ? undefined : "/images/pngimages/cement.webp",
      bulkSlabs: normalizedSlabs.map((s) => ({
        minBags: s.min_bags,
        maxBags: s.max_bags ?? null,
        discountPerBagInr: s.discount_per_bag_inr,
        label: s.label
      })),
      variants: rows.map((r) => ({
        grade: r.grade,
        name: r.name,
        isCode: r.isCode,
        bestFor: r.bestFor,
        stageTags: r.stageTags,
        basePricePerBagInr: Math.max(100, Math.round(r.basePricePerBagInr)),
        laminatedExtraPerBagInr: Math.max(0, Math.round(r.laminatedExtraPerBagInr)),
        packagingSupport: r.packagingSupport,
        defaultPackaging: r.defaultPackaging,
        stockBags: Math.max(0, Math.round(r.stockBags)),
        minOrderBags: Math.max(1, Math.round(r.minOrderBags)),
        isActive: r.isActive
      }))
    };

    await onSubmit(payload);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* 1. Brand & Grade Multi-Selector */}
      <section className="space-y-4 rounded-2xl border border-gray-200 bg-gray-50/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-black text-gray-900">
              1. Cement Brand &amp; Available Grades
            </h4>
            <p className="text-xs text-gray-500">
              Select from Tier-1 National or TS/AP Regional brands and toggle grades &amp; bag packaging
            </p>
          </div>
          <span className="rounded-full bg-orange-100 px-2.5 py-0.5 text-[11px] font-bold text-orange-800">
            {selectedBrand.tier === "tier1" ? "Tier-1 National" : "TS & AP Regional"}
          </span>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <label className="block text-xs font-bold uppercase text-gray-700">
              Cement Brand *
            </label>
            <div className="relative">
              <Search
                size={14}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                type="search"
                value={brandSearch}
                onChange={(e) => setBrandSearch(e.target.value)}
                placeholder="Search UltraTech, Bharathi, Maha, NCL..."
                className="h-9 w-full rounded-lg border border-gray-300 bg-white pl-8 pr-3 text-xs font-medium outline-none focus:border-orange-500"
              />
            </div>
            {filteredBrands.length === 0 ? (
              <div className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                <span>No cement brand matching &ldquo;{brandSearch}&rdquo;.</span>
                <button
                  type="button"
                  onClick={() => setBrandSearch("")}
                  className="font-bold text-orange-700 underline"
                >
                  Clear search
                </button>
              </div>
            ) : (
              <select
                value={selectedBrandSlug}
                onChange={(e) => handleSelectBrand(e.target.value)}
                className="block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-bold text-gray-900 shadow-xs focus:border-orange-500 focus:outline-none"
              >
                <optgroup label="Tier-1 National & Premium Brands">
                  {filteredBrands
                    .filter((b) => b.tier === "tier1")
                    .map((b) => (
                      <option key={b.slug} value={b.slug}>
                        {b.name} — {b.manufacturer}
                      </option>
                    ))}
                </optgroup>
                <optgroup label="Popular Regional & Value Brands (TS & AP)">
                  {filteredBrands
                    .filter((b) => b.tier === "regional")
                    .map((b) => (
                      <option key={b.slug} value={b.slug}>
                        {b.name} — {b.origin_region}
                      </option>
                    ))}
                </optgroup>
              </select>
            )}
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold uppercase text-gray-700">
              Grades Stocked (Toggle active rows)
            </label>
            <div className="flex flex-wrap gap-2">
              {rows.map((row) => (
                <button
                  key={row.grade}
                  type="button"
                  onClick={() => updateRow(row.grade, { isActive: !row.isActive })}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-extrabold transition",
                    row.isActive
                      ? "border-orange-500 bg-orange-500 text-white shadow-xs"
                      : "border-gray-300 bg-white text-gray-700 hover:border-orange-400"
                  )}
                >
                  {row.isActive ? <Check size={12} /> : null}
                  <span>{row.grade}</span>
                </button>
              ))}
            </div>
            <p className="text-[11px] text-gray-500">
              Selected grades will appear as multi-grade rows on the buyer ordering page.
            </p>
          </div>
        </div>
      </section>

      {/* 2. Base Bag Price, MOQ & Bulk Slab Table */}
      <section className="space-y-4 rounded-2xl border border-orange-200 bg-gradient-to-r from-orange-50 via-amber-50/50 to-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-500 text-white">
              <Calculator size={16} />
            </div>
            <div>
              <h4 className="text-sm font-black text-gray-900">
                2. Base 50 kg Bag Rate, MOQ &amp; Volume Slab Discounts
              </h4>
              <p className="text-[11px] text-gray-600">
                Auto-fill grade pricing and set tiered discounts (e.g., 50+ bags, 200+ bags)
              </p>
            </div>
          </div>

          <div className="inline-flex rounded-lg border border-orange-200 bg-white p-0.5 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setGstIncluded(true)}
              className={cn(
                "rounded-md px-2.5 py-1 transition",
                gstIncluded ? "bg-orange-500 text-white" : "text-gray-600"
              )}
            >
              Incl. GST
            </button>
            <button
              type="button"
              onClick={() => setGstIncluded(false)}
              className={cn(
                "rounded-md px-2.5 py-1 transition",
                !gstIncluded ? "bg-orange-500 text-white" : "text-gray-600"
              )}
            >
              Excl. GST (+28%)
            </button>
          </div>
        </div>

        {!gstIncluded ? (
          <p className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] font-semibold text-amber-900">
            Excl.-GST bag rates automatically add +{Number(gstPercent) || 28}% GST on the buyer store (e.g. Base OPC 53 ₹{baseBagPrice} → ₹{Math.round((Number(baseBagPrice) || 0) * (1 + (Number(gstPercent) || 28) / 100)).toLocaleString("en-IN")}/bag Incl. GST). Click &ldquo;Auto-Fill Grades&rdquo; to preview updated grade rows below.
          </p>
        ) : null}

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div>
            <label className="block text-[11px] font-bold uppercase text-gray-700">
              Base Bag Price (₹ / 50kg) *
            </label>
            <Input
              required
              type="number"
              min="100"
              value={baseBagPrice}
              onChange={(e) => setBaseBagPrice(e.target.value)}
              className="mt-1 h-9 bg-white font-black"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-gray-700">
              MOQ (Bags) *
            </label>
            <Input
              required
              type="number"
              min="1"
              value={moqBags}
              onChange={(e) => setMoqBags(e.target.value)}
              className="mt-1 h-9 bg-white font-bold"
            />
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
              <span>Auto-Fill Grades</span>
            </button>
          </div>
        </div>

        {/* Volume Discount Slabs */}
        <div className="space-y-2 rounded-xl border border-orange-200/80 bg-white p-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-gray-800">
              <Tag size={13} className="text-orange-500" /> Bulk Slab Discounts (₹/bag off)
            </span>
            <button
              type="button"
              onClick={() =>
                setBulkSlabs((prev) => [
                  ...prev,
                  { minBags: 100, maxBags: null, discountPerBagInr: 15, label: "100+ Bags" }
                ])
              }
              className="inline-flex items-center gap-1 rounded-lg border border-orange-200 bg-orange-50 px-2.5 py-1 text-[11px] font-bold text-orange-700 hover:bg-orange-100"
            >
              <Plus size={12} /> Add Slab
            </button>
          </div>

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
                  placeholder="Label (e.g. 50+ Bags)"
                  className="col-span-4 h-8 rounded-md border border-gray-300 bg-white px-2 font-bold"
                />
                <div className="col-span-3 flex items-center gap-1">
                  <span className="text-[10px] font-bold text-gray-500">Min</span>
                  <input
                    type="number"
                    min={1}
                    value={slab.minBags}
                    onChange={(e) =>
                      setBulkSlabs((prev) =>
                        prev.map((s, i) =>
                          i === idx
                            ? { ...s, minBags: parseInt(e.target.value || "1", 10) || 1 }
                            : s
                        )
                      )
                    }
                    className="h-8 w-full rounded-md border border-gray-300 bg-white px-2 font-bold"
                  />
                </div>
                <div className="col-span-4 flex items-center gap-1">
                  <span className="text-[10px] font-bold text-gray-500">Off ₹</span>
                  <input
                    type="number"
                    min={0}
                    value={slab.discountPerBagInr}
                    onChange={(e) =>
                      setBulkSlabs((prev) =>
                        prev.map((s, i) =>
                          i === idx
                            ? {
                                ...s,
                                discountPerBagInr:
                                  parseInt(e.target.value || "0", 10) || 0
                              }
                            : s
                        )
                      )
                    }
                    className="h-8 w-full rounded-md border border-gray-300 bg-white px-2 font-black text-emerald-700"
                  />
                  <span className="text-[10px] font-bold text-gray-500">/bag</span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setBulkSlabs((prev) => prev.filter((_, i) => i !== idx))
                  }
                  aria-label="Remove slab"
                  className="col-span-1 flex h-8 items-center justify-center rounded-md text-gray-400 hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Grade & Packaging Matrix */}
      <section className="space-y-3">
        <div>
          <h4 className="text-sm font-black text-gray-900">
            3. Grade &amp; Packaging Pricing Matrix ({activeRowCount} of {rows.length} active)
          </h4>
        </div>

        {/* Mobile Cards (< md) */}
        <div className="space-y-2.5 md:hidden">
          {rows.map((row) => (
            <div
              key={row.grade}
              className={cn(
                "rounded-xl border p-3 transition",
                row.isActive
                  ? "border-orange-300 bg-white shadow-xs"
                  : "border-gray-200 bg-gray-100/70 opacity-75"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-sm font-black text-gray-900">{row.name}</span>
                  <span className="block text-[11px] text-gray-500">{row.isCode}</span>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold">
                  <input
                    type="checkbox"
                    checked={row.isActive}
                    onChange={(e) =>
                      updateRow(row.grade, { isActive: e.target.checked })
                    }
                    className="h-4 w-4 accent-orange-500"
                  />
                  <span>{row.isActive ? "Active" : "Off"}</span>
                </label>
              </div>

              {row.isActive ? (
                <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
                  <label>
                    <span className="text-[10px] font-bold text-gray-500">₹ / 50 kg Bag</span>
                    <input
                      type="number"
                      min={100}
                      value={row.basePricePerBagInr}
                      onChange={(e) =>
                        updateRow(row.grade, {
                          basePricePerBagInr: parseInt(e.target.value || "100", 10) || 100
                        })
                      }
                      className="mt-0.5 h-8 w-full rounded-lg border border-gray-300 px-2 font-black text-orange-700"
                    />
                  </label>
                  <label>
                    <span className="text-[10px] font-bold text-gray-500">Packaging Type</span>
                    <select
                      value={row.packagingSupport}
                      onChange={(e) =>
                        updateRow(row.grade, {
                          packagingSupport: e.target.value as CementPackagingSupport
                        })
                      }
                      className="mt-0.5 h-8 w-full rounded-lg border border-gray-300 bg-white px-2 font-bold"
                    >
                      <option value="both">Both (HDPE + Laminated)</option>
                      <option value="hdpe">HDPE Only</option>
                      <option value="laminated">Laminated Only</option>
                    </select>
                  </label>
                  <label>
                    <span className="text-[10px] font-bold text-gray-500">Laminated +₹/bag</span>
                    <input
                      type="number"
                      min={0}
                      value={row.laminatedExtraPerBagInr}
                      onChange={(e) =>
                        updateRow(row.grade, {
                          laminatedExtraPerBagInr: parseInt(e.target.value || "0", 10) || 0
                        })
                      }
                      className="mt-0.5 h-8 w-full rounded-lg border border-gray-300 px-2 font-bold"
                    />
                  </label>
                  <label>
                    <span className="text-[10px] font-bold text-gray-500">Stock (Bags)</span>
                    <input
                      type="number"
                      min={0}
                      value={row.stockBags}
                      onChange={(e) =>
                        updateRow(row.grade, {
                          stockBags: parseInt(e.target.value || "0", 10) || 0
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
                <th className="px-3 py-2.5">Grade &amp; IS Code</th>
                <th className="px-3 py-2.5">Packaging</th>
                <th className="px-3 py-2.5">Rate (₹ / Bag)</th>
                <th className="px-3 py-2.5">Laminated +₹/bag</th>
                <th className="px-3 py-2.5">Stock (Bags)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map((row) => (
                <tr
                  key={row.grade}
                  className={row.isActive ? "bg-white" : "bg-gray-50/70 opacity-60"}
                >
                  <td className="px-3 py-2">
                    <input
                      type="checkbox"
                      aria-label={`Sell ${row.grade}`}
                      checked={row.isActive}
                      onChange={(e) =>
                        updateRow(row.grade, { isActive: e.target.checked })
                      }
                      className="h-4 w-4 accent-orange-500 cursor-pointer"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <div className="font-black text-gray-900">{row.name}</div>
                    <div className="text-[10px] text-gray-500">
                      {row.isCode} • {row.bestFor}
                    </div>
                  </td>
                  <td className="px-3 py-2">
                    <select
                      disabled={!row.isActive}
                      value={row.packagingSupport}
                      onChange={(e) =>
                        updateRow(row.grade, {
                          packagingSupport: e.target.value as CementPackagingSupport
                        })
                      }
                      className="h-8 rounded-lg border border-gray-300 bg-white px-2 font-bold disabled:bg-gray-100"
                    >
                      <option value="both">HDPE + Laminated</option>
                      <option value="hdpe">HDPE Only</option>
                      <option value="laminated">Laminated Only</option>
                    </select>
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      min={100}
                      disabled={!row.isActive}
                      value={row.basePricePerBagInr}
                      onChange={(e) =>
                        updateRow(row.grade, {
                          basePricePerBagInr: parseInt(e.target.value || "100", 10) || 100
                        })
                      }
                      className="h-8 w-24 rounded-lg border border-gray-300 px-2 font-black text-orange-700 disabled:bg-gray-100"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      min={0}
                      disabled={!row.isActive || row.packagingSupport === "hdpe"}
                      value={row.laminatedExtraPerBagInr}
                      onChange={(e) =>
                        updateRow(row.grade, {
                          laminatedExtraPerBagInr: parseInt(e.target.value || "0", 10) || 0
                        })
                      }
                      className="h-8 w-20 rounded-lg border border-gray-300 px-2 font-bold disabled:bg-gray-100"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      min={0}
                      disabled={!row.isActive}
                      value={row.stockBags}
                      onChange={(e) =>
                        updateRow(row.grade, {
                          stockBags: parseInt(e.target.value || "0", 10) || 0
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

      {/* 4. Batch Date, Unloading Terms & Delivery Radius */}
      <section className="grid gap-4 md:grid-cols-2">
        <div className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4">
          <h4 className="flex items-center gap-1.5 text-xs font-black uppercase text-gray-800">
            <CalendarCheck size={14} className="text-orange-500" />
            <span>4. Batch Freshness &amp; Unloading Terms</span>
          </h4>

          <div>
            <div className="flex items-center justify-between">
              <label className="block text-[11px] font-bold uppercase text-gray-700">
                Latest Stock Batch Date *
              </label>
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[10px] font-extrabold",
                  isFreshBatch
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-800"
                )}
              >
                {isFreshBatch ? "Fresh Stock (< 30 Days) ✓" : "> 30 Days Old"}
              </span>
            </div>
            <Input
              required
              type="date"
              value={batchDate}
              onChange={(e) => setBatchDate(e.target.value)}
              className="mt-1 h-9 text-xs font-bold"
            />
          </div>

          <div className="space-y-2 rounded-xl border border-gray-200 bg-gray-50 p-3">
            <span className="block text-[11px] font-bold uppercase text-gray-700">
              Unloading Labor Charge per Bag
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setUnloadingMode("included")}
                className={cn(
                  "rounded-lg border px-3 py-1.5 text-xs font-extrabold",
                  unloadingMode === "included"
                    ? "border-emerald-600 bg-emerald-600 text-white"
                    : "border-gray-200 bg-white text-gray-700"
                )}
              >
                Included
              </button>
              <button
                type="button"
                onClick={() => setUnloadingMode("extra")}
                className={cn(
                  "rounded-lg border px-3 py-1.5 text-xs font-extrabold",
                  unloadingMode === "extra"
                    ? "border-orange-500 bg-orange-500 text-white"
                    : "border-gray-200 bg-white text-gray-700"
                )}
              >
                Extra (₹2–₹5/bag)
              </button>
              {unloadingMode === "extra" ? (
                <div className="flex items-center gap-1">
                  <span className="text-xs font-bold">₹</span>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={unloadingChargePerBag}
                    onChange={(e) => setUnloadingChargePerBag(e.target.value)}
                    className="h-8 w-16 rounded-lg border border-gray-300 bg-white px-2 text-xs font-black"
                  />
                  <span className="text-[11px] text-gray-500">/ bag</span>
                </div>
              ) : null}
            </div>
            <label className="flex items-center justify-between gap-2 pt-1 text-[11px] font-semibold text-gray-600">
              <span>Upper floor shifting surcharge (₹/bag/floor):</span>
              <input
                type="number"
                min={0}
                max={50}
                value={upperFloorExtraPerBag}
                onChange={(e) => setUpperFloorExtraPerBag(e.target.value)}
                className="h-7 w-16 rounded-md border border-gray-300 bg-white px-2 text-center text-xs font-bold"
              />
            </label>
          </div>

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
            <span>Bag Photo &amp; Depot Notes</span>
          </h4>

          <div className="flex items-center gap-3 rounded-xl border border-gray-200 bg-gray-50 p-3">
            <img
              src={imagePreview || "/images/pngimages/cement.webp"}
              alt={selectedBrand.name}
              className="h-16 w-16 rounded-xl border border-gray-200 bg-white object-contain p-1"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-gray-900">
                {selectedBrand.name}
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-lg border border-gray-300 bg-white px-2.5 py-1 text-[11px] font-bold text-gray-700 hover:border-orange-400"
                >
                  <Upload size={11} /> Upload Depot Photo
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
            rows={3}
            maxLength={1000}
            placeholder="Optional depot note: e.g. Direct factory rake arrival, tarpaulin covered dispatch, laminated monsoon bags in stock..."
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs outline-none focus:border-orange-500"
          />

          <div className="flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-[11px] font-semibold text-emerald-900">
            <Truck size={14} className="shrink-0 text-emerald-700" />
            <span>
              Vehicle-fit recommendations (Tata Ace, DCM, 6-Wheeler, 10-Wheeler) are shown automatically to buyers.
            </span>
          </div>
        </div>
      </section>

      {activeRowCount === 0 ? (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800">
          Activate at least one cement grade before saving.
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
            ? "Saving Cement Listing..."
            : editingListing
            ? "Update Cement Listing"
            : "Publish Cement Listing"}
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
