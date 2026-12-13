import { useRef, useState } from "react";
import { ChevronDown, ChevronUp, ShieldCheck, Sparkles, Upload } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import type { SellerProductListing } from "../../services/api";
import {
  AGGREGATE_CRUSHING_TYPES,
  AGGREGATE_PRICING_UNITS,
  AGGREGATE_SIZES,
  AGGREGATE_VEHICLE_LOADS,
  getAggregatePricingUnitShort,
  suggestVehicleLoadPricesFromBaseRate,
  type AggregateCrushingType,
  type AggregatePricingUnit,
  type AggregateSize,
  type AggregateTransportChargeMode,
  type AggregateVehicleLoadKey,
  type SellerAggregateProductInput
} from "../../types/aggregates";
import { ImageCropModal } from "./ImageCropModal";
import { cn } from "../../lib/utils";

interface CrushedStoneSellerConfiguratorProps {
  editingListing?: SellerProductListing | null;
  existingGstin?: string | null;
  existingMdlLicense?: string | null;
  storeCity?: string;
  isSaving: boolean;
  errorMessage?: string | null;
  onCancel: () => void;
  onSubmit: (payload: SellerAggregateProductInput) => Promise<void> | void;
}

const DELIVERY_RADIUS_PRESETS = [25, 50, 75, 100] as const;

export function CrushedStoneSellerConfigurator({
  editingListing,
  existingGstin,
  existingMdlLicense,
  storeCity,
  isSaving,
  errorMessage,
  onCancel,
  onSubmit
}: CrushedStoneSellerConfiguratorProps) {
  const existingMeta = editingListing?.product?.aggregateMetadata ?? null;

  // Step 1: Stone Size
  const [aggregateSize, setAggregateSize] = useState<AggregateSize>(
    existingMeta?.aggregate_size ?? "20mm"
  );

  // Step 2: Rate, Vehicle Loads, Radius, In Stock
  const [pricingUnit, setPricingUnit] = useState<AggregatePricingUnit>(
    existingMeta?.pricing_unit ?? "tonne"
  );
  const [basePriceInr, setBasePriceInr] = useState<string>(
    String(
      existingMeta?.base_price_inr ??
        (editingListing ? Math.round(editingListing.priceMinor / 100) : 950)
    )
  );
  const [vehicleLoadState, setVehicleLoadState] = useState<
    Record<AggregateVehicleLoadKey, { enabled: boolean; priceInr: string }>
  >({
    tractor_3_5t: {
      enabled: Boolean(
        existingMeta?.vehicle_load_pricing?.tractor_3_5t?.enabled
      ),
      priceInr: String(
        existingMeta?.vehicle_load_pricing?.tractor_3_5t?.price_inr ?? 3300
      )
    },
    tipper_10t: {
      enabled: existingMeta?.vehicle_load_pricing?.tipper_10t?.enabled ?? true,
      priceInr: String(
        existingMeta?.vehicle_load_pricing?.tipper_10t?.price_inr ?? 9500
      )
    },
    lorry_18t: {
      enabled: Boolean(existingMeta?.vehicle_load_pricing?.lorry_18t?.enabled),
      priceInr: String(
        existingMeta?.vehicle_load_pricing?.lorry_18t?.price_inr ?? 17100
      )
    },
    lorry_20t: {
      enabled: Boolean(existingMeta?.vehicle_load_pricing?.lorry_20t?.enabled),
      priceInr: String(
        existingMeta?.vehicle_load_pricing?.lorry_20t?.price_inr ?? 19000
      )
    }
  });
  const [deliveryRadiusKm, setDeliveryRadiusKm] = useState<string>(
    String(
      existingMeta?.delivery_radius_km ??
        editingListing?.deliveryRadiusKm ??
        30
    )
  );
  const [inStock, setInStock] = useState<boolean>(
    existingMeta?.in_stock ?? editingListing?.isActive ?? true
  );

  // Step 3: Photo Upload
  const [imageBase64, setImageBase64] = useState<string | undefined>(undefined);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [rawImage, setRawImage] = useState<string | null>(null);
  const [showCropModal, setShowCropModal] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  // Optional Details & Verified Crusher Badge (collapsible)
  const hasCustomAdvancedDetails = Boolean(
    existingMeta &&
      (existingMeta.transport_charge_mode === "extra_per_km" ||
        existingMeta.gstin ||
        existingMeta.crusher_or_mdl_license)
  );
  const [showMoreDetails, setShowMoreDetails] = useState<boolean>(
    hasCustomAdvancedDetails
  );
  const [title, setTitle] = useState<string>(editingListing?.product?.name ?? "");
  const [crushingType, setCrushingType] = useState<AggregateCrushingType>(
    existingMeta?.crushing_type ?? "vsi_cubical"
  );
  const [is383Compliant, setIs383Compliant] = useState<boolean>(
    existingMeta?.is_383_compliant ?? true
  );
  const [transportChargeMode, setTransportChargeMode] =
    useState<AggregateTransportChargeMode>(
      existingMeta?.transport_charge_mode ?? "included"
    );
  const [transportRatePerKmInr, setTransportRatePerKmInr] = useState<string>(
    String(existingMeta?.transport_rate_per_km_inr ?? 45)
  );
  const [moqValue, setMoqValue] = useState<string>(
    String(existingMeta?.moq_value ?? editingListing?.minOrderQuantity ?? 5)
  );
  const [moqUnit, setMoqUnit] = useState<string>(
    existingMeta?.moq_unit ?? "Tonnes"
  );
  const [deliveryEta, setDeliveryEta] = useState<string>("Same Day");
  const [description, setDescription] = useState<string>(
    editingListing?.product?.description ?? ""
  );
  const [gstin, setGstin] = useState<string>(
    existingMeta?.gstin || existingGstin || ""
  );
  const [crusherOrMdlLicense, setCrusherOrMdlLicense] = useState<string>(
    existingMeta?.crusher_or_mdl_license || existingMdlLicense || ""
  );
  const [transitPassIncluded, setTransitPassIncluded] = useState<boolean>(
    existingMeta?.transit_pass_included ?? true
  );
  const [localValidationError, setLocalValidationError] = useState<
    string | null
  >(null);

  const handleAutoFillTruckPrices = () => {
    const parsedBase = Math.max(0, Math.round(Number(basePriceInr) || 0));
    if (parsedBase <= 0) {
      setLocalValidationError("Enter your rate first to auto-fill truck prices.");
      return;
    }
    setLocalValidationError(null);
    const suggested = suggestVehicleLoadPricesFromBaseRate(
      parsedBase,
      pricingUnit
    );
    setVehicleLoadState((prev) => ({
      tractor_3_5t: {
        enabled: true,
        priceInr: String(suggested.tractor_3_5t || prev.tractor_3_5t.priceInr)
      },
      tipper_10t: {
        enabled: true,
        priceInr: String(suggested.tipper_10t || prev.tipper_10t.priceInr)
      },
      lorry_18t: {
        enabled: prev.lorry_18t.enabled,
        priceInr: String(suggested.lorry_18t || prev.lorry_18t.priceInr)
      },
      lorry_20t: {
        enabled: prev.lorry_20t.enabled,
        priceInr: String(suggested.lorry_20t || prev.lorry_20t.priceInr)
      }
    }));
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalValidationError(null);

    const parsedBase = Math.max(0, Math.round(Number(basePriceInr) || 0));
    const hasEnabledLoad = Object.values(vehicleLoadState).some(
      (v) => v.enabled && Number(v.priceInr) > 0
    );
    if (parsedBase <= 0 && !hasEnabledLoad) {
      setLocalValidationError(
        "Enter your Rate (₹) or enable at least one Truck Load price."
      );
      return;
    }
    const trimmedGstin = gstin.trim().toUpperCase();
    const trimmedMdl = crusherOrMdlLicense.trim().toUpperCase();
    if (trimmedGstin && trimmedGstin.length < 10) {
      setLocalValidationError("GSTIN should be at least 10 characters (or leave empty).");
      return;
    }
    if (trimmedMdl && trimmedMdl.length < 4) {
      setLocalValidationError("MDL / Crusher Permit should be at least 4 characters (or leave empty).");
      return;
    }

    const payload: SellerAggregateProductInput = {
      aggregateSize,
      crushingType,
      is383Compliant,
      pricingUnit,
      basePriceInr: parsedBase,
      vehicleLoads: {
        tractor_3_5t: {
          enabled: vehicleLoadState.tractor_3_5t.enabled,
          priceInr: Math.max(
            0,
            Math.round(Number(vehicleLoadState.tractor_3_5t.priceInr) || 0)
          )
        },
        tipper_10t: {
          enabled: vehicleLoadState.tipper_10t.enabled,
          priceInr: Math.max(
            0,
            Math.round(Number(vehicleLoadState.tipper_10t.priceInr) || 0)
          )
        },
        lorry_18t: {
          enabled: vehicleLoadState.lorry_18t.enabled,
          priceInr: Math.max(
            0,
            Math.round(Number(vehicleLoadState.lorry_18t.priceInr) || 0)
          )
        },
        lorry_20t: {
          enabled: vehicleLoadState.lorry_20t.enabled,
          priceInr: Math.max(
            0,
            Math.round(Number(vehicleLoadState.lorry_20t.priceInr) || 0)
          )
        }
      },
      transportChargeMode,
      transportRatePerKmInr:
        transportChargeMode === "extra_per_km"
          ? Math.max(0, Math.round(Number(transportRatePerKmInr) || 0))
          : 0,
      deliveryRadiusKm: Math.min(
        1000,
        Math.max(1, Math.round(Number(deliveryRadiusKm) || 30))
      ),
      moqValue: Math.max(1, Math.round(Number(moqValue) || 1)),
      moqUnit: moqUnit.trim() || "Tonnes",
      ...(trimmedGstin ? { gstin: trimmedGstin } : {}),
      ...(trimmedMdl ? { crusherOrMdlLicense: trimmedMdl } : {}),
      transitPassIncluded,
      inStock,
      title: title.trim() || undefined,
      description: description.trim() || undefined,
      deliveryEta,
      imageBase64
    };

    await onSubmit(payload);
  };

  const combinedError = localValidationError || errorMessage;
  const selectedSizeObj = AGGREGATE_SIZES.find((s) => s.id === aggregateSize);

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {combinedError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-bold text-red-700">
          {combinedError}
        </div>
      )}

      {/* STEP 1: Tap Stone Size */}
      <div className="space-y-2.5 rounded-2xl border border-gray-200 bg-white p-3.5">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-black uppercase tracking-wider text-gray-800">
            1. Tap Stone Size *
          </h4>
          <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-extrabold text-etukas-red">
            Selected: {selectedSizeObj?.badge}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {AGGREGATE_SIZES.map((sz) => {
            const active = aggregateSize === sz.id;
            return (
              <button
                key={sz.id}
                type="button"
                onClick={() => setAggregateSize(sz.id)}
                className={cn(
                  "rounded-xl border px-3 py-2.5 text-left transition",
                  active
                    ? "border-etukas-red bg-red-50/80 ring-1 ring-etukas-red"
                    : "border-gray-200 bg-gray-50/70 hover:border-gray-300"
                )}
              >
                <span
                  className={cn(
                    "block text-xs font-black",
                    active ? "text-etukas-red" : "text-gray-900"
                  )}
                >
                  {sz.badge}
                </span>
                <span className="mt-0.5 block text-[10px] font-semibold text-gray-500">
                  {sz.plainUseCase}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* STEP 2: Rate & Truck Prices */}
      <div className="space-y-3 rounded-2xl border border-gray-200 bg-white p-3.5">
        <h4 className="text-xs font-black uppercase tracking-wider text-gray-800">
          2. Set Price &amp; Truck Loads *
        </h4>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-[11px] font-bold uppercase text-gray-600">
              How do you sell?
            </label>
            <div className="mt-1 grid grid-cols-3 gap-1.5 rounded-xl bg-gray-100 p-1">
              {AGGREGATE_PRICING_UNITS.map((unit) => (
                <button
                  key={unit.id}
                  type="button"
                  onClick={() => setPricingUnit(unit.id)}
                  className={cn(
                    "rounded-lg px-2 py-1.5 text-[11px] font-extrabold transition",
                    pricingUnit === unit.id
                      ? "bg-white text-etukas-red shadow-2xs"
                      : "text-gray-600"
                  )}
                >
                  {unit.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="block text-[11px] font-bold uppercase text-gray-600">
                Your Rate (₹ / {getAggregatePricingUnitShort(pricingUnit)}) *
              </label>
              <button
                type="button"
                onClick={handleAutoFillTruckPrices}
                className="inline-flex items-center gap-1 text-[11px] font-extrabold text-etukas-red hover:underline"
              >
                <Sparkles size={11} /> Auto-Fill Truck Prices
              </button>
            </div>
            <Input
              type="number"
              min={0}
              required
              value={basePriceInr}
              onChange={(e) => setBasePriceInr(e.target.value)}
              placeholder="e.g. 950"
              className="mt-1 font-bold"
            />
          </div>
        </div>

        {/* Truck Loads */}
        <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-3">
          <p className="text-[11px] font-bold uppercase text-gray-600">
            Truck Load Prices (Tick trucks you deliver with)
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2 lg:grid-cols-4">
            {AGGREGATE_VEHICLE_LOADS.map((load) => {
              const state = vehicleLoadState[load.key];
              return (
                <div
                  key={load.key}
                  className={cn(
                    "rounded-xl border p-2.5 transition",
                    state.enabled
                      ? "border-etukas-red bg-white"
                      : "border-gray-200 bg-white/60"
                  )}
                >
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-extrabold text-gray-800">
                    <input
                      type="checkbox"
                      checked={state.enabled}
                      onChange={(e) =>
                        setVehicleLoadState((prev) => ({
                          ...prev,
                          [load.key]: {
                            ...state,
                            enabled: e.target.checked
                          }
                        }))
                      }
                      className="h-4 w-4 rounded text-etukas-red focus:ring-etukas-red"
                    />
                    <span>{load.shortLabel}</span>
                  </label>
                  {state.enabled && (
                    <div className="mt-2">
                      <Input
                        type="number"
                        min={1}
                        value={state.priceInr}
                        onChange={(e) =>
                          setVehicleLoadState((prev) => ({
                            ...prev,
                            [load.key]: {
                              ...state,
                              priceInr: e.target.value
                            }
                          }))
                        }
                        placeholder="₹ per truck"
                        className="h-8 text-xs font-bold"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Radius + In Stock */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-gray-200 p-3">
            <label className="block text-[11px] font-bold uppercase text-gray-600">
              How far do you deliver? (km)
            </label>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <Input
                type="number"
                min={1}
                max={1000}
                value={deliveryRadiusKm}
                onChange={(e) => setDeliveryRadiusKm(e.target.value)}
                className="h-8 w-20 text-xs font-bold"
              />
              {DELIVERY_RADIUS_PRESETS.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setDeliveryRadiusKm(String(r))}
                  className={cn(
                    "rounded-md border px-2 py-1 text-[10px] font-bold",
                    Number(deliveryRadiusKm) === r
                      ? "border-etukas-red bg-red-50 text-etukas-red"
                      : "border-gray-200 bg-white text-gray-600"
                  )}
                >
                  {r} km
                </button>
              ))}
            </div>
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-gray-200 p-3">
            <div>
              <p className="text-xs font-extrabold text-gray-900">
                Available in Stock Now
              </p>
              <p className="text-[11px] text-gray-500">
                Show to buyers near {storeCity || "your yard"}
              </p>
            </div>
            <input
              type="checkbox"
              checked={inStock}
              onChange={(e) => setInStock(e.target.checked)}
              className="h-5 w-5 rounded text-etukas-red focus:ring-etukas-red"
            />
          </label>
        </div>
      </div>

      {/* STEP 3: Photo Upload */}
      <div className="rounded-2xl border border-gray-200 bg-white p-3.5">
        <div className="flex items-center justify-between">
          <div>
            <h4 className="text-xs font-black uppercase tracking-wider text-gray-800">
              3. Add Stone Photo (Optional)
            </h4>
            <p className="text-[11px] text-gray-500">
              Real photo of your stone heap helps buyers order faster
            </p>
          </div>
          <button
            type="button"
            onClick={() => imageInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-gray-300 bg-gray-50 px-3 py-2 text-xs font-extrabold text-gray-800 hover:border-etukas-red hover:text-etukas-red"
          >
            <Upload size={14} /> Upload Photo
          </button>
        </div>
        <input
          ref={imageInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleImageFileSelect}
          className="hidden"
        />
        {imageError && (
          <p className="mt-1.5 text-[11px] font-bold text-red-600">
            {imageError}
          </p>
        )}
        {imagePreview && (
          <div className="mt-2.5 flex items-center gap-3">
            <img
              src={imagePreview}
              alt="Aggregate preview"
              className="h-14 w-14 rounded-xl border border-gray-200 object-cover"
            />
            <button
              type="button"
              onClick={() => {
                setImageBase64(undefined);
                setImagePreview(null);
              }}
              className="text-xs font-bold text-red-600 hover:underline"
            >
              Remove photo
            </button>
          </div>
        )}
      </div>

      {/* Optional More Details & Verified Crusher Badge */}
      <div className="rounded-2xl border border-gray-200 bg-gray-50/70">
        <button
          type="button"
          onClick={() => setShowMoreDetails((prev) => !prev)}
          className="flex w-full items-center justify-between px-4 py-3 text-left"
        >
          <div className="flex items-center gap-2">
            <ShieldCheck size={16} className="text-emerald-600" />
            <div>
              <span className="block text-xs font-extrabold text-gray-900">
                More Details &amp; Verified Crusher Badge (Optional)
              </span>
              <span className="block text-[10px] text-gray-500">
                GSTIN, Crusher/MDL Permit, Extra ₹/km transport, MOQ &amp; quality
              </span>
            </div>
          </div>
          {showMoreDetails ? (
            <ChevronUp size={16} className="text-gray-500" />
          ) : (
            <ChevronDown size={16} className="text-gray-500" />
          )}
        </button>

        {showMoreDetails && (
          <div className="space-y-3 border-t border-gray-200 bg-white p-3.5 rounded-b-2xl">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-[11px] font-bold uppercase text-gray-600">
                  Custom Title (Optional)
                </label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={`e.g. Crushed Stone ${selectedSizeObj?.shortLabel ?? ""}${storeCity ? ` - ${storeCity}` : ""}`}
                  className="mt-1 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-gray-600">
                  Crushing / Stone Type
                </label>
                <select
                  value={crushingType}
                  onChange={(e) =>
                    setCrushingType(e.target.value as AggregateCrushingType)
                  }
                  className="mt-1 block w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-bold text-gray-900 focus:border-etukas-red focus:outline-none"
                >
                  {AGGREGATE_CRUSHING_TYPES.map((ct) => (
                    <option key={ct.id} value={ct.id}>
                      {ct.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-[11px] font-bold uppercase text-gray-600">
                  Minimum Order Qty
                </label>
                <Input
                  type="number"
                  min={1}
                  value={moqValue}
                  onChange={(e) => setMoqValue(e.target.value)}
                  className="mt-1 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-gray-600">
                  MOQ Unit
                </label>
                <select
                  value={moqUnit}
                  onChange={(e) => setMoqUnit(e.target.value)}
                  className="mt-1 block w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-bold text-gray-900"
                >
                  <option value="Tonnes">Tonnes</option>
                  <option value="Units (100 CFT)">Units (100 CFT)</option>
                  <option value="Loads">Loads</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-gray-600">
                  Delivery Time
                </label>
                <Input
                  value={deliveryEta}
                  onChange={(e) => setDeliveryEta(e.target.value)}
                  placeholder="Same Day"
                  className="mt-1 text-xs"
                />
              </div>
            </div>

            <div className="rounded-xl border border-gray-200 p-3">
              <label className="block text-[11px] font-bold uppercase text-gray-600">
                Transport Charges
              </label>
              <div className="mt-1.5 flex flex-wrap items-center gap-4 text-xs font-bold">
                <label className="flex cursor-pointer items-center gap-1.5">
                  <input
                    type="radio"
                    name="aggregateTransportMode"
                    checked={transportChargeMode === "included"}
                    onChange={() => setTransportChargeMode("included")}
                  />
                  <span>Included in Price</span>
                </label>
                <label className="flex cursor-pointer items-center gap-1.5">
                  <input
                    type="radio"
                    name="aggregateTransportMode"
                    checked={transportChargeMode === "extra_per_km"}
                    onChange={() => setTransportChargeMode("extra_per_km")}
                  />
                  <span>Extra ₹/km</span>
                </label>
                {transportChargeMode === "extra_per_km" && (
                  <Input
                    type="number"
                    min={1}
                    value={transportRatePerKmInr}
                    onChange={(e) => setTransportRatePerKmInr(e.target.value)}
                    placeholder="₹/km"
                    className="h-8 w-28 text-xs"
                  />
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-[11px] font-bold uppercase text-gray-600">
                  Partner GSTIN (For Verified Badge)
                </label>
                <Input
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value.toUpperCase())}
                  placeholder="e.g. 37AABCU9603R1ZM"
                  maxLength={20}
                  className="mt-1 text-xs uppercase"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-gray-600">
                  Crusher Permit / MDL Number
                </label>
                <Input
                  value={crusherOrMdlLicense}
                  onChange={(e) =>
                    setCrusherOrMdlLicense(e.target.value.toUpperCase())
                  }
                  placeholder="e.g. MDL-AP-2026-4410"
                  maxLength={80}
                  className="mt-1 text-xs uppercase"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-4">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-gray-800">
                <input
                  type="checkbox"
                  checked={is383Compliant}
                  onChange={(e) => setIs383Compliant(e.target.checked)}
                  className="h-4 w-4 rounded text-etukas-red focus:ring-etukas-red"
                />
                <span>IS 383:2016 Quality</span>
              </label>

              <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-emerald-900">
                <input
                  type="checkbox"
                  checked={transitPassIncluded}
                  onChange={(e) => setTransitPassIncluded(e.target.checked)}
                  className="h-4 w-4 rounded text-emerald-600 focus:ring-emerald-600"
                />
                <span>Transit Pass / GST Bill provided</span>
              </label>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-gray-600">
                Short Note (Optional)
              </label>
              <Input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Clean granite metal, direct crusher load"
                className="mt-1 text-xs"
              />
            </div>
          </div>
        )}
      </div>

      <div className="flex justify-end gap-2 border-t pt-3">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={isSaving}
          className="bg-etukas-red text-white hover:bg-red-700"
        >
          {isSaving
            ? "Saving..."
            : editingListing
            ? "Update Stone Listing"
            : "Publish Stone Listing"}
        </Button>
      </div>

      {showCropModal && rawImage && (
        <ImageCropModal
          isOpen={showCropModal}
          imageSrc={rawImage}
          onCancel={() => {
            setShowCropModal(false);
            setRawImage(null);
          }}
          onCropComplete={(croppedBase64) => {
            setImageBase64(croppedBase64);
            setImagePreview(croppedBase64);
            setShowCropModal(false);
            setRawImage(null);
          }}
        />
      )}
    </form>
  );
}
