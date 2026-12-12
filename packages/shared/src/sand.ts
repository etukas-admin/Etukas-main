import { z } from "zod";

export const SAND_CATEGORY_SLUG = "sand-aggregates" as const;

export type SandProductCategory =
  | "m_sand_concrete"
  | "p_sand_plastering"
  | "robosand"
  | "crusher_dust";

export type SandWashingGrade = "double_washed" | "single_washed" | "unwashed";

export type SandPricingUnit = "per_tonne" | "per_cft" | "per_vehicle_load";

export type SandVehicleLoadKey =
  | "tractor_3_5t"
  | "tipper_10t"
  | "lorry_18t"
  | "lorry_20t";

export type SandTransportChargeMode = "included" | "extra_per_km";

export type RiverSandType =
  | "godavari_coarse_concrete"
  | "godavari_fine_plastering"
  | "krishna_river_sand";

export type RiverSandStateCode = "AP" | "TS";

export interface SandVehicleLoadPriceEntry {
  enabled: boolean;
  price_inr: number;
  capacity_tonnes: number;
  label: string;
}

export interface SandMetadata {
  _kind?: "sand";
  sand_category: SandProductCategory;
  washing_grade: SandWashingGrade;
  quality_badge: string;
  pricing_unit: SandPricingUnit;
  base_price_inr: number;
  vehicle_load_pricing: Partial<Record<SandVehicleLoadKey, SandVehicleLoadPriceEntry>>;
  transport_charge_mode: SandTransportChargeMode;
  transport_rate_per_km_inr: number;
  delivery_radius_km: number;
  moq_value: number;
  moq_unit: string;
  in_stock: boolean;
  updated_at?: string;
}

export const SAND_CATEGORIES: ReadonlyArray<{
  id: SandProductCategory;
  label: string;
  shortLabel: string;
  chipLabel: string;
  isCode: string;
  description: string;
}> = [
  {
    id: "m_sand_concrete",
    label: "M-Sand (Concrete)",
    shortLabel: "Concrete M-Sand",
    chipLabel: "Concrete (M-Sand)",
    isCode: "IS 383 Grade",
    description: "Cubical crushed granite aggregate for RCC slabs, columns & beams."
  },
  {
    id: "p_sand_plastering",
    label: "P-Sand (Plastering)",
    shortLabel: "Plastering P-Sand",
    chipLabel: "Plastering (P-Sand)",
    isCode: "IS 383 Fine",
    description: "Zero-silt graded fine sand ideal for smooth internal & external plastering."
  },
  {
    id: "robosand",
    label: "Robosand",
    shortLabel: "Robosand",
    chipLabel: "Robosand",
    isCode: "IS 383 Zone-II",
    description: "VSI-crushed dust-free manufactured sand for brickwork & masonry."
  },
  {
    id: "crusher_dust",
    label: "Crusher Dust",
    shortLabel: "Crusher Dust",
    chipLabel: "Crusher Dust",
    isCode: "Sub-Base Grade",
    description: "Stone crusher fine dust for levelling, paver bedding & sub-base works."
  }
];

export const SAND_WASHING_GRADES: ReadonlyArray<{
  id: SandWashingGrade;
  label: string;
  badgeText: string;
}> = [
  { id: "double_washed", label: "Double Washed", badgeText: "Double Washed • IS 383 Grade" },
  { id: "single_washed", label: "Single Washed", badgeText: "Single Washed • Low Silt" },
  { id: "unwashed", label: "Unwashed", badgeText: "Dry Crushed" }
];

export const SAND_PRICING_UNITS: ReadonlyArray<{
  id: SandPricingUnit;
  label: string;
  shortUnit: string;
}> = [
  { id: "per_tonne", label: "Per Tonne", shortUnit: "Tonne" },
  { id: "per_cft", label: "Per CFT", shortUnit: "CFT" },
  { id: "per_vehicle_load", label: "Per Vehicle Load", shortUnit: "Load" }
];

export const SAND_VEHICLE_LOADS: ReadonlyArray<{
  key: SandVehicleLoadKey;
  label: string;
  shortLabel: string;
  chipLabel: string;
  capacityTonnes: number;
  approxCft: number;
}> = [
  {
    key: "tractor_3_5t",
    label: "Tractor (3.5T)",
    shortLabel: "Tractor 3.5T",
    chipLabel: "Tractor (3-4T)",
    capacityTonnes: 3.5,
    approxCft: 90
  },
  {
    key: "tipper_10t",
    label: "6-Tyre Tipper (10T)",
    shortLabel: "10T Tipper",
    chipLabel: "Tipper (10T)",
    capacityTonnes: 10,
    approxCft: 250
  },
  {
    key: "lorry_18t",
    label: "10-Tyre Lorry (18T)",
    shortLabel: "18T Lorry",
    chipLabel: "Lorry (18-20T)",
    capacityTonnes: 18,
    approxCft: 450
  },
  {
    key: "lorry_20t",
    label: "12-Tyre Lorry (20T)",
    shortLabel: "20T Lorry",
    chipLabel: "Lorry (20T)",
    capacityTonnes: 20,
    approxCft: 500
  }
];

export const RIVER_SAND_TYPES: ReadonlyArray<{
  id: RiverSandType;
  label: string;
  useCase: string;
}> = [
  {
    id: "godavari_coarse_concrete",
    label: "Godavari River Sand (Coarse - Concrete)",
    useCase: "RCC Slab, Footings & Columns"
  },
  {
    id: "godavari_fine_plastering",
    label: "Godavari River Sand (Fine - Plastering)",
    useCase: "Wall Plastering & Brickwork"
  },
  {
    id: "krishna_river_sand",
    label: "Krishna River Sand",
    useCase: "General Construction & Masonry"
  }
];

export const RIVER_SAND_STOCKYARDS: ReadonlyArray<{
  name: string;
  stateCode: RiverSandStateCode;
  district: string;
  latitude: number;
  longitude: number;
}> = [
  {
    name: "Rajahmundry",
    stateCode: "AP",
    district: "East Godavari",
    latitude: 17.0005,
    longitude: 81.804
  },
  {
    name: "Ravulapalem",
    stateCode: "AP",
    district: "Dr. B.R. Ambedkar Konaseema",
    latitude: 16.7647,
    longitude: 81.8424
  },
  {
    name: "Kovvur",
    stateCode: "AP",
    district: "East Godavari",
    latitude: 17.0189,
    longitude: 81.7279
  },
  {
    name: "Dowleswaram",
    stateCode: "AP",
    district: "East Godavari",
    latitude: 16.9392,
    longitude: 81.7878
  },
  {
    name: "Other",
    stateCode: "AP",
    district: "Andhra Pradesh",
    latitude: 16.5062,
    longitude: 80.648
  }
];

export const RIVER_SAND_CUSTOMER_VEHICLES: ReadonlyArray<{
  key: SandVehicleLoadKey;
  label: string;
  capacityTonnes: number;
  defaultLoadingChargeInr: number;
  defaultPerKmRateInr: number;
}> = [
  {
    key: "tipper_10t",
    label: "10-Tonne Tipper",
    capacityTonnes: 10,
    defaultLoadingChargeInr: 1200,
    defaultPerKmRateInr: 65
  },
  {
    key: "lorry_18t",
    label: "18-Tonne Lorry",
    capacityTonnes: 18,
    defaultLoadingChargeInr: 1800,
    defaultPerKmRateInr: 95
  },
  {
    key: "lorry_20t",
    label: "20-Tonne Lorry",
    capacityTonnes: 20,
    defaultLoadingChargeInr: 2000,
    defaultPerKmRateInr: 105
  }
];

export const AP_DISTRICTS: readonly string[] = [
  "Alluri Sitharama Raju",
  "Anakapalli",
  "Ananthapuramu",
  "Annamayya",
  "Bapatla",
  "Chittoor",
  "Dr. B.R. Ambedkar Konaseema",
  "East Godavari",
  "Eluru",
  "Guntur",
  "Kakinada",
  "Krishna",
  "Kurnool",
  "Nandyal",
  "NTR",
  "Palnadu",
  "Parvathipuram Manyam",
  "Prakasam",
  "Sri Potti Sriramulu Nellore",
  "Sri Sathya Sai",
  "Srikakulam",
  "Tirupati",
  "Visakhapatnam",
  "Vizianagaram",
  "West Godavari",
  "YSR Kadapa"
];

export const TS_DISTRICTS: readonly string[] = [
  "Adilabad",
  "Bhadradri Kothagudem",
  "Hanumakonda",
  "Hyderabad",
  "Jagtial",
  "Jangaon",
  "Jayashankar Bhupalpally",
  "Jogulamba Gadwal",
  "Kamareddy",
  "Karimnagar",
  "Khammam",
  "Kumuram Bheem Asifabad",
  "Mahabubabad",
  "Mahabubnagar",
  "Mancherial",
  "Medak",
  "Medchal-Malkajgiri",
  "Mulugu",
  "Nagarkurnool",
  "Nalgonda",
  "Narayanpet",
  "Nirmal",
  "Nizamabad",
  "Peddapalli",
  "Rajanna Sircilla",
  "Rangareddy",
  "Sangareddy",
  "Siddipet",
  "Suryapet",
  "Vikarabad",
  "Wanaparthy",
  "Warangal",
  "Yadadri Bhuvanagiri"
];

export function isValidIndianPinCode(pin: string): boolean {
  return /^\d{6}$/.test(pin.trim());
}

/**
 * Andhra Pradesh postal codes start with 3-digit prefixes 515 to 535.
 */
export function isAndhraPradeshPinCode(pin: string): boolean {
  const cleaned = pin.trim();
  if (!isValidIndianPinCode(cleaned)) return false;
  const prefix = Number.parseInt(cleaned.slice(0, 3), 10);
  return prefix >= 515 && prefix <= 535;
}

/**
 * Telangana postal codes start with 3-digit prefixes 500 to 509.
 */
export function isTelanganaPinCode(pin: string): boolean {
  const cleaned = pin.trim();
  if (!isValidIndianPinCode(cleaned)) return false;
  const prefix = Number.parseInt(cleaned.slice(0, 3), 10);
  return prefix >= 500 && prefix <= 509;
}

export function resolveStockyardState(stockyardName: string, explicitState?: string | null): RiverSandStateCode {
  if (explicitState) {
    const upper = explicitState.trim().toUpperCase();
    if (upper === "TS" || upper === "TELANGANA") return "TS";
    if (upper === "AP" || upper === "ANDHRA PRADESH") return "AP";
  }
  const match = RIVER_SAND_STOCKYARDS.find(
    (item) => item.name.toLowerCase() === stockyardName.trim().toLowerCase()
  );
  return match?.stateCode ?? "AP";
}

export interface RiverSandGeoFenceResult {
  allowed: boolean;
  pickupState: RiverSandStateCode;
  detectedPinState: RiverSandStateCode | "OTHER" | "INVALID";
  reason?: string;
}

/**
 * Enforces AP/TS intra-state river sand delivery compliance.
 * Inter-state river sand transport is prohibited under AP Free Sand & TS TGMDC regulations.
 */
export function validateRiverSandGeoFence(params: {
  pickupStockyard: string;
  pickupState?: string | null;
  deliveryPin: string;
  deliveryState?: string | null;
}): RiverSandGeoFenceResult {
  const pickupState = resolveStockyardState(params.pickupStockyard, params.pickupState);
  const pin = params.deliveryPin.trim();

  if (!isValidIndianPinCode(pin)) {
    return {
      allowed: false,
      pickupState,
      detectedPinState: "INVALID",
      reason: "Enter a valid 6-digit delivery PIN code to verify stockyard delivery limits."
    };
  }

  const detectedPinState: RiverSandStateCode | "OTHER" = isAndhraPradeshPinCode(pin)
    ? "AP"
    : isTelanganaPinCode(pin)
      ? "TS"
      : "OTHER";

  if (pickupState === "AP" && detectedPinState !== "AP") {
    return {
      allowed: false,
      pickupState,
      detectedPinState,
      reason:
        "Inter-state river sand transport is prohibited. AP stockyard pickups only allow delivery to Andhra Pradesh PIN codes (515xxx–535xxx)."
    };
  }

  if (pickupState === "TS" && detectedPinState !== "TS") {
    return {
      allowed: false,
      pickupState,
      detectedPinState,
      reason:
        "Inter-state river sand transport is prohibited. Telangana stockyard pickups only allow delivery to Telangana PIN codes (500xxx–509xxx)."
    };
  }

  const normalizedDeliveryState = (params.deliveryState || "").trim().toLowerCase();
  if (
    pickupState === "AP" &&
    normalizedDeliveryState &&
    normalizedDeliveryState.includes("telangana")
  ) {
    return {
      allowed: false,
      pickupState,
      detectedPinState,
      reason:
        "Inter-state river sand transport is prohibited. AP stockyard pickups cannot be delivered to Telangana."
    };
  }

  return {
    allowed: true,
    pickupState,
    detectedPinState
  };
}

export interface RiverSandTransportEstimate {
  sandCostInr: 0;
  loadingChargeInr: number;
  transportCostInr: number;
  totalServiceChargeInr: number;
  distanceKm: number;
  perKmRateInr: number;
}

export function estimateRiverSandTransportCharges(params: {
  baseLoadingChargeInr: number;
  perKmTransportRateInr: number;
  distanceKm: number;
}): RiverSandTransportEstimate {
  const safeDistanceKm = Math.max(5, Math.round(params.distanceKm));
  const loadingChargeInr = Math.max(0, Math.round(params.baseLoadingChargeInr));
  const perKmRateInr = Math.max(1, Math.round(params.perKmTransportRateInr));
  const transportCostInr = Math.round(safeDistanceKm * perKmRateInr);
  return {
    sandCostInr: 0,
    loadingChargeInr,
    transportCostInr,
    totalServiceChargeInr: loadingChargeInr + transportCostInr,
    distanceKm: safeDistanceKm,
    perKmRateInr
  };
}

export interface RiverSandInvoiceSummary {
  documentTitle: "River Sand Loading & Transport Service Summary";
  complianceNotice: string;
  bookingNumber: string;
  bookingMode: "GOVT_ORDER_ID" | "ASSISTED_12PM_SLOT";
  govtOrderId: string | null;
  pickupStockyard: string;
  sandTypeLabel: string;
  vehicleLabel: string;
  vehicleRcNumber: string | null;
  minesRegistrationId: string | null;
  sandCostInr: 0;
  loadingChargeInr: number;
  transportCostInr: number;
  totalServiceChargeInr: number;
  totalPayableInr: number;
  lineItems: Array<{
    code: "SAND_COST_FREE" | "LOADING_AND_TRANSPORT";
    label: string;
    amountInr: number;
    note: string;
  }>;
  issuedAt: string;
}

export function getRiverSandTypeLabel(sandType: string): string {
  return RIVER_SAND_TYPES.find((item) => item.id === sandType)?.label ?? sandType;
}

export function getSandVehicleLabel(vehicleType: string): string {
  return (
    RIVER_SAND_CUSTOMER_VEHICLES.find((item) => item.key === vehicleType)?.label ??
    SAND_VEHICLE_LOADS.find((item) => item.key === vehicleType)?.label ??
    vehicleType
  );
}

export function getSandCategoryLabel(category: SandProductCategory): string {
  return SAND_CATEGORIES.find((item) => item.id === category)?.label ?? category;
}

export function getSandWashingLabel(grade: SandWashingGrade): string {
  return SAND_WASHING_GRADES.find((item) => item.id === grade)?.label ?? grade;
}

export function getSandQualityBadge(
  category: SandProductCategory,
  grade: SandWashingGrade
): string {
  const cat = SAND_CATEGORIES.find((item) => item.id === category);
  const wash = SAND_WASHING_GRADES.find((item) => item.id === grade);
  if (grade === "double_washed") {
    return `${wash?.label ?? "Double Washed"} • ${cat?.isCode ?? "IS 383 Grade"}`;
  }
  return `${wash?.label ?? "Standard"} • ${cat?.isCode ?? "IS 383 Grade"}`;
}

export function buildRiverSandInvoiceSummary(params: {
  bookingNumber: string;
  isAssistedBooking: boolean;
  govtOrderId?: string | null;
  pickupStockyard: string;
  sandType: string;
  vehicleType: string;
  vehicleRcNumber?: string | null;
  minesRegistrationId?: string | null;
  loadingChargeInr: number;
  transportCostInr: number;
  distanceKm: number;
  perKmRateInr: number;
  issuedAt?: string;
}): RiverSandInvoiceSummary {
  const loadingChargeInr = Math.max(0, Math.round(params.loadingChargeInr));
  const transportCostInr = Math.max(0, Math.round(params.transportCostInr));
  const totalServiceChargeInr = loadingChargeInr + transportCostInr;

  return {
    documentTitle: "River Sand Loading & Transport Service Summary",
    complianceNotice:
      "AP Govt Free Sand Policy Compliance: River sand material cost is ₹0. Buyer pays strictly for loading and mines-registered transport logistics within DLSC limits.",
    bookingNumber: params.bookingNumber,
    bookingMode: params.isAssistedBooking ? "ASSISTED_12PM_SLOT" : "GOVT_ORDER_ID",
    govtOrderId: params.govtOrderId?.trim() || null,
    pickupStockyard: params.pickupStockyard,
    sandTypeLabel: getRiverSandTypeLabel(params.sandType),
    vehicleLabel: getSandVehicleLabel(params.vehicleType),
    vehicleRcNumber: params.vehicleRcNumber?.trim() || null,
    minesRegistrationId: params.minesRegistrationId?.trim() || null,
    sandCostInr: 0,
    loadingChargeInr,
    transportCostInr,
    totalServiceChargeInr,
    totalPayableInr: totalServiceChargeInr,
    lineItems: [
      {
        code: "SAND_COST_FREE",
        label: "Sand Cost (AP Govt Free Sand)",
        amountInr: 0,
        note: "Govt Free Sand — Not billed by Etukas or transport partner"
      },
      {
        code: "LOADING_AND_TRANSPORT",
        label: "Loading & Transport Service Charges",
        amountInr: totalServiceChargeInr,
        note: `Loading ₹${loadingChargeInr.toLocaleString("en-IN")} + Transport ₹${transportCostInr.toLocaleString("en-IN")} (~${Math.max(5, Math.round(params.distanceKm))} km @ ₹${Math.max(1, Math.round(params.perKmRateInr))}/km)`
      }
    ],
    issuedAt: params.issuedAt ?? new Date().toISOString()
  };
}

// ─── Zod Schemas ──────────────────────────────────────────────────────────────

const sandVehicleLoadOptionSchema = z.object({
  enabled: z.boolean(),
  priceInr: z.coerce.number().min(0).max(500_000)
});

export const sellerSandProductSchema = z.object({
  sandCategory: z.enum([
    "m_sand_concrete",
    "p_sand_plastering",
    "robosand",
    "crusher_dust"
  ]),
  washingGrade: z.enum(["double_washed", "single_washed", "unwashed"]),
  pricingUnit: z.enum(["per_tonne", "per_cft", "per_vehicle_load"]),
  basePriceInr: z.coerce.number().min(0).max(500_000),
  vehicleLoads: z
    .object({
      tractor_3_5t: sandVehicleLoadOptionSchema.optional(),
      tipper_10t: sandVehicleLoadOptionSchema.optional(),
      lorry_18t: sandVehicleLoadOptionSchema.optional(),
      lorry_20t: sandVehicleLoadOptionSchema.optional()
    })
    .optional(),
  transportChargeMode: z.enum(["included", "extra_per_km"]).default("included"),
  transportRatePerKmInr: z.coerce.number().min(0).max(5_000).default(0),
  deliveryRadiusKm: z.coerce.number().int().min(1).max(1000).default(35),
  moqValue: z.coerce.number().min(1).max(10_000).default(1),
  moqUnit: z.string().trim().min(1).max(30).default("Tonnes"),
  inStock: z.boolean().default(true),
  title: z.string().trim().max(160).optional(),
  description: z.string().trim().max(1000).optional(),
  deliveryEta: z.string().trim().min(2).max(40).default("Same Day"),
  imageBase64: z.string().optional()
});

export type SellerSandProductInput = z.infer<typeof sellerSandProductSchema>;

export const riverSandTransportPartnerSchema = z.object({
  operatingStockyards: z
    .array(z.string().trim().min(2).max(80))
    .min(1, "Select at least one operating stockyard"),
  stockyardState: z.enum(["AP", "TS"]).default("AP"),
  vehicleType: z.enum(["tractor_3_5t", "tipper_10t", "lorry_18t", "lorry_20t"]),
  vehicleCapacityTonnes: z.coerce.number().min(1).max(50),
  vehicleRcNumber: z
    .string()
    .trim()
    .min(6, "Valid Vehicle RC Number is required")
    .max(24)
    .transform((v) => v.toUpperCase()),
  minesRegistrationId: z
    .string()
    .trim()
    .min(4, "AP Dept. of Mines & Geology Registration ID is required")
    .max(60)
    .transform((v) => v.toUpperCase()),
  hasActiveGps: z.boolean().default(false),
  baseLoadingChargeInr: z.coerce.number().int().min(0).max(50_000),
  perKmTransportRateInr: z.coerce.number().int().min(1).max(2_000),
  serviceableState: z.string().trim().min(2).max(60).default("Andhra Pradesh"),
  serviceableDistricts: z
    .array(z.string().trim().min(2).max(80))
    .min(1, "Select at least one serviceable district"),
  serviceableMandals: z.array(z.string().trim().min(1).max(80)).default([]),
  supportsAssistedBooking: z.boolean().default(true),
  isActive: z.boolean().default(true)
});

export type RiverSandTransportPartnerInput = z.infer<
  typeof riverSandTransportPartnerSchema
>;

export const createRiverSandBookingSchema = z
  .object({
    partnerId: z.string().trim().min(1).optional(),
    customerName: z.string().trim().min(2, "Customer name is required").max(120),
    customerPhone: z
      .string()
      .trim()
      .regex(/^\+?[0-9\s-]{10,15}$/, "Enter a valid 10-digit mobile number"),
    sandType: z.enum([
      "godavari_coarse_concrete",
      "godavari_fine_plastering",
      "krishna_river_sand"
    ]),
    vehicleType: z.enum(["tractor_3_5t", "tipper_10t", "lorry_18t", "lorry_20t"]),
    pickupStockyard: z.string().trim().min(2).max(80).default("Rajahmundry"),
    pickupState: z.enum(["AP", "TS"]).optional(),
    deliveryAddress: z.string().trim().min(5, "Delivery address is required").max(300),
    deliveryCity: z.string().trim().max(80).optional(),
    deliveryDistrict: z.string().trim().max(80).optional(),
    deliveryState: z.string().trim().max(60).default("Andhra Pradesh"),
    deliveryPin: z.string().trim().regex(/^\d{6}$/, "Valid 6-digit PIN code is required"),
    estimatedDistanceKm: z.coerce.number().min(1).max(500).optional(),
    govtOrderId: z.string().trim().max(60).optional(),
    isAssistedBooking: z.boolean().default(false),
    notes: z.string().trim().max(500).optional()
  })
  .superRefine((data, ctx) => {
    if (!data.isAssistedBooking && (!data.govtOrderId || data.govtOrderId.trim().length < 4)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["govtOrderId"],
        message: "Enter your sand.ap.gov.in Order ID or choose Assisted 12 PM Slot booking."
      });
    }
  });

export type CreateRiverSandBookingInput = z.infer<typeof createRiverSandBookingSchema>;

export const createSandCallbackSchema = z.object({
  customerName: z.string().trim().max(120).optional(),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9\s-]{10,15}$/, "Enter a valid 10-digit mobile number"),
  locationLabel: z.string().trim().min(2, "Location is required").max(200),
  city: z.string().trim().max(80).optional(),
  district: z.string().trim().max(80).optional(),
  state: z.string().trim().max(60).optional(),
  postalCode: z.string().trim().max(10).optional(),
  sandTab: z.enum(["m_sand", "river_sand"]).default("m_sand"),
  sandType: z.string().trim().min(2, "Select a sand type").max(120),
  preferredVehicle: z.string().trim().max(80).optional(),
  notes: z.string().trim().max(500).optional()
});

export type CreateSandCallbackInput = z.infer<typeof createSandCallbackSchema>;

export interface PublicRiverSandPartnerOffer {
  id: string;
  sellerProfileId: string;
  storeId: string;
  storeName: string;
  storeCity: string;
  storeState: string;
  operatingStockyards: string[];
  stockyardState: RiverSandStateCode;
  vehicleType: SandVehicleLoadKey;
  vehicleLabel: string;
  vehicleCapacityTonnes: number;
  vehicleRcNumber: string;
  minesRegistrationId: string;
  hasActiveGps: boolean;
  baseLoadingChargeInr: number;
  perKmTransportRateInr: number;
  serviceableState: string;
  serviceableDistricts: string[];
  serviceableMandals: string[];
  supportsAssistedBooking: boolean;
  isActive: boolean;
  distanceKm: number | null;
  estimatedCharges: RiverSandTransportEstimate;
  updatedAt: string;
}

export interface RiverSandBookingRecord {
  id: string;
  bookingNumber: string;
  customerId: string | null;
  partnerId: string | null;
  partnerStoreName?: string | null;
  customerName: string;
  customerPhone: string;
  sandType: string;
  vehicleType: string;
  pickupStockyard: string;
  pickupState: string;
  deliveryAddress: string;
  deliveryCity: string | null;
  deliveryDistrict: string | null;
  deliveryState: string;
  deliveryPin: string;
  estimatedDistanceKm: number | null;
  govtOrderId: string | null;
  isAssistedBooking: boolean;
  sandCostInr: number;
  loadingChargeInr: number;
  transportCostInr: number;
  totalServiceChargeInr: number;
  invoiceSummary: RiverSandInvoiceSummary;
  status:
    | "PENDING_ASSISTANCE"
    | "CONFIRMED"
    | "VEHICLE_ASSIGNED"
    | "DISPATCHED"
    | "DELIVERED"
    | "CANCELLED";
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SandCallbackRequestRecord {
  id: string;
  customerId: string | null;
  customerName: string | null;
  phone: string;
  locationLabel: string;
  city: string | null;
  district: string | null;
  state: string | null;
  postalCode: string | null;
  sandTab: string;
  sandType: string;
  preferredVehicle: string | null;
  notes: string | null;
  status: "NEW" | "CONTACTED" | "CONVERTED" | "CLOSED";
  createdAt: string;
}
