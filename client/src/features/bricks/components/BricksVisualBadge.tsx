import { useEffect, useState } from "react";
import { Image as ImageIcon } from "lucide-react";
import type { BricksCatalogItem } from "../../../types/bricks";
import { getProductImageUrl } from "../../../services/api";
import { cn } from "../../../lib/utils";

interface BricksVisualBadgeProps {
  item: Pick<
    BricksCatalogItem,
    | "sub_category"
    | "name"
    | "origin_or_brand"
    | "is_code"
    | "quick_spec_pill"
    | "monogram"
    | "accent_from"
    | "accent_to"
    | "image_url"
    | "has_live_seller_listing"
  >;
  mode?: "card" | "sm" | "lg";
}

function resolvePartnerUploadedImageUrl(rawUrl?: string): string {
  const trimmed = rawUrl?.trim() ?? "";
  if (!trimmed || trimmed === "/images/pngimages/bricks-blocks.webp") {
    return "";
  }
  return getProductImageUrl({ url: trimmed }, undefined, "");
}

export function BricksVisualBadge({ item, mode = "card" }: BricksVisualBadgeProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const resolvedImageUrl = resolvePartnerUploadedImageUrl(item.image_url);

  useEffect(() => {
    setImgFailed(false);
  }, [resolvedImageUrl]);

  const showImage = Boolean(resolvedImageUrl && !imgFailed);

  if (mode === "sm" || mode === "lg") {
    const dim =
      mode === "lg"
        ? "h-16 w-16 sm:h-20 sm:w-20 rounded-2xl text-lg"
        : "h-12 w-12 rounded-xl text-sm";

    return (
      <div className="relative shrink-0">
        {showImage ? (
          <div
            className={cn(
              "flex items-center justify-center overflow-hidden border border-gray-200 bg-white shadow-xs",
              dim
            )}
          >
            <img
              src={resolvedImageUrl}
              alt={item.name}
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover"
            />
          </div>
        ) : (
          <div
            className={cn(
              "flex items-center justify-center font-black tracking-tight text-white shadow-sm ring-1 ring-black/10",
              dim
            )}
            style={{
              backgroundImage: `linear-gradient(135deg, ${item.accent_from}, ${item.accent_to})`
            }}
            aria-label={`${item.name} badge`}
          >
            {item.monogram}
          </div>
        )}
        {item.has_live_seller_listing ? (
          <span
            className="absolute -right-1 -top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-white shadow"
            title="Live local depot rate active"
          >
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
          </span>
        ) : null}
      </div>
    );
  }

  return (
    <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-gray-100 bg-gray-100">
      {showImage ? (
        <img
          src={resolvedImageUrl}
          alt={item.name}
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-gray-50 p-3 text-gray-400">
          <ImageIcon size={24} className="text-gray-300" />
          <span className="text-[10px] font-semibold text-gray-400">
            No photo uploaded
          </span>
        </div>
      )}
    </div>
  );
}
