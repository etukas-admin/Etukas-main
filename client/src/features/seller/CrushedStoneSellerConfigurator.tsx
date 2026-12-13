import { useRef, useState } from "react";
import { ShieldCheck, Upload } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import type { SellerProductListing } from "../../services/api";
import {
  AGGREGATE_CRUSHING_TYPES,
  AGGREGATE_PRICING_UNITS,
  AGGREGATE_SIZES,
  AGGREGATE_VEHICLE_LOADS,
  getAggregatePricingUnitShort,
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

  // A. Material & Quality Details
  const [aggregateSize, setAggregateSize] = useState<AggregateSize>(
    existingMeta?.aggregate_size ?? "20mm"
  );
  const [title, setTitle] = useState<string>(editingListing?.product?.name ?? "");
  const [crushingType, setCrushingType] = useState<AggregateCrushingType>(
    existingMeta?.crushing_type ?? "vsi_cubical"
  );
  const [is383Compliant, setIs383Compliant] = useState<boolean>(
    existingMeta?.is_383_compliant ?? true
  );

  // B. Pricing & Vehicle Loads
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
        existingMeta?.vehicle_load_pricing?.tractor_3_5t?.price_inr ?? 4200
      )
    },
    tipper_10t: {
      enabled: existingMeta?.vehicle_load_pricing?.tipper_10t?.enabled ?? true,
      priceInr: String(
        existingMeta?.vehicle_load_pricing?.tipper_10t?.price_inr ?? 11500
      )
    },
    lorry_18t: {
      enabled: Boolean(existingMeta?.vehicle_load_pricing?.lorry_18t?.enabled),
      priceInr: String(
        existingMeta?.vehicle_load_pricing?.lorry_18t?.price_inr ?? 19800
      )
    },
    lorry_20t: {
      enabled: Boolean(existingMeta?.vehicle_load_pricing?.lorry_20t?.enabled),
      priceInr: String(
        existingMeta?.vehicle_load_pricing?.lorry_20t?.price_inr ?? 21800
      )
    }
  });

  const [transportChargeMode, setTransportChargeMode] =
    useState<AggregateTransportChargeMode>(
      existingMeta?.transport_charge_mode ?? "included"
    );
  const [transportRatePerKmInr, setTransportRatePerKmInr] = useState<string>(
    String(existingMeta?.transport_rate_per_km_inr ?? 45)
  );
  const [deliveryRadiusKm, setDeliveryRadiusKm] = useState<string>(
    String(
      existingMeta?.delivery_radius_km ??
        editingListing?.deliveryRadiusKm ??
        30
    )
  );
  const [moqValue, setMoqValue] = useState<string>(
    String(existingMeta?.moq_value ?? editingListing?.minOrderQuantity ?? 5)
  );
  const [moqUnit, setMoqUnit] = useState<string>(
    existingMeta?.moq_unit ?? "Tonnes"
  );

  // C. Compliance, Stock & Media
  const initialGstin = existingMeta?.gstin || existingGstin || "";
  const initialMdl =
    existingMeta?.crusher_or_mdl_license || existingMdlLicense || "";
  const [gstin, setGstin] = useState<string>(initialGstin);
  const [crusherOrMdlLicense, setCrusherOrMdlLicense] =
    useState<string>(initialMdl);
  const [transitPassIncluded, setTransitPassIncluded] = useState<boolean>(
    existingMeta?.transit_pass_included ?? false
  );
  const [inStock, setInStock] = useState<boolean>(
    existingMeta?.in_stock ?? editingListing?.isActive ?? true
  );
  const [deliveryEta, setDeliveryEta] = useState<string>("Same Day");
  const [description, setDescription] = useState<string>(
    editingListing?.product?.description ?? ""
  );

  // Image Upload State
  const [imageBase64, setImageBase64] = useState<string | undefined>(undefined);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [rawImage, setRawImage] = useState<string | null>(null);
  const [showCropModal, setShowCropModal] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const [localValidationError, setLocalValidationError] = useState<
    string | null
  >(null);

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
        "Enter a Base Price (₹) or enable at least one Vehicle Load price."
      );
      return;
    }
    if (gstin.trim().length < 10) {
      setLocalValidationError(
        "Enter your valid 15-character Partner GSTIN to list aggregates."
      );
      return;
    }
    if (crusherOrMdlLicense.trim().length < 4) {
      setLocalValidationError(
        "Enter your Crusher Permit or Mineral Dealer License (MDL) Number."
      );
      return;
    }
    if (!transitPassIncluded) {
      setLocalValidationError(
        "Please confirm that a Valid Transit Pass / Waybill & GST Invoice will be provided with every load."
      );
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
      gstin: gstin.trim().toUpperCase(),
      crusherOrMdlLicense: crusherOrMdlLicense.trim().toUpperCase(),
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

      {/* A. Material & Quality Details */}
      <div className="space-y-3 rounded-2xl border border-gray-200 bg-white p-3.5">
        <h4 className="text-xs font-black uppercase tracking-wider text-gray-800">
          A. Material &amp; Quality Details
        </h4>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-bold uppercase text-gray-700">
              Aggregate Size *
            </label>
            <select
              value={aggregateSize}
              onChange={(e) =>
                setAggregateSize(e.target.value as AggregateSize)
              }
              className="mt-1 block w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-bold text-gray-900 focus:border-etukas-red focus:outline-none"
            >
              {AGGREGATE_SIZES.map((sz) => (
                <option key={sz.id} value={sz.id}>
                  {sz.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-gray-700">
              Crushing / Stone Type *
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

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:items-end">
          <div>
            <label className="block text-xs font-bold uppercase text-gray-700">
              Listing Title (Optional)
            </label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={`e.g. Crushed Stone ${selectedSizeObj?.shortLabel ?? ""}${storeCity ? ` - ${storeCity}` : ""}`}
              className="mt-1 text-xs"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-gray-200 bg-gray-50/70 px-3 py-2.5">
            <input
              type="checkbox"
              checked={is383Compliant}
              onChange={(e) => setIs383Compliant(e.target.checked)}
              className="h-4 w-4 rounded text-etukas-red focus:ring-etukas-red"
            />
            <span className="text-xs font-extrabold text-gray-800">
              IS 383:2016 Compliant
            </span>
          </label>
        </div>
      </div>

      {/* B. Pricing & Vehicle Loads */}
      <div className="space-y-3 rounded-2xl border border-gray-200 bg-white p-3.5">
        <h4 className="text-xs font-black uppercase tracking-wider text-gray-800">
          B. Pricing &amp; Vehicle Loads
        </h4>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-bold uppercase text-gray-700">
              Pricing Unit *
            </label>
            <div className="mt-1.5 grid grid-cols-3 gap-1.5 rounded-xl bg-gray-100 p-1">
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
            <label className="block text-xs font-bold uppercase text-gray-700">
              Base Price (₹ / {getAggregatePricingUnitShort(pricingUnit)}) *
            </label>
            <Input
              type="number"
              min={0}
              required
              value={basePriceInr}
              onChange={(e) => setBasePriceInr(e.target.value)}
              placeholder="e.g. 950"
              className="mt-1"
            />
          </div>
        </div>

        {/* Vehicle Load Pricing */}
        <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-3">
          <label className="block text-xs font-bold uppercase text-gray-700">
            Vehicle Load Pricing (Per-Load ₹)
          </label>
          <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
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
                    <span>{load.label}</span>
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
                        placeholder="₹ per load"
                        className="h-8 text-xs"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Transport & Radius */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-gray-200 p-3">
            <label className="block text-xs font-bold uppercase text-gray-700">
              Transport Charges
            </label>
            <div className="mt-2 flex gap-3 text-xs font-bold">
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
            </div>
            {transportChargeMode === "extra_per_km" && (
              <div className="mt-2">
                <Input
                  type="number"
                  min={1}
                  value={transportRatePerKmInr}
                  onChange={(e) => setTransportRatePerKmInr(e.target.value)}
                  placeholder="Extra ₹ per km"
                  className="h-8 text-xs"
                />
              </div>
            )}
          </div>

          <div className="rounded-xl border border-gray-200 p-3">
            <label className="block text-xs font-bold uppercase text-gray-700">
              Delivery Radius (km)
            </label>
            <div className="mt-1.5 flex items-center gap-2">
              <Input
                type="number"
                min={1}
                max={1000}
                value={deliveryRadiusKm}
                onChange={(e) => setDeliveryRadiusKm(e.target.value)}
                className="h-8 w-24 text-xs"
              />
              <div className="flex flex-wrap gap-1">
                {DELIVERY_RADIUS_PRESETS.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setDeliveryRadiusKm(String(r))}
                    className={cn(
                      "rounded-md border px-2 py-0.5 text-[10px] font-bold",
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
          </div>
        </div>

        {/* MOQ + ETA */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-bold uppercase text-gray-700">
              Minimum Order Qty *
            </label>
            <Input
              type="number"
              min={1}
              required
              value={moqValue}
              onChange={(e) => setMoqValue(e.target.value)}
              className="mt-1"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-gray-700">
              MOQ Unit *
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
            <label className="block text-xs font-bold uppercase text-gray-700">
              Delivery ETA
            </label>
            <Input
              value={deliveryEta}
              onChange={(e) => setDeliveryEta(e.target.value)}
              placeholder="Same Day / 4-6 hrs"
              className="mt-1 text-xs"
            />
          </div>
        </div>
      </div>

      {/* C. Compliance, Stock & Media */}
      <div className="space-y-3 rounded-2xl border border-gray-200 bg-white p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-gray-800">
            <ShieldCheck size={14} className="text-emerald-600" />
            <span>C. Compliance, Stock &amp; Media</span>
          </h4>
          {existingGstin && existingMdlLicense && (
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-700">
              Auto-filled from Partner Profile
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-bold uppercase text-gray-700">
              Partner GSTIN *
            </label>
            <Input
              required
              value={gstin}
              onChange={(e) => setGstin(e.target.value.toUpperCase())}
              placeholder="e.g. 37AABCU9603R1ZM"
              maxLength={20}
              className="mt-1 text-xs uppercase"
            />
            {!existingGstin && (
              <p className="mt-0.5 text-[10px] text-gray-500">
                Saved once to your partner profile for future listings
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-gray-700">
              Crusher Permit / MDL Number *
            </label>
            <Input
              required
              value={crusherOrMdlLicense}
              onChange={(e) =>
                setCrusherOrMdlLicense(e.target.value.toUpperCase())
              }
              placeholder="e.g. MDL-AP-2026-4410"
              maxLength={80}
              className="mt-1 text-xs uppercase"
            />
            {!existingMdlLicense && (
              <p className="mt-0.5 text-[10px] text-gray-500">
                Mineral Dealer License / Crusher Permit stored once in profile
              </p>
            )}
          </div>
        </div>

        <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
          <input
            type="checkbox"
            required
            checked={transitPassIncluded}
            onChange={(e) => setTransitPassIncluded(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded text-emerald-600 focus:ring-emerald-600"
          />
          <span className="text-xs font-bold text-emerald-950">
            Valid Transit Pass / Waybill &amp; GST Invoice will be provided with
            every load. *
          </span>
        </label>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-gray-200 p-3">
            <div>
              <p className="text-xs font-extrabold text-gray-900">
                In Stock Availability
              </p>
              <p className="text-[11px] text-gray-500">
                Show live to nearby buyers
              </p>
            </div>
            <input
              type="checkbox"
              checked={inStock}
              onChange={(e) => setInStock(e.target.checked)}
              className="h-5 w-5 rounded text-etukas-red focus:ring-etukas-red"
            />
          </label>

          <div className="rounded-xl border border-gray-200 p-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-gray-900">
                Aggregate Heap Photo
              </span>
              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                className="inline-flex items-center gap-1 rounded-lg border border-gray-300 bg-white px-2.5 py-1 text-[11px] font-bold text-gray-700 hover:bg-gray-50"
              >
                <Upload size={12} /> Upload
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
              <p className="mt-1 text-[11px] font-bold text-red-600">
                {imageError}
              </p>
            )}
            {imagePreview && (
              <div className="mt-2 flex items-center gap-2">
                <img
                  src={imagePreview}
                  alt="Aggregate heap preview"
                  className="h-12 w-12 rounded-lg border border-gray-200 object-cover"
                />
                <button
                  type="button"
                  onClick={() => {
                    setImageBase64(undefined);
                    setImagePreview(null);
                  }}
                  className="text-[11px] font-bold text-red-600 hover:underline"
                >
                  Remove
                </button>
              </div>
            )}
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase text-gray-700">
            Crusher Notes (Optional)
          </label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="VSI cubical granite metal, weighbridge slip & transit pass provided."
            className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-gray-900 focus:border-etukas-red focus:outline-none"
          />
        </div>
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
            ? "Update Aggregate Listing"
            : "Publish Crushed Stone Listing"}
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
