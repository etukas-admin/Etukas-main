import {
  DEFAULT_AD_BANNER_PAGE_KEY,
  type AdBannerPageKey,
  type ApiResponse
} from "@etukas/shared";
import {
  isLikelyNetworkError,
  notifyNetworkError,
  notifyNetworkRecovered
} from "../lib/networkStatus";
import type {
  SellerEnquiryInput,
  Technician,
  TechnicianRegistrationInput,
  TechnicianBookingInput,
  TechnicianBookingDto,
  TechnicianReviewDto,
  TechnicianReviewInput,
  TechnicianPricingMode,
  CheckoutInput,
  OrderTrackingUpdateInput,
  TruckLocationPayload,
  TripSessionInfo,
  TrackingLinkResponse,
  TmtBrandCatalogItem,
  TmtBrandTier,
  TmtGrade,
  TmtMetadata,
  TmtVariant,
  SellerTmtListingInput,
  SellerTmtQuickRateInput,
  BatchAddTmtCartInput,
  BricksCatalogItem,
  BricksMetadata,
  BricksSubCategory,
  SellerBricksListingInput,
  CementBrandCatalogItem,
  CementBrandTier,
  CementMetadata,
  CementStageFilter,
  SellerCementListingInput,
  SandMetadata,
  SellerSandProductInput,
  AggregateMetadata,
  SellerAggregateProductInput,
  TileMarbleMetadata,
  SellerTileMarbleProductInput,
  SellerTileMarbleQuickUpdateInput,
  RiverSandTransportPartnerInput,
  PublicRiverSandPartnerOffer,
  CreateRiverSandBookingInput,
  RiverSandBookingRecord,
  CreateSandCallbackInput,
  SandCallbackRequestRecord,
  PartnerPromotion,
  PartnerPromotionInput,
  PartnerPromotionUpdateInput,
  AdminCustomerLocation,
  AdminCustomerRecord,
  AdminCustomersSummary,
  AdminCustomersResponse,
  AdminAnalyticsRange,
  AdminAnalyticsSummary,
  AdminDailyTrafficPoint,
  AdminHourlyTrafficPoint,
  AdminCategoryAnalyticsItem,
  AdminLocationAnalyticsItem,
  AdminDeviceAnalyticsItem,
  AdminTopPageItem,
  AdminRecentVisitItem,
  AdminAnalyticsResponse,
  ProductSortOption,
  StoreSortOption,
  ProductRankingMeta,
  SellerRankingMeta,
  ComplementarySuggestionItem,
  ComplementarySuggestionsResponse,
  SellerVisibilityScoreResponse,
  RankingWeightPreset,
  RankingWeightUpdateInput,
  AdminSellerSubscriptionRecord,
  AdminPromotionCampaignRecord,
  AdminCrossSellRuleRecord,
  SubscriptionTier,
  CampaignPlacement,
  PlumbingMode,
  PlumbingSubCategory,
  PlumbingSystemType,
  PlumbingSizeTier,
  PlumbingFamilyCatalogCard,
  PlumbingFamilyDetailResponse,
  PlumbingQuoteRequestDto,
  PlumbingQuoteResponseDto,
  PartnerPlumbingSetupResponse,
  PartnerPlumbingRuleDto,
  PartnerSkuOverrideDto,
  ElectricalMode,
  ElectricalSubCategory,
  ElectricalFamilyCatalogCard,
  ElectricalFamilyDetailResponse,
  PartnerElectricalSetupResponse,
  PartnerElectricalRuleDto,
  PartnerElectricalSkuOverrideDto,
  PaintMode,
  PaintSubCategory,
  PaintTier,
  PaintFinishType,
  PaintBaseType,
  ShadeTier,
  PaintFamilyCatalogCard,
  PaintFamilyDetailResponse,
  PaintShadeConfirmationDto,
  PartnerPaintSetupResponse,
  PartnerPaintRuleDto,
  PartnerPaintSkuOverrideDto,
  CustomerFeedbackRecord,
  CustomerFeedbackStatus,
  AdminCustomerFeedbacksSummary,
  AdminCustomerFeedbacksResponse
} from "@etukas/shared";

export type {
  CustomerFeedbackRecord,
  CustomerFeedbackStatus,
  AdminCustomerFeedbacksSummary,
  AdminCustomerFeedbacksResponse,
  Technician,
  TechnicianRegistrationInput,
  TechnicianBookingInput,
  TechnicianBookingDto,
  TechnicianReviewDto,
  TechnicianReviewInput,
  TechnicianPricingMode,
  CheckoutInput,
  OrderTrackingUpdateInput,
  TruckLocationPayload,
  TripSessionInfo,
  TrackingLinkResponse,
  PartnerPromotion,
  PartnerPromotionInput,
  PartnerPromotionUpdateInput,
  AdminCustomerLocation,
  AdminCustomerRecord,
  AdminCustomersSummary,
  AdminCustomersResponse,
  AdminAnalyticsRange,
  AdminAnalyticsSummary,
  AdminDailyTrafficPoint,
  AdminHourlyTrafficPoint,
  AdminCategoryAnalyticsItem,
  AdminLocationAnalyticsItem,
  AdminDeviceAnalyticsItem,
  AdminTopPageItem,
  AdminRecentVisitItem,
  AdminAnalyticsResponse,
  ProductSortOption,
  StoreSortOption,
  ProductRankingMeta,
  SellerRankingMeta,
  ComplementarySuggestionItem,
  ComplementarySuggestionsResponse,
  SellerVisibilityScoreResponse,
  RankingWeightPreset,
  RankingWeightUpdateInput,
  AdminSellerSubscriptionRecord,
  AdminPromotionCampaignRecord,
  AdminCrossSellRuleRecord,
  SubscriptionTier,
  CampaignPlacement,
  PlumbingMode,
  PlumbingSubCategory,
  PlumbingSystemType,
  PlumbingSizeTier,
  PlumbingFamilyCatalogCard,
  PlumbingFamilyDetailResponse,
  PlumbingQuoteRequestDto,
  PlumbingQuoteResponseDto,
  PartnerPlumbingSetupResponse,
  PartnerPlumbingRuleDto,
  PartnerSkuOverrideDto,
  ElectricalMode,
  ElectricalSubCategory,
  ElectricalFamilyCatalogCard,
  ElectricalFamilyDetailResponse,
  PartnerElectricalSetupResponse,
  PartnerElectricalRuleDto,
  PartnerElectricalSkuOverrideDto,
  PaintMode,
  PaintSubCategory,
  PaintTier,
  PaintFinishType,
  PaintBaseType,
  ShadeTier,
  PaintFamilyCatalogCard,
  PaintFamilyDetailResponse,
  PaintShadeConfirmationDto,
  PartnerPaintSetupResponse,
  PartnerPaintRuleDto,
  PartnerPaintSkuOverrideDto
};

export function normalizeApiBase(rawUrl?: string): string {
  const trimmed = (rawUrl ?? "").trim().replace(/\/+$/, "");
  if (!trimmed) {
    return "/api/v1";
  }
  if (!trimmed.endsWith("/api/v1")) {
    if (trimmed.endsWith("/api")) {
      return `${trimmed}/v1`;
    }
    return `${trimmed}/api/v1`;
  }
  return trimmed;
}

export const API_BASE = normalizeApiBase(import.meta.env.VITE_API_URL);

type ApiErrorPayload = {
  code: string;
  message: string;
  details?: unknown;
};

export class ApiError extends Error {
  constructor(
    message: string,
    public code: string,
    public status: number,
    public details?: unknown
  ) {
    super(message);
  }
}

export async function parseJsonResponse<T>(response: Response, url: string): Promise<ApiResponse<T>> {
  const contentType = response.headers.get("content-type") ?? "";
  const text = await response.text();

  try {
    return JSON.parse(text) as ApiResponse<T>;
  } catch {
    const trimmed = text.trim();
    const isHtml =
      trimmed.toLowerCase().startsWith("<!doctype") ||
      trimmed.toLowerCase().startsWith("<html") ||
      contentType.includes("text/html");

    if (isHtml) {
      throw new ApiError(
        `Backend API returned an HTML page (HTTP ${response.status}) instead of JSON for ${url}. Ensure VITE_API_URL is configured in your Vercel deployment to point to your backend service.`,
        "NON_JSON_RESPONSE",
        response.status,
        { contentType, preview: trimmed.slice(0, 200) }
      );
    }

    throw new ApiError(
      `Invalid JSON response (HTTP ${response.status}) from ${url}: ${trimmed.slice(0, 100) || "empty response"}`,
      "INVALID_JSON",
      response.status,
      { contentType, preview: trimmed.slice(0, 200) }
    );
  }
}

function detailsToMessage(error?: ApiErrorPayload) {
  if (!error) return "Unknown server error";
  if (error.code === "VALIDATION_ERROR" && error.details && typeof error.details === "object" && "fieldErrors" in error.details) {
    const fieldErrors = (error.details as { fieldErrors?: Record<string, string[]> }).fieldErrors;
    const messages = Object.entries(fieldErrors ?? {})
      .flatMap(([field, values]) => values.map((value) => `${field}: ${value}`))
      .filter(Boolean);
    if (messages.length > 0) return messages.join("; ");
  }

  return error.message || "Unknown server error";
}

function getStorageItem(key: string): string | null {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      return window.localStorage.getItem(key);
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

function setStorageItem(key: string, value: string): void {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage errors
  }
}

function removeStorageItem(key: string): void {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage errors
  }
}

let accessToken: string | null = getStorageItem("etukas_access_token");
let csrfToken: string | null = getStorageItem("etukas_csrf_token");
let refreshInFlight: Promise<string> | null = null;

async function refreshCsrfToken(): Promise<string> {
  const url = `${API_BASE}/auth/csrf`;
  const response = await fetch(url, { credentials: "include" });
  const payload = await parseJsonResponse<{ csrfToken: string }>(response, url);

  if (!response.ok || !payload.ok) {
    throw new ApiError(
      payload.ok ? `Unable to initialize secure session (HTTP ${response.status})` : payload.error.message,
      payload.ok ? "CSRF_INIT_FAILED" : payload.error.code,
      response.status,
      payload.ok ? undefined : payload.error.details
    );
  }

  csrfToken = payload.data.csrfToken;
  setStorageItem("etukas_csrf_token", csrfToken);
  return csrfToken;
}

async function refreshSessionToken(): Promise<string> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    const url = `${API_BASE}/auth/refresh`;
    const response = await fetch(url, { method: "POST", credentials: "include" });
    const payload = await parseJsonResponse<{ accessToken: string; csrfToken?: string }>(response, url);

    if (!response.ok || !payload.ok || !payload.data?.accessToken) {
      clearSession();
      throw new ApiError(
        payload.ok ? "Session expired. Please sign in again." : payload.error.message,
        payload.ok ? "SESSION_EXPIRED" : payload.error.code,
        response.status,
        payload.ok ? undefined : payload.error.details
      );
    }

    setSession(payload.data.accessToken, payload.data.csrfToken);
    return payload.data.accessToken;
  })().finally(() => {
    refreshInFlight = null;
  });

  return refreshInFlight;
}

export function getStoredUser(): User | null {
  try {
    const raw = getStorageItem("etukas_user");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export const AUTH_CHANGE_EVENT = "etukas_auth_change";

export function setSession(nextAccessToken: string | null, nextCsrfToken?: string | null, nextUser?: User | null) {
  accessToken = nextAccessToken;
  csrfToken = nextCsrfToken ?? csrfToken;
  if (nextAccessToken) setStorageItem("etukas_access_token", nextAccessToken);
  else removeStorageItem("etukas_access_token");
  if (nextCsrfToken) setStorageItem("etukas_csrf_token", nextCsrfToken);
  if (nextUser !== undefined) {
    if (nextUser) setStorageItem("etukas_user", JSON.stringify(nextUser));
    else removeStorageItem("etukas_user");
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
  }
}

export function clearSession() {
  setSession(null, null, null);
  removeStorageItem("etukas_access_token");
  removeStorageItem("etukas_csrf_token");
  removeStorageItem("etukas_user");
  csrfToken = null;
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
  }
}

export interface RequestOptions {
  signal?: AbortSignal;
}

async function requestApiPayload<T>(path: string, init: RequestInit = {}): Promise<ApiResponse<T> & { ok: true }> {
  if (init.signal?.aborted) {
    const abortError = new Error("Request was aborted");
    abortError.name = "AbortError";
    throw abortError;
  }

  const method = (init.method ?? "GET").toUpperCase();
  const requiresCsrf = !["GET", "HEAD", "OPTIONS"].includes(method);
  const isAuthOrPublic =
    path.startsWith("/auth/login") ||
    path.startsWith("/auth/register") ||
    path.startsWith("/auth/send-otp") ||
    path.startsWith("/auth/verify-otp") ||
    path.startsWith("/auth/forgot-password") ||
    path.startsWith("/auth/reset-password") ||
    path.startsWith("/auth/refresh") ||
    path.startsWith("/auth/csrf") ||
    path.startsWith("/seller-enquiries") ||
    path.startsWith("/seller-registration") ||
    path.startsWith("/technicians/register") ||
    path.startsWith("/driver/");

  const skipAuthRefresh =
    path.startsWith("/auth/login") ||
    path.startsWith("/auth/register") ||
    path.startsWith("/auth/send-otp") ||
    path.startsWith("/auth/verify-otp") ||
    path.startsWith("/auth/forgot-password") ||
    path.startsWith("/auth/reset-password") ||
    path.startsWith("/auth/refresh") ||
    path.startsWith("/auth/logout");

  if (requiresCsrf && !isAuthOrPublic && !csrfToken) {
    try {
      await refreshCsrfToken();
    } catch {
      // Non-blocking prefetch
    }
  }

  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json");
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  if (csrfToken && method !== "GET") headers.set("x-csrf-token", csrfToken);

  const url = `${API_BASE}${path}`;
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers,
      credentials: "include"
    });
    notifyNetworkRecovered();
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw err;
    }
    if (isLikelyNetworkError(err)) {
      notifyNetworkError({
        url,
        message: err instanceof Error ? err.message : undefined
      });
    }
    throw err;
  }
  let payload = await parseJsonResponse<T>(response, url);

  if (requiresCsrf && !payload.ok && payload.error?.code === "CSRF_FAILED") {
    try {
      const freshToken = await refreshCsrfToken();
      headers.set("x-csrf-token", freshToken);
      response = await fetch(url, {
        ...init,
        headers,
        credentials: "include"
      });
      payload = await parseJsonResponse<T>(response, url);
    } catch {
      // Fall through to error handler
    }
  }

  if (response.status === 401 && !skipAuthRefresh && (accessToken || getStoredUser())) {
    try {
      const freshAccess = await refreshSessionToken();
      headers.set("Authorization", `Bearer ${freshAccess}`);
      if (csrfToken && method !== "GET") headers.set("x-csrf-token", csrfToken);
      response = await fetch(url, {
        ...init,
        headers,
        credentials: "include"
      });
      payload = await parseJsonResponse<T>(response, url);
    } catch {
      // Session was already cleared by refreshSessionToken; surface original/refresh 401
    }
  }

  if (!payload.ok) {
    throw new ApiError(
      detailsToMessage(payload.error),
      payload.error?.code || `HTTP_${response.status}`,
      response.status,
      payload.error?.details
    );
  }
  return payload;
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const payload = await requestApiPayload<T>(path, init);
  return payload.data;
}

export async function apiWithMeta<T, M = Record<string, unknown>>(
  path: string,
  init: RequestInit = {}
): Promise<{ data: T; meta?: M }> {
  const payload = await requestApiPayload<T>(path, init);
  return { data: payload.data, meta: payload.meta as M | undefined };
}

export type ProductListParams = {
  category?: string;
  subCategory?: string;
  sandCategory?: string;
  aggregateSize?: string;
  vehicleLoad?: string;
  productMode?: string;
  roomUse?: string;
  sizeFt?: string;
  finish?: string;
  conceptGroupId?: string;
  brand?: string;
  storeId?: string;
  city?: string;
  pageSize?: number;
  q?: string;
  sort?: ProductSortOption;
  latitude?: number;
  longitude?: number;
};

function buildProductsQueryString(params?: ProductListParams): string {
  const query = new URLSearchParams();
  query.set("pageSize", String(params?.pageSize ?? 24));
  if (params?.category) query.set("category", params.category);
  if (params?.subCategory) query.set("subCategory", params.subCategory);
  if (params?.sandCategory) query.set("sandCategory", params.sandCategory);
  if (params?.aggregateSize) query.set("aggregateSize", params.aggregateSize);
  if (params?.vehicleLoad) query.set("vehicleLoad", params.vehicleLoad);
  if (params?.productMode) query.set("productMode", params.productMode);
  if (params?.roomUse) query.set("roomUse", params.roomUse);
  if (params?.sizeFt) query.set("sizeFt", params.sizeFt);
  if (params?.finish) query.set("finish", params.finish);
  if (params?.conceptGroupId) query.set("conceptGroupId", params.conceptGroupId);
  if (params?.brand) query.set("brand", params.brand);
  if (params?.storeId) query.set("storeId", params.storeId);
  if (params?.city) query.set("city", params.city);
  if (params?.q) query.set("q", params.q);
  if (params?.sort) query.set("sort", params.sort);
  if (params?.latitude !== undefined) query.set("latitude", String(params.latitude));
  if (params?.longitude !== undefined) query.set("longitude", String(params.longitude));
  return query.toString();
}

export const marketplaceApi = {
  categories: (options?: RequestOptions) => api<Category[]>("/categories", { signal: options?.signal }),
  products: (params?: ProductListParams, options?: RequestOptions) =>
    api<StoreProduct[]>(`/products?${buildProductsQueryString(params)}`, {
      signal: options?.signal
    }),
  productsWithMeta: (params?: ProductListParams, options?: RequestOptions) =>
    apiWithMeta<StoreProduct[], ProductsResponseMeta>(
      `/products?${buildProductsQueryString(params)}`,
      { signal: options?.signal }
    ),
  productById: (
    id: string,
    params?: { latitude?: number; longitude?: number; city?: string },
    options?: RequestOptions
  ) => {
    const query = new URLSearchParams();
    if (params?.latitude !== undefined) query.set("latitude", String(params.latitude));
    if (params?.longitude !== undefined) query.set("longitude", String(params.longitude));
    if (params?.city) query.set("city", params.city);
    const qs = query.toString();
    return api<StoreProduct>(`/products/${encodeURIComponent(id)}${qs ? `?${qs}` : ""}`, { signal: options?.signal });
  },
  getProductReviews: (productId: string, options?: RequestOptions) =>
    api<ProductReviewsResult>(`/products/${encodeURIComponent(productId)}/reviews`, { signal: options?.signal }),
  stores: (
    params?: { city?: string; latitude?: number; longitude?: number; sort?: StoreSortOption },
    options?: RequestOptions
  ) => {
    const query = new URLSearchParams();
    if (params?.city) query.set("city", params.city);
    if (params?.latitude !== undefined) query.set("latitude", String(params.latitude));
    if (params?.longitude !== undefined) query.set("longitude", String(params.longitude));
    if (params?.sort) query.set("sort", params.sort);
    const qs = query.toString();
    return api<Store[]>(qs ? `/stores/nearby?${qs}` : "/stores/nearby", { signal: options?.signal });
  },
  login: async (body: {
    email?: string;
    identifier?: string;
    password: string;
    portal?: "customer" | "partner";
  }) => {
    const result = await api<{ accessToken: string; csrfToken: string; user: User }>("/auth/login", { method: "POST", body: JSON.stringify(body) });
    setSession(result.accessToken, result.csrfToken, result.user);
    return result.user;
  },
  sendOtp: (body: {
    email: string;
    role: "customer" | "partner";
    purpose: "registration" | "forgot_password";
  }) =>
    api<{ message: string; expiresInSeconds: number; resendAfterSeconds: number }>("/auth/send-otp", {
      method: "POST",
      body: JSON.stringify(body)
    }),
  verifyOtp: (body: {
    email: string;
    role: "customer" | "partner";
    purpose: "registration" | "forgot_password";
    otp: string;
  }) =>
    api<{ verified: boolean; verificationToken: string; message: string }>("/auth/verify-otp", {
      method: "POST",
      body: JSON.stringify(body)
    }),
  requestPasswordReset: (body: { identifier: string }) =>
    api<{ message: string }>("/auth/forgot-password", { method: "POST", body: JSON.stringify(body) }),
  resetPassword: (
    body:
      | {
          email: string;
          role: "customer" | "partner";
          newPassword: string;
          verificationToken?: string;
        }
      | {
          identifier: string;
          newPassword: string;
          otp?: string;
          currentPassword?: string;
        }
  ) => api<{ message: string }>("/auth/reset-password", { method: "POST", body: JSON.stringify(body) }),
  changePassword: (body: { currentPassword: string; newPassword: string }) =>
    api<{ message: string }>("/auth/change-password", { method: "POST", body: JSON.stringify(body) }),
  logout: async () => {
    try {
      await api("/auth/logout", { method: "POST" });
    } catch {}
    clearSession();
  },
  me: (options?: RequestOptions) => api<User>("/auth/me", { signal: options?.signal }),
  updateProfile: (body: { name: string; mobile?: string }) =>
    api<User>("/auth/me", { method: "PATCH", body: JSON.stringify(body) }),
  register: (body: {
    name: string;
    email: string;
    mobile: string;
    password: string;
    verificationToken?: string;
    deliveryLocation?: {
      label?: string;
      city?: string;
      district?: string;
      state?: string;
      postalCode?: string;
      latitude?: number;
      longitude?: number;
    };
  }) => api<User>("/auth/register", { method: "POST", body: JSON.stringify(body) }),
  submitSellerEnquiry: (body: SellerEnquiryInput) => api<SellerEnquiry>("/seller-enquiries", { method: "POST", body: JSON.stringify(body) }),
  adminCustomers: (options?: RequestOptions) =>
    api<AdminCustomersResponse>("/admin/customers", { signal: options?.signal }),
  adminAnalytics: (range: AdminAnalyticsRange = "30d", options?: RequestOptions) =>
    api<AdminAnalyticsResponse>(`/admin/analytics?range=${encodeURIComponent(range)}`, {
      signal: options?.signal
    }),
  submitCustomerFeedback: (body: { message: string }) =>
    api<CustomerFeedbackRecord>("/feedback", {
      method: "POST",
      body: JSON.stringify(body)
    }),
  myCustomerFeedbacks: (options?: RequestOptions) =>
    api<CustomerFeedbackRecord[]>("/feedback/my", { signal: options?.signal }),
  adminCustomerFeedbacks: (options?: RequestOptions) =>
    api<AdminCustomerFeedbacksResponse>("/admin/feedbacks", { signal: options?.signal }),
  adminUpdateFeedbackStatus: (id: string, status: CustomerFeedbackStatus) =>
    api<CustomerFeedbackRecord>(`/admin/feedbacks/${encodeURIComponent(id)}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status })
    }),
  rankingSuggestions: (
    params: {
      sourceCategory?: string;
      sourceCategories?: string[];
      excludeProductIds?: string[];
      cartStoreIds?: string[];
      latitude?: number;
      longitude?: number;
      city?: string;
      limit?: number;
    },
    options?: RequestOptions
  ) => {
    const query = new URLSearchParams();
    if (params.sourceCategory) query.set("sourceCategory", params.sourceCategory);
    if (params.sourceCategories?.length) {
      query.set("sourceCategories", params.sourceCategories.join(","));
    }
    if (params.excludeProductIds?.length) {
      query.set("excludeProductIds", params.excludeProductIds.join(","));
    }
    if (params.cartStoreIds?.length) {
      query.set("cartStoreIds", params.cartStoreIds.join(","));
    }
    if (params.latitude !== undefined) query.set("latitude", String(params.latitude));
    if (params.longitude !== undefined) query.set("longitude", String(params.longitude));
    if (params.city) query.set("city", params.city);
    if (params.limit !== undefined) query.set("limit", String(params.limit));
    return api<ComplementarySuggestionsResponse>(`/ranking/suggestions?${query.toString()}`, {
      signal: options?.signal
    });
  },
  logRankingEvents: (
    events: Array<{
      eventType: "IMPRESSION" | "CLICK" | "ADD_TO_CART" | "ORDER_PLACED" | "ORDER_CANCELLED";
      visitorId?: string | null;
      sessionKey?: string | null;
      storeProductId?: string | null;
      storeId?: string | null;
      campaignId?: string | null;
      categorySlug?: string | null;
      surface?: "products" | "search" | "cement_hub" | "tmt_hub" | "bricks_hub" | "cross_sell" | "stores";
      position?: number | null;
      isPromoted?: boolean;
      organicScore?: number | null;
      distanceKm?: number | null;
      landedPriceMinor?: number | null;
    }>
  ) =>
    api<{ recorded: number }>("/ranking/events", {
      method: "POST",
      body: JSON.stringify({ events })
    }).catch(() => ({ recorded: 0 })),
  sellerVisibilityScore: (options?: RequestOptions) =>
    api<SellerVisibilityScoreResponse>("/seller/visibility-score", { signal: options?.signal }),
  sellerConfirmRates: () =>
    api<{ updatedCount: number; confirmedAt: string }>("/seller/products/confirm-rates", {
      method: "POST"
    }),
  adminRankingWeights: (options?: RequestOptions) =>
    api<RankingWeightPreset[]>("/admin/ranking/weights", { signal: options?.signal }),
  adminUpdateRankingWeight: (presetKey: string, body: RankingWeightUpdateInput) =>
    api<RankingWeightPreset>(`/admin/ranking/weights/${encodeURIComponent(presetKey)}`, {
      method: "PUT",
      body: JSON.stringify(body)
    }),
  adminSubscriptions: (options?: RequestOptions) =>
    api<AdminSellerSubscriptionRecord[]>("/admin/ranking/subscriptions", { signal: options?.signal }),
  adminAssignSubscription: (body: {
    sellerProfileId: string;
    tier: SubscriptionTier;
    startsAt?: string;
    endsAt: string;
    paymentReference?: string | null;
    notes?: string | null;
  }) =>
    api("/admin/ranking/subscriptions", { method: "POST", body: JSON.stringify(body) }),
  adminUpdateSubscriptionStatus: (id: string, body: { status?: string; endsAt?: string }) =>
    api(`/admin/ranking/subscriptions/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(body)
    }),
  adminCampaigns: (options?: RequestOptions) =>
    api<AdminPromotionCampaignRecord[]>("/admin/ranking/campaigns", { signal: options?.signal }),
  adminCreateCampaign: (body: {
    sellerProfileId: string;
    storeId: string;
    storeProductId?: string | null;
    categorySlug?: string | null;
    placement: CampaignPlacement;
    title?: string | null;
    offerText?: string | null;
    badgeLabel?: "Featured" | "Sponsored";
    targetRadiusKm?: number;
    startsAt?: string;
    endsAt: string;
  }) =>
    api("/admin/ranking/campaigns", { method: "POST", body: JSON.stringify(body) }),
  adminUpdateCampaign: (id: string, body: { status?: string; endsAt?: string }) =>
    api(`/admin/ranking/campaigns/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(body)
    }),
  adminDeleteCampaign: (id: string) =>
    api<{ id: string; deleted: boolean }>(`/admin/ranking/campaigns/${encodeURIComponent(id)}`, {
      method: "DELETE"
    }),
  adminCrossSellRules: (options?: RequestOptions) =>
    api<AdminCrossSellRuleRecord[]>("/admin/ranking/cross-sell", { signal: options?.signal }),
  adminUpsertCrossSellRule: (body: {
    sourceCategorySlug: string;
    targetCategorySlug: string;
    priority: number;
    reasonLabel: string;
    isActive: boolean;
  }) =>
    api("/admin/ranking/cross-sell", { method: "POST", body: JSON.stringify(body) }),
  adminUpdateCrossSellRule: (
    id: string,
    body: { priority?: number; reasonLabel?: string; isActive?: boolean }
  ) =>
    api(`/admin/ranking/cross-sell/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(body)
    }),
  adminDeleteCrossSellRule: (id: string) =>
    api<{ id: string; deleted: boolean }>(`/admin/ranking/cross-sell/${encodeURIComponent(id)}`, {
      method: "DELETE"
    }),
  // ─── Plumbing & Bathware Master Catalog & Plumber's Slip ─────────────────
  plumbingCatalog: (
    params?: {
      mode?: PlumbingMode;
      subCategory?: string;
      brand?: string;
      systemType?: string;
      trapType?: string;
      mountType?: string;
      finish?: string;
      q?: string;
      city?: string;
      latitude?: number;
      longitude?: number;
      sort?: "recommended" | "nearest" | "price_asc" | "price_desc";
    },
    options?: RequestOptions
  ) => {
    const query = new URLSearchParams();
    if (params?.mode) query.set("mode", params.mode);
    if (params?.subCategory && params.subCategory !== "all") query.set("subCategory", params.subCategory);
    if (params?.brand && params.brand !== "all") query.set("brand", params.brand);
    if (params?.systemType && params.systemType !== "all") query.set("systemType", params.systemType);
    if (params?.trapType && params.trapType !== "all") query.set("trapType", params.trapType);
    if (params?.mountType && params.mountType !== "all") query.set("mountType", params.mountType);
    if (params?.finish && params.finish !== "all") query.set("finish", params.finish);
    if (params?.q) query.set("q", params.q);
    if (params?.city) query.set("city", params.city);
    if (params?.latitude !== undefined) query.set("latitude", String(params.latitude));
    if (params?.longitude !== undefined) query.set("longitude", String(params.longitude));
    if (params?.sort) query.set("sort", params.sort);
    const qs = query.toString();
    return api<{ items: PlumbingFamilyCatalogCard[]; brands: string[] }>(
      `/plumbing/catalog${qs ? `?${qs}` : ""}`,
      { signal: options?.signal }
    );
  },
  plumbingFamilyDetail: (
    slug: string,
    params?: { latitude?: number; longitude?: number },
    options?: RequestOptions
  ) => {
    const query = new URLSearchParams();
    if (params?.latitude !== undefined) query.set("latitude", String(params.latitude));
    if (params?.longitude !== undefined) query.set("longitude", String(params.longitude));
    const qs = query.toString();
    return api<PlumbingFamilyDetailResponse>(
      `/plumbing/families/${encodeURIComponent(slug)}${qs ? `?${qs}` : ""}`,
      { signal: options?.signal }
    );
  },
  plumbingCreateQuote: (body: {
    imageUrl: string;
    notes?: string;
    locationText: string;
    lat?: number | null;
    lng?: number | null;
  }) =>
    api<PlumbingQuoteRequestDto>("/plumbing/quotes", {
      method: "POST",
      body: JSON.stringify(body)
    }),
  plumbingMyQuotes: (options?: RequestOptions) =>
    api<PlumbingQuoteRequestDto[]>("/plumbing/quotes/my", { signal: options?.signal }),
  plumbingAcceptQuote: (id: string) =>
    api<PlumbingQuoteRequestDto>(`/plumbing/quotes/${encodeURIComponent(id)}/accept`, {
      method: "PATCH"
    }),
  sellerPlumbingSetup: (options?: RequestOptions) =>
    api<PartnerPlumbingSetupResponse>("/seller/plumbing/catalog-setup", { signal: options?.signal }),
  sellerPlumbingSaveRules: (
    rules: Array<{
      brandName: string;
      subCategory: PlumbingSubCategory;
      systemType: PlumbingSystemType;
      defaultDiscountPct: number;
      activeSizeTier: PlumbingSizeTier;
      isActive: boolean;
    }>
  ) =>
    api<PartnerPlumbingRuleDto[]>("/seller/plumbing/rules", {
      method: "PUT",
      body: JSON.stringify({ rules })
    }),
  sellerPlumbingSaveSkuOverride: (
    masterSkuId: string,
    body: {
      customPrice?: number | null;
      isInStock: boolean;
      leadTimeHours: number;
      deliveryAvailable: boolean;
      pickupAvailable: boolean;
    }
  ) =>
    api<PartnerSkuOverrideDto>(
      `/seller/plumbing/sku-overrides/${encodeURIComponent(masterSkuId)}`,
      { method: "PUT", body: JSON.stringify(body) }
    ),
  sellerPlumbingCreateCustomFamily: (body: Record<string, unknown>) =>
    api("/seller/plumbing/custom-families", {
      method: "POST",
      body: JSON.stringify(body)
    }),
  sellerPlumbingQuotes: (options?: RequestOptions) =>
    api<PlumbingQuoteRequestDto[]>("/seller/plumbing/quotes", { signal: options?.signal }),
  sellerPlumbingRespondQuote: (
    requestId: string,
    body: {
      totalQuoteAmount: number;
      estimateImageUrl?: string | null;
      partnerNotes?: string | null;
      deliveryEta: string;
    }
  ) =>
    api<PlumbingQuoteResponseDto>(
      `/seller/plumbing/quotes/${encodeURIComponent(requestId)}/respond`,
      { method: "POST", body: JSON.stringify(body) }
    ),
  // ─── Electricals Master Catalog & Electrician's Slip ─────────────────────
  electricalCatalog: (
    params?: {
      mode?: ElectricalMode;
      subCategory?: string;
      brand?: string;
      series?: string;
      grade?: string;
      q?: string;
      city?: string;
      latitude?: number;
      longitude?: number;
      sort?: "recommended" | "nearest" | "price_asc" | "price_desc";
    },
    options?: RequestOptions
  ) => {
    const query = new URLSearchParams();
    if (params?.mode) query.set("mode", params.mode);
    if (params?.subCategory && params.subCategory !== "all") query.set("subCategory", params.subCategory);
    if (params?.brand && params.brand !== "all") query.set("brand", params.brand);
    if (params?.series && params.series !== "all") query.set("series", params.series);
    if (params?.grade && params.grade !== "all") query.set("grade", params.grade);
    if (params?.q) query.set("q", params.q);
    if (params?.city) query.set("city", params.city);
    if (params?.latitude !== undefined) query.set("latitude", String(params.latitude));
    if (params?.longitude !== undefined) query.set("longitude", String(params.longitude));
    if (params?.sort) query.set("sort", params.sort);
    const qs = query.toString();
    return api<{ items: ElectricalFamilyCatalogCard[]; brands: string[]; grades: string[] }>(
      `/electricals/catalog${qs ? `?${qs}` : ""}`,
      { signal: options?.signal }
    );
  },
  electricalFamilyDetail: (
    slug: string,
    params?: { latitude?: number; longitude?: number },
    options?: RequestOptions
  ) => {
    const query = new URLSearchParams();
    if (params?.latitude !== undefined) query.set("latitude", String(params.latitude));
    if (params?.longitude !== undefined) query.set("longitude", String(params.longitude));
    const qs = query.toString();
    return api<ElectricalFamilyDetailResponse>(
      `/electricals/families/${encodeURIComponent(slug)}${qs ? `?${qs}` : ""}`,
      { signal: options?.signal }
    );
  },
  electricalCreateQuote: (body: {
    imageUrl: string;
    notes?: string;
    locationText: string;
    lat?: number | null;
    lng?: number | null;
  }) =>
    api<PlumbingQuoteRequestDto>("/electricals/quotes", {
      method: "POST",
      body: JSON.stringify(body)
    }),
  electricalMyQuotes: (options?: RequestOptions) =>
    api<PlumbingQuoteRequestDto[]>("/electricals/quotes/my", { signal: options?.signal }),
  electricalAcceptQuote: (id: string) =>
    api<PlumbingQuoteRequestDto>(`/electricals/quotes/${encodeURIComponent(id)}/accept`, {
      method: "PATCH"
    }),
  sellerElectricalSetup: (options?: RequestOptions) =>
    api<PartnerElectricalSetupResponse>("/seller/electricals/catalog-setup", { signal: options?.signal }),
  sellerElectricalSaveRules: (
    rules: Array<{
      brandName: string;
      subCategory: ElectricalSubCategory;
      seriesOrGrade: string;
      defaultDiscountPct: number;
      stockedOptions?: string[];
      activeSizeTier: PlumbingSizeTier;
      isActive: boolean;
    }>
  ) =>
    api<PartnerElectricalRuleDto[]>("/seller/electricals/rules", {
      method: "PUT",
      body: JSON.stringify({ rules })
    }),
  sellerElectricalSaveSkuOverride: (
    masterSkuId: string,
    body: {
      customPrice?: number | null;
      isInStock: boolean;
      leadTimeHours: number;
      deliveryAvailable: boolean;
      pickupAvailable: boolean;
    }
  ) =>
    api<PartnerElectricalSkuOverrideDto>(
      `/seller/electricals/sku-overrides/${encodeURIComponent(masterSkuId)}`,
      { method: "PUT", body: JSON.stringify(body) }
    ),
  sellerElectricalCreateCustomFamily: (body: Record<string, unknown>) =>
    api("/seller/electricals/custom-families", {
      method: "POST",
      body: JSON.stringify(body)
    }),
  sellerElectricalQuotes: (options?: RequestOptions) =>
    api<PlumbingQuoteRequestDto[]>("/seller/electricals/quotes", { signal: options?.signal }),
  sellerElectricalRespondQuote: (
    requestId: string,
    body: {
      totalQuoteAmount: number;
      estimateImageUrl?: string | null;
      partnerNotes?: string | null;
      deliveryEta: string;
    }
  ) =>
    api<PlumbingQuoteResponseDto>(
      `/seller/electricals/quotes/${encodeURIComponent(requestId)}/respond`,
      { method: "POST", body: JSON.stringify(body) }
    ),
  // ─── Paints, Putty & Waterproofing Master Catalog & Shade Confirmations ──
  paintCatalog: (
    params?: {
      mode?: PaintMode;
      subCategory?: string;
      brand?: string;
      tier?: string;
      finishType?: string;
      baseType?: string;
      waterproofingProblem?: string;
      tintingOnly?: boolean;
      q?: string;
      city?: string;
      latitude?: number;
      longitude?: number;
      sort?: "recommended" | "nearest" | "price_asc" | "unit_price_asc";
    },
    options?: RequestOptions
  ) => {
    const query = new URLSearchParams();
    if (params?.mode) query.set("mode", params.mode);
    if (params?.subCategory && params.subCategory !== "all") query.set("subCategory", params.subCategory);
    if (params?.brand && params.brand !== "all") query.set("brand", params.brand);
    if (params?.tier && params.tier !== "all") query.set("tier", params.tier);
    if (params?.finishType && params.finishType !== "all") query.set("finishType", params.finishType);
    if (params?.baseType && params.baseType !== "all") query.set("baseType", params.baseType);
    if (params?.waterproofingProblem && params.waterproofingProblem !== "all") {
      query.set("waterproofingProblem", params.waterproofingProblem);
    }
    if (params?.tintingOnly) query.set("tintingOnly", "true");
    if (params?.q) query.set("q", params.q);
    if (params?.city) query.set("city", params.city);
    if (params?.latitude !== undefined) query.set("latitude", String(params.latitude));
    if (params?.longitude !== undefined) query.set("longitude", String(params.longitude));
    if (params?.sort) query.set("sort", params.sort);
    const qs = query.toString();
    return api<{ items: PaintFamilyCatalogCard[]; brands: string[] }>(
      `/paints/catalog${qs ? `?${qs}` : ""}`,
      { signal: options?.signal }
    );
  },
  paintFamilyDetail: (
    slug: string,
    params?: { latitude?: number; longitude?: number },
    options?: RequestOptions
  ) => {
    const query = new URLSearchParams();
    if (params?.latitude !== undefined) query.set("latitude", String(params.latitude));
    if (params?.longitude !== undefined) query.set("longitude", String(params.longitude));
    const qs = query.toString();
    return api<PaintFamilyDetailResponse>(
      `/paints/families/${encodeURIComponent(slug)}${qs ? `?${qs}` : ""}`,
      { signal: options?.signal }
    );
  },
  paintCreateShadeConfirmation: (body: {
    partnerId: string;
    masterSkuId: string;
    quantity: number;
    shadeCode: string;
    shadeName?: string;
    shadeTier: ShadeTier;
  }) =>
    api<PaintShadeConfirmationDto>("/paints/shade-confirmations", {
      method: "POST",
      body: JSON.stringify(body)
    }),
  paintMyShadeConfirmations: (options?: RequestOptions) =>
    api<PaintShadeConfirmationDto[]>("/paints/shade-confirmations/my", { signal: options?.signal }),
  paintConfirmShade: (id: string, nonReturnableAck: true) =>
    api<PaintShadeConfirmationDto>(
      `/paints/shade-confirmations/${encodeURIComponent(id)}/confirm`,
      { method: "PATCH", body: JSON.stringify({ nonReturnableAck }) }
    ),
  paintCreateQuote: (body: {
    imageUrl: string;
    notes?: string;
    locationText: string;
    lat?: number | null;
    lng?: number | null;
  }) =>
    api<PlumbingQuoteRequestDto>("/paints/quotes", {
      method: "POST",
      body: JSON.stringify(body)
    }),
  paintMyQuotes: (options?: RequestOptions) =>
    api<PlumbingQuoteRequestDto[]>("/paints/quotes/my", { signal: options?.signal }),
  paintAcceptQuote: (id: string) =>
    api<PlumbingQuoteRequestDto>(`/paints/quotes/${encodeURIComponent(id)}/accept`, {
      method: "PATCH"
    }),
  sellerPaintSetup: (options?: RequestOptions) =>
    api<PartnerPaintSetupResponse>("/seller/paints/catalog-setup", { signal: options?.signal }),
  sellerPaintSaveRules: (
    rules: Array<{
      brandName: string;
      subCategory: PaintSubCategory;
      defaultDiscountPct: number;
      hasTintingMachine: boolean;
      isActive: boolean;
    }>
  ) =>
    api<PartnerPaintRuleDto[]>("/seller/paints/rules", {
      method: "PUT",
      body: JSON.stringify({ rules })
    }),
  sellerPaintSaveOverridesBatch: (
    overrides: Array<{
      masterSkuId: string;
      customPrice?: number | null;
      isInStock: boolean;
      leadTimeHours: number;
      deliveryAvailable: boolean;
      pickupAvailable: boolean;
    }>
  ) =>
    api<PartnerPaintSkuOverrideDto[]>("/seller/paints/sku-overrides", {
      method: "PUT",
      body: JSON.stringify({ overrides })
    }),
  sellerPaintCreateCustomFamily: (body: Record<string, unknown>) =>
    api("/seller/paints/custom-families", {
      method: "POST",
      body: JSON.stringify(body)
    }),
  sellerPaintShades: (options?: RequestOptions) =>
    api<PaintShadeConfirmationDto[]>("/seller/paints/shade-confirmations", { signal: options?.signal }),
  sellerPaintQuoteShade: (id: string, tintChargePerUnit: number) =>
    api<PaintShadeConfirmationDto>(
      `/seller/paints/shade-confirmations/${encodeURIComponent(id)}/quote`,
      { method: "PATCH", body: JSON.stringify({ tintChargePerUnit }) }
    ),
  sellerPaintUpdateShadeStatus: (id: string, status: "mixed_dispatched" | "rejected") =>
    api<PaintShadeConfirmationDto>(
      `/seller/paints/shade-confirmations/${encodeURIComponent(id)}/status`,
      { method: "PATCH", body: JSON.stringify({ status }) }
    ),
  sellerPaintQuotes: (options?: RequestOptions) =>
    api<PlumbingQuoteRequestDto[]>("/seller/paints/quotes", { signal: options?.signal }),
  sellerPaintRespondQuote: (
    requestId: string,
    body: {
      totalQuoteAmount: number;
      estimateImageUrl?: string | null;
      partnerNotes?: string | null;
      deliveryEta: string;
    }
  ) =>
    api<PlumbingQuoteResponseDto>(
      `/seller/paints/quotes/${encodeURIComponent(requestId)}/respond`,
      { method: "POST", body: JSON.stringify(body) }
    ),
  adminSellerEnquiries: (options?: RequestOptions) => api<SellerEnquiry[]>("/admin/seller-enquiries", { signal: options?.signal }),
  adminSellerEnquiry: (id: string, options?: RequestOptions) => api<SellerEnquiry>(`/admin/seller-enquiries/${encodeURIComponent(id)}`, { signal: options?.signal }),
  adminSellers: (options?: RequestOptions) => api<AdminSeller[]>("/admin/sellers", { signal: options?.signal }),
  adminUpdateSellerStatus: (id: string, status: "PENDING" | "APPROVED" | "REJECTED", rejectionReason?: string) =>
    api<AdminSeller & { approvalEmailSent?: boolean }>(`/admin/sellers/${encodeURIComponent(id)}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status, rejectionReason })
    }),
  publicBanners: (options?: RequestOptions) => api<HomepageBanner[]>("/banners", { signal: options?.signal }),
  publicAdBanners: async (options?: RequestOptions) =>
    (await api<AdBannerImage[]>("/banners/ad-banners", { signal: options?.signal })).map((image) => ({
      ...image,
      pageKey: image.pageKey ?? DEFAULT_AD_BANNER_PAGE_KEY,
      imageUrl: image.imageUrl || `${API_BASE}/banners/ad-banners/${encodeURIComponent(image.id)}/image`
    })),
  adminBanners: (options?: RequestOptions) => api<HomepageBanner[]>("/admin/banners", { signal: options?.signal }),
  adminAdBanners: async (options?: RequestOptions) =>
    (await api<AdminAdBannerImage[]>("/admin/ad-banners", { signal: options?.signal })).map((image) => ({
      ...image,
      pageKey: image.pageKey ?? DEFAULT_AD_BANNER_PAGE_KEY,
      imageUrl: image.imageUrl || `${API_BASE}/banners/ad-banners/${encodeURIComponent(image.id)}/image`
    })),
  adminCreateAdBanner: (body: {
    pageKey?: AdBannerPageKey;
    section: number;
    bannerNumber: number;
    contentType: string;
    imageData: string;
    nickname?: string | null;
    title?: string | null;
    linkUrl?: string | null;
  }) => api<AdminAdBannerImage>("/admin/ad-banners", { method: "POST", body: JSON.stringify(body) }),
  adminDeleteAdBanner: (id: string) =>
    api<{ id: string }>(`/admin/ad-banners/${encodeURIComponent(id)}`, { method: "DELETE" }),
  adminUploadBannerImage: (body: { contentType: string; imageData: string }) =>
    api<{ url: string }>("/admin/banners/upload", { method: "POST", body: JSON.stringify(body) }),
  adminCreateBanner: (body: HomepageBannerInput) =>
    api<HomepageBanner>("/admin/banners", { method: "POST", body: JSON.stringify(body) }),
  adminUpdateBanner: (id: string, body: HomepageBannerInput) =>
    api<HomepageBanner>(`/admin/banners/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(body) }),
  adminDeleteBanner: (id: string) =>
    api<{ id: string }>(`/admin/banners/${encodeURIComponent(id)}`, { method: "DELETE" }),
  cart: (options?: RequestOptions) => api<Cart>("/cart", { signal: options?.signal }),
  addToCart: (storeProductId: string, quantity: number) => api("/cart/items", { method: "POST", body: JSON.stringify({ storeProductId, quantity }) }),
  batchAddCartItems: (body: BatchAddTmtCartInput) =>
    api<{ addedCount: number; items: Array<{ id: string; quantity: number }> }>("/cart/tmt-batch", {
      method: "POST",
      body: JSON.stringify(body)
    }),
  tmtBrands: (
    params?: {
      tier?: TmtBrandTier | "all";
      grade?: TmtGrade | "all";
      q?: string;
      city?: string;
      latitude?: number;
      longitude?: number;
    },
    options?: RequestOptions
  ) => {
    const query = new URLSearchParams();
    if (params?.tier) query.set("tier", params.tier);
    if (params?.grade) query.set("grade", params.grade);
    if (params?.q) query.set("q", params.q);
    if (params?.city) query.set("city", params.city);
    if (params?.latitude !== undefined) query.set("latitude", String(params.latitude));
    if (params?.longitude !== undefined) query.set("longitude", String(params.longitude));
    const qs = query.toString();
    return api<TmtBrandCatalogItem[]>(qs ? `/tmt/brands?${qs}` : "/tmt/brands", {
      signal: options?.signal
    });
  },
  tmtBrandBySlug: (
    brandSlug: string,
    params?: { grade?: TmtGrade; city?: string; latitude?: number; longitude?: number },
    options?: RequestOptions
  ) => {
    const query = new URLSearchParams();
    if (params?.grade) query.set("grade", params.grade);
    if (params?.city) query.set("city", params.city);
    if (params?.latitude !== undefined) query.set("latitude", String(params.latitude));
    if (params?.longitude !== undefined) query.set("longitude", String(params.longitude));
    const qs = query.toString();
    return api<{ brand: TmtBrandCatalogItem; offers: TmtBrandCatalogItem[] }>(
      `/tmt/brands/${encodeURIComponent(brandSlug)}${qs ? `?${qs}` : ""}`,
      { signal: options?.signal }
    );
  },
  bricksCatalog: (
    params?: {
      subCategory?: BricksSubCategory | "all";
      q?: string;
      city?: string;
      latitude?: number;
      longitude?: number;
    },
    options?: RequestOptions
  ) => {
    const query = new URLSearchParams();
    if (params?.subCategory) query.set("subCategory", params.subCategory);
    if (params?.q) query.set("q", params.q);
    if (params?.city) query.set("city", params.city);
    if (params?.latitude !== undefined) query.set("latitude", String(params.latitude));
    if (params?.longitude !== undefined) query.set("longitude", String(params.longitude));
    const qs = query.toString();
    return api<BricksCatalogItem[]>(qs ? `/bricks/catalog?${qs}` : "/bricks/catalog", {
      signal: options?.signal
    });
  },
  bricksCatalogWithMeta: async (
    params?: {
      subCategory?: BricksSubCategory | "all";
      q?: string;
      city?: string;
      latitude?: number;
      longitude?: number;
    },
    options?: RequestOptions
  ): Promise<{
    items: BricksCatalogItem[];
    meta: {
      total: number;
      appliedRadiusKm?: number | null;
      radiusExpanded?: boolean;
      includesLongRangeManufacturers?: boolean;
    };
  }> => {
    const query = new URLSearchParams();
    if (params?.subCategory) query.set("subCategory", params.subCategory);
    if (params?.q) query.set("q", params.q);
    if (params?.city) query.set("city", params.city);
    if (params?.latitude !== undefined) query.set("latitude", String(params.latitude));
    if (params?.longitude !== undefined) query.set("longitude", String(params.longitude));
    const qs = query.toString();
    const res = await apiWithMeta<
      BricksCatalogItem[],
      {
        total?: number;
        appliedRadiusKm?: number | null;
        radiusExpanded?: boolean;
        includesLongRangeManufacturers?: boolean;
      }
    >(qs ? `/bricks/catalog?${qs}` : "/bricks/catalog", {
      signal: options?.signal
    });
    return {
      items: res.data,
      meta: {
        total: res.meta?.total ?? res.data.length,
        appliedRadiusKm: res.meta?.appliedRadiusKm ?? null,
        radiusExpanded: Boolean(res.meta?.radiusExpanded),
        includesLongRangeManufacturers: Boolean(res.meta?.includesLongRangeManufacturers)
      }
    };
  },
  bricksItemBySlug: (
    categorySlug: string,
    itemSlug: string,
    params?: { city?: string; latitude?: number; longitude?: number },
    options?: RequestOptions
  ) => {
    const query = new URLSearchParams();
    if (params?.city) query.set("city", params.city);
    if (params?.latitude !== undefined) query.set("latitude", String(params.latitude));
    if (params?.longitude !== undefined) query.set("longitude", String(params.longitude));
    const qs = query.toString();
    return api<{ item: BricksCatalogItem; offers: BricksCatalogItem[] }>(
      `/bricks/catalog/${encodeURIComponent(categorySlug)}/${encodeURIComponent(itemSlug)}${
        qs ? `?${qs}` : ""
      }`,
      { signal: options?.signal }
    );
  },
  cementBrands: (
    params?: {
      tier?: CementBrandTier | "all";
      stage?: CementStageFilter;
      q?: string;
      city?: string;
      latitude?: number;
      longitude?: number;
    },
    options?: RequestOptions
  ) => {
    const query = new URLSearchParams();
    if (params?.tier) query.set("tier", params.tier);
    if (params?.stage) query.set("stage", params.stage);
    if (params?.q) query.set("q", params.q);
    if (params?.city) query.set("city", params.city);
    if (params?.latitude !== undefined) query.set("latitude", String(params.latitude));
    if (params?.longitude !== undefined) query.set("longitude", String(params.longitude));
    const qs = query.toString();
    return api<CementBrandCatalogItem[]>(qs ? `/cement/brands?${qs}` : "/cement/brands", {
      signal: options?.signal
    });
  },
  cementBrandBySlug: (
    brandSlug: string,
    params?: { city?: string; latitude?: number; longitude?: number },
    options?: RequestOptions
  ) => {
    const query = new URLSearchParams();
    if (params?.city) query.set("city", params.city);
    if (params?.latitude !== undefined) query.set("latitude", String(params.latitude));
    if (params?.longitude !== undefined) query.set("longitude", String(params.longitude));
    const qs = query.toString();
    return api<{ brand: CementBrandCatalogItem; offers: CementBrandCatalogItem[] }>(
      `/cement/brands/${encodeURIComponent(brandSlug)}${qs ? `?${qs}` : ""}`,
      { signal: options?.signal }
    );
  },
  sellerRegStep1: (body: {
    contactPerson: string;
    mobile: string;
    email: string;
    password?: string;
    verificationToken?: string;
  }) =>
    api<SellerRegistrationResult>("/seller-registration/step1", { method: "POST", body: JSON.stringify(body) }),
  sellerRegStep2: (body: Record<string, unknown>) =>
    api<SellerRegistrationResult>("/seller-registration/step2", { method: "POST", body: JSON.stringify(body) }),
  sellerDashboard: (options?: RequestOptions) => api<SellerDashboardData>("/seller/dashboard", { signal: options?.signal }),
  sellerProfile: (options?: RequestOptions) => api<SellerProfileFull>("/seller/profile", { signal: options?.signal }),
  updateTechnicianProfile: (body: Record<string, unknown>) => api<Technician>("/technicians/me", { method: "PATCH", body: JSON.stringify(body) }),
  getTechnicianMyBookings: (options?: RequestOptions) => api<TechnicianBookingDto[]>("/technicians/me/bookings", { signal: options?.signal }),
  getTechnicianBookings: (id: string, options?: RequestOptions) => api<TechnicianBookingDto[]>(`/technicians/${encodeURIComponent(id)}/bookings`, { signal: options?.signal }),
  updateTechnicianBookingStatus: (
    id: string,
    status: string,
    extra?: { arrivalEta?: string; cancellationReason?: string; completionPin?: string }
  ) =>
    api<TechnicianBookingDto>(`/technicians/bookings/${encodeURIComponent(id)}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status, ...(extra ?? {}) })
    }),
  submitTechnicianReview: (bookingId: string, body: TechnicianReviewInput) =>
    api<TechnicianReviewDto>(`/technicians/bookings/${encodeURIComponent(bookingId)}/review`, {
      method: "POST",
      body: JSON.stringify(body)
    }),
  createOrder: (body: CheckoutInput) =>
    api<{ order: OrderRecord; orderNumber: string; parentCheckoutId: string; message: string }>("/orders", {
      method: "POST",
      body: JSON.stringify(body)
    }),
  getOrder: (id: string, options?: RequestOptions) => api<OrderRecord>(`/orders/${encodeURIComponent(id)}`, { signal: options?.signal }),
  getCustomerOrders: (options?: RequestOptions) => api<OrderRecord[]>("/orders", { signal: options?.signal }),
  getSellerOrders: (options?: RequestOptions) => api<OrderRecord[]>("/seller/orders", { signal: options?.signal }),
  updateSellerOrderTracking: (id: string, body: OrderTrackingUpdateInput) =>
    api<OrderRecord>(`/seller/orders/${encodeURIComponent(id)}/tracking`, {
      method: "PATCH",
      body: JSON.stringify(body)
    }),
  getAdminOrders: (options?: RequestOptions) => api<OrderRecord[]>("/admin/orders", { signal: options?.signal }),
  updateAdminOrderTracking: (id: string, body: OrderTrackingUpdateInput) =>
    api<OrderRecord>(`/admin/orders/${encodeURIComponent(id)}/tracking`, {
      method: "PATCH",
      body: JSON.stringify(body)
    }),
  getCustomerServiceBookings: (options?: RequestOptions) => api<TechnicianBookingDto[]>("/technicians/customer/bookings", { signal: options?.signal }),
  createSiteJobQuote: (body: {
    imageUrl: string;
    notes?: string;
    locationText: string;
    lat?: number | null;
    lng?: number | null;
  }) =>
    api<PlumbingQuoteRequestDto>("/technicians/quotes", {
      method: "POST",
      body: JSON.stringify(body)
    }),
  getMySiteJobQuotes: (options?: RequestOptions) =>
    api<PlumbingQuoteRequestDto[]>("/technicians/quotes/my", { signal: options?.signal }),
  acceptSiteJobQuote: (id: string) =>
    api<PlumbingQuoteRequestDto>(`/technicians/quotes/${encodeURIComponent(id)}/accept`, {
      method: "PATCH"
    }),
  getTechnicianSiteJobQuotes: (options?: RequestOptions) =>
    api<PlumbingQuoteRequestDto[]>("/technicians/me/quotes", { signal: options?.signal }),
  respondSiteJobQuote: (
    requestId: string,
    body: {
      totalQuoteAmount: number;
      estimateImageUrl?: string | null;
      partnerNotes?: string | null;
      deliveryEta: string;
    }
  ) =>
    api<PlumbingQuoteResponseDto>(
      `/technicians/quotes/${encodeURIComponent(requestId)}/respond`,
      { method: "POST", body: JSON.stringify(body) }
    ),
  sellerProducts: (options?: RequestOptions) => api<SellerProductListing[]>("/seller/products", { signal: options?.signal }),
  sellerAddProduct: (body: { name: string; category: string; unit: string; priceMinor: number; discountMinor?: number; stockQuantity: number; minOrderQuantity?: number; deliveryRadiusKm?: number; imageBase64?: string; description?: string }) =>
    api<SellerProductListing>("/seller/products", { method: "POST", body: JSON.stringify(body) }),
  sellerUpdateProduct: (id: string, body: { isActive?: boolean; priceMinor?: number; discountMinor?: number; stockQuantity?: number; minOrderQuantity?: number; deliveryRadiusKm?: number; name?: string; unit?: string; description?: string }) =>
    api<SellerProductListing>(`/seller/products/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(body) }),
  sellerCreateTmtListing: (body: SellerTmtListingInput) =>
    api<{ listings: SellerProductListing[]; count: number }>("/seller/tmt-products", {
      method: "POST",
      body: JSON.stringify(body)
    }),
  sellerUpdateTmtListing: (listingId: string, body: SellerTmtListingInput) =>
    api<SellerProductListing>(`/seller/tmt-products/${encodeURIComponent(listingId)}`, {
      method: "PATCH",
      body: JSON.stringify(body)
    }),
  sellerQuickUpdateTmtRate: (listingId: string, body: SellerTmtQuickRateInput) =>
    api<SellerProductListing>(`/seller/tmt-products/${encodeURIComponent(listingId)}/quick-rate`, {
      method: "PATCH",
      body: JSON.stringify(body)
    }),
  sellerCreateBricksListing: (body: SellerBricksListingInput) =>
    api<SellerProductListing>("/seller/bricks-products", {
      method: "POST",
      body: JSON.stringify(body)
    }),
  sellerUpdateBricksListing: (listingId: string, body: SellerBricksListingInput) =>
    api<SellerProductListing>(`/seller/bricks-products/${encodeURIComponent(listingId)}`, {
      method: "PATCH",
      body: JSON.stringify(body)
    }),
  sellerCreateCementListing: (body: SellerCementListingInput) =>
    api<SellerProductListing>("/seller/cement-products", {
      method: "POST",
      body: JSON.stringify(body)
    }),
  sellerUpdateCementListing: (listingId: string, body: SellerCementListingInput) =>
    api<SellerProductListing>(`/seller/cement-products/${encodeURIComponent(listingId)}`, {
      method: "PATCH",
      body: JSON.stringify(body)
    }),
  // ─── Sand & Aggregates + River Sand Logistics Endpoints ───────────────────
  riverSandPartners: (
    params?: {
      state?: string;
      district?: string;
      stockyard?: string;
      vehicleType?: string;
      latitude?: number;
      longitude?: number;
      distanceKm?: number;
    },
    options?: RequestOptions
  ) => {
    const query = new URLSearchParams();
    if (params?.state) query.set("state", params.state);
    if (params?.district) query.set("district", params.district);
    if (params?.stockyard) query.set("stockyard", params.stockyard);
    if (params?.vehicleType) query.set("vehicleType", params.vehicleType);
    if (params?.latitude !== undefined) query.set("latitude", String(params.latitude));
    if (params?.longitude !== undefined) query.set("longitude", String(params.longitude));
    if (params?.distanceKm !== undefined) query.set("distanceKm", String(params.distanceKm));
    const qs = query.toString();
    return api<PublicRiverSandPartnerOffer[]>(
      qs ? `/sand/river-partners?${qs}` : "/sand/river-partners",
      { signal: options?.signal }
    );
  },
  createRiverSandBooking: (body: CreateRiverSandBookingInput) =>
    api<RiverSandBookingRecord>("/sand/river-bookings", {
      method: "POST",
      body: JSON.stringify(body)
    }),
  getMyRiverSandBookings: (options?: RequestOptions) =>
    api<RiverSandBookingRecord[]>("/sand/river-bookings", { signal: options?.signal }),
  createSandCallback: (body: CreateSandCallbackInput) =>
    api<SandCallbackRequestRecord>("/sand/callbacks", {
      method: "POST",
      body: JSON.stringify(body)
    }),
  sellerCreateSandListing: (body: SellerSandProductInput) =>
    api<SellerProductListing>("/seller/sand-products", {
      method: "POST",
      body: JSON.stringify(body)
    }),
  sellerUpdateSandListing: (listingId: string, body: SellerSandProductInput) =>
    api<SellerProductListing>(`/seller/sand-products/${encodeURIComponent(listingId)}`, {
      method: "PATCH",
      body: JSON.stringify(body)
    }),
  sellerCreateAggregateListing: (body: SellerAggregateProductInput) =>
    api<SellerProductListing>("/seller/aggregate-products", {
      method: "POST",
      body: JSON.stringify(body)
    }),
  sellerUpdateAggregateListing: (listingId: string, body: SellerAggregateProductInput) =>
    api<SellerProductListing>(`/seller/aggregate-products/${encodeURIComponent(listingId)}`, {
      method: "PATCH",
      body: JSON.stringify(body)
    }),
  sellerCreateTileMarbleListing: (body: SellerTileMarbleProductInput) =>
    api<SellerProductListing>("/seller/tile-marble-products", {
      method: "POST",
      body: JSON.stringify(body)
    }),
  sellerUpdateTileMarbleListing: (listingId: string, body: SellerTileMarbleProductInput) =>
    api<SellerProductListing>(`/seller/tile-marble-products/${encodeURIComponent(listingId)}`, {
      method: "PATCH",
      body: JSON.stringify(body)
    }),
  sellerQuickUpdateTileMarbleStockPrice: (
    listingId: string,
    body: SellerTileMarbleQuickUpdateInput
  ) =>
    api<SellerProductListing>(
      `/seller/tile-marble-products/${encodeURIComponent(listingId)}/quick-stock-price`,
      {
        method: "PATCH",
        body: JSON.stringify(body)
      }
    ),
  sellerRiverSandServices: (options?: RequestOptions) =>
    api<PublicRiverSandPartnerOffer[]>("/seller/river-sand-services", { signal: options?.signal }),
  sellerCreateRiverSandService: (body: RiverSandTransportPartnerInput) =>
    api<PublicRiverSandPartnerOffer>("/seller/river-sand-services", {
      method: "POST",
      body: JSON.stringify(body)
    }),
  sellerUpdateRiverSandService: (
    id: string,
    body: Partial<RiverSandTransportPartnerInput>
  ) =>
    api<PublicRiverSandPartnerOffer>(
      `/seller/river-sand-services/${encodeURIComponent(id)}`,
      { method: "PATCH", body: JSON.stringify(body) }
    ),
  sellerDeleteRiverSandService: (id: string) =>
    api<{ deleted: boolean }>(`/seller/river-sand-services/${encodeURIComponent(id)}`, {
      method: "DELETE"
    }),
  sellerRiverSandBookings: (options?: RequestOptions) =>
    api<RiverSandBookingRecord[]>("/seller/river-sand-bookings", { signal: options?.signal }),
  sellerUpdateRiverSandBookingStatus: (
    id: string,
    status: RiverSandBookingRecord["status"]
  ) =>
    api<RiverSandBookingRecord>(
      `/seller/river-sand-bookings/${encodeURIComponent(id)}/status`,
      { method: "PATCH", body: JSON.stringify({ status }) }
    ),
  submitOrderReview: (orderId: string, body: { rating: number; comment?: string }) =>
    api<{ message: string; review: { rating: number; comment?: string; createdAt: string }; order: OrderRecord }>(`/orders/${encodeURIComponent(orderId)}/reviews`, {
      method: "POST",
      body: JSON.stringify(body)
    }),
  cancelOrder: (orderId: string, reason: string) =>
    api<{ message: string; order: OrderRecord }>(`/orders/${encodeURIComponent(orderId)}/cancel`, {
      method: "POST",
      body: JSON.stringify({ reason })
    }),
  generateOrderTrackingLink: (
    orderId: string,
    body?: { clientOrigin?: string; expiresInHours?: number }
  ) =>
    api<TrackingLinkResponse>(`/orders/${encodeURIComponent(orderId)}/tracking-link`, {
      method: "POST",
      body: JSON.stringify(body ?? {})
    }),
  getOrderTrackingSession: (orderId: string, options?: RequestOptions) =>
    api<TripSessionInfo>(`/orders/${encodeURIComponent(orderId)}/tracking-session`, {
      signal: options?.signal
    }),
  getDriverTripSession: (token: string, options?: RequestOptions) =>
    api<TripSessionInfo>(`/driver/session/${encodeURIComponent(token)}`, {
      signal: options?.signal
    }),
  sendDriverLocationSnapshot: (body: {
    token: string;
    lat: number;
    lng: number;
    bearing: number;
    speedKmh: number;
    timestamp?: number;
  }) =>
    api<{ saved: true; orderId: string; lastKnownLocation: TruckLocationPayload }>(
      "/driver/location-snapshot",
      {
        method: "POST",
        body: JSON.stringify(body)
      }
    ),
  endDriverTrip: (token: string) =>
    api<{ ended: true; orderId: string }>("/driver/end-trip", {
      method: "POST",
      body: JSON.stringify({ token })
    }),
  sellerNotifications: (options?: RequestOptions) =>
    api<SellerNotification[]>("/seller/notifications", { signal: options?.signal }),
  sellerMarkNotificationsRead: (ids?: string[]) =>
    api<{ success: boolean }>("/seller/notifications/read", {
      method: "PATCH",
      body: JSON.stringify({ ids })
    }),
  getOrderReview: (orderId: string) =>
    api<{ rating: number; comment?: string; createdAt: string } | null>(`/orders/${encodeURIComponent(orderId)}/reviews`),
  sellerAddProductImage: (listingId: string, imageBase64: string) =>
    api<{ id: string; productId: string; altText: string; sortOrder: number; sizeBytes: number; mimeType: string }>(`/seller/products/${encodeURIComponent(listingId)}/images`, { method: "POST", body: JSON.stringify({ imageBase64 }) }),
  sellerDeleteProductImage: (listingId: string, imageId: string) =>
    api<{ id: string }>(`/seller/products/${encodeURIComponent(listingId)}/images/${encodeURIComponent(imageId)}`, { method: "DELETE" }),
  sellerProductImageUrl: (listingId: string, imageId: string) =>
    `${API_BASE}/seller/products/${encodeURIComponent(listingId)}/images/${encodeURIComponent(imageId)}/data`,
  publicProductImageUrl: (productId: string, imageId: string) =>
    `${API_BASE}/products/${encodeURIComponent(productId)}/images/${encodeURIComponent(imageId)}`,
  sellerOrders: () => api<SellerOrder[]>("/seller/orders"),

  // ─── Partner Promotions & Customer Spotlight ───────────────────────────────
  spotlightPromotions: (
    params?: { city?: string; latitude?: number; longitude?: number; limit?: number },
    options?: RequestOptions
  ) => {
    const query = new URLSearchParams();
    if (params?.city) query.set("city", params.city);
    if (params?.latitude !== undefined) query.set("latitude", String(params.latitude));
    if (params?.longitude !== undefined) query.set("longitude", String(params.longitude));
    if (params?.limit !== undefined) query.set("limit", String(params.limit));
    const qs = query.toString();
    return api<PartnerPromotion[]>(
      qs ? `/promotions/spotlight?${qs}` : "/promotions/spotlight",
      { signal: options?.signal }
    );
  },
  sellerPromotions: (options?: RequestOptions) =>
    api<PartnerPromotion[]>("/seller/promotions", { signal: options?.signal }),
  sellerCreatePromotion: (body: PartnerPromotionInput) =>
    api<PartnerPromotion>("/seller/promotions", {
      method: "POST",
      body: JSON.stringify(body)
    }),
  sellerUpdatePromotion: (id: string, body: PartnerPromotionUpdateInput) =>
    api<PartnerPromotion>(`/seller/promotions/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(body)
    }),
  sellerDeletePromotion: (id: string) =>
    api<{ id: string; deleted: boolean }>(`/seller/promotions/${encodeURIComponent(id)}`, {
      method: "DELETE"
    }),

  // ─── Chat (User) ───────────────────────────────────────────────────────────
  chatStartSession: (subject?: string) =>
    api<ChatSession>("/chat/sessions", { method: "POST", body: JSON.stringify({ subject }) }),
  chatMySessions: (options?: RequestOptions) => api<ChatSession[]>("/chat/sessions", { signal: options?.signal }),
  chatMessages: (sessionId: string, options?: RequestOptions) =>
    api<ChatMessage[]>(`/chat/sessions/${encodeURIComponent(sessionId)}/messages`, { signal: options?.signal }),
  chatSendMessage: (sessionId: string, content: string) =>
    api<ChatMessage>(`/chat/sessions/${encodeURIComponent(sessionId)}/messages`, {
      method: "POST",
      body: JSON.stringify({ content })
    }),

  // ─── Admin chat ────────────────────────────────────────────────────────────
  adminChatSessions: (options?: RequestOptions) => api<ChatSession[]>("/admin/chat/sessions", { signal: options?.signal }),
  adminChatMessages: (sessionId: string, options?: RequestOptions) =>
    api<ChatMessage[]>(`/chat/sessions/${encodeURIComponent(sessionId)}/messages`, { signal: options?.signal }),
  adminChatSendMessage: (sessionId: string, content: string) =>
    api<ChatMessage>(`/chat/sessions/${encodeURIComponent(sessionId)}/messages`, {
      method: "POST",
      body: JSON.stringify({ content })
    }),
  adminCloseSession: (sessionId: string) =>
    api<ChatSession>(`/admin/chat/sessions/${encodeURIComponent(sessionId)}/close`, { method: "PATCH" }),
  adminMarkSessionRead: (sessionId: string) =>
    api<{ success: boolean }>(`/admin/chat/sessions/${encodeURIComponent(sessionId)}/read`, { method: "PATCH" }),

  // ─── Admin notifications ───────────────────────────────────────────────────
  adminNotifications: (unreadOnly?: boolean, options?: RequestOptions) =>
    api<AdminNotification[]>(`/admin/chat/notifications${unreadOnly ? "?unread=true" : ""}`, { signal: options?.signal }),
  adminNotificationCount: (options?: RequestOptions) => api<{ count: number }>("/admin/chat/notifications/count", { signal: options?.signal }),
  // ─── Technicians & Professionals ───────────────────────────────────────────
  getTechnicians: (params?: {
    category?: string;
    group?: string;
    q?: string;
    lat?: number;
    lng?: number;
    maxDistance?: number;
    maxCharge?: number;
    pricingMode?: string;
    availableToday?: boolean;
    sort?: string;
  }, options?: RequestOptions) => {
    const query = new URLSearchParams();
    if (params?.category) query.set("category", params.category);
    if (params?.group) query.set("group", params.group);
    if (params?.q) query.set("q", params.q);
    if (params?.lat !== undefined) query.set("lat", String(params.lat));
    if (params?.lng !== undefined) query.set("lng", String(params.lng));
    if (params?.maxDistance) query.set("maxDistance", String(params.maxDistance));
    if (params?.maxCharge) query.set("maxCharge", String(params.maxCharge));
    if (params?.pricingMode) query.set("pricingMode", params.pricingMode);
    if (params?.availableToday) query.set("availableToday", "true");
    if (params?.sort) query.set("sort", params.sort);
    const qs = query.toString();
    return api<Technician[]>(`/technicians${qs ? `?${qs}` : ""}`, { signal: options?.signal });
  },
  getTechnician: (id: string, lat?: number, lng?: number, options?: RequestOptions) => {
    const query = new URLSearchParams();
    if (lat !== undefined) query.set("lat", String(lat));
    if (lng !== undefined) query.set("lng", String(lng));
    const qs = query.toString();
    return api<Technician>(`/technicians/${encodeURIComponent(id)}${qs ? `?${qs}` : ""}`, { signal: options?.signal });
  },
  registerTechnician: (body: TechnicianRegistrationInput) =>
    api<{
      technician: Technician;
      partnerId: string;
      sellerId: string;
      businessName: string;
      registrationStep: number;
      welcomeEmailSent?: boolean;
      message: string;
    }>("/technicians/register", {
      method: "POST",
      body: JSON.stringify(body)
    }),
  bookTechnician: (id: string, body: TechnicianBookingInput) =>
    api<{
      booking: TechnicianBookingDto;
      message: string;
    }>(`/technicians/${encodeURIComponent(id)}/book`, {
      method: "POST",
      body: JSON.stringify(body)
    }),
  adminMarkNotificationsRead: (ids?: string[]) =>
    api<{ success: boolean }>("/admin/chat/notifications/read", {
      method: "PATCH",
      body: JSON.stringify({ ids })
    })
};

export type User = {
  id: string;
  name: string;
  email: string;
  mobile?: string;
  roles: string[];
  sellerId?: string;
};

export type Category = {
  id: string;
  name: string;
  slug: string;
  icon: string;
  parentId?: string | null;
  productCount?: number;
  sampleImageUrl?: string | null;
  children?: Category[];
};

export type Store = {
  id: string;
  name: string;
  slug?: string;
  phone?: string;
  addressLine1?: string;
  storeImageUrl?: string | null;
  city: string;
  state: string;
  latitude?: number | null;
  longitude?: number | null;
  serviceRadiusKm: number;
  distanceKm?: number | null;
  sellerProfile?: { businessName: string; verificationStatus: string };
  ranking?: SellerRankingMeta;
};

export type ProductsResponseMeta = {
  page: number;
  pageSize: number;
  total: number;
  radiusFiltered?: boolean;
  appliedRadiusKm?: number | null;
  radiusExpanded?: boolean;
  includesLongRangeManufacturers?: boolean;
};

export type StoreProduct = {
  id: string;
  priceMinor: number;
  currency: string;
  discountMinor?: number;
  stockQuantity: number;
  minOrderQuantity: number;
  deliveryEta: string;
  deliveryRadiusKm?: number;
  distanceKm?: number | null;
  isDeliverable?: boolean;
  alsoSuppliesSand?: boolean;
  sellerCompliance?: {
    verifiedCrusherOrMdl: boolean;
    hasMdlLicense: boolean;
    hasGstin: boolean;
  };
  updatedAt?: string;
  store: Store;
  ranking?: ProductRankingMeta;
  conceptGroupItems?: StoreProduct[];
  product: {
    id: string;
    name: string;
    slug?: string;
    description: string;
    unit: string;
    brand?: string | null;
    bricksMetadata?: BricksMetadata | null;
    cementMetadata?: CementMetadata | null;
    sandMetadata?: SandMetadata | null;
    aggregateMetadata?: AggregateMetadata | null;
    tileMarbleMetadata?: TileMarbleMetadata | null;
    tmtMetadata?: unknown;
    images: { id?: string; productId?: string; url: string; altText: string }[];
    category: Category;
  };
};

export type ProductReview = {
  id: string;
  orderNumber: string;
  author: string;
  rating: number;
  date: string;
  site: string;
  comment: string;
  verified: boolean;
};

export type ProductReviewsResult = {
  rating: number | null;
  reviewsCount: number;
  reviews: ProductReview[];
};

export function getProductImageUrl(
  image?: { id?: string; productId?: string; url?: string } | null,
  productId?: string,
  fallback = "https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=800&q=80"
): string {
  if (!image) return fallback;
  const rawUrl = image.url?.trim();
  if (rawUrl) {
    if (rawUrl.startsWith("http://") || rawUrl.startsWith("https://") || rawUrl.startsWith("data:")) {
      return rawUrl;
    }
    if (rawUrl.startsWith("/api/v1")) {
      return `${API_BASE}${rawUrl.slice("/api/v1".length)}`;
    }
    if (rawUrl.startsWith("/api")) {
      return `${API_BASE}${rawUrl.slice("/api".length)}`;
    }
    return rawUrl;
  }
  const pid = productId || image.productId;
  if (image.id && pid) {
    return `${API_BASE}/products/${encodeURIComponent(pid)}/images/${encodeURIComponent(image.id)}`;
  }
  if (image.id) {
    return `${API_BASE}/products/images/${encodeURIComponent(image.id)}`;
  }
  return fallback;
}

export type SellerEnquiry = Omit<SellerEnquiryInput, "latitude" | "longitude"> & {
  id: string;
  latitude?: number | string | null;
  longitude?: number | string | null;
  status: "NEW" | "CONTACTED" | "APPROVED" | "REJECTED";
  createdAt: string;
  updatedAt: string;
};

export type AdminSeller = {
  id: string;
  sellerId?: string | null;
  contactPerson: string;
  businessName: string;
  businessType: string;
  gstin?: string | null;
  verificationStatus: "PENDING" | "APPROVED" | "REJECTED";
  rejectionReason?: string | null;
  createdAt: string;
  user: { name: string; email: string; mobile: string };
  stores: Array<{
    id: string;
    name: string;
    phone: string;
    addressLine1: string;
    city: string;
    state: string;
    postalCode: string;
    latitude?: number | string | null;
    longitude?: number | string | null;
    isActive: boolean;
  }>;
};

export type HomepageBanner = {
  id: string;
  eyebrow: string;
  title: string;
  description: string;
  imageUrl: string;
  mobileImageUrl?: string | null;
  linkUrl?: string | null;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type HomepageBannerInput = Omit<HomepageBanner, "id" | "createdAt" | "updatedAt">;

export type AdBannerImage = {
  id: string;
  pageKey?: AdBannerPageKey;
  section: number;
  bannerNumber: number;
  title?: string | null;
  linkUrl?: string | null;
  imageUrl: string;
  contentType: string;
  sizeBytes: number;
  isCurrent: boolean;
  createdAt: string;
  updatedAt: string;
};

export type AdminAdBannerImage = AdBannerImage & {
  nickname?: string | null;
};

export type Cart = {
  id: string;
  items: Array<{ id: string; quantity: number; storeProduct: StoreProduct }>;
  totals: { subtotalMinor: number; taxMinor: number; discountMinor: number; totalMinor: number };
};

export type SellerRegistrationResult = {
  userId?: string;
  registrationToken?: string;
  sellerId: string;
  partnerId?: string;
  email?: string;
  tempPassword?: string;
  username?: string;
  businessName?: string;
  storeName?: string;
  storeCity?: string;
  registrationStep: number;
  welcomeEmailSent?: boolean;
  message: string;
};

export type SellerDashboardData = {
  sellerId?: string;
  businessName?: string;
  contactPerson?: string;
  totalOrders: number;
  productsListed: number;
  lowStockProducts: number;
  revenueMinor: number;
  verificationStatus: string;
  rejectionReason?: string | null;
};

export type SellerProfileFull = {
  isTechnician?: boolean;
  id: string;
  sellerId: string;
  contactPerson: string;
  businessName: string;
  businessType: string;
  gstin?: string | null;
  crusherOrMdlLicense?: string | null;
  verificationStatus: string;
  rejectionReason?: string | null;
  registrationStep: number;
  user: {
    name: string;
    email: string;
    mobile: string;
  };
  stores: Array<{
    id: string;
    name: string;
    slug: string;
    phone: string;
    addressLine1: string;
    city: string;
    state: string;
    postalCode: string;
    latitude?: number | null;
    longitude?: number | null;
    storeImageUrl?: string | null;
    isActive: boolean;
  }>;
};

export type SellerProductListing = {
  id: string;
  sku: string;
  priceMinor: number;
  discountMinor?: number;
  stockQuantity: number;
  minOrderQuantity?: number;
  deliveryRadiusKm?: number;
  isActive: boolean;
  product: {
    id: string;
    name: string;
    description: string;
    unit: string;
    brand?: string | null;
    tmtMetadata?: TmtMetadata | null;
    bricksMetadata?: BricksMetadata | null;
    cementMetadata?: CementMetadata | null;
    sandMetadata?: SandMetadata | null;
    aggregateMetadata?: AggregateMetadata | null;
    tileMarbleMetadata?: TileMarbleMetadata | null;
    variants?: TmtVariant[];
    images: { id: string; url: string; altText: string; sortOrder: number; metadata?: { imageData?: string; mimeType?: string; sizeBytes?: number } | null }[];
    category: Category;
  };
  store: Store;
};

export type DeliveryStatus =
  | "PLACED"
  | "CONFIRMED"
  | "LOADING_VEHICLE"
  | "ASSIGNED_DRIVER"
  | "DELIVERED"
  | "REJECTED"
  | "CANCELLED";

export type OrderItemRecord = {
  id: string;
  storeProductId?: string;
  productName: string;
  sku?: string;
  unit: string;
  quantity: number;
  priceMinor: number;
  taxMinor?: number;
  discountMinor?: number;
  totalMinor: number;
  imageUrl?: string;
  category?: string;
};

export type OrderRecord = {
  id: string;
  orderNumber: string;
  parentCheckoutId: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  storeId: string;
  storeName: string;
  sellerId?: string;
  sellerPhone?: string;
  deliveryAddress: {
    contactName: string;
    mobile: string;
    line1: string;
    line2?: string;
    city: string;
    state: string;
    postalCode: string;
    landmark?: string;
    label?: string;
    latitude?: number;
    longitude?: number;
  };
  storeLocation?: {
    lat: number;
    lng: number;
    address?: string;
  };
  lastKnownLocation?: TruckLocationPayload | null;
  activeTripIsActive?: boolean;
  status: DeliveryStatus;
  subtotalMinor: number;
  taxMinor: number;
  discountMinor: number;
  deliveryChargeMinor: number;
  unloadingChargeMinor?: number;
  protectFeeMinor: number;
  totalMinor: number;
  currency: string;
  paymentMethod: "COD" | "MOCK_ONLINE" | "UPI" | "CARD" | "NET_BANKING" | "EMI";
  paymentStatus: "PENDING" | "PAID";
  items: OrderItemRecord[];
  vehicleNumber?: string;
  driverName?: string;
  driverPhone?: string;
  rejectionReason?: string;
  cancellationReason?: string;
  cancelledBy?: string;
  cancelledAt?: string;
  deliveryOtp?: string;
  estimatedDeliveryDate?: string;
  gstin?: string;
  notes?: string;
  statusNote?: string;
  review?: {
    rating: number;
    comment?: string;
    createdAt: string;
  };
  statusHistory: Array<{
    status: DeliveryStatus;
    timestamp: string;
    note?: string;
    actor?: string;
  }>;
  createdAt: string;
  updatedAt: string;
};

export type SellerOrder = {
  id: string;
  status: string;
  totalMinor: number;
  currency: string;
  createdAt: string;
  customer: { name: string; mobile: string };
  items: Array<{ productName: string; quantity: number; priceMinorSnapshot: number }>;
};

export type SellerNotification = {
  id: string;
  userId: string;
  title: string;
  body: string;
  readAt?: string | null;
  createdAt: string;
};

export type ChatMessage = {
  id: string;
  sessionId: string;
  senderId: string;
  senderRole: "USER" | "ADMIN";
  content: string;
  readAt?: string | null;
  createdAt: string;
  sender: { id: string; name: string; roles: string[] };
};

export type PartnerChatInfo = {
  partnerId?: string | null;
  storeName?: string | null;
  serviceName?: string | null;
  partnerType?: "SELLER" | "TECHNICIAN";
  city?: string | null;
};

export type ChatSession = {
  id: string;
  userId: string;
  subject: string;
  status: "OPEN" | "CLOSED";
  createdAt: string;
  updatedAt: string;
  messages?: ChatMessage[];
  unreadCount?: number;
  user?: { id: string; name: string; email: string; mobile?: string | null; roles: string[] };
  partnerInfo?: PartnerChatInfo | null;
};

export type AdminNotification = {
  id: string;
  type: "CHAT_MESSAGE" | "NEW_PARTNER" | "PARTNER_ENQUIRY" | "NEW_CUSTOMER" | "SYSTEM";
  title: string;
  body: string;
  metadata?: Record<string, unknown> | null;
  readAt?: string | null;
  createdAt: string;
};
