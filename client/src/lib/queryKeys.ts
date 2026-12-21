/**
 * Centralized Query Keys Factory
 * Provides consistent, type-safe query keys across the entire application
 * to guarantee cache deduplication and predictable cache invalidation.
 */

export const queryKeys = {
  auth: {
    all: ["auth"] as const,
    me: () => ["auth", "me"] as const
  },
  categories: {
    all: ["categories"] as const
  },
  tmt: {
    brands: (params?: Record<string, unknown>) => ["tmt", "brands", params ?? {}] as const,
    brandDetail: (slug: string, params?: Record<string, unknown>) =>
      ["tmt", "brand", slug, params ?? {}] as const
  },
  bricks: {
    catalog: (params?: Record<string, unknown>) => ["bricks", "catalog", params ?? {}] as const,
    itemDetail: (
      categorySlug: string,
      itemSlug: string,
      params?: Record<string, unknown>
    ) => ["bricks", "item", categorySlug, itemSlug, params ?? {}] as const
  },
  cement: {
    brands: (params?: Record<string, unknown>) => ["cement", "brands", params ?? {}] as const,
    brandDetail: (slug: string, params?: Record<string, unknown>) =>
      ["cement", "brand", slug, params ?? {}] as const
  },
  products: {
    all: ["products"] as const,
    list: (params?: Record<string, unknown>) => ["products", params ?? {}] as const,
    detail: (id: string, params?: Record<string, unknown>) => ["products", "detail", id, params ?? {}] as const
  },
  stores: {
    all: ["stores"] as const,
    nearby: (params?: string | Record<string, unknown>) => ["stores", params ?? ""] as const
  },
  technicians: {
    all: ["technicians"] as const,
    list: (params?: Record<string, unknown>) => ["technicians", params ?? {}] as const,
    detail: (id: string) => ["technician-profile", id] as const,
    myBookings: () => ["technician-bookings", "me"] as const,
    sellerBookings: (sellerId: string) => ["technician-bookings", sellerId] as const,
    customerBookings: () => ["customer-service-bookings"] as const,
    myQuotes: () => ["technicians", "quotes", "my"] as const,
    sellerQuotes: () => ["technicians", "quotes", "seller"] as const
  },
  cart: {
    all: ["cart"] as const
  },
  orders: {
    customer: () => ["customer-orders"] as const,
    detail: (id: string) => ["order-details", id] as const,
    seller: () => ["partner-orders"] as const,
    admin: () => ["admin", "orders"] as const
  },
  banners: {
    public: () => ["home", "banners"] as const,
    publicAds: () => ["home", "ad-banners"] as const,
    admin: () => ["admin", "banners"] as const,
    adminAds: () => ["admin", "ad-banners"] as const
  },
  seller: {
    dashboard: () => ["seller-dashboard"] as const,
    profile: () => ["seller-profile"] as const,
    products: () => ["seller-products"] as const,
    promotions: () => ["seller-promotions"] as const,
    visibilityScore: () => ["seller-visibility-score"] as const
  },
  promotions: {
    all: ["promotions"] as const,
    spotlight: (params?: Record<string, unknown>) => ["promotions", "spotlight", params ?? {}] as const
  },
  ranking: {
    suggestions: (params?: Record<string, unknown>) => ["ranking", "suggestions", params ?? {}] as const
  },
  plumbing: {
    catalog: (params?: Record<string, unknown>) => ["plumbing", "catalog", params ?? {}] as const,
    family: (slug: string, params?: Record<string, unknown>) => ["plumbing", "family", slug, params ?? {}] as const,
    myQuotes: () => ["plumbing", "quotes", "my"] as const,
    sellerSetup: () => ["seller", "plumbing", "setup"] as const,
    sellerQuotes: () => ["seller", "plumbing", "quotes"] as const
  },
  electricals: {
    catalog: (params?: Record<string, unknown>) => ["electricals", "catalog", params ?? {}] as const,
    family: (slug: string, params?: Record<string, unknown>) => ["electricals", "family", slug, params ?? {}] as const,
    myQuotes: () => ["electricals", "quotes", "my"] as const,
    sellerSetup: () => ["seller", "electricals", "setup"] as const,
    sellerQuotes: () => ["seller", "electricals", "quotes"] as const
  },
  paints: {
    catalog: (params?: Record<string, unknown>) => ["paints", "catalog", params ?? {}] as const,
    family: (slug: string, params?: Record<string, unknown>) => ["paints", "family", slug, params ?? {}] as const,
    myShades: () => ["paints", "shades", "my"] as const,
    myQuotes: () => ["paints", "quotes", "my"] as const,
    sellerSetup: () => ["seller", "paints", "setup"] as const,
    sellerShades: () => ["seller", "paints", "shades"] as const,
    sellerQuotes: () => ["seller", "paints", "quotes"] as const
  },
  admin: {
    me: () => ["admin", "me"] as const,
    customers: () => ["admin", "customers"] as const,
    feedbacks: () => ["admin", "feedbacks"] as const,
    analytics: (range: string) => ["admin", "analytics", range] as const,
    rankingWeights: () => ["admin", "ranking", "weights"] as const,
    subscriptions: () => ["admin", "ranking", "subscriptions"] as const,
    campaigns: () => ["admin", "ranking", "campaigns"] as const,
    crossSell: () => ["admin", "ranking", "cross-sell"] as const,
    sellers: () => ["admin", "sellers"] as const,
    enquiries: () => ["admin", "seller-enquiries"] as const,
    enquiry: (id: string) => ["admin", "seller-enquiries", id] as const,
    chatSessions: () => ["admin", "chat", "sessions"] as const,
    chatMessages: (sessionId: string) => ["admin", "chat", "messages", sessionId] as const,
    notifications: () => ["admin", "notifications"] as const,
    notificationsCount: () => ["admin", "notifications", "count"] as const
  },
  chat: {
    mySessions: () => ["chat", "my-sessions"] as const,
    messages: (sessionId: string) => ["chat", "messages", sessionId] as const
  }
} as const;

