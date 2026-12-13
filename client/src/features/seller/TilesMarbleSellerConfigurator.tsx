import { useRef, useState } from "react";
import {
  Calculator,
  Image as ImageIcon,
  Layers,
  MapPin,
  ShieldCheck,
  Sparkles,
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
  MARBLE_BODY_TYPES,
  MARBLE_DEFAULT_SIZE_PRESET,
  TILE_BODY_TYPES,
  TILE_CONCEPT_ROLES,
  TILE_MARBLE_APPLICATIONS,
  TILE_MARBLE_BRAND_PRESETS,
  TILE_MARBLE_FINISHES,
  TILE_SHADE_VARIATIONS,
  TILE_SIZE_PRESETS,
  calcTilePricePerBox,
  findTileSizePreset,
  type MarbleOrigin,
  type SellerTileMarbleProductInput,
  type TileConceptRole,
  type TileMarbleApplication,
  type TileMarbleBodyType,
  type TileMarbleFinish,
  type TileMarbleProductMode,
  type TileShadeVariation
} from "../../types/tilesMarbles";
import { ImageCropModal } from "./ImageCropModal";
import { cn } from "../../lib/utils";

interface TilesMarbleSellerConfiguratorProps {
  editingListing?: SellerProductListing | null;
  storeCity?: string;
  hasStoreCoords?: boolean;
  isSaving: boolean;
  errorMessage?: string | null;
  onCancel: () => void;
  onSubmit: (payload: SellerTileMarbleProductInput) => Promise<void> | void;
}

const DELIVERY_RADIUS_PRESETS = [15, 25, 50, 100, 250, 500] as const;

export function TilesMarbleSellerConfigurator({
  editingListing,
  storeCity,
  hasStoreCoords = true,
  isSaving,
  errorMessage,
  onCancel,
  onSubmit
}: TilesMarbleSellerConfiguratorProps) {
  const existingMeta = editingListing?.product?.tileMarbleMetadata ?? null;
  const isEditing = Boolean(editingListing);

  // Section 1: Type, Brand & Design Details
  const [productMode, setProductMode] = useState<TileMarbleProductMode>(
    existingMeta?.productMode ?? "TILE"
  );
  const initialBrand = existingMeta?.brand ?? "Kajaria";
  const isPresetBrand = (TILE_MARBLE_BRAND_PRESETS as readonly string[]).includes(
    initialBrand
  );
  const [brandChip, setBrandChip] = useState<string>(
    isPresetBrand ? initialBrand : "__other__"
  );
  const [customBrand, setCustomBrand] = useState<string>(
    isPresetBrand ? "" : initialBrand
  );
  const [designName, setDesignName] = useState<string>(
    existingMeta?.designName ?? ""
  );
  const [bodyType, setBodyType] = useState<TileMarbleBodyType>(
    existingMeta?.bodyType ?? "Double Charge"
  );
  const [application, setApplication] = useState<TileMarbleApplication>(
    existingMeta?.application ?? "Floor & Wall"
  );
  const [finish, setFinish] = useState<TileMarbleFinish>(
    existingMeta?.finish ?? "Matte"
  );

  // Section 2: Size, Box Coverage & Specs
  const [sizeFt, setSizeFt] = useState<string>(
    existingMeta?.sizeFt ?? "2x4 ft"
  );
  const [sizeMm, setSizeMm] = useState<string>(
    existingMeta?.sizeMm ?? "600x1200"
  );
  const [thicknessMm, setThicknessMm] = useState<string>(
    String(existingMeta?.thicknessMm ?? 9)
  );
  const [sqFtPerBox, setSqFtPerBox] = useState<string>(
    String(existingMeta?.sqFtPerBox ?? 16)
  );
  const [piecesPerBox, setPiecesPerBox] = useState<string>(
    String(existingMeta?.piecesPerBox ?? 2)
  );
  const [weightPerBoxKg, setWeightPerBoxKg] = useState<string>(
    String(existingMeta?.weightPerBoxKg ?? 32)
  );
  const [origin, setOrigin] = useState<MarbleOrigin>(
    existingMeta?.origin ?? "Indian"
  );
  const [shadeVariation, setShadeVariation] = useState<TileShadeVariation>(
    existingMeta?.shadeVariation ?? "V2"
  );
  const [batchCode, setBatchCode] = useState<string>(
    existingMeta?.batchCode ?? ""
  );
  const [conceptGroupId, setConceptGroupId] = useState<string>(
    existingMeta?.conceptGroupId ?? ""
  );
  const [conceptRole, setConceptRole] = useState<TileConceptRole>(
    existingMeta?.conceptRole ?? "Light"
  );

  // Section 3: Rate, Stock & Auto-Calculation
  const [pricePerSqFt, setPricePerSqFt] = useState<string>(
    String(existingMeta?.pricePerSqFt ?? 68)
  );
  const [stockBoxes, setStockBoxes] = useState<string>(
    String(existingMeta?.stockBoxes ?? editingListing?.stockQuantity ?? 120)
  );
  const [lotNumber, setLotNumber] = useState<string>(
    existingMeta?.lotNumber ?? "LOT-402"
  );
  const [availableLotSqFt, setAvailableLotSqFt] = useState<string>(
    String(existingMeta?.availableLotSqFt ?? editingListing?.stockQuantity ?? 1500)
  );
  const [avgSlabSqFt, setAvgSlabSqFt] = useState<string>(
    String(existingMeta?.avgSlabSqFt ?? 50)
  );
  const [deliveryEta, setDeliveryEta] = useState<string>(
    productMode === "TILE" ? "Same / Next Day" : "1-2 Days"
  );
  const [gstIncluded, setGstIncluded] = useState<boolean>(
    existingMeta?.gstIncluded ?? true
  );
  const [inStock, setInStock] = useState<boolean>(
    editingListing ? editingListing.isActive : true
  );

  // Section 4: Delivery Radius & Photos
  const [deliveryRadiusKm, setDeliveryRadiusKm] = useState<string>(
    String(editingListing?.deliveryRadiusKm ?? 30)
  );
  const [flatImageBase64, setFlatImageBase64] = useState<string | undefined>(
    undefined
  );
  const [flatImagePreview, setFlatImagePreview] = useState<string | null>(
    existingMeta?.flatImageUrl
      ? getProductImageUrl(
          { url: existingMeta.flatImageUrl },
          editingListing?.product?.id,
          ""
        ) || null
      : editingListing?.product?.images?.[0]
      ? getProductImageUrl(
          editingListing.product.images[0],
          editingListing.product.id,
          ""
        ) || null
      : null
  );
  const [roomViewImageBase64, setRoomViewImageBase64] = useState<
    string | undefined
  >(undefined);
  const [roomViewPreview, setRoomViewPreview] = useState<string | null>(
    existingMeta?.roomViewImageUrl
      ? getProductImageUrl(
          { url: existingMeta.roomViewImageUrl },
          editingListing?.product?.id,
          ""
        ) || null
      : null
  );
  const [removeRoomViewImage, setRemoveRoomViewImage] = useState(false);
  const [extraImageBase64, setExtraImageBase64] = useState<string | undefined>(
    undefined
  );
  const [extraImagePreview, setExtraImagePreview] = useState<string | null>(
    existingMeta?.extraImages?.[0]
      ? getProductImageUrl(
          { url: existingMeta.extraImages[0] },
          editingListing?.product?.id,
          ""
        ) || null
      : null
  );

  const [cropTarget, setCropTarget] = useState<"flat" | "room" | "extra">("flat");
  const [rawImage, setRawImage] = useState<string | null>(null);
  const [showCropModal, setShowCropModal] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const flatInputRef = useRef<HTMLInputElement>(null);
  const roomInputRef = useRef<HTMLInputElement>(null);
  const extraInputRef = useRef<HTMLInputElement>(null);

  const resolvedBrand =
    brandChip === "__other__" ? customBrand.trim() : brandChip;

  const handleModeSwitch = (nextMode: TileMarbleProductMode) => {
    setProductMode(nextMode);
    setLocalError(null);
    if (nextMode === "MARBLE") {
      if (!MARBLE_BODY_TYPES.includes(bodyType)) {
        setBodyType("Indian Marble");
        setOrigin("Indian");
      }
      if (
        brandChip !== "Indian Marble" &&
        brandChip !== "Italian Marble" &&
        brandChip !== "__other__"
      ) {
        setBrandChip("Indian Marble");
      }
      setFinish("Polished");
      setSizeFt(MARBLE_DEFAULT_SIZE_PRESET.sizeFt);
      setSizeMm(MARBLE_DEFAULT_SIZE_PRESET.sizeMm);
      setThicknessMm(String(MARBLE_DEFAULT_SIZE_PRESET.thicknessMm));
      setDeliveryEta("1-2 Days");
      if (!existingMeta || existingMeta.productMode !== "MARBLE") {
        setPricePerSqFt("280");
      }
    } else {
      if (!TILE_BODY_TYPES.includes(bodyType)) {
        setBodyType("Double Charge");
      }
      if (brandChip === "Indian Marble" || brandChip === "Italian Marble") {
        setBrandChip("Kajaria");
      }
      const preset = findTileSizePreset("2x4 ft") ?? TILE_SIZE_PRESETS[0];
      setSizeFt(preset.sizeFt);
      setSizeMm(preset.sizeMm);
      setThicknessMm(String(preset.thicknessMm));
      setSqFtPerBox(String(preset.sqFtPerBox));
      setPiecesPerBox(String(preset.piecesPerBox));
      setWeightPerBoxKg(String(preset.weightPerBoxKg));
      setDeliveryEta("Same / Next Day");
      if (finish === "Polished") {
        setFinish("Matte");
      }
      if (!existingMeta || existingMeta.productMode !== "TILE") {
        setPricePerSqFt("68");
      }
    }
  };

  const handleSelectTileSizePreset = (presetSizeFt: string) => {
    const preset = findTileSizePreset(presetSizeFt);
    if (!preset) return;
    setSizeFt(preset.sizeFt);
    setSizeMm(preset.sizeMm);
    setSqFtPerBox(String(preset.sqFtPerBox));
    setPiecesPerBox(String(preset.piecesPerBox));
    setWeightPerBoxKg(String(preset.weightPerBoxKg));
    setThicknessMm(String(preset.thicknessMm));
  };

  const handleFileSelect = (
    target: "flat" | "room" | "extra",
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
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
      setCropTarget(target);
      setRawImage(reader.result as string);
      setShowCropModal(true);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    if (!resolvedBrand || resolvedBrand.length < 2) {
      setLocalError("Pick or enter a Brand name.");
      return;
    }
    if (!designName.trim() || designName.trim().length < 2) {
      setLocalError("Enter the Design / Color Name (e.g. Pietra Grey Stone).");
      return;
    }

    const rate = Number(pricePerSqFt) || 0;
    if (rate <= 0) {
      setLocalError("Enter a valid Price per Sq. Ft. (₹).");
      return;
    }

    if (productMode === "TILE") {
      if (!(Number(sqFtPerBox) > 0) || !(Number(piecesPerBox) >= 1)) {
        setLocalError("Enter Sq. Ft. per Box and Pieces per Box.");
        return;
      }
      if (stockBoxes.trim() === "" || Number(stockBoxes) < 0) {
        setLocalError("Enter Boxes in Stock.");
        return;
      }
    } else {
      if (!lotNumber.trim()) {
        setLocalError("Enter Lot / Block Number for marble.");
        return;
      }
      if (availableLotSqFt.trim() === "" || Number(availableLotSqFt) < 0) {
        setLocalError("Enter Available Lot Sq. Ft.");
        return;
      }
    }

    if (
      !isEditing &&
      !flatImageBase64 &&
      !flatImagePreview &&
      !existingMeta?.flatImageUrl
    ) {
      setLocalError("Upload the Flat Tile/Slab Photo before publishing.");
      return;
    }

    const payload: SellerTileMarbleProductInput = {
      productMode,
      brand: resolvedBrand,
      designName: designName.trim(),
      bodyType,
      application,
      finish,
      sizeMm: sizeMm.trim(),
      sizeFt: sizeFt.trim(),
      thicknessMm: Math.max(
        3,
        Number(thicknessMm) || (productMode === "TILE" ? 9 : 18)
      ),
      pricePerSqFt: rate,
      gstIncluded,
      ...(productMode === "TILE"
        ? {
            sqFtPerBox: Number(sqFtPerBox) || 16,
            piecesPerBox: Math.max(1, Math.round(Number(piecesPerBox) || 2)),
            weightPerBoxKg: Math.max(0, Number(weightPerBoxKg) || 30),
            stockBoxes: Math.max(0, Math.round(Number(stockBoxes) || 0)),
            batchCode: batchCode.trim() || null,
            shadeVariation,
            conceptGroupId: conceptGroupId.trim() || null,
            conceptRole: conceptGroupId.trim() ? conceptRole : null
          }
        : {
            lotNumber: lotNumber.trim(),
            availableLotSqFt: Math.max(0, Number(availableLotSqFt) || 0),
            avgSlabSqFt: Math.max(5, Number(avgSlabSqFt) || 50),
            origin
          }),
      flatImageBase64,
      ...(existingMeta?.flatImageUrl && !flatImageBase64
        ? { flatImageUrl: existingMeta.flatImageUrl }
        : {}),
      roomViewImageBase64,
      ...(removeRoomViewImage ? { removeRoomViewImage: true } : {}),
      ...(extraImageBase64 ? { extraImagesBase64: [extraImageBase64] } : {}),
      deliveryRadiusKm: Math.min(
        1000,
        Math.max(1, Math.round(Number(deliveryRadiusKm) || 30))
      ),
      deliveryEta: deliveryEta.trim() || "Same / Next Day",
      inStock,
      isUpdate: isEditing
    };

    await onSubmit(payload);
  };

  const numRate = Math.max(0, Number(pricePerSqFt) || 0);
  const numSqFtBox = Math.max(1, Number(sqFtPerBox) || 16);
  const previewBoxPrice = calcTilePricePerBox(numRate, numSqFtBox);
  const numLotSqFt = Math.max(0, Number(availableLotSqFt) || 0);
  const numAvgSlab = Math.max(10, Number(avgSlabSqFt) || 50);
  const approxLotSlabs = Math.max(0, Math.round(numLotSqFt / numAvgSlab));
  const combinedError = localError || imageError || errorMessage;

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* 1. Product Type, Brand & Design Details */}
      <section className="space-y-4 rounded-2xl border border-gray-200 bg-gray-50/70 p-4">
        <div>
          <h4 className="text-sm font-black text-gray-900">
            1. Product Type, Brand &amp; Design Details
          </h4>
          <p className="text-xs text-gray-500">
            Choose Tile (Box SKU) or Marble (Slab Lot), then tap brand, body type, and finish
          </p>
        </div>

        {/* Mode Selector (Brick Category Card Style) */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => handleModeSwitch("TILE")}
            className={cn(
              "flex items-center gap-3 rounded-xl border p-3 text-left transition",
              productMode === "TILE"
                ? "border-orange-500 bg-orange-50 ring-2 ring-orange-500/20"
                : "border-gray-200 bg-white hover:border-gray-300"
            )}
          >
            <div
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                productMode === "TILE"
                  ? "bg-orange-500 text-white"
                  : "bg-gray-100 text-gray-600"
              )}
            >
              <Layers size={18} />
            </div>
            <div>
              <span
                className={cn(
                  "block text-xs font-black",
                  productMode === "TILE" ? "text-orange-700" : "text-gray-900"
                )}
              >
                Tiles (Sold by Box)
              </span>
              <span className="block text-[10px] font-semibold text-gray-500">
                Ceramic, GVT, PGVT, Double Charge, Parking
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleModeSwitch("MARBLE")}
            className={cn(
              "flex items-center gap-3 rounded-xl border p-3 text-left transition",
              productMode === "MARBLE"
                ? "border-orange-500 bg-orange-50 ring-2 ring-orange-500/20"
                : "border-gray-200 bg-white hover:border-gray-300"
            )}
          >
            <div
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                productMode === "MARBLE"
                  ? "bg-orange-500 text-white"
                  : "bg-gray-100 text-gray-600"
              )}
            >
              <Sparkles size={18} />
            </div>
            <div>
              <span
                className={cn(
                  "block text-xs font-black",
                  productMode === "MARBLE" ? "text-orange-700" : "text-gray-900"
                )}
              >
                Marble (Sold by Slab / Sq. Ft.)
              </span>
              <span className="block text-[10px] font-semibold text-gray-500">
                Indian Makrana, Italian Statuario &amp; Slab Lots
              </span>
            </div>
          </button>
        </div>

        {/* Brand Chips */}
        <div>
          <label className="block text-xs font-bold uppercase text-gray-700">
            Brand / Origin *
          </label>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {TILE_MARBLE_BRAND_PRESETS.map((brand) => (
              <button
                key={brand}
                type="button"
                onClick={() => setBrandChip(brand)}
                className={cn(
                  "rounded-lg border px-2.5 py-1.5 text-xs font-extrabold transition",
                  brandChip === brand
                    ? "border-orange-500 bg-orange-500 text-white"
                    : "border-gray-200 bg-white text-gray-700 hover:border-gray-300"
                )}
              >
                {brand}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setBrandChip("__other__")}
              className={cn(
                "rounded-lg border px-2.5 py-1.5 text-xs font-extrabold transition",
                brandChip === "__other__"
                  ? "border-gray-900 bg-gray-900 text-white"
                  : "border-gray-200 bg-white text-gray-700 hover:border-gray-300"
              )}
            >
              + Other
            </button>
          </div>
          {brandChip === "__other__" ? (
            <Input
              value={customBrand}
              onChange={(e) => setCustomBrand(e.target.value)}
              placeholder="Enter custom Brand / Quarry name"
              className="mt-2 h-9 bg-white text-xs font-bold"
            />
          ) : null}
        </div>

        {/* Design Name & Body / Application / Finish */}
        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <label className="block text-xs font-bold uppercase text-gray-700">
              Design / Color Name *
            </label>
            <Input
              required
              value={designName}
              onChange={(e) => setDesignName(e.target.value)}
              placeholder={
                productMode === "TILE"
                  ? "e.g. Pietra Grey Stone"
                  : "e.g. Statuario White"
              }
              className="mt-1 h-9 bg-white text-xs font-bold"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-gray-700">
              {productMode === "TILE" ? "Tile Body Type" : "Marble Type"}
            </label>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {(productMode === "TILE"
                ? TILE_BODY_TYPES
                : MARBLE_BODY_TYPES
              ).map((bt) => (
                <button
                  key={bt}
                  type="button"
                  onClick={() => {
                    setBodyType(bt);
                    if (bt === "Italian Marble") setOrigin("Italian / Imported");
                    else if (bt === "Indian Marble") setOrigin("Indian");
                  }}
                  className={cn(
                    "rounded-lg border px-2.5 py-1.5 text-[11px] font-extrabold transition",
                    bodyType === bt
                      ? "border-gray-900 bg-gray-900 text-white"
                      : "border-gray-200 bg-white text-gray-700 hover:border-gray-300"
                  )}
                >
                  {bt}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-gray-700">
              Where to Use
            </label>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {TILE_MARBLE_APPLICATIONS.map((app) => (
                <button
                  key={app}
                  type="button"
                  onClick={() => setApplication(app)}
                  className={cn(
                    "rounded-lg border px-2.5 py-1.5 text-[11px] font-extrabold transition",
                    application === app
                      ? "border-orange-500 bg-orange-50 text-orange-700 ring-1 ring-orange-400"
                      : "border-gray-200 bg-white text-gray-700 hover:border-gray-300"
                  )}
                >
                  {app}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-gray-700">
              Surface Finish
            </label>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {TILE_MARBLE_FINISHES.map((fin) => (
                <button
                  key={fin}
                  type="button"
                  onClick={() => setFinish(fin)}
                  className={cn(
                    "rounded-lg border px-2.5 py-1.5 text-[11px] font-extrabold transition",
                    finish === fin
                      ? "border-gray-900 bg-gray-900 text-white"
                      : "border-gray-200 bg-white text-gray-700 hover:border-gray-300"
                  )}
                >
                  {fin}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 2. Size, Coverage & Specifications */}
      <section className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4">
        <div>
          <h4 className="text-sm font-black text-gray-900">
            2. Size, Coverage &amp; Specifications
          </h4>
          <p className="text-[11px] text-gray-500">
            {productMode === "TILE"
              ? "Pick a standard Indian tile size to auto-fill Sq. Ft./Box, Pieces/Box, and Weight (all editable)"
              : "Specify slab origin, dimensions, thickness, and average slab size"}
          </p>
        </div>

        {productMode === "TILE" ? (
          <>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
              {TILE_SIZE_PRESETS.map((preset) => {
                const active = sizeFt === preset.sizeFt;
                return (
                  <button
                    key={preset.sizeFt}
                    type="button"
                    onClick={() => handleSelectTileSizePreset(preset.sizeFt)}
                    className={cn(
                      "rounded-xl border p-2 text-left transition",
                      active
                        ? "border-orange-500 bg-orange-50 ring-2 ring-orange-500/20"
                        : "border-gray-200 bg-gray-50/70 hover:border-gray-300"
                    )}
                  >
                    <span
                      className={cn(
                        "block text-xs font-black",
                        active ? "text-orange-700" : "text-gray-900"
                      )}
                    >
                      {preset.displayFt}
                    </span>
                    <span className="block text-[10px] font-semibold text-gray-500">
                      {preset.sizeMm.replace(/x/gi, "×")} mm
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <label className="block text-[11px] font-bold uppercase text-gray-700">
                  Sq. Ft. / Box *
                </label>
                <Input
                  required
                  type="number"
                  step="0.5"
                  min={1}
                  value={sqFtPerBox}
                  onChange={(e) => setSqFtPerBox(e.target.value)}
                  className="mt-1 h-9 bg-white text-xs font-black"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-gray-700">
                  Pieces / Box *
                </label>
                <Input
                  required
                  type="number"
                  min={1}
                  value={piecesPerBox}
                  onChange={(e) => setPiecesPerBox(e.target.value)}
                  className="mt-1 h-9 bg-white text-xs font-black"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-gray-700">
                  Weight / Box (kg)
                </label>
                <Input
                  type="number"
                  step="0.5"
                  min={1}
                  value={weightPerBoxKg}
                  onChange={(e) => setWeightPerBoxKg(e.target.value)}
                  className="mt-1 h-9 bg-white text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-gray-700">
                  Thickness (mm)
                </label>
                <Input
                  type="number"
                  step="0.5"
                  min={4}
                  value={thicknessMm}
                  onChange={(e) => setThicknessMm(e.target.value)}
                  className="mt-1 h-9 bg-white text-xs font-bold"
                />
              </div>
            </div>

            {/* Compact Optional Shade / Batch / Concept Set Row */}
            <div className="grid gap-3 rounded-xl border border-gray-200 bg-gray-50/70 p-3 md:grid-cols-3">
              <div>
                <label className="block text-[11px] font-bold uppercase text-gray-600">
                  Shade Variation
                </label>
                <div className="mt-1 flex gap-1.5">
                  {TILE_SHADE_VARIATIONS.map((sv) => (
                    <button
                      key={sv.id}
                      type="button"
                      onClick={() => setShadeVariation(sv.id)}
                      className={cn(
                        "flex-1 rounded-lg border py-1.5 text-[11px] font-extrabold",
                        shadeVariation === sv.id
                          ? "border-gray-900 bg-gray-900 text-white"
                          : "border-gray-200 bg-white text-gray-700"
                      )}
                    >
                      {sv.id}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-gray-600">
                  Batch Code (Optional)
                </label>
                <Input
                  value={batchCode}
                  onChange={(e) => setBatchCode(e.target.value)}
                  placeholder="e.g. KAJ-26B"
                  className="mt-1 h-8 bg-white text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-gray-600">
                  Wall Concept Set (Optional)
                </label>
                <div className="mt-1 flex gap-1.5">
                  <Input
                    value={conceptGroupId}
                    onChange={(e) => setConceptGroupId(e.target.value)}
                    placeholder="Set ID (e.g. carrara-set)"
                    className="h-8 flex-1 bg-white text-xs font-bold"
                  />
                  {conceptGroupId.trim() ? (
                    <select
                      value={conceptRole}
                      onChange={(e) =>
                        setConceptRole(e.target.value as TileConceptRole)
                      }
                      className="h-8 rounded-md border border-gray-300 bg-white px-2 text-xs font-bold"
                    >
                      {TILE_CONCEPT_ROLES.map((role) => (
                        <option key={role} value={role}>
                          {role}
                        </option>
                      ))}
                    </select>
                  ) : null}
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="block text-[11px] font-bold uppercase text-gray-700">
                Origin
              </label>
              <div className="mt-1 flex gap-1.5">
                {(["Indian", "Italian / Imported"] as const).map((org) => (
                  <button
                    key={org}
                    type="button"
                    onClick={() => setOrigin(org)}
                    className={cn(
                      "h-9 flex-1 rounded-lg border px-2 text-[11px] font-extrabold",
                      origin === org
                        ? "border-orange-500 bg-orange-500 text-white"
                        : "border-gray-200 bg-white text-gray-700"
                    )}
                  >
                    {org === "Indian" ? "Indian" : "Imported"}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-gray-700">
                Slab Size (mm)
              </label>
              <Input
                value={sizeMm}
                onChange={(e) => setSizeMm(e.target.value)}
                placeholder="2400x1500"
                className="mt-1 h-9 bg-white text-xs font-bold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-gray-700">
                Thickness (mm)
              </label>
              <Input
                type="number"
                min={10}
                max={40}
                value={thicknessMm}
                onChange={(e) => setThicknessMm(e.target.value)}
                className="mt-1 h-9 bg-white text-xs font-black"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-gray-700">
                Avg. Slab (Sq. Ft.)
              </label>
              <Input
                type="number"
                min={5}
                value={avgSlabSqFt}
                onChange={(e) => setAvgSlabSqFt(e.target.value)}
                className="mt-1 h-9 bg-white text-xs font-black"
              />
            </div>
          </div>
        )}
      </section>

      {/* 3. Rate, Stock & Auto-Calculation (Brick Orange Gradient Card) */}
      <section className="space-y-3.5 rounded-2xl border border-orange-200 bg-gradient-to-r from-orange-50 via-amber-50/50 to-white p-4">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-500 text-white">
            <Calculator size={16} />
          </div>
          <div>
            <h4 className="text-sm font-black text-gray-900">
              3. Rate, Stock &amp; Auto-Calculation
            </h4>
            <p className="text-[11px] text-gray-600">
              {productMode === "TILE"
                ? "Enter Price per Sq. Ft. & Boxes in Stock — Price per Box updates automatically"
                : "Enter Price per Sq. Ft., Lot Number & Available Lot Sq. Ft."}
            </p>
          </div>
        </div>

        {productMode === "TILE" ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="block text-[11px] font-bold uppercase text-gray-700">
                Price / Sq. Ft. (₹) *
              </label>
              <Input
                required
                type="number"
                min={1}
                step="1"
                value={pricePerSqFt}
                onChange={(e) => setPricePerSqFt(e.target.value)}
                className="mt-1 h-9 bg-white text-sm font-black text-orange-700"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-gray-700">
                Auto Price / Box
              </label>
              <div className="mt-1 flex h-9 items-center rounded-md border border-orange-200 bg-orange-50 px-3 text-sm font-black text-orange-800">
                ₹{previewBoxPrice.toLocaleString("en-IN")}
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-gray-700">
                Boxes in Stock *
              </label>
              <Input
                required
                type="number"
                min={0}
                value={stockBoxes}
                onChange={(e) => setStockBoxes(e.target.value)}
                className="mt-1 h-9 bg-white text-sm font-black"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-gray-700">
                Delivery ETA
              </label>
              <Input
                value={deliveryEta}
                onChange={(e) => setDeliveryEta(e.target.value)}
                placeholder="Same / Next Day"
                className="mt-1 h-9 bg-white text-xs font-bold"
              />
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="block text-[11px] font-bold uppercase text-gray-700">
                Price / Sq. Ft. (₹) *
              </label>
              <Input
                required
                type="number"
                min={1}
                step="1"
                value={pricePerSqFt}
                onChange={(e) => setPricePerSqFt(e.target.value)}
                className="mt-1 h-9 bg-white text-sm font-black text-orange-700"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-gray-700">
                Available Lot (Sq. Ft.) *
              </label>
              <Input
                required
                type="number"
                min={0}
                value={availableLotSqFt}
                onChange={(e) => setAvailableLotSqFt(e.target.value)}
                className="mt-1 h-9 bg-white text-sm font-black"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-gray-700">
                Lot / Block # *
              </label>
              <Input
                required
                value={lotNumber}
                onChange={(e) => setLotNumber(e.target.value)}
                placeholder="LOT-402"
                className="mt-1 h-9 bg-white text-xs font-bold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-gray-700">
                Approx. Slabs
              </label>
              <div className="mt-1 flex h-9 items-center rounded-md border border-orange-200 bg-orange-50 px-3 text-sm font-black text-orange-800">
                ~{approxLotSlabs} slabs
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-orange-200/80 bg-white p-3">
          <div className="text-xs font-extrabold text-emerald-800">
            {productMode === "TILE"
              ? `Customer sees: ₹${numRate.toLocaleString("en-IN")}/sq. ft. • ₹${previewBoxPrice.toLocaleString("en-IN")}/box (${numSqFtBox} sq. ft.)`
              : `Customer sees: ₹${numRate.toLocaleString("en-IN")}/sq. ft. • ${lotNumber || "Lot"} • ${numLotSqFt.toLocaleString("en-IN")} sq. ft. (~${approxLotSlabs} slabs)`}
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-gray-800">
              <input
                type="checkbox"
                checked={gstIncluded}
                onChange={(e) => setGstIncluded(e.target.checked)}
                className="h-4 w-4 accent-orange-500"
              />
              <span>GST Included</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-gray-800">
              <input
                type="checkbox"
                checked={inStock}
                onChange={(e) => setInStock(e.target.checked)}
                className="h-4 w-4 accent-orange-500"
              />
              <span>In Stock &amp; Active</span>
            </label>
          </div>
        </div>
      </section>

      {/* 4. Delivery Radius & Photos (Brick Side-by-Side Cards) */}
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
                max="1000"
                value={deliveryRadiusKm}
                onChange={(e) => setDeliveryRadiusKm(e.target.value)}
                className="h-9 bg-white text-xs font-bold"
              />
              <span className="shrink-0 text-xs font-bold text-gray-700">
                km around {storeCity || "shop"}
              </span>
            </div>
            {!hasStoreCoords && storeCity ? (
              <p className="text-[10px] text-amber-800">
                Using city-level matching for {storeCity} until GPS coordinates are saved.
              </p>
            ) : null}
          </div>
        </div>

        <div className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4">
          <h4 className="flex items-center gap-1.5 text-xs font-black uppercase text-gray-800">
            <ShieldCheck size={14} className="text-orange-500" />
            <span>Photos (Flat Required, Room Optional)</span>
          </h4>

          {/* Flat Photo */}
          <div className="flex items-center gap-3 rounded-xl border border-gray-200 bg-gray-50 p-2.5">
            {flatImagePreview ? (
              <img
                src={flatImagePreview}
                alt="Flat tile/slab preview"
                className="h-14 w-14 shrink-0 rounded-xl border border-gray-200 bg-white object-cover"
              />
            ) : (
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-dashed border-gray-300 bg-white text-gray-400">
                <ImageIcon size={18} />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-gray-900">
                1. Flat {productMode === "TILE" ? "Tile" : "Slab"} Photo{" "}
                <span className="text-red-600">*</span>
              </p>
              <button
                type="button"
                onClick={() => flatInputRef.current?.click()}
                className="mt-1 inline-flex items-center gap-1 rounded-lg border border-gray-300 bg-white px-2.5 py-1 text-[11px] font-bold text-gray-700 hover:border-orange-400"
              >
                <Upload size={11} />
                {flatImagePreview ? "Change Flat Photo" : "Upload Flat Photo"}
              </button>
            </div>
            <input
              ref={flatInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => handleFileSelect("flat", e)}
              className="hidden"
            />
          </div>

          {/* Room Photo (Optional) */}
          <div className="flex items-center gap-3 rounded-xl border border-gray-200 bg-gray-50 p-2.5">
            {roomViewPreview ? (
              <img
                src={roomViewPreview}
                alt="Room view preview"
                className="h-14 w-14 shrink-0 rounded-xl border border-gray-200 bg-white object-cover"
              />
            ) : (
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-dashed border-gray-300 bg-white text-gray-400">
                <ImageIcon size={18} />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-gray-900">
                2. Room View Photo{" "}
                <span className="text-[10px] font-medium text-gray-500">
                  (Optional)
                </span>
              </p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => roomInputRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-lg border border-gray-300 bg-white px-2.5 py-1 text-[11px] font-bold text-gray-700 hover:border-orange-400"
                >
                  <Upload size={11} />
                  {roomViewPreview ? "Change Room" : "Upload Room"}
                </button>
                {roomViewPreview ? (
                  <button
                    type="button"
                    onClick={() => {
                      setRoomViewImageBase64(undefined);
                      setRoomViewPreview(null);
                      setRemoveRoomViewImage(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2 py-1 text-[11px] font-semibold text-red-600"
                  >
                    <Trash2 size={11} /> Remove
                  </button>
                ) : null}
              </div>
            </div>
            <input
              ref={roomInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => handleFileSelect("room", e)}
              className="hidden"
            />
          </div>

          {productMode === "MARBLE" ? (
            <div className="flex items-center gap-3 rounded-xl border border-gray-200 bg-gray-50 p-2.5">
              {extraImagePreview ? (
                <img
                  src={extraImagePreview}
                  alt="Bookmatch preview"
                  className="h-12 w-12 shrink-0 rounded-lg border border-gray-200 object-cover"
                />
              ) : null}
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-gray-900">
                  3. Bookmatch / Full Slab{" "}
                  <span className="text-[10px] font-medium text-gray-500">
                    (Optional)
                  </span>
                </p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => extraInputRef.current?.click()}
                    className="inline-flex items-center gap-1 rounded-lg border border-gray-300 bg-white px-2.5 py-1 text-[11px] font-bold text-gray-700 hover:border-orange-400"
                  >
                    <Upload size={11} />
                    {extraImagePreview ? "Change Full Slab" : "Upload Full Slab"}
                  </button>
                  {extraImagePreview ? (
                    <button
                      type="button"
                      onClick={() => {
                        setExtraImageBase64(undefined);
                        setExtraImagePreview(null);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2 py-1 text-[11px] font-semibold text-red-600"
                    >
                      <X size={11} /> Reset
                    </button>
                  ) : null}
                </div>
              </div>
              <input
                ref={extraInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => handleFileSelect("extra", e)}
                className="hidden"
              />
            </div>
          ) : null}
        </div>
      </section>

      {combinedError ? (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-xs font-bold text-red-700">
          {combinedError}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-gray-200 pt-3">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={isSaving}
          className="bg-orange-500 hover:bg-orange-600"
        >
          {isSaving
            ? "Saving Tiles & Marbles Listing..."
            : isEditing
            ? "Update Tiles & Marbles Listing"
            : "Publish Tiles & Marbles Listing"}
        </Button>
      </div>

      <ImageCropModal
        isOpen={showCropModal}
        imageSrc={rawImage}
        onCancel={() => {
          setShowCropModal(false);
          setRawImage(null);
        }}
        onCropComplete={(croppedBase64) => {
          if (cropTarget === "flat") {
            setFlatImageBase64(croppedBase64);
            setFlatImagePreview(croppedBase64);
          } else if (cropTarget === "room") {
            setRoomViewImageBase64(croppedBase64);
            setRoomViewPreview(croppedBase64);
            setRemoveRoomViewImage(false);
          } else {
            setExtraImageBase64(croppedBase64);
            setExtraImagePreview(croppedBase64);
          }
          setShowCropModal(false);
          setRawImage(null);
        }}
      />
    </form>
  );
}
