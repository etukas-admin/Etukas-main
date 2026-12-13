import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import {
  buildRiverSandInvoiceSummary,
  estimateRiverSandTransportCharges,
  getSandVehicleLabel,
  getStateSandPolicy,
  INDIAN_STATE_SAND_POLICIES,
  resolveIndianStateCode,
  resolveStockyardState,
  RIVER_SAND_CUSTOMER_VEHICLES,
  SAND_CATEGORY_SLUG,
  validateRiverSandGeoFence,
  type CreateRiverSandBookingInput,
  type CreateSandCallbackInput,
  type IndianStateCode,
  type PublicRiverSandPartnerOffer,
  type RiverSandBookingRecord,
  type RiverSandInvoiceSummary,
  type RiverSandTransportPartnerInput,
  type SandCallbackRequestRecord,
  type SandMetadata,
  type SandVehicleLoadKey
} from "@etukas/shared";
import { Prisma } from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { calculateDistanceKm, parseCoordinate } from "../../utils/geo.js";
import { HttpError } from "../../utils/http.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SAND_LISTINGS_FALLBACK_FILE = path.resolve(__dirname, "../../../data/sand-listings.json");
const RIVER_PARTNERS_FALLBACK_FILE = path.resolve(
  __dirname,
  "../../../data/river-sand-partners.json"
);
const RIVER_BOOKINGS_FALLBACK_FILE = path.resolve(
  __dirname,
  "../../../data/river-sand-bookings.json"
);
const SAND_CALLBACKS_FALLBACK_FILE = path.resolve(
  __dirname,
  "../../../data/sand-callbacks.json"
);

export interface FallbackSandListingRecord {
  listingId: string;
  productId: string;
  sellerProfileId: string;
  storeId: string;
  title: string;
  description: string;
  priceMinor: number;
  deliveryRadiusKm: number;
  isActive: boolean;
  metadata: SandMetadata;
  updatedAt: string;
}

export interface StoredRiverSandPartner {
  id: string;
  sellerProfileId: string;
  storeId: string;
  storeName: string;
  storeCity: string;
  storeState: string;
  storeLat: number | null;
  storeLng: number | null;
  partnerUserId?: string | null;
  operatingStockyards: string[];
  stockyardState: IndianStateCode;
  vehicleType: SandVehicleLoadKey;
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
  createdAt: string;
  updatedAt: string;
}

const memorySandListings = new Map<string, FallbackSandListingRecord>();
const memoryRiverPartners = new Map<string, StoredRiverSandPartner>();
const memoryRiverBookings = new Map<string, RiverSandBookingRecord>();
const memoryCallbacks = new Map<string, SandCallbackRequestRecord>();

function ensureDataDir(filePath: string) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function writeJsonSafe(filePath: string, data: unknown) {
  if (process.env.VITEST === "true" || process.env.NODE_ENV === "test") {
    return;
  }
  try {
    ensureDataDir(filePath);
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf8");
  } catch {
    // Non-fatal in read-only serverless file systems
  }
}

function readJsonArraySafe<T>(filePath: string): T[] {
  try {
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, "utf8");
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as T[];
    }
  } catch {
    // Ignore file read errors
  }
  return [];
}

export function isMissingSandSchemaError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = (error as { code?: string }).code;
  if (code === "P2021" || code === "P2022") return true;
  const msg = String((error as { message?: string }).message ?? "").toLowerCase();
  return (
    msg.includes("river_sand_transport_partners") ||
    msg.includes("river_sand_bookings") ||
    msg.includes("sand_callback_requests") ||
    msg.includes("sand_attributes") ||
    (msg.includes("does not exist") && msg.includes("sand"))
  );
}

// ─── M-Sand / P-Sand Metadata Fallback Store ──────────────────────────────────

export function saveFallbackSandListing(record: FallbackSandListingRecord): void {
  memorySandListings.set(record.listingId, record);
  writeJsonSafe(SAND_LISTINGS_FALLBACK_FILE, Array.from(memorySandListings.values()));
}

export function getFallbackSandListingById(listingId: string): FallbackSandListingRecord | undefined {
  const existing = memorySandListings.get(listingId);
  if (existing) return existing;
  for (const item of readJsonArraySafe<FallbackSandListingRecord>(SAND_LISTINGS_FALLBACK_FILE)) {
    if (item?.listingId) {
      memorySandListings.set(item.listingId, item);
    }
  }
  return memorySandListings.get(listingId);
}

export function resolveSandListingMetadata(sp: {
  id: string;
  product?: {
    category?: { slug?: string } | null;
    sandAttributes?: unknown;
    tmtMetadata?: unknown;
  } | null;
}): SandMetadata | null {
  const direct = sp.product?.sandAttributes as (SandMetadata & { _kind?: string }) | null | undefined;
  if (direct && (direct._kind === "sand" || direct.sand_category)) {
    return direct;
  }
  const meta = sp.product?.tmtMetadata as (SandMetadata & { _kind?: string }) | null | undefined;
  const catSlug = sp.product?.category?.slug;
  if (meta && (meta._kind === "sand" || (catSlug === SAND_CATEGORY_SLUG && meta.sand_category))) {
    return meta;
  }
  return getFallbackSandListingById(sp.id)?.metadata ?? null;
}

// ─── River Sand Transport Partner Helpers ─────────────────────────────────────

function saveFallbackRiverPartner(partner: StoredRiverSandPartner) {
  memoryRiverPartners.set(partner.id, partner);
  writeJsonSafe(RIVER_PARTNERS_FALLBACK_FILE, Array.from(memoryRiverPartners.values()));
}

function loadFallbackRiverPartners(): StoredRiverSandPartner[] {
  for (const rec of readJsonArraySafe<StoredRiverSandPartner>(RIVER_PARTNERS_FALLBACK_FILE)) {
    if (rec?.id && !memoryRiverPartners.has(rec.id)) {
      memoryRiverPartners.set(rec.id, rec);
    }
  }
  return Array.from(memoryRiverPartners.values());
}

function deleteFallbackRiverPartner(id: string) {
  loadFallbackRiverPartners();
  memoryRiverPartners.delete(id);
  writeJsonSafe(RIVER_PARTNERS_FALLBACK_FILE, Array.from(memoryRiverPartners.values()));
}

function mapDbPartner(row: any): StoredRiverSandPartner {
  return {
    id: row.id,
    sellerProfileId: row.sellerProfileId,
    storeId: row.storeId,
    storeName: row.store?.name ?? "Verified Transport Partner",
    storeCity: row.store?.city ?? "",
    storeState: row.store?.state ?? "Andhra Pradesh",
    storeLat: parseCoordinate(row.store?.latitude),
    storeLng: parseCoordinate(row.store?.longitude),
    partnerUserId: row.sellerProfile?.userId ?? null,
    operatingStockyards: Array.isArray(row.operatingStockyards) ? row.operatingStockyards : [],
    stockyardState: resolveIndianStateCode({ state: row.stockyardState }),
    vehicleType: row.vehicleType as SandVehicleLoadKey,
    vehicleCapacityTonnes: Number(row.vehicleCapacityTonnes ?? 10),
    vehicleRcNumber: row.vehicleRcNumber,
    minesRegistrationId: row.minesRegistrationId,
    hasActiveGps: Boolean(row.hasActiveGps),
    baseLoadingChargeInr: Number(row.baseLoadingChargeInr ?? 0),
    perKmTransportRateInr: Number(row.perKmTransportRateInr ?? 65),
    serviceableState: row.serviceableState ?? "Andhra Pradesh",
    serviceableDistricts: Array.isArray(row.serviceableDistricts) ? row.serviceableDistricts : [],
    serviceableMandals: Array.isArray(row.serviceableMandals) ? row.serviceableMandals : [],
    supportsAssistedBooking: Boolean(row.supportsAssistedBooking),
    isActive: Boolean(row.isActive),
    createdAt: row.createdAt ? new Date(row.createdAt).toISOString() : new Date().toISOString(),
    updatedAt: row.updatedAt ? new Date(row.updatedAt).toISOString() : new Date().toISOString()
  };
}

function computeDistanceFromStockyardOrStore(params: {
  customerLat?: number;
  customerLng?: number;
  stockyard?: string;
  stockyardState?: IndianStateCode;
  operatingStockyards: string[];
  storeLat: number | null;
  storeLng: number | null;
}): number | null {
  if (params.customerLat == null || params.customerLng == null) return null;

  const targetStockyard = params.stockyard || params.operatingStockyards[0] || "";
  const targetLower = targetStockyard.trim().toLowerCase();
  if (targetLower && targetLower !== "other") {
    const policiesToSearch = params.stockyardState
      ? [INDIAN_STATE_SAND_POLICIES[params.stockyardState], ...Object.values(INDIAN_STATE_SAND_POLICIES)]
      : Object.values(INDIAN_STATE_SAND_POLICIES);
    for (const cfg of policiesToSearch) {
      const sy = cfg.stockyards.find(
        (s) =>
          s.name.toLowerCase() === targetLower &&
          s.latitude !== undefined &&
          s.longitude !== undefined
      );
      if (sy && sy.latitude !== undefined && sy.longitude !== undefined) {
        return calculateDistanceKm(
          params.customerLat,
          params.customerLng,
          sy.latitude,
          sy.longitude
        );
      }
    }
  }
  if (params.storeLat !== null && params.storeLng !== null) {
    return calculateDistanceKm(
      params.customerLat,
      params.customerLng,
      params.storeLat,
      params.storeLng
    );
  }
  return null;
}

export async function listPublicRiverSandPartners(filters: {
  state?: string;
  district?: string;
  stockyard?: string;
  vehicleType?: string;
  latitude?: number;
  longitude?: number;
  distanceKm?: number;
}): Promise<PublicRiverSandPartnerOffer[]> {
  let partners: StoredRiverSandPartner[] = [];
  let dbWorked = false;

  try {
    const rows = await prisma.riverSandTransportPartner.findMany({
      where: {
        isActive: true,
        store: {
          isActive: true,
          sellerProfile: { verificationStatus: "APPROVED" }
        }
      },
      include: {
        store: true,
        sellerProfile: { select: { id: true, userId: true } }
      },
      orderBy: { updatedAt: "desc" }
    });
    partners = rows.map(mapDbPartner);
    dbWorked = true;
  } catch (err) {
    if (!isMissingSandSchemaError(err)) throw err;
  }

  if (!dbWorked) {
    partners = loadFallbackRiverPartners().filter((p) => p.isActive);
  } else {
    // Also merge any test/fallback-only partners not in DB
    const seen = new Set(partners.map((p) => p.id));
    for (const fb of loadFallbackRiverPartners()) {
      if (fb.isActive && !seen.has(fb.id)) {
        partners.push(fb);
      }
    }
  }

  const normalizedDistrict = filters.district?.trim().toLowerCase();
  const normalizedStockyard = filters.stockyard?.trim().toLowerCase();
  const normalizedVehicle = filters.vehicleType?.trim().toLowerCase();
  const requestedStateCode = filters.state?.trim()
    ? resolveIndianStateCode({ state: filters.state })
    : null;

  const filtered = partners.filter((partner) => {
    if (requestedStateCode) {
      const partnerStateCode = resolveIndianStateCode({
        state: partner.stockyardState || partner.serviceableState
      });
      if (partnerStateCode !== requestedStateCode) return false;
    }
    if (normalizedVehicle && partner.vehicleType.toLowerCase() !== normalizedVehicle) {
      return false;
    }
    if (normalizedStockyard && normalizedStockyard !== "all") {
      const hasStockyard = partner.operatingStockyards.some(
        (s) => s.toLowerCase() === normalizedStockyard
      );
      if (!hasStockyard) return false;
    }
    if (normalizedDistrict) {
      const hasDistrict =
        partner.serviceableDistricts.length === 0 ||
        partner.serviceableDistricts.some((d) => {
          const dl = d.toLowerCase();
          return dl === normalizedDistrict || dl.includes(normalizedDistrict) || normalizedDistrict.includes(dl);
        }) ||
        partner.storeCity.toLowerCase().includes(normalizedDistrict);
      if (!hasDistrict) return false;
    }
    return true;
  });

  const offers: PublicRiverSandPartnerOffer[] = filtered.map((partner) => {
    const computedDist = computeDistanceFromStockyardOrStore({
      customerLat: filters.latitude,
      customerLng: filters.longitude,
      stockyard: filters.stockyard,
      stockyardState: partner.stockyardState,
      operatingStockyards: partner.operatingStockyards,
      storeLat: partner.storeLat,
      storeLng: partner.storeLng
    });
    const effectiveDistanceKm = filters.distanceKm ?? computedDist ?? 25;
    return {
      id: partner.id,
      sellerProfileId: partner.sellerProfileId,
      storeId: partner.storeId,
      storeName: partner.storeName,
      storeCity: partner.storeCity,
      storeState: partner.storeState,
      operatingStockyards: partner.operatingStockyards,
      stockyardState: partner.stockyardState,
      vehicleType: partner.vehicleType,
      vehicleLabel: getSandVehicleLabel(partner.vehicleType),
      vehicleCapacityTonnes: partner.vehicleCapacityTonnes,
      vehicleRcNumber: partner.vehicleRcNumber,
      minesRegistrationId: partner.minesRegistrationId,
      hasActiveGps: partner.hasActiveGps,
      baseLoadingChargeInr: partner.baseLoadingChargeInr,
      perKmTransportRateInr: partner.perKmTransportRateInr,
      serviceableState: partner.serviceableState,
      serviceableDistricts: partner.serviceableDistricts,
      serviceableMandals: partner.serviceableMandals,
      supportsAssistedBooking: partner.supportsAssistedBooking,
      isActive: partner.isActive,
      distanceKm: computedDist,
      estimatedCharges: estimateRiverSandTransportCharges({
        baseLoadingChargeInr: partner.baseLoadingChargeInr,
        perKmTransportRateInr: partner.perKmTransportRateInr,
        distanceKm: effectiveDistanceKm
      }),
      updatedAt: partner.updatedAt
    };
  });

  offers.sort((a, b) => {
    const dA = a.distanceKm ?? Number.POSITIVE_INFINITY;
    const dB = b.distanceKm ?? Number.POSITIVE_INFINITY;
    if (dA !== dB) return dA - dB;
    return a.estimatedCharges.totalServiceChargeInr - b.estimatedCharges.totalServiceChargeInr;
  });

  return offers;
}

export async function listSellerRiverSandPartners(
  sellerProfileId: string
): Promise<StoredRiverSandPartner[]> {
  try {
    const rows = await prisma.riverSandTransportPartner.findMany({
      where: { sellerProfileId },
      include: { store: true },
      orderBy: { createdAt: "desc" }
    });
    return rows.map(mapDbPartner);
  } catch (err) {
    if (!isMissingSandSchemaError(err)) throw err;
    return loadFallbackRiverPartners().filter((p) => p.sellerProfileId === sellerProfileId);
  }
}

export async function createSellerRiverSandPartner(
  sellerProfileId: string,
  store: {
    id: string;
    name: string;
    city: string;
    state: string;
    latitude?: unknown;
    longitude?: unknown;
  },
  input: RiverSandTransportPartnerInput
): Promise<StoredRiverSandPartner> {
  const stateCode = resolveIndianStateCode({ state: input.stockyardState || store.state });
  const normalizedServiceableState = getStateSandPolicy(stateCode).stateName;
  const nowIso = new Date().toISOString();

  try {
    const created = await prisma.riverSandTransportPartner.create({
      data: {
        sellerProfileId,
        storeId: store.id,
        operatingStockyards: input.operatingStockyards,
        stockyardState: stateCode,
        vehicleType: input.vehicleType,
        vehicleCapacityTonnes: input.vehicleCapacityTonnes,
        vehicleRcNumber: input.vehicleRcNumber,
        minesRegistrationId: input.minesRegistrationId,
        hasActiveGps: input.hasActiveGps,
        baseLoadingChargeInr: input.baseLoadingChargeInr,
        perKmTransportRateInr: input.perKmTransportRateInr,
        serviceableState: normalizedServiceableState,
        serviceableDistricts: input.serviceableDistricts,
        serviceableMandals: input.serviceableMandals,
        supportsAssistedBooking: input.supportsAssistedBooking,
        isActive: input.isActive
      },
      include: { store: true }
    });
    const mapped = mapDbPartner(created);
    saveFallbackRiverPartner(mapped);
    return mapped;
  } catch (err) {
    if (!isMissingSandSchemaError(err)) throw err;
    const rec: StoredRiverSandPartner = {
      id: `rs-partner-${randomUUID().slice(0, 10)}`,
      sellerProfileId,
      storeId: store.id,
      storeName: store.name,
      storeCity: store.city,
      storeState: store.state,
      storeLat: parseCoordinate(store.latitude),
      storeLng: parseCoordinate(store.longitude),
      operatingStockyards: input.operatingStockyards,
      stockyardState: stateCode,
      vehicleType: input.vehicleType,
      vehicleCapacityTonnes: input.vehicleCapacityTonnes,
      vehicleRcNumber: input.vehicleRcNumber,
      minesRegistrationId: input.minesRegistrationId,
      hasActiveGps: input.hasActiveGps,
      baseLoadingChargeInr: input.baseLoadingChargeInr,
      perKmTransportRateInr: input.perKmTransportRateInr,
      serviceableState: normalizedServiceableState,
      serviceableDistricts: input.serviceableDistricts,
      serviceableMandals: input.serviceableMandals,
      supportsAssistedBooking: input.supportsAssistedBooking,
      isActive: input.isActive,
      createdAt: nowIso,
      updatedAt: nowIso
    };
    saveFallbackRiverPartner(rec);
    return rec;
  }
}

export async function updateSellerRiverSandPartner(
  id: string,
  sellerProfileId: string,
  input: Partial<RiverSandTransportPartnerInput>
): Promise<StoredRiverSandPartner> {
  try {
    const existing = await prisma.riverSandTransportPartner.findFirst({
      where: { id, sellerProfileId }
    });
    if (!existing) {
      throw new HttpError(404, "RIVER_PARTNER_NOT_FOUND", "River sand transport service not found");
    }
    const nextStockyardState = resolveIndianStateCode({
      state: input.stockyardState ?? existing.stockyardState
    });
    const nextStateName = getStateSandPolicy(nextStockyardState).stateName;
    const updated = await prisma.riverSandTransportPartner.update({
      where: { id },
      data: {
        operatingStockyards: input.operatingStockyards ?? existing.operatingStockyards,
        stockyardState: nextStockyardState,
        vehicleType: input.vehicleType ?? existing.vehicleType,
        vehicleCapacityTonnes: input.vehicleCapacityTonnes ?? existing.vehicleCapacityTonnes,
        vehicleRcNumber: input.vehicleRcNumber ?? existing.vehicleRcNumber,
        minesRegistrationId: input.minesRegistrationId ?? existing.minesRegistrationId,
        hasActiveGps: input.hasActiveGps ?? existing.hasActiveGps,
        baseLoadingChargeInr: input.baseLoadingChargeInr ?? existing.baseLoadingChargeInr,
        perKmTransportRateInr: input.perKmTransportRateInr ?? existing.perKmTransportRateInr,
        serviceableState: nextStateName,
        serviceableDistricts: input.serviceableDistricts ?? existing.serviceableDistricts,
        serviceableMandals: input.serviceableMandals ?? existing.serviceableMandals,
        supportsAssistedBooking:
          input.supportsAssistedBooking ?? existing.supportsAssistedBooking,
        isActive: input.isActive ?? existing.isActive
      },
      include: { store: true }
    });
    const mapped = mapDbPartner(updated);
    saveFallbackRiverPartner(mapped);
    return mapped;
  } catch (err) {
    if (err instanceof HttpError) throw err;
    if (!isMissingSandSchemaError(err)) throw err;
    const list = loadFallbackRiverPartners();
    const current = list.find((p) => p.id === id && p.sellerProfileId === sellerProfileId);
    if (!current) {
      throw new HttpError(404, "RIVER_PARTNER_NOT_FOUND", "River sand transport service not found");
    }
    const nextStockyardState = resolveIndianStateCode({
      state: input.stockyardState ?? current.stockyardState
    });
    const next: StoredRiverSandPartner = {
      ...current,
      ...input,
      stockyardState: nextStockyardState,
      serviceableState: getStateSandPolicy(nextStockyardState).stateName,
      updatedAt: new Date().toISOString()
    };
    saveFallbackRiverPartner(next);
    return next;
  }
}

export async function deleteSellerRiverSandPartner(
  id: string,
  sellerProfileId: string
): Promise<void> {
  try {
    const res = await prisma.riverSandTransportPartner.deleteMany({
      where: { id, sellerProfileId }
    });
    if (res.count === 0) {
      throw new HttpError(404, "RIVER_PARTNER_NOT_FOUND", "River sand transport service not found");
    }
    deleteFallbackRiverPartner(id);
  } catch (err) {
    if (err instanceof HttpError) throw err;
    if (!isMissingSandSchemaError(err)) throw err;
    deleteFallbackRiverPartner(id);
  }
}

// ─── River Sand Bookings ──────────────────────────────────────────────────────

function generateRiverBookingNumber(): string {
  const num = Math.floor(100000 + Math.random() * 900000);
  return `ETK-RS-${num}`;
}

function saveFallbackBooking(booking: RiverSandBookingRecord) {
  memoryRiverBookings.set(booking.id, booking);
  writeJsonSafe(RIVER_BOOKINGS_FALLBACK_FILE, Array.from(memoryRiverBookings.values()));
}

function loadFallbackBookings(): RiverSandBookingRecord[] {
  for (const rec of readJsonArraySafe<RiverSandBookingRecord>(RIVER_BOOKINGS_FALLBACK_FILE)) {
    if (rec?.id && !memoryRiverBookings.has(rec.id)) {
      memoryRiverBookings.set(rec.id, rec);
    }
  }
  return Array.from(memoryRiverBookings.values());
}

function mapDbBooking(row: any): RiverSandBookingRecord {
  const summary = row.invoiceSummary as RiverSandInvoiceSummary | null;
  const fallbackSummary =
    summary ??
    buildRiverSandInvoiceSummary({
      bookingNumber: row.bookingNumber,
      isAssistedBooking: Boolean(row.isAssistedBooking),
      govtOrderId: row.govtOrderId,
      pickupStockyard: row.pickupStockyard,
      pickupState: row.pickupState,
      sandType: row.sandType,
      vehicleType: row.vehicleType,
      vehicleRcNumber: row.partner?.vehicleRcNumber ?? null,
      minesRegistrationId: row.partner?.minesRegistrationId ?? null,
      loadingChargeInr: Number(row.loadingChargeInr ?? 0),
      transportCostInr: Number(row.transportCostInr ?? 0),
      distanceKm: Number(row.estimatedDistanceKm ?? 25),
      perKmRateInr: Number(row.partner?.perKmTransportRateInr ?? 65),
      issuedAt: row.createdAt ? new Date(row.createdAt).toISOString() : new Date().toISOString()
    });

  return {
    id: row.id,
    bookingNumber: row.bookingNumber,
    customerId: row.customerId ?? null,
    partnerId: row.partnerId ?? null,
    partnerStoreName: row.partner?.store?.name ?? null,
    customerName: row.customerName,
    customerPhone: row.customerPhone,
    sandType: row.sandType,
    vehicleType: row.vehicleType,
    pickupStockyard: row.pickupStockyard,
    pickupState: row.pickupState ?? "AP",
    deliveryAddress: row.deliveryAddress,
    deliveryCity: row.deliveryCity ?? null,
    deliveryDistrict: row.deliveryDistrict ?? null,
    deliveryState: row.deliveryState ?? "Andhra Pradesh",
    deliveryPin: row.deliveryPin,
    estimatedDistanceKm: row.estimatedDistanceKm ?? null,
    govtOrderId: row.govtOrderId ?? null,
    isAssistedBooking: Boolean(row.isAssistedBooking),
    sandCostInr: 0, // Legally locked to ₹0 under AP Free Sand Policy
    loadingChargeInr: Number(row.loadingChargeInr ?? 0),
    transportCostInr: Number(row.transportCostInr ?? 0),
    totalServiceChargeInr: Number(row.totalServiceChargeInr ?? 0),
    invoiceSummary: {
      ...fallbackSummary,
      sandCostInr: 0
    },
    status: row.status,
    notes: row.notes ?? null,
    createdAt: row.createdAt ? new Date(row.createdAt).toISOString() : new Date().toISOString(),
    updatedAt: row.updatedAt ? new Date(row.updatedAt).toISOString() : new Date().toISOString()
  };
}

export async function createRiverSandBooking(
  input: CreateRiverSandBookingInput,
  customerId?: string | null
): Promise<RiverSandBookingRecord> {
  // Resolve partner if specified or find nearest active matching partner
  let partner: StoredRiverSandPartner | null = null;
  if (input.partnerId) {
    try {
      const dbPartner = await prisma.riverSandTransportPartner.findUnique({
        where: { id: input.partnerId },
        include: { store: true, sellerProfile: { select: { userId: true } } }
      });
      if (dbPartner) partner = mapDbPartner(dbPartner);
    } catch (err) {
      if (!isMissingSandSchemaError(err)) throw err;
    }
    if (!partner) {
      partner = loadFallbackRiverPartners().find((p) => p.id === input.partnerId) ?? null;
    }
    if (!partner) {
      throw new HttpError(404, "RIVER_PARTNER_NOT_FOUND", "Selected transport partner was not found");
    }
  }

  const effectivePickupState = resolveStockyardState(
    input.pickupStockyard,
    partner?.stockyardState ?? input.pickupState
  );

  // Geo-fencing Guardrail: prevent inter-state river sand transport
  const geoCheck = validateRiverSandGeoFence({
    pickupStockyard: input.pickupStockyard,
    pickupState: effectivePickupState,
    deliveryPin: input.deliveryPin,
    deliveryState: input.deliveryState
  });
  if (!geoCheck.allowed) {
    throw new HttpError(
      400,
      "GEO_FENCE_BLOCKED",
      geoCheck.reason || "Inter-state river sand delivery is prohibited."
    );
  }

  // Upfront transparent Loading & Transport calculation (Sand Cost is ALWAYS 0)
  const vehicleDefaults =
    RIVER_SAND_CUSTOMER_VEHICLES.find((v) => v.key === input.vehicleType) ??
    RIVER_SAND_CUSTOMER_VEHICLES[0];
  const baseLoading = partner?.baseLoadingChargeInr ?? vehicleDefaults.defaultLoadingChargeInr;
  const perKmRate = partner?.perKmTransportRateInr ?? vehicleDefaults.defaultPerKmRateInr;
  const distanceKm = Math.max(5, Math.round(input.estimatedDistanceKm ?? 25));
  const estimate = estimateRiverSandTransportCharges({
    baseLoadingChargeInr: baseLoading,
    perKmTransportRateInr: perKmRate,
    distanceKm
  });

  const bookingNumber = generateRiverBookingNumber();
  const status = input.isAssistedBooking ? "PENDING_ASSISTANCE" : "CONFIRMED";
  const effectivePolicy = getStateSandPolicy(effectivePickupState);
  const resolvedDeliveryState = input.deliveryState?.trim() || effectivePolicy.stateName;
  const invoiceSummary = buildRiverSandInvoiceSummary({
    bookingNumber,
    isAssistedBooking: input.isAssistedBooking,
    govtOrderId: input.govtOrderId,
    pickupStockyard: input.pickupStockyard,
    pickupState: effectivePickupState,
    sandType: input.sandType,
    vehicleType: input.vehicleType,
    vehicleRcNumber: partner?.vehicleRcNumber ?? null,
    minesRegistrationId: partner?.minesRegistrationId ?? null,
    loadingChargeInr: estimate.loadingChargeInr,
    transportCostInr: estimate.transportCostInr,
    distanceKm: estimate.distanceKm,
    perKmRateInr: estimate.perKmRateInr
  });

  try {
    const created = await prisma.riverSandBooking.create({
      data: {
        bookingNumber,
        customerId: customerId ?? undefined,
        partnerId: partner?.id ?? undefined,
        customerName: input.customerName,
        customerPhone: input.customerPhone,
        sandType: input.sandType,
        vehicleType: input.vehicleType,
        pickupStockyard: input.pickupStockyard,
        pickupState: effectivePickupState,
        deliveryAddress: input.deliveryAddress,
        deliveryCity: input.deliveryCity,
        deliveryDistrict: input.deliveryDistrict,
        deliveryState: resolvedDeliveryState,
        deliveryPin: input.deliveryPin,
        estimatedDistanceKm: estimate.distanceKm,
        govtOrderId: input.isAssistedBooking ? null : input.govtOrderId?.trim() || null,
        isAssistedBooking: input.isAssistedBooking,
        sandCostInr: 0,
        loadingChargeInr: estimate.loadingChargeInr,
        transportCostInr: estimate.transportCostInr,
        totalServiceChargeInr: estimate.totalServiceChargeInr,
        invoiceSummary: invoiceSummary as unknown as Prisma.InputJsonValue,
        status,
        notes: input.notes
      },
      include: {
        partner: { include: { store: true } }
      }
    });

    if (partner?.partnerUserId) {
      try {
        await prisma.notification.create({
          data: {
            userId: partner.partnerUserId,
            title: input.isAssistedBooking
              ? `New Assisted River Sand Booking Request (${bookingNumber})`
              : `New River Sand Transport Booking (${bookingNumber})`,
            body: `${input.customerName} requested ${getSandVehicleLabel(input.vehicleType)} from ${input.pickupStockyard} to PIN ${input.deliveryPin}. Sand Cost: ₹0 | Loading & Transport: ₹${estimate.totalServiceChargeInr.toLocaleString("en-IN")}.`
          }
        });
      } catch {
        // Non-blocking notification failure
      }
    }

    const mapped = mapDbBooking(created);
    saveFallbackBooking(mapped);
    return mapped;
  } catch (err) {
    if (!isMissingSandSchemaError(err)) throw err;
    const nowIso = new Date().toISOString();
    const record: RiverSandBookingRecord = {
      id: `rs-book-${randomUUID().slice(0, 10)}`,
      bookingNumber,
      customerId: customerId ?? null,
      partnerId: partner?.id ?? null,
      partnerStoreName: partner?.storeName ?? null,
      customerName: input.customerName,
      customerPhone: input.customerPhone,
      sandType: input.sandType,
      vehicleType: input.vehicleType,
      pickupStockyard: input.pickupStockyard,
      pickupState: effectivePickupState,
      deliveryAddress: input.deliveryAddress,
      deliveryCity: input.deliveryCity ?? null,
      deliveryDistrict: input.deliveryDistrict ?? null,
      deliveryState: input.deliveryState,
      deliveryPin: input.deliveryPin,
      estimatedDistanceKm: estimate.distanceKm,
      govtOrderId: input.isAssistedBooking ? null : input.govtOrderId?.trim() || null,
      isAssistedBooking: input.isAssistedBooking,
      sandCostInr: 0,
      loadingChargeInr: estimate.loadingChargeInr,
      transportCostInr: estimate.transportCostInr,
      totalServiceChargeInr: estimate.totalServiceChargeInr,
      invoiceSummary,
      status,
      notes: input.notes ?? null,
      createdAt: nowIso,
      updatedAt: nowIso
    };
    saveFallbackBooking(record);
    return record;
  }
}

export async function listCustomerRiverSandBookings(
  customerId: string
): Promise<RiverSandBookingRecord[]> {
  try {
    const rows = await prisma.riverSandBooking.findMany({
      where: { customerId },
      include: { partner: { include: { store: true } } },
      orderBy: { createdAt: "desc" }
    });
    return rows.map(mapDbBooking);
  } catch (err) {
    if (!isMissingSandSchemaError(err)) throw err;
    return loadFallbackBookings()
      .filter((b) => b.customerId === customerId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }
}

export async function getRiverSandBookingByIdOrNumber(
  idOrNumber: string
): Promise<RiverSandBookingRecord | null> {
  try {
    const row = await prisma.riverSandBooking.findFirst({
      where: { OR: [{ id: idOrNumber }, { bookingNumber: idOrNumber }] },
      include: { partner: { include: { store: true } } }
    });
    if (row) return mapDbBooking(row);
  } catch (err) {
    if (!isMissingSandSchemaError(err)) throw err;
  }
  return (
    loadFallbackBookings().find(
      (b) => b.id === idOrNumber || b.bookingNumber === idOrNumber
    ) ?? null
  );
}

export async function listSellerRiverSandBookings(
  sellerProfileId: string
): Promise<RiverSandBookingRecord[]> {
  try {
    const rows = await prisma.riverSandBooking.findMany({
      where: {
        OR: [
          { partner: { sellerProfileId } },
          { isAssistedBooking: true, partnerId: null, status: "PENDING_ASSISTANCE" }
        ]
      },
      include: { partner: { include: { store: true } } },
      orderBy: { createdAt: "desc" }
    });
    return rows.map(mapDbBooking);
  } catch (err) {
    if (!isMissingSandSchemaError(err)) throw err;
    const sellerPartnerIds = new Set(
      loadFallbackRiverPartners()
        .filter((p) => p.sellerProfileId === sellerProfileId)
        .map((p) => p.id)
    );
    return loadFallbackBookings().filter(
      (b) =>
        (b.partnerId && sellerPartnerIds.has(b.partnerId)) ||
        (b.isAssistedBooking && !b.partnerId && b.status === "PENDING_ASSISTANCE")
    );
  }
}

export async function updateRiverSandBookingStatus(
  id: string,
  sellerProfileId: string,
  status: RiverSandBookingRecord["status"]
): Promise<RiverSandBookingRecord> {
  try {
    const booking = await prisma.riverSandBooking.findFirst({
      where: {
        id,
        OR: [{ partner: { sellerProfileId } }, { partnerId: null, isAssistedBooking: true }]
      }
    });
    if (!booking) {
      throw new HttpError(404, "RIVER_BOOKING_NOT_FOUND", "River sand booking not found");
    }
    const updated = await prisma.riverSandBooking.update({
      where: { id },
      data: { status },
      include: { partner: { include: { store: true } } }
    });
    const mapped = mapDbBooking(updated);
    saveFallbackBooking(mapped);
    return mapped;
  } catch (err) {
    if (err instanceof HttpError) throw err;
    if (!isMissingSandSchemaError(err)) throw err;
    const found = loadFallbackBookings().find((b) => b.id === id);
    if (!found) {
      throw new HttpError(404, "RIVER_BOOKING_NOT_FOUND", "River sand booking not found");
    }
    const next: RiverSandBookingRecord = {
      ...found,
      status,
      updatedAt: new Date().toISOString()
    };
    saveFallbackBooking(next);
    return next;
  }
}

// ─── Smart Empty State Callback Leads ─────────────────────────────────────────

export async function createSandCallbackRequest(
  input: CreateSandCallbackInput,
  customerId?: string | null
): Promise<SandCallbackRequestRecord> {
  const nowIso = new Date().toISOString();
  try {
    const created = await prisma.sandCallbackRequest.create({
      data: {
        customerId: customerId ?? undefined,
        customerName: input.customerName?.trim() || null,
        phone: input.phone.trim(),
        locationLabel: input.locationLabel.trim(),
        city: input.city?.trim() || null,
        district: input.district?.trim() || null,
        state: input.state?.trim() || null,
        postalCode: input.postalCode?.trim() || null,
        sandTab: input.sandTab,
        sandType: input.sandType.trim(),
        preferredVehicle: input.preferredVehicle?.trim() || null,
        notes: input.notes?.trim() || null
      }
    });
    const mapped: SandCallbackRequestRecord = {
      id: created.id,
      customerId: created.customerId ?? null,
      customerName: created.customerName ?? null,
      phone: created.phone,
      locationLabel: created.locationLabel,
      city: created.city ?? null,
      district: created.district ?? null,
      state: created.state ?? null,
      postalCode: created.postalCode ?? null,
      sandTab: created.sandTab,
      sandType: created.sandType,
      preferredVehicle: created.preferredVehicle ?? null,
      notes: created.notes ?? null,
      status: created.status,
      createdAt: created.createdAt.toISOString()
    };
    memoryCallbacks.set(mapped.id, mapped);
    writeJsonSafe(SAND_CALLBACKS_FALLBACK_FILE, Array.from(memoryCallbacks.values()));
    return mapped;
  } catch (err) {
    if (!isMissingSandSchemaError(err)) throw err;
    const rec: SandCallbackRequestRecord = {
      id: `sand-cb-${randomUUID().slice(0, 10)}`,
      customerId: customerId ?? null,
      customerName: input.customerName?.trim() || null,
      phone: input.phone.trim(),
      locationLabel: input.locationLabel.trim(),
      city: input.city?.trim() || null,
      district: input.district?.trim() || null,
      state: input.state?.trim() || null,
      postalCode: input.postalCode?.trim() || null,
      sandTab: input.sandTab,
      sandType: input.sandType.trim(),
      preferredVehicle: input.preferredVehicle?.trim() || null,
      notes: input.notes?.trim() || null,
      status: "NEW",
      createdAt: nowIso
    };
    memoryCallbacks.set(rec.id, rec);
    writeJsonSafe(SAND_CALLBACKS_FALLBACK_FILE, Array.from(memoryCallbacks.values()));
    return rec;
  }
}
