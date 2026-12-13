import { useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Layers,
  Sparkles,
  Trash2,
  Upload
} from "lucide-react";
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
  isSaving: boolean;
  errorMessage?: string | null;
  onCancel: () => void;
  onSubmit: (payload: SellerTileMarbleProductInput) => Promise<void> | void;
}

const DELIVERY_RADIUS_PRESETS = [15, 25, 50, 100] as const;

export function TilesMarbleSellerConfigurator({
  editingListing,
  storeCity,
  isSaving,
  errorMessage,
  onCancel,
  onSubmit
}: TilesMarbleSellerConfiguratorProps) {
  const existingMeta = editingListing?.product?.tileMarbleMetadata ?? null;
  const isEditing = Boolean(editingListing);

  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1: Type & Photos
  const [productMode, setProductMode] = useState<TileMarbleProductMode>(
    existingMeta?.productMode ?? "TILE"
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

  // Cropper state
  const [cropTarget, setCropTarget] = useState<"flat" | "room" | "extra">("flat");
  const [rawImage, setRawImage] = useState<string | null>(null);
  const [showCropModal, setShowCropModal] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const flatInputRef = useRef<HTMLInputElement>(null);
  const roomInputRef = useRef<HTMLInputElement>(null);
  const extraInputRef = useRef<HTMLInputElement>(null);

  // Step 2: Details (Tap-based, minimal typing)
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

  // Optional advanced details
  const [showAdvanced, setShowAdvanced] = useState<boolean>(
    Boolean(existingMeta?.conceptGroupId || existingMeta?.shadeVariation)
  );
  const [shadeVariation, setShadeVariation] = useState<TileShadeVariation>(
    existingMeta?.shadeVariation ?? "V2"
  );
  const [conceptGroupId, setConceptGroupId] = useState<string>(
    existingMeta?.conceptGroupId ?? ""
  );
  const [conceptRole, setConceptRole] = useState<TileConceptRole>(
    existingMeta?.conceptRole ?? "Light"
  );

  // Step 3: Price & Stock
  const [pricePerSqFt, setPricePerSqFt] = useState<string>(
    String(existingMeta?.pricePerSqFt ?? 68)
  );
  const [stockBoxes, setStockBoxes] = useState<string>(
    String(existingMeta?.stockBoxes ?? editingListing?.stockQuantity ?? 120)
  );
  const [batchCode, setBatchCode] = useState<string>(
    existingMeta?.batchCode ?? ""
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
  const [gstIncluded, setGstIncluded] = useState<boolean>(
    existingMeta?.gstIncluded ?? true
  );
  const [deliveryRadiusKm, setDeliveryRadiusKm] = useState<number>(
    editingListing?.deliveryRadiusKm ?? 30
  );
  const [inStock, setInStock] = useState<boolean>(
    editingListing ? editingListing.isActive : true
  );
  const [localError, setLocalError] = useState<string | null>(null);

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
      if (brandChip !== "Indian Marble" && brandChip !== "Italian Marble" && brandChip !== "__other__") {
        setBrandChip("Indian Marble");
      }
      setFinish("Polished");
      setSizeFt(MARBLE_DEFAULT_SIZE_PRESET.sizeFt);
      setSizeMm(MARBLE_DEFAULT_SIZE_PRESET.sizeMm);
      setThicknessMm(String(MARBLE_DEFAULT_SIZE_PRESET.thicknessMm));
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

  const validateStep1 = (): boolean => {
    if (!flatImageBase64 && !flatImagePreview && !existingMeta?.flatImageUrl) {
      setLocalError("Upload the Flat Tile/Slab photo to continue.");
      return false;
    }
    setLocalError(null);
    return true;
  };

  const validateStep2 = (): boolean => {
    if (!resolvedBrand || resolvedBrand.length < 2) {
      setLocalError("Pick or enter a Brand name.");
      return false;
    }
    if (!designName.trim() || designName.trim().length < 2) {
      setLocalError("Enter the Design / Color Name (e.g., Pietra Grey Stone).");
      return false;
    }
    if (productMode === "TILE") {
      if (!(Number(sqFtPerBox) > 0)) {
        setLocalError("Enter Sq. Ft. per Box.");
        return false;
      }
      if (!(Number(piecesPerBox) >= 1)) {
        setLocalError("Enter Pieces per Box.");
        return false;
      }
    }
    setLocalError(null);
    return true;
  };

  const handleNextStep = () => {
    if (step === 1 && validateStep1()) setStep(2);
    else if (step === 2 && validateStep2()) setStep(3);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateStep1() || !validateStep2()) return;

    const rate = Number(pricePerSqFt) || 0;
    if (rate <= 0) {
      setLocalError("Enter Price per Sq. Ft. (₹).");
      return;
    }

    if (productMode === "TILE") {
      if (Number(stockBoxes) < 0 || stockBoxes.trim() === "") {
        setLocalError("Enter Boxes in Stock.");
        return;
      }
    } else {
      if (!lotNumber.trim()) {
        setLocalError("Enter Lot / Block Number for marble.");
        return;
      }
      if (Number(availableLotSqFt) < 0 || availableLotSqFt.trim() === "") {
        setLocalError("Enter Available Lot Sq. Ft.");
        return;
      }
    }

    setLocalError(null);
    const payload: SellerTileMarbleProductInput = {
      productMode,
      brand: resolvedBrand,
      designName: designName.trim(),
      bodyType,
      application,
      finish,
      sizeMm: sizeMm.trim(),
      sizeFt: sizeFt.trim(),
      thicknessMm: Math.max(3, Number(thicknessMm) || (productMode === "TILE" ? 9 : 18)),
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
      deliveryRadiusKm,
      deliveryEta: productMode === "TILE" ? "Same / Next Day" : "1-2 Days",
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
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* 3-Step Indicator Bar */}
      <div className="grid grid-cols-3 gap-2 rounded-2xl bg-gray-100 p-1.5">
        {(
          [
            { id: 1, label: "1. Type & Photo" },
            { id: 2, label: "2. Details" },
            { id: 3, label: "3. Price & Stock" }
          ] as const
        ).map((item) => {
          const active = step === item.id;
          const completed = step > item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (item.id < step) setStep(item.id);
                else if (item.id === 2 && validateStep1()) setStep(2);
                else if (item.id === 3 && validateStep1() && validateStep2()) setStep(3);
              }}
              className={cn(
                "inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl px-2 text-xs font-extrabold transition",
                active
                  ? "bg-etukas-red text-white shadow-xs"
                  : completed
                  ? "bg-white text-emerald-700"
                  : "text-gray-600"
              )}
            >
              {completed ? <Check size={13} /> : null}
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>

      {combinedError ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-bold text-red-700">
          {combinedError}
        </div>
      ) : null}

      {/* STEP 1: What are you selling? + Photo Uploads */}
      {step === 1 ? (
        <div className="space-y-4">
          <div>
            <p className="text-xs font-black uppercase tracking-wide text-gray-700">
              What are you selling?
            </p>
            <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => handleModeSwitch("TILE")}
                className={cn(
                  "flex min-h-[84px] items-center gap-3 rounded-2xl border-2 p-4 text-left transition",
                  productMode === "TILE"
                    ? "border-etukas-red bg-etukas-pink/60 shadow-xs"
                    : "border-gray-200 bg-white hover:border-gray-300"
                )}
              >
                <div
                  className={cn(
                    "flex h-12 w-12 shrink-0 items-center justify-center rounded-xl",
                    productMode === "TILE"
                      ? "bg-etukas-red text-white"
                      : "bg-gray-100 text-gray-600"
                  )}
                >
                  <Layers size={22} />
                </div>
                <div>
                  <p className="text-sm font-black text-gray-900">
                    Tiles (Sold by Box)
                  </p>
                  <p className="text-xs font-medium text-gray-600">
                    Ceramic, GVT, PGVT, Double Charge, Parking
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleModeSwitch("MARBLE")}
                className={cn(
                  "flex min-h-[84px] items-center gap-3 rounded-2xl border-2 p-4 text-left transition",
                  productMode === "MARBLE"
                    ? "border-etukas-red bg-etukas-pink/60 shadow-xs"
                    : "border-gray-200 bg-white hover:border-gray-300"
                )}
              >
                <div
                  className={cn(
                    "flex h-12 w-12 shrink-0 items-center justify-center rounded-xl",
                    productMode === "MARBLE"
                      ? "bg-etukas-red text-white"
                      : "bg-gray-100 text-gray-600"
                  )}
                >
                  <Sparkles size={22} />
                </div>
                <div>
                  <p className="text-sm font-black text-gray-900">
                    Marble (Sold by Slab / Sq. Ft.)
                  </p>
                  <p className="text-xs font-medium text-gray-600">
                    Indian Makrana, Italian Statuario &amp; Slab Lots
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* Photo Upload Slots */}
          <div className="space-y-3">
            <p className="text-xs font-black uppercase tracking-wide text-gray-700">
              Photos
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {/* 1. Flat Photo (Required) */}
              <div className="rounded-2xl border border-gray-200 bg-gray-50/70 p-3">
                <p className="text-xs font-extrabold text-gray-800">
                  1. Flat {productMode === "TILE" ? "Tile" : "Slab"} Photo{" "}
                  <span className="text-etukas-red">*</span>
                </p>
                <div className="mt-2 flex items-center gap-3">
                  {flatImagePreview ? (
                    <img
                      src={flatImagePreview}
                      alt="Flat preview"
                      className="h-20 w-20 shrink-0 rounded-xl border border-gray-200 object-cover"
                    />
                  ) : (
                    <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl border border-dashed border-gray-300 bg-white text-[11px] font-bold text-gray-400">
                      No Photo
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => flatInputRef.current?.click()}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-gray-300 bg-white px-3 text-xs font-extrabold text-gray-800 hover:border-etukas-red"
                  >
                    <Upload size={14} />
                    <span>{flatImagePreview ? "Change Photo" : "Upload Photo"}</span>
                  </button>
                  <input
                    ref={flatInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => handleFileSelect("flat", e)}
                    className="hidden"
                  />
                </div>
              </div>

              {/* 2. Room View Photo (Optional) */}
              <div className="rounded-2xl border border-gray-200 bg-gray-50/70 p-3">
                <p className="text-xs font-extrabold text-gray-800">
                  2. Room Photo <span className="text-gray-400">(Optional)</span>
                </p>
                <div className="mt-2 flex items-center gap-3">
                  {roomViewPreview ? (
                    <img
                      src={roomViewPreview}
                      alt="Room preview"
                      className="h-20 w-20 shrink-0 rounded-xl border border-gray-200 object-cover"
                    />
                  ) : (
                    <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl border border-dashed border-gray-300 bg-white text-[11px] font-bold text-gray-400">
                      Optional
                    </div>
                  )}
                  <div className="flex flex-1 flex-col gap-1.5">
                    <button
                      type="button"
                      onClick={() => roomInputRef.current?.click()}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-gray-300 bg-white px-3 text-xs font-extrabold text-gray-800 hover:border-etukas-red"
                    >
                      <Upload size={14} />
                      <span>{roomViewPreview ? "Change" : "Upload Room"}</span>
                    </button>
                    {roomViewPreview ? (
                      <button
                        type="button"
                        onClick={() => {
                          setRoomViewImageBase64(undefined);
                          setRoomViewPreview(null);
                          setRemoveRoomViewImage(true);
                        }}
                        className="inline-flex items-center justify-center gap-1 text-[11px] font-bold text-red-600 hover:underline"
                      >
                        <Trash2 size={11} /> Remove Room Photo
                      </button>
                    ) : null}
                  </div>
                  <input
                    ref={roomInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => handleFileSelect("room", e)}
                    className="hidden"
                  />
                </div>
              </div>
            </div>

            {productMode === "MARBLE" ? (
              <div className="rounded-2xl border border-gray-200 bg-gray-50/70 p-3">
                <p className="text-xs font-extrabold text-gray-800">
                  3. Bookmatch / Full Slab Photo{" "}
                  <span className="text-gray-400">(Optional)</span>
                </p>
                <div className="mt-2 flex items-center gap-3">
                  {extraImagePreview ? (
                    <img
                      src={extraImagePreview}
                      alt="Full slab preview"
                      className="h-16 w-16 shrink-0 rounded-xl border border-gray-200 object-cover"
                    />
                  ) : null}
                  <button
                    type="button"
                    onClick={() => extraInputRef.current?.click()}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-gray-300 bg-white px-4 text-xs font-extrabold text-gray-800 hover:border-etukas-red"
                  >
                    <Upload size={14} />
                    <span>
                      {extraImagePreview ? "Change Full Slab Photo" : "Upload Full Slab / Bookmatch"}
                    </span>
                  </button>
                  <input
                    ref={extraInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => handleFileSelect("extra", e)}
                    className="hidden"
                  />
                </div>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* STEP 2: Pick Details (Tap-based) */}
      {step === 2 ? (
        <div className="space-y-4">
          {/* Brand Chips */}
          <div>
            <label className="block text-xs font-black uppercase tracking-wide text-gray-700">
              Brand
            </label>
            <div className="mt-2 flex flex-wrap gap-2">
              {TILE_MARBLE_BRAND_PRESETS.map((brand) => (
                <button
                  key={brand}
                  type="button"
                  onClick={() => setBrandChip(brand)}
                  className={cn(
                    "min-h-[44px] rounded-xl border px-3.5 text-xs font-extrabold transition",
                    brandChip === brand
                      ? "border-etukas-red bg-etukas-red text-white shadow-xs"
                      : "border-gray-200 bg-white text-gray-800 hover:border-gray-300"
                  )}
                >
                  {brand}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setBrandChip("__other__")}
                className={cn(
                  "min-h-[44px] rounded-xl border px-3.5 text-xs font-extrabold transition",
                  brandChip === "__other__"
                    ? "border-etukas-black bg-etukas-black text-white"
                    : "border-gray-200 bg-gray-50 text-gray-700 hover:border-gray-300"
                )}
              >
                + Other
              </button>
            </div>
            {brandChip === "__other__" ? (
              <input
                value={customBrand}
                onChange={(e) => setCustomBrand(e.target.value)}
                placeholder="Enter Brand / Quarry name"
                className="mt-2 min-h-[44px] w-full rounded-xl border border-gray-300 px-3 text-sm font-bold outline-none focus:border-etukas-red"
              />
            ) : null}
          </div>

          {/* Design / Color Name */}
          <div>
            <label className="block text-xs font-black uppercase tracking-wide text-gray-700">
              Design / Color Name <span className="text-etukas-red">*</span>
            </label>
            <input
              value={designName}
              onChange={(e) => setDesignName(e.target.value)}
              placeholder={
                productMode === "TILE"
                  ? "e.g. Pietra Grey Stone"
                  : "e.g. Statuario White"
              }
              className="mt-1.5 min-h-[48px] w-full rounded-xl border border-gray-300 bg-white px-3.5 text-sm font-bold text-gray-900 outline-none focus:border-etukas-red focus:ring-2 focus:ring-etukas-red/15"
            />
          </div>

          {/* Body Type */}
          <div>
            <label className="block text-xs font-black uppercase tracking-wide text-gray-700">
              {productMode === "TILE" ? "Tile Body Type" : "Marble Type"}
            </label>
            <div className="mt-2 flex flex-wrap gap-2">
              {(productMode === "TILE" ? TILE_BODY_TYPES : MARBLE_BODY_TYPES).map(
                (bt) => (
                  <button
                    key={bt}
                    type="button"
                    onClick={() => {
                      setBodyType(bt);
                      if (bt === "Italian Marble") setOrigin("Italian / Imported");
                      else if (bt === "Indian Marble") setOrigin("Indian");
                    }}
                    className={cn(
                      "min-h-[44px] rounded-xl border px-3.5 text-xs font-extrabold transition",
                      bodyType === bt
                        ? "border-etukas-black bg-etukas-black text-white"
                        : "border-gray-200 bg-white text-gray-700 hover:border-gray-300"
                    )}
                  >
                    {bt}
                  </button>
                )
              )}
            </div>
          </div>

          {/* Where to Use */}
          <div>
            <label className="block text-xs font-black uppercase tracking-wide text-gray-700">
              Where to Use
            </label>
            <div className="mt-2 flex flex-wrap gap-2">
              {TILE_MARBLE_APPLICATIONS.map((app) => (
                <button
                  key={app}
                  type="button"
                  onClick={() => setApplication(app)}
                  className={cn(
                    "min-h-[44px] rounded-xl border px-3 text-xs font-extrabold transition",
                    application === app
                      ? "border-etukas-red bg-etukas-pink text-etukas-red"
                      : "border-gray-200 bg-white text-gray-700 hover:border-gray-300"
                  )}
                >
                  {app}
                </button>
              ))}
            </div>
          </div>

          {/* Finish */}
          <div>
            <label className="block text-xs font-black uppercase tracking-wide text-gray-700">
              Finish
            </label>
            <div className="mt-2 flex flex-wrap gap-2">
              {TILE_MARBLE_FINISHES.map((fin) => (
                <button
                  key={fin}
                  type="button"
                  onClick={() => setFinish(fin)}
                  className={cn(
                    "min-h-[44px] rounded-xl border px-3.5 text-xs font-extrabold transition",
                    finish === fin
                      ? "border-etukas-black bg-etukas-black text-white"
                      : "border-gray-200 bg-white text-gray-700 hover:border-gray-300"
                  )}
                >
                  {fin}
                </button>
              ))}
            </div>
          </div>

          {/* Size Chips + Auto-filled Box Coverage */}
          {productMode === "TILE" ? (
            <div className="space-y-3 rounded-2xl border border-gray-200 bg-gray-50/70 p-3.5">
              <div>
                <label className="block text-xs font-black uppercase tracking-wide text-gray-700">
                  Tile Size (Auto-fills Box Coverage &amp; Pieces)
                </label>
                <div className="mt-2 flex flex-wrap gap-2">
                  {TILE_SIZE_PRESETS.map((preset) => (
                    <button
                      key={preset.sizeFt}
                      type="button"
                      onClick={() => handleSelectTileSizePreset(preset.sizeFt)}
                      className={cn(
                        "min-h-[44px] rounded-xl border px-3 text-xs font-extrabold transition",
                        sizeFt === preset.sizeFt
                          ? "border-etukas-red bg-etukas-red text-white shadow-xs"
                          : "border-gray-200 bg-white text-gray-800 hover:border-gray-300"
                      )}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <label className="block text-[11px] font-bold text-gray-600">
                    Sq. Ft. / Box
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min={1}
                    value={sqFtPerBox}
                    onChange={(e) => setSqFtPerBox(e.target.value)}
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-gray-300 bg-white px-3 text-sm font-black"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-600">
                    Pieces / Box
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={piecesPerBox}
                    onChange={(e) => setPiecesPerBox(e.target.value)}
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-gray-300 bg-white px-3 text-sm font-black"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-600">
                    Weight / Box (kg)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min={1}
                    value={weightPerBoxKg}
                    onChange={(e) => setWeightPerBoxKg(e.target.value)}
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-gray-300 bg-white px-3 text-sm font-black"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-600">
                    Thickness (mm)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min={4}
                    value={thicknessMm}
                    onChange={(e) => setThicknessMm(e.target.value)}
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-gray-300 bg-white px-3 text-sm font-black"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 rounded-2xl border border-gray-200 bg-gray-50/70 p-3.5 sm:grid-cols-3">
              <div>
                <label className="block text-[11px] font-bold text-gray-600">
                  Origin
                </label>
                <div className="mt-1 flex gap-1.5">
                  {(["Indian", "Italian / Imported"] as const).map((org) => (
                    <button
                      key={org}
                      type="button"
                      onClick={() => setOrigin(org)}
                      className={cn(
                        "min-h-[44px] flex-1 rounded-xl border px-2 text-[11px] font-extrabold",
                        origin === org
                          ? "border-etukas-red bg-etukas-red text-white"
                          : "border-gray-200 bg-white text-gray-700"
                      )}
                    >
                      {org === "Indian" ? "Indian" : "Imported"}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-gray-600">
                  Slab Size (mm)
                </label>
                <input
                  value={sizeMm}
                  onChange={(e) => setSizeMm(e.target.value)}
                  placeholder="2400x1500"
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-gray-300 bg-white px-3 text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-gray-600">
                  Thickness (mm)
                </label>
                <input
                  type="number"
                  min={10}
                  max={40}
                  value={thicknessMm}
                  onChange={(e) => setThicknessMm(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-gray-300 bg-white px-3 text-sm font-black"
                />
              </div>
            </div>
          )}

          {/* Optional Shade / Concept Set Link */}
          {productMode === "TILE" ? (
            <div className="rounded-2xl border border-gray-200 bg-white">
              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                className="flex min-h-[44px] w-full items-center justify-between px-3.5 text-xs font-extrabold text-gray-700"
              >
                <span>Optional: Shade Variation &amp; Matching Wall Set</span>
                {showAdvanced ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
              </button>
              {showAdvanced ? (
                <div className="space-y-3 border-t border-gray-100 p-3.5">
                  <div>
                    <label className="block text-[11px] font-bold text-gray-600">
                      Shade Variation
                    </label>
                    <div className="mt-1.5 flex flex-wrap gap-2">
                      {TILE_SHADE_VARIATIONS.map((sv) => (
                        <button
                          key={sv.id}
                          type="button"
                          onClick={() => setShadeVariation(sv.id)}
                          className={cn(
                            "min-h-[40px] rounded-lg border px-3 text-xs font-bold",
                            shadeVariation === sv.id
                              ? "border-etukas-black bg-etukas-black text-white"
                              : "border-gray-200 bg-gray-50 text-gray-700"
                          )}
                        >
                          {sv.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-[11px] font-bold text-gray-600">
                        Concept Set ID (to link Light + Dark + Highlighter)
                      </label>
                      <input
                        value={conceptGroupId}
                        onChange={(e) => setConceptGroupId(e.target.value)}
                        placeholder="e.g. carrara-bathroom-set"
                        className="mt-1 min-h-[42px] w-full rounded-xl border border-gray-300 px-3 text-xs font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-gray-600">
                        Role in Set
                      </label>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {TILE_CONCEPT_ROLES.map((role) => (
                          <button
                            key={role}
                            type="button"
                            onClick={() => setConceptRole(role)}
                            className={cn(
                              "min-h-[38px] rounded-lg border px-2.5 text-xs font-bold",
                              conceptRole === role
                                ? "border-etukas-red bg-etukas-pink text-etukas-red"
                                : "border-gray-200 bg-white text-gray-700"
                            )}
                          >
                            {role}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* STEP 3: Price & Stock (Auto-Math) */}
      {step === 3 ? (
        <div className="space-y-4">
          {productMode === "TILE" ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-black uppercase tracking-wide text-gray-700">
                  Price per Sq. Ft. (₹) <span className="text-etukas-red">*</span>
                </label>
                <input
                  type="number"
                  min={1}
                  step="1"
                  inputMode="numeric"
                  value={pricePerSqFt}
                  onChange={(e) => setPricePerSqFt(e.target.value)}
                  className="mt-1.5 min-h-[48px] w-full rounded-xl border border-gray-300 px-3.5 text-lg font-black text-gray-900 outline-none focus:border-etukas-red"
                />
              </div>
              <div>
                <label className="block text-xs font-black uppercase tracking-wide text-gray-700">
                  Boxes in Stock <span className="text-etukas-red">*</span>
                </label>
                <input
                  type="number"
                  min={0}
                  step="1"
                  inputMode="numeric"
                  value={stockBoxes}
                  onChange={(e) => setStockBoxes(e.target.value)}
                  className="mt-1.5 min-h-[48px] w-full rounded-xl border border-gray-300 px-3.5 text-lg font-black text-gray-900 outline-none focus:border-etukas-red"
                />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-black uppercase tracking-wide text-gray-700">
                  Price per Sq. Ft. (₹) <span className="text-etukas-red">*</span>
                </label>
                <input
                  type="number"
                  min={1}
                  step="1"
                  inputMode="numeric"
                  value={pricePerSqFt}
                  onChange={(e) => setPricePerSqFt(e.target.value)}
                  className="mt-1.5 min-h-[48px] w-full rounded-xl border border-gray-300 px-3.5 text-lg font-black text-gray-900 outline-none focus:border-etukas-red"
                />
              </div>
              <div>
                <label className="block text-xs font-black uppercase tracking-wide text-gray-700">
                  Available Lot Sq. Ft. <span className="text-etukas-red">*</span>
                </label>
                <input
                  type="number"
                  min={0}
                  step="1"
                  inputMode="numeric"
                  value={availableLotSqFt}
                  onChange={(e) => setAvailableLotSqFt(e.target.value)}
                  className="mt-1.5 min-h-[48px] w-full rounded-xl border border-gray-300 px-3.5 text-lg font-black text-gray-900 outline-none focus:border-etukas-red"
                />
              </div>
              <div>
                <label className="block text-xs font-black uppercase tracking-wide text-gray-700">
                  Lot / Block Number <span className="text-etukas-red">*</span>
                </label>
                <input
                  value={lotNumber}
                  onChange={(e) => setLotNumber(e.target.value)}
                  placeholder="e.g. LOT-402"
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-gray-300 px-3.5 text-sm font-bold text-gray-900 outline-none focus:border-etukas-red"
                />
              </div>
              <div>
                <label className="block text-xs font-black uppercase tracking-wide text-gray-700">
                  Avg. Slab Size (Sq. Ft.)
                </label>
                <input
                  type="number"
                  min={5}
                  value={avgSlabSqFt}
                  onChange={(e) => setAvgSlabSqFt(e.target.value)}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-gray-300 px-3.5 text-sm font-black text-gray-900 outline-none focus:border-etukas-red"
                />
              </div>
            </div>
          )}

          {/* Live Customer Preview Box */}
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5">
            <p className="text-[11px] font-black uppercase tracking-wider text-emerald-800">
              Live Customer Preview
            </p>
            <p className="mt-1 text-sm font-black text-emerald-950">
              {productMode === "TILE"
                ? `Customer will see: ₹${numRate.toLocaleString("en-IN")}/sq. ft. • ₹${previewBoxPrice.toLocaleString("en-IN")}/box (${numSqFtBox} sq. ft.)`
                : `Customer will see: ₹${numRate.toLocaleString("en-IN")}/sq. ft. • ${lotNumber || "Lot"} • ${numLotSqFt.toLocaleString("en-IN")} sq. ft. (~${approxLotSlabs} slabs)`}
            </p>
          </div>

          {/* GST, Batch Code & Delivery Radius */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex min-h-[48px] cursor-pointer items-center justify-between rounded-xl border border-gray-200 bg-white px-3.5 text-xs font-extrabold text-gray-800">
              <span>GST Included in Price</span>
              <input
                type="checkbox"
                checked={gstIncluded}
                onChange={(e) => setGstIncluded(e.target.checked)}
                className="h-4 w-4 accent-etukas-green"
              />
            </label>

            {productMode === "TILE" ? (
              <input
                value={batchCode}
                onChange={(e) => setBatchCode(e.target.value)}
                placeholder="Optional Batch Code (e.g. KAJ-26B)"
                className="min-h-[48px] w-full rounded-xl border border-gray-200 px-3.5 text-xs font-bold outline-none focus:border-etukas-red"
              />
            ) : (
              <label className="flex min-h-[48px] cursor-pointer items-center justify-between rounded-xl border border-gray-200 bg-white px-3.5 text-xs font-extrabold text-gray-800">
                <span>Lot Currently Available</span>
                <input
                  type="checkbox"
                  checked={inStock}
                  onChange={(e) => setInStock(e.target.checked)}
                  className="h-4 w-4 accent-etukas-green"
                />
              </label>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700">
              Delivery Radius around {storeCity || "your shop"}
            </label>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {DELIVERY_RADIUS_PRESETS.map((km) => (
                <button
                  key={km}
                  type="button"
                  onClick={() => setDeliveryRadiusKm(km)}
                  className={cn(
                    "min-h-[40px] rounded-xl border px-3 text-xs font-extrabold",
                    deliveryRadiusKm === km
                      ? "border-etukas-black bg-etukas-black text-white"
                      : "border-gray-200 bg-white text-gray-700"
                  )}
                >
                  {km} km
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {/* Navigation & Final Action Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-3">
        {step === 1 ? (
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[46px] rounded-xl border border-gray-300 bg-white px-4 text-xs font-extrabold text-gray-700 hover:bg-gray-50"
          >
            Cancel
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setStep((prev) => (prev === 3 ? 2 : 1))}
            className="inline-flex min-h-[46px] items-center gap-1 rounded-xl border border-gray-300 bg-white px-4 text-xs font-extrabold text-gray-800 hover:bg-gray-50"
          >
            <ChevronLeft size={15} />
            <span>Back</span>
          </button>
        )}

        {step < 3 ? (
          <button
            type="button"
            onClick={handleNextStep}
            className="inline-flex min-h-[46px] items-center gap-1 rounded-xl bg-etukas-red px-5 text-xs font-black text-white shadow-sm hover:bg-red-700"
          >
            <span>Next Step</span>
            <ChevronRight size={15} />
          </button>
        ) : (
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-etukas-green px-6 text-sm font-black text-white shadow-sm transition hover:brightness-110 disabled:opacity-60"
          >
            {isSaving
              ? "Saving..."
              : isEditing
              ? "Save & Update Listing"
              : "Save & Publish Listing"}
          </button>
        )}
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
