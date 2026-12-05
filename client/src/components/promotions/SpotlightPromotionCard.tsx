import { ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import { API_BASE, type PartnerPromotion } from "../../services/api";
import { createSafeImageHandler, FALLBACK_PRODUCT_IMAGE } from "../../utils/imageFallback";

function resolveAssetUrl(rawUrl?: string | null, fallback = FALLBACK_PRODUCT_IMAGE): string {
  if (!rawUrl || !rawUrl.trim()) return fallback;
  const trimmed = rawUrl.trim();
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("data:")
  ) {
    return trimmed;
  }
  if (trimmed.startsWith("/api/v1")) {
    return `${API_BASE}${trimmed.slice("/api/v1".length)}`;
  }
  if (trimmed.startsWith("/api")) {
    return `${API_BASE}${trimmed.slice("/api".length)}`;
  }
  return trimmed;
}

function getStoreMonogram(name: string): string {
  const words = (name || "Store")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0] ?? ""}${words[1][0] ?? ""}`.toUpperCase();
  }
  return (words[0]?.slice(0, 2) || "ET").toUpperCase();
}

export interface SpotlightPromotionCardProps {
  promotion: Pick<
    PartnerPromotion,
    | "title"
    | "description"
    | "offerText"
    | "storeName"
    | "storeLogoUrl"
    | "imageUrl"
    | "targetUrl"
    | "distanceKm"
  >;
  previewMode?: boolean;
  className?: string;
}

export function SpotlightPromotionCard({
  promotion,
  previewMode = false,
  className = ""
}: SpotlightPromotionCardProps) {
  const showcaseImage = resolveAssetUrl(promotion.imageUrl, "/images/pngimages/cement.webp");
  const logoImage = promotion.storeLogoUrl ? resolveAssetUrl(promotion.storeLogoUrl, "") : "";
  const monogram = getStoreMonogram(promotion.storeName || promotion.title);
  const titleText = promotion.title?.trim() || promotion.storeName || "Partner Store";
  const descriptionText =
    promotion.description?.trim() || "Verified construction materials delivered to your site";
  const offerLabel = promotion.offerText?.trim() || "View special store offers";

  const cardInner = (
    <div
      className={`group relative flex min-h-[154px] sm:min-h-[168px] w-full items-stretch justify-between overflow-hidden rounded-[22px] border border-[#e6e7eb] bg-gradient-to-r from-white via-[#fffcfa] to-[#fbeee5] px-5 py-4 sm:px-6 sm:py-5 shadow-[0_2px_10px_rgba(17,24,39,0.04)] transition-all duration-200 hover:border-[#d8dadf] hover:shadow-[0_6px_18px_rgba(17,24,39,0.08)] ${className}`}
    >
      {/* Left Content: Title, Description, Red Offer Callout */}
      <div className="z-10 flex min-w-0 flex-1 flex-col justify-between pr-3">
        <div>
          <h3 className="line-clamp-1 text-[19px] sm:text-[22px] font-extrabold tracking-tight text-[#1c1f26] leading-snug">
            {titleText}
          </h3>
          <p className="mt-1 line-clamp-2 text-[13px] sm:text-[15px] font-medium text-[#686b78] leading-snug">
            {descriptionText}
          </p>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-0.5 text-[14px] sm:text-[16px] font-extrabold text-[#e23744] transition-transform duration-200 group-hover:translate-x-0.5">
            <span>{offerLabel}</span>
            <ChevronRight size={16} strokeWidth={2.75} className="mt-0.5 shrink-0" />
          </span>
        </div>
      </div>

      {/* Right Visual: Showcase Product Image + Overlapping Circular Brand Badge */}
      <div className="relative flex w-[118px] sm:w-[138px] shrink-0 items-end justify-end">
        {/* Circular Store Logo / Brand Emblem at Top-Right */}
        <div
          className="absolute -right-1 -top-1 z-20 flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center overflow-hidden rounded-full border border-gray-100 bg-white p-1 shadow-[0_3px_10px_rgba(0,0,0,0.09)]"
          title={promotion.storeName}
        >
          {logoImage ? (
            <img
              src={logoImage}
              alt={promotion.storeName}
              className="h-full w-full rounded-full object-cover"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = "none";
              }}
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center rounded-full border border-amber-300/80 bg-gradient-to-b from-amber-50/70 to-white text-center leading-none">
              <span className="text-[11px] sm:text-xs font-black tracking-tight text-[#c52228]">
                {monogram}
              </span>
              <span className="mt-0.5 max-w-[38px] truncate text-[6px] font-bold uppercase tracking-wider text-slate-600">
                {promotion.storeName || "Store"}
              </span>
            </div>
          )}
        </div>

        {/* Bottom-Right Product / Offer Visual */}
        <div className="relative z-10 mt-5 flex h-24 w-24 sm:h-28 sm:w-28 items-center justify-center overflow-hidden rounded-2xl">
          <img
            src={showcaseImage}
            alt={titleText}
            className="h-full w-full object-contain drop-shadow-[0_8px_12px_rgba(0,0,0,0.16)] transition-transform duration-300 group-hover:scale-105"
            onError={createSafeImageHandler(FALLBACK_PRODUCT_IMAGE)}
          />
        </div>
      </div>
    </div>
  );

  if (previewMode) {
    return cardInner;
  }

  const destination =
    promotion.targetUrl && promotion.targetUrl.startsWith("/")
      ? promotion.targetUrl
      : "/products";

  return (
    <Link to={destination} className="block w-full focus:outline-none">
      {cardInner}
    </Link>
  );
}
