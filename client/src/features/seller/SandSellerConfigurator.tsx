import { useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  Crosshair,
  MapPin,
  Mountain,
  ShieldCheck,
  Truck,
  Upload,
  X
} from "lucide-react";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import type { SellerProductListing } from "../../services/api";
import {
  ALL_INDIAN_STATES_LIST,
  getStateSandPolicy,
  resolveIndianStateCode,
  SAND_CATEGORIES,
  SAND_PRICING_UNITS,
  SAND_VEHICLE_LOADS,
  SAND_WASHING_GRADES,
  type IndianStateCode,
  type PublicRiverSandPartnerOffer,
  type RiverSandStateCode,
  type RiverSandTransportPartnerInput,
  type SandPricingUnit,
  type SandProductCategory,
  type SandTransportChargeMode,
  type SandVehicleLoadKey,
  type SandWashingGrade,
  type SellerSandProductInput
} from "../../types/sand";
import { reverseGeocodeCoords } from "../location/gpsLocation";
import { ImageCropModal } from "./ImageCropModal";
import { cn } from "../../lib/utils";

type SandConfiguratorMode = "m_sand" | "river_sand" | null;

interface SandSellerConfiguratorProps {
  editingListing?: SellerProductListing | null;
  editingRiverService?: PublicRiverSandPartnerOffer | null;
  initialMode?: SandConfiguratorMode;
  storeCity?: string;
  storeState?: string;
  storePostalCode?: string;
  isSaving: boolean;
  errorMessage?: string | null;
  onCancel: () => void;
  onSubmitMSand: (payload: SellerSandProductInput) => Promise<void> | void;
  onSubmitRiverSand: (payload: RiverSandTransportPartnerInput) => Promise<void> | void;
}

const DELIVERY_RADIUS_PRESETS = [25, 40, 60, 100, 250] as const;

const FORM_A_VEHICLE_LOADS = SAND_VEHICLE_LOADS.filter(
  (v) =>
    v.key === "tractor_3_5t" ||
    v.key === "tipper_10t" ||
    v.key === "lorry_18t"
);

export function SandSellerConfigurator({
  editingListing,
  editingRiverService,
  initialMode = null,
  storeCity,
  storeState,
  storePostalCode,
  isSaving,
  errorMessage,
  onCancel,
  onSubmitMSand,
  onSubmitRiverSand
}: SandSellerConfiguratorProps) {
  const existingSandMeta = editingListing?.product?.sandMetadata ?? null;

  const resolvedInitialMode: SandConfiguratorMode = editingListing
    ? "m_sand"
    : editingRiverService
    ? "river_sand"
    : initialMode;

  const [mode, setMode] = useState<SandConfiguratorMode>(resolvedInitialMode);

  // ─── Form A (M-Sand / P-Sand) State ─────────────────────────────────────────
  const [sandCategory, setSandCategory] = useState<SandProductCategory>(
    existingSandMeta?.sand_category ?? "m_sand_concrete"
  );
  const [title, setTitle] = useState<string>(editingListing?.product?.name ?? "");
  const [washingGrade, setWashingGrade] = useState<SandWashingGrade>(
    existingSandMeta?.washing_grade ?? "double_washed"
  );
  const [pricingUnit, setPricingUnit] = useState<SandPricingUnit>(
    existingSandMeta?.pricing_unit ?? "per_tonne"
  );
  const [basePriceInr, setBasePriceInr] = useState<string>(
    String(
      existingSandMeta?.base_price_inr ??
        (editingListing ? Math.round(editingListing.priceMinor / 100) : 1150)
    )
  );

  const [vehicleLoadState, setVehicleLoadState] = useState<
    Record<
      "tractor_3_5t" | "tipper_10t" | "lorry_18t",
      { enabled: boolean; priceInr: string }
    >
  >({
    tractor_3_5t: {
      enabled: Boolean(
        existingSandMeta?.vehicle_load_pricing?.tractor_3_5t?.enabled
      ),
      priceInr: String(
        existingSandMeta?.vehicle_load_pricing?.tractor_3_5t?.price_inr ?? 4500
      )
    },
    tipper_10t: {
      enabled:
        existingSandMeta?.vehicle_load_pricing?.tipper_10t?.enabled ?? true,
      priceInr: String(
        existingSandMeta?.vehicle_load_pricing?.tipper_10t?.price_inr ?? 11500
      )
    },
    lorry_18t: {
      enabled: Boolean(
        existingSandMeta?.vehicle_load_pricing?.lorry_18t?.enabled
      ),
      priceInr: String(
        existingSandMeta?.vehicle_load_pricing?.lorry_18t?.price_inr ?? 19800
      )
    }
  });

  const [transportChargeMode, setTransportChargeMode] =
    useState<SandTransportChargeMode>(
      existingSandMeta?.transport_charge_mode ?? "included"
    );
  const [transportRatePerKmInr, setTransportRatePerKmInr] = useState<string>(
    String(existingSandMeta?.transport_rate_per_km_inr ?? 45)
  );
  const [deliveryRadiusKm, setDeliveryRadiusKm] = useState<string>(
    String(
      existingSandMeta?.delivery_radius_km ??
        editingListing?.deliveryRadiusKm ??
        40
    )
  );
  const [moqValue, setMoqValue] = useState<string>(
    String(existingSandMeta?.moq_value ?? editingListing?.minOrderQuantity ?? 5)
  );
  const [moqUnit, setMoqUnit] = useState<string>(
    existingSandMeta?.moq_unit ?? "Tonnes"
  );
  const [inStock, setInStock] = useState<boolean>(
    existingSandMeta?.in_stock ?? editingListing?.isActive ?? true
  );
  const [deliveryEta, setDeliveryEta] = useState<string>("Same Day");
  const [description, setDescription] = useState<string>(
    editingListing?.product?.description ?? ""
  );

  // Image upload state for Form A
  const [imageBase64, setImageBase64] = useState<string | undefined>(undefined);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [rawImage, setRawImage] = useState<string | null>(null);
  const [showCropModal, setShowCropModal] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  // ─── Form B (State-Aware River Sand Transport / Licensed Supply) State ───────
  const defaultStateCode: RiverSandStateCode = resolveIndianStateCode({
    state: editingRiverService?.stockyardState || storeState,
    postalCode: storePostalCode,
    city: storeCity
  });
  const initialPolicy = getStateSandPolicy(defaultStateCode);

  const [stockyardState, setStockyardState] =
    useState<RiverSandStateCode>(defaultStateCode);
  const partnerPolicy = useMemo(
    () => getStateSandPolicy(stockyardState),
    [stockyardState]
  );
  const [isDetectingGps, setIsDetectingGps] = useState(false);
  const [gpsLocationNote, setGpsLocationNote] = useState<string | null>(null);

  const [operatingStockyards, setOperatingStockyards] = useState<string[]>(
    editingRiverService?.operatingStockyards?.length
      ? editingRiverService.operatingStockyards
      : [initialPolicy.stockyards[0]?.name ?? "Rajahmundry"]
  );
  const [customStockyard, setCustomStockyard] = useState("");
  const [customDistrict, setCustomDistrict] = useState("");
  const [vehicleType, setVehicleType] = useState<SandVehicleLoadKey>(
    editingRiverService?.vehicleType ?? "tipper_10t"
  );
  const [vehicleRcNumber, setVehicleRcNumber] = useState<string>(
    editingRiverService?.vehicleRcNumber ?? ""
  );
  const [minesRegistrationId, setMinesRegistrationId] = useState<string>(
    editingRiverService?.minesRegistrationId ?? ""
  );
  const [hasActiveGps, setHasActiveGps] = useState<boolean>(
    editingRiverService?.hasActiveGps ?? true
  );
  const [baseLoadingChargeInr, setBaseLoadingChargeInr] = useState<string>(
    String(editingRiverService?.baseLoadingChargeInr ?? 1200)
  );
  const [perKmTransportRateInr, setPerKmTransportRateInr] = useState<string>(
    String(editingRiverService?.perKmTransportRateInr ?? 65)
  );
  const [serviceableDistricts, setServiceableDistricts] = useState<string[]>(
    editingRiverService?.serviceableDistricts?.length
      ? editingRiverService.serviceableDistricts
      : [initialPolicy.districts[0] ?? "East Godavari"]
  );
  const [mandalsText, setMandalsText] = useState<string>(
    editingRiverService?.serviceableMandals?.join(", ") ?? ""
  );
  const [supportsAssistedBooking, setSupportsAssistedBooking] =
    useState<boolean>(editingRiverService?.supportsAssistedBooking ?? true);
  const [riverActive, setRiverActive] = useState<boolean>(
    editingRiverService?.isActive ?? true
  );
  const [localValidationError, setLocalValidationError] = useState<string | null>(
    null
  );

  const availableDistricts = useMemo(
    () => partnerPolicy.districts,
    [partnerPolicy]
  );

  const applyPartnerStateChange = (nextState: IndianStateCode, detectedLabel?: string) => {
    const nextPolicy = getStateSandPolicy(nextState);
    setStockyardState(nextState);
    const defaultStockyard = nextPolicy.stockyards.find((s) => s.name !== "Other")?.name;
    setOperatingStockyards(defaultStockyard ? [defaultStockyard] : ["Other"]);
    setServiceableDistricts(
      nextPolicy.districts.length > 0 ? [nextPolicy.districts[0]] : [nextPolicy.stateName]
    );
    if (detectedLabel) {
      setGpsLocationNote(detectedLabel);
    }
  };

  const handlePartnerGpsDetect = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsLocationNote("GPS is unavailable on this browser. Select your state manually.");
      return;
    }
    setIsDetectingGps(true);
    setGpsLocationNote(null);
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const place = await reverseGeocodeCoords(coords.latitude, coords.longitude);
          const detectedCode = resolveIndianStateCode({
            state: place.state,
            postalCode: place.postalCode,
            city: place.city,
            district: place.district
          });
          const resolvedPolicy = getStateSandPolicy(detectedCode);
          applyPartnerStateChange(
            detectedCode,
            `Detected via GPS: ${place.city || place.district || resolvedPolicy.stateName}, ${resolvedPolicy.stateName}`
          );
        } finally {
          setIsDetectingGps(false);
        }
      },
      () => {
        setIsDetectingGps(false);
        setGpsLocationNote("GPS permission denied or unavailable. Select your state below.");
      },
      { enableHighAccuracy: true, timeout: 7000, maximumAge: 60000 }
    );
  };

  const selectedVehicleDef =
    SAND_VEHICLE_LOADS.find((v) => v.key === vehicleType) ??
    SAND_VEHICLE_LOADS[1];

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

  const toggleStockyard = (name: string) => {
    setOperatingStockyards((prev) =>
      prev.includes(name) ? prev.filter((item) => item !== name) : [...prev, name]
    );
  };

  const addCustomStockyard = () => {
    const trimmed = customStockyard.trim();
    if (!trimmed) return;
    if (!operatingStockyards.includes(trimmed)) {
      setOperatingStockyards((prev) => [...prev, trimmed]);
    }
    setCustomStockyard("");
  };

  const toggleDistrict = (dist: string) => {
    setServiceableDistricts((prev) =>
      prev.includes(dist) ? prev.filter((d) => d !== dist) : [...prev, dist]
    );
  };

  const handleFormASubmit = async (e: React.FormEvent) => {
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

    const payload: SellerSandProductInput = {
      sandCategory,
      washingGrade,
      pricingUnit,
      basePriceInr: parsedBase,
      vehicleLoads: {
        tractor_3_5t: {
          enabled: vehicleLoadState.tractor_3_5t.enabled,
          priceInr: Math.max(0, Math.round(Number(vehicleLoadState.tractor_3_5t.priceInr) || 0))
        },
        tipper_10t: {
          enabled: vehicleLoadState.tipper_10t.enabled,
          priceInr: Math.max(0, Math.round(Number(vehicleLoadState.tipper_10t.priceInr) || 0))
        },
        lorry_18t: {
          enabled: vehicleLoadState.lorry_18t.enabled,
          priceInr: Math.max(0, Math.round(Number(vehicleLoadState.lorry_18t.priceInr) || 0))
        }
      },
      transportChargeMode,
      transportRatePerKmInr:
        transportChargeMode === "extra_per_km"
          ? Math.max(0, Math.round(Number(transportRatePerKmInr) || 0))
          : 0,
      deliveryRadiusKm: Math.min(1000, Math.max(1, Math.round(Number(deliveryRadiusKm) || 35))),
      moqValue: Math.max(1, Math.round(Number(moqValue) || 1)),
      moqUnit: moqUnit.trim() || "Tonnes",
      inStock,
      title: title.trim() || undefined,
      description: description.trim() || undefined,
      deliveryEta,
      imageBase64
    };

    await onSubmitMSand(payload);
  };

  const handleFormBSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalValidationError(null);

    if (operatingStockyards.length === 0) {
      setLocalValidationError("Select at least one operating stockyard.");
      return;
    }
    if (vehicleRcNumber.trim().length < 6) {
      setLocalValidationError("Valid Vehicle RC Number is required.");
      return;
    }
    if (minesRegistrationId.trim().length < 4) {
      setLocalValidationError(
        `${partnerPolicy.partnerRegistrationLabel.replace(" *", "")} is required.`
      );
      return;
    }
    if (serviceableDistricts.length === 0) {
      setLocalValidationError("Select at least one serviceable district within the state.");
      return;
    }

    const mandals = mandalsText
      .split(",")
      .map((m) => m.trim())
      .filter(Boolean);

    const payload: RiverSandTransportPartnerInput = {
      operatingStockyards,
      stockyardState,
      vehicleType,
      vehicleCapacityTonnes: selectedVehicleDef.capacityTonnes,
      vehicleRcNumber: vehicleRcNumber.trim().toUpperCase(),
      minesRegistrationId: minesRegistrationId.trim().toUpperCase(),
      hasActiveGps,
      baseLoadingChargeInr: Math.max(0, Math.round(Number(baseLoadingChargeInr) || 0)),
      perKmTransportRateInr: Math.max(1, Math.round(Number(perKmTransportRateInr) || 1)),
      serviceableState: partnerPolicy.stateName,
      serviceableDistricts,
      serviceableMandals: mandals,
      supportsAssistedBooking,
      isActive: riverActive
    };

    await onSubmitRiverSand(payload);
  };

  // ─── 2-Option Selector Screen (Location & State-Policy Tailored) ───────────
  if (!mode) {
    return (
      <div className="space-y-4">
        {/* Partner Location & Policy Banner */}
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-extrabold text-emerald-950">
              <MapPin size={14} className="text-etukas-red shrink-0" />
              <span>
                Partner Operating State:{" "}
                <strong className="text-emerald-800">{partnerPolicy.stateName}</strong>
              </span>
              <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-black text-emerald-700 border border-emerald-200">
                {partnerPolicy.riverTabBadge}
              </span>
            </div>
            <button
              type="button"
              onClick={handlePartnerGpsDetect}
              disabled={isDetectingGps}
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-extrabold text-emerald-800 hover:bg-emerald-100 disabled:opacity-60"
            >
              <Crosshair size={12} className={isDetectingGps ? "animate-spin" : ""} />
              <span>{isDetectingGps ? "Detecting..." : "Detect GPS"}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 sm:items-center">
            <p className="text-[11px] text-emerald-900">
              {partnerPolicy.complianceBannerTitle}
            </p>
            <select
              aria-label="Partner Operating State"
              value={stockyardState}
              onChange={(e) => applyPartnerStateChange(e.target.value as IndianStateCode)}
              className="w-full rounded-xl border border-emerald-300 bg-white px-2.5 py-1.5 text-xs font-bold text-gray-900 focus:border-emerald-600 focus:outline-none"
            >
              {ALL_INDIAN_STATES_LIST.map((st) => (
                <option key={st.code} value={st.code}>
                  {st.name} ({st.code})
                </option>
              ))}
            </select>
          </div>
          {gpsLocationNote && (
            <p className="text-[11px] font-semibold text-emerald-800">{gpsLocationNote}</p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setMode("m_sand")}
            className="flex flex-col items-start rounded-2xl border-2 border-gray-200 bg-white p-4 text-left transition hover:border-etukas-red hover:bg-red-50/30"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-etukas-red">
              <Mountain size={20} />
            </div>
            <h4 className="mt-3 text-sm font-black text-gray-900">
              1. Sell M-Sand / P-Sand / Dust
            </h4>
            <p className="mt-1 text-xs font-semibold text-gray-500">
              {partnerPolicy.mSandHighlightBadge}
            </p>
            <p className="mt-2 text-[11px] text-gray-600">
              Configure washing grade, per-tonne/CFT rates, Tractor/Tipper/Lorry load pricing, delivery radius &amp; extra ₹/km transport.
            </p>
            <span className="mt-3 inline-flex items-center rounded-lg bg-etukas-red px-3 py-1 text-[11px] font-black text-white">
              Configure M-Sand Listing →
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMode("river_sand")}
            className="flex flex-col items-start rounded-2xl border-2 border-gray-200 bg-white p-4 text-left transition hover:border-emerald-600 hover:bg-emerald-50/30"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <Truck size={20} />
            </div>
            <h4 className="mt-3 text-sm font-black text-gray-900">
              {partnerPolicy.partnerModeBTitle}
            </h4>
            <p className="mt-1 text-xs font-semibold text-gray-500">
              {partnerPolicy.partnerModeBSubtitle}
            </p>
            <p className="mt-2 text-[11px] text-gray-600">
              {partnerPolicy.partnerModeBDescription}
            </p>
            <span className="mt-3 inline-flex items-center rounded-lg bg-emerald-700 px-3 py-1 text-[11px] font-black text-white">
              Configure {partnerPolicy.stateCode} River Sand Service →
            </span>
          </button>
        </div>

        <div className="flex justify-end pt-2">
          <Button type="button" variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </div>
    );
  }

  const combinedError = localValidationError || errorMessage;

  return (
    <div className="space-y-4">
      {!editingListing && !editingRiverService && (
        <div className="flex items-center justify-between rounded-xl bg-gray-50 px-3 py-2 text-xs">
          <span className="font-extrabold text-gray-700">
            Mode:{" "}
            <span className="text-etukas-red">
              {mode === "m_sand"
                ? "Sell M-Sand / P-Sand / Dust"
                : "Offer River Sand Delivery (Logistics-Only)"}
            </span>
          </span>
          <button
            type="button"
            onClick={() => {
              setLocalValidationError(null);
              setMode(null);
            }}
            className="inline-flex items-center gap-1 font-bold text-gray-600 hover:text-etukas-red"
          >
            <ArrowLeft size={13} /> Change option
          </button>
        </div>
      )}

      {combinedError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-bold text-red-700">
          {combinedError}
        </div>
      )}

      {mode === "m_sand" ? (
        /* ─── Form A: M-Sand / P-Sand Listing ─── */
        <form onSubmit={handleFormASubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold uppercase text-gray-700">
                Sand Category *
              </label>
              <select
                value={sandCategory}
                onChange={(e) => setSandCategory(e.target.value as SandProductCategory)}
                className="mt-1 block w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-bold text-gray-900 focus:border-etukas-red focus:outline-none"
              >
                {SAND_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-gray-700">
                Listing Title (Optional Area / Brand)
              </label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={`e.g. ${SAND_CATEGORIES.find((c) => c.id === sandCategory)?.shortLabel}${storeCity ? ` - ${storeCity}` : ""}`}
                className="mt-1 text-xs"
              />
            </div>
          </div>

          {/* Washing / Grade */}
          <div>
            <label className="block text-xs font-bold uppercase text-gray-700">
              Washing / Grade *
            </label>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {SAND_WASHING_GRADES.map((grade) => (
                <button
                  key={grade.id}
                  type="button"
                  onClick={() => setWashingGrade(grade.id)}
                  className={cn(
                    "rounded-xl border px-3 py-2 text-center text-xs font-extrabold transition",
                    washingGrade === grade.id
                      ? "border-etukas-red bg-red-50 text-etukas-red"
                      : "border-gray-200 bg-white text-gray-700 hover:border-gray-300"
                  )}
                >
                  {grade.label}
                </button>
              ))}
            </div>
          </div>

          {/* Pricing Unit + Base Price */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold uppercase text-gray-700">
                Pricing Unit *
              </label>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5 rounded-xl bg-gray-100 p-1">
                {SAND_PRICING_UNITS.map((unit) => (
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
                Base Price (₹ / {SAND_PRICING_UNITS.find((u) => u.id === pricingUnit)?.shortUnit}) *
              </label>
              <Input
                type="number"
                min={0}
                required
                value={basePriceInr}
                onChange={(e) => setBasePriceInr(e.target.value)}
                placeholder="e.g. 1150"
                className="mt-1"
              />
            </div>
          </div>

          {/* Vehicle Load Options */}
          <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-3.5">
            <label className="block text-xs font-bold uppercase text-gray-700">
              Vehicle Load Options (Per-Load Pricing ₹)
            </label>
            <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {FORM_A_VEHICLE_LOADS.map((load) => {
                const state =
                  vehicleLoadState[
                    load.key as "tractor_3_5t" | "tipper_10t" | "lorry_18t"
                  ];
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

          {/* Transport Charges & Delivery Radius */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-gray-200 p-3">
              <label className="block text-xs font-bold uppercase text-gray-700">
                Transport Charges
              </label>
              <div className="mt-2 flex gap-3 text-xs font-bold">
                <label className="flex cursor-pointer items-center gap-1.5">
                  <input
                    type="radio"
                    name="sandTransportMode"
                    checked={transportChargeMode === "included"}
                    onChange={() => setTransportChargeMode("included")}
                  />
                  <span>Included in Price</span>
                </label>
                <label className="flex cursor-pointer items-center gap-1.5">
                  <input
                    type="radio"
                    name="sandTransportMode"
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

          {/* MOQ + Stock + ETA */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-bold uppercase text-gray-700">
                MOQ Quantity *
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
                <option value="CFT">CFT</option>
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

          {/* Availability & Image Upload */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-gray-200 p-3">
              <div>
                <p className="text-xs font-extrabold text-gray-900">In Stock Availability</p>
                <p className="text-[11px] text-gray-500">Show live to nearby builders</p>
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
                  Real Yard / Sand Image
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
              {imageError && <p className="mt-1 text-[11px] font-bold text-red-600">{imageError}</p>}
              {imagePreview && (
                <div className="mt-2 flex items-center gap-2">
                  <img
                    src={imagePreview}
                    alt="Preview"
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
              Yard Description (Optional)
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Zero silt washed granite M-Sand, weighbridge slip provided with every load."
              className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-gray-900 focus:border-etukas-red focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 border-t pt-3">
            <Button type="button" variant="secondary" onClick={onCancel}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSaving}
              className="bg-etukas-red hover:bg-red-700 text-white"
            >
              {isSaving
                ? "Saving..."
                : editingListing
                ? "Update Sand Listing"
                : "Publish M-Sand Listing"}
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
      ) : (
        /* ─── Form B: State-Aware River Sand Transport / Licensed Supply ─── */
        <form onSubmit={handleFormBSubmit} className="space-y-4">
          {/* State Policy & Sand Cost Card */}
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="block text-[11px] font-black uppercase text-emerald-900">
                {partnerPolicy.stateName} Policy — {partnerPolicy.authorityName}
              </label>
              <button
                type="button"
                onClick={handlePartnerGpsDetect}
                disabled={isDetectingGps}
                className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-white px-2 py-0.5 text-[10px] font-bold text-emerald-800 hover:bg-emerald-100"
              >
                <Crosshair size={11} className={isDetectingGps ? "animate-spin" : ""} />
                <span>{isDetectingGps ? "Detecting..." : "Detect GPS State"}</span>
              </button>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-emerald-300 bg-white px-3 py-2 text-xs font-black text-emerald-800">
              <span>{partnerPolicy.sandCostDisplayLabel}</span>
              <ShieldCheck size={16} className="text-emerald-600" />
            </div>
            <p className="text-[11px] text-emerald-900">
              {partnerPolicy.partnerSandCostPolicyNote}
            </p>
          </div>

          {/* Operating Stockyards Multi-select */}
          <div>
            <label className="block text-xs font-bold uppercase text-gray-700">
              Operating {partnerPolicy.stateName} Stockyards / Reaches *
            </label>
            <div className="mt-2 flex flex-wrap gap-2">
              {partnerPolicy.stockyards
                .filter((s) => s.name !== "Other")
                .map((sy) => {
                  const selected = operatingStockyards.includes(sy.name);
                  return (
                    <button
                      key={sy.name}
                      type="button"
                      onClick={() => toggleStockyard(sy.name)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-extrabold transition",
                        selected
                          ? "border-emerald-600 bg-emerald-600 text-white"
                          : "border-gray-200 bg-white text-gray-700 hover:border-emerald-400"
                      )}
                    >
                      {selected && <Check size={12} />}
                      <span>{sy.name}</span>
                    </button>
                  );
                })}
              {operatingStockyards
                .filter(
                  (name) =>
                    !partnerPolicy.stockyards.some(
                      (s) => s.name.toLowerCase() === name.toLowerCase()
                    )
                )
                .map((custom) => (
                  <button
                    key={custom}
                    type="button"
                    onClick={() => toggleStockyard(custom)}
                    className="inline-flex items-center gap-1 rounded-full border border-emerald-600 bg-emerald-600 px-3 py-1.5 text-xs font-extrabold text-white"
                  >
                    <span>{custom}</span>
                    <X size={12} />
                  </button>
                ))}
            </div>
            <div className="mt-2 flex gap-2">
              <Input
                value={customStockyard}
                onChange={(e) => setCustomStockyard(e.target.value)}
                placeholder="Other stockyard name (optional)"
                className="h-8 text-xs"
              />
              <Button
                type="button"
                variant="secondary"
                onClick={addCustomStockyard}
                className="h-8 px-3 text-xs"
              >
                Add Other
              </Button>
            </div>
          </div>

          {/* Vehicle Type & Capacity + State */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold uppercase text-gray-700">
                Vehicle Type &amp; Capacity *
              </label>
              <select
                value={vehicleType}
                onChange={(e) =>
                  setVehicleType(e.target.value as SandVehicleLoadKey)
                }
                className="mt-1 block w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-bold text-gray-900"
              >
                {SAND_VEHICLE_LOADS.map((v) => (
                  <option key={v.key} value={v.key}>
                    {v.label} ({v.capacityTonnes}T)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-gray-700">
                Operating State *
              </label>
              <select
                value={stockyardState}
                onChange={(e) =>
                  applyPartnerStateChange(e.target.value as IndianStateCode)
                }
                className="mt-1 block w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-bold text-gray-900"
              >
                {ALL_INDIAN_STATES_LIST.map((st) => (
                  <option key={st.code} value={st.code}>
                    {st.name} ({st.code})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Compliance Details */}
          <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-black uppercase text-gray-800">
                Mandatory Compliance Details ({partnerPolicy.stateName})
              </p>
              {partnerPolicy.requiresAis140GpsAndHsrp && (
                <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-black text-blue-900">
                  AIS-140 GPS &amp; HSRP Required
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold text-gray-700">
                  Vehicle RC Number {partnerPolicy.requiresAis140GpsAndHsrp ? "(HSRP) *" : "*"}
                </label>
                <Input
                  required
                  value={vehicleRcNumber}
                  onChange={(e) => setVehicleRcNumber(e.target.value.toUpperCase())}
                  placeholder={`e.g. ${partnerPolicy.stateCode}05TX1234`}
                  className="mt-1 font-mono text-xs uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700">
                  {partnerPolicy.partnerRegistrationLabel}
                </label>
                <Input
                  required
                  value={minesRegistrationId}
                  onChange={(e) =>
                    setMinesRegistrationId(e.target.value.toUpperCase())
                  }
                  placeholder={partnerPolicy.partnerRegistrationPlaceholder}
                  className="mt-1 font-mono text-xs uppercase"
                />
              </div>
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-gray-200 bg-white p-2.5">
              <div>
                <span className="text-xs font-extrabold text-gray-900">
                  {partnerPolicy.requiresAis140GpsAndHsrp
                    ? "AIS-140 GPS & HSRP Active on Vehicle"
                    : "Active GPS Device Installed"}
                </span>
                <p className="text-[10px] text-gray-500">
                  Required by {partnerPolicy.authorityName} for trip tracking
                </p>
              </div>
              <input
                type="checkbox"
                checked={hasActiveGps}
                onChange={(e) => setHasActiveGps(e.target.checked)}
                className="h-5 w-5 rounded text-emerald-600 focus:ring-emerald-600"
              />
            </label>
          </div>

          {/* Loading & Transport Pricing */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold uppercase text-gray-700">
                Base Loading Charge (₹) *
              </label>
              <Input
                type="number"
                min={0}
                required
                value={baseLoadingChargeInr}
                onChange={(e) => setBaseLoadingChargeInr(e.target.value)}
                placeholder="1200"
                className="mt-1"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-gray-700">
                Per-km Transport Rate (₹/km) *
              </label>
              <Input
                type="number"
                min={1}
                required
                value={perKmTransportRateInr}
                onChange={(e) => setPerKmTransportRateInr(e.target.value)}
                placeholder="65"
                className="mt-1"
              />
            </div>
          </div>

          {/* Serviceable Districts & Mandals */}
          <div>
            <label className="block text-xs font-bold uppercase text-gray-700">
              Serviceable Districts ({partnerPolicy.stateName}
              {partnerPolicy.enforceIntraStateGeoFence ? " Intra-State Only" : ""}) *
            </label>
            <div className="mt-1.5 flex max-h-32 flex-wrap gap-1.5 overflow-y-auto rounded-xl border border-gray-200 bg-gray-50/70 p-2.5">
              {Array.from(new Set([...availableDistricts, ...serviceableDistricts])).map((dist) => {
                const selected = serviceableDistricts.includes(dist);
                return (
                  <button
                    key={dist}
                    type="button"
                    onClick={() => toggleDistrict(dist)}
                    className={cn(
                      "rounded-lg border px-2 py-1 text-[11px] font-bold transition",
                      selected
                        ? "border-emerald-600 bg-emerald-600 text-white"
                        : "border-gray-200 bg-white text-gray-700 hover:border-gray-300"
                    )}
                  >
                    {dist}
                  </button>
                );
              })}
            </div>
            <div className="mt-2 flex gap-2">
              <Input
                value={customDistrict}
                onChange={(e) => setCustomDistrict(e.target.value)}
                placeholder="Add another district name (optional)"
                className="h-8 text-xs"
              />
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  const trimmed = customDistrict.trim();
                  if (trimmed && !serviceableDistricts.includes(trimmed)) {
                    setServiceableDistricts((prev) => [...prev, trimmed]);
                  }
                  setCustomDistrict("");
                }}
                className="h-8 px-3 text-xs"
              >
                Add District
              </Button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-gray-700">
              Allowed Mandals / Taluks / Circles (Comma separated, optional)
            </label>
            <Input
              value={mandalsText}
              onChange={(e) => setMandalsText(e.target.value)}
              placeholder={`e.g. ${partnerPolicy.districts[0] || partnerPolicy.stateName} Rural, Central Zone`}
              className="mt-1 text-xs"
            />
          </div>

          {/* Assisted Booking & Active Toggles */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-amber-200 bg-amber-50/60 p-3">
              <div>
                <span className="text-xs font-extrabold text-amber-950">
                  Can you assist customers with {partnerPolicy.portalName}?
                </span>
                <p className="text-[10px] text-amber-800">{partnerPolicy.assistedFlowTitle}</p>
              </div>
              <input
                type="checkbox"
                checked={supportsAssistedBooking}
                onChange={(e) => setSupportsAssistedBooking(e.target.checked)}
                className="h-5 w-5 rounded text-emerald-600 focus:ring-emerald-600"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-gray-200 bg-white p-3">
              <div>
                <span className="text-xs font-extrabold text-gray-900">
                  Vehicle Active for Bookings
                </span>
                <p className="text-[10px] text-gray-500">Show on Customer River Sand tab</p>
              </div>
              <input
                type="checkbox"
                checked={riverActive}
                onChange={(e) => setRiverActive(e.target.checked)}
                className="h-5 w-5 rounded text-emerald-600 focus:ring-emerald-600"
              />
            </label>
          </div>

          <div className="flex justify-end gap-2 border-t pt-3">
            <Button type="button" variant="secondary" onClick={onCancel}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSaving}
              className="bg-emerald-700 hover:bg-emerald-800 text-white"
            >
              {isSaving
                ? "Saving..."
                : editingRiverService
                ? "Update River Sand Service"
                : "Publish River Sand Transport Service"}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
