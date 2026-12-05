import { useEffect, useState } from "react";
import type { CementBrandCatalogItem } from "../../../types/cement";
import { cn } from "../../../lib/utils";

interface CementBrandVisualProps {
  brand: Pick<
    CementBrandCatalogItem,
    | "name"
    | "monogram"
    | "tier"
    | "accent_from"
    | "accent_to"
    | "bag_accent"
    | "available_grades"
    | "badge_text"
    | "image_url"
    | "has_live_seller_listing"
  >;
  mode?: "card" | "sm" | "lg";
}

function CementBagGraphic({
  brand
}: {
  brand: Pick<
    CementBrandCatalogItem,
    "name" | "monogram" | "accent_from" | "accent_to" | "bag_accent"
  >;
}) {
  return (
    <div className="relative flex items-center justify-center">
      {/* 50 kg Cement Bag Silhouette */}
      <div
        className="relative flex h-28 w-20 flex-col items-center justify-between rounded-lg border border-black/15 p-2 shadow-md transition-transform duration-300 group-hover:scale-105"
        style={{
          backgroundImage: `linear-gradient(155deg, ${brand.accent_from}, ${brand.accent_to})`
        }}
      >
        {/* Top stitched crimp */}
        <div className="h-1.5 w-full rounded-full bg-white/40" />

        {/* Center Brand Label */}
        <div className="w-full rounded-md bg-white/95 px-1.5 py-1.5 text-center shadow-xs">
          <span
            className="block text-[9px] font-black uppercase tracking-wider"
            style={{ color: brand.accent_from }}
          >
            {brand.monogram}
          </span>
          <span className="mt-0.5 block truncate text-[8px] font-extrabold text-etukas-black">
            {brand.name.replace(" Cement", "")}
          </span>
        </div>

        {/* 50 KG Badge */}
        <div className="flex w-full items-center justify-between">
          <span
            className="rounded px-1 py-0.5 text-[7px] font-black uppercase text-etukas-black"
            style={{ backgroundColor: brand.bag_accent }}
          >
            50 KG
          </span>
          <span className="text-[7px] font-bold text-white/90">BIS</span>
        </div>
      </div>

      {/* Stacked shadow bag behind */}
      <div
        className="-ml-6 mt-3 h-24 w-14 rounded-lg border border-black/10 opacity-45 shadow-sm"
        style={{
          backgroundImage: `linear-gradient(155deg, ${brand.accent_to}, ${brand.accent_from})`
        }}
        aria-hidden="true"
      />
    </div>
  );
}

export function CementBrandVisual({ brand, mode = "card" }: CementBrandVisualProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [brand.image_url]);

  const showImage = Boolean(brand.image_url && !imgFailed);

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
              "flex items-center justify-center overflow-hidden border border-gray-200 bg-white p-1 shadow-xs",
              dim
            )}
          >
            <img
              src={brand.image_url}
              alt={brand.name}
              onError={() => setImgFailed(true)}
              className="h-full w-full object-contain"
            />
          </div>
        ) : (
          <div
            className={cn(
              "flex flex-col items-center justify-center font-black tracking-tight text-white shadow-sm ring-1 ring-black/10",
              dim
            )}
            style={{
              backgroundImage: `linear-gradient(135deg, ${brand.accent_from}, ${brand.accent_to})`
            }}
            aria-label={`${brand.name} emblem`}
          >
            <span>{brand.monogram}</span>
            <span className="text-[8px] font-bold opacity-85">50 KG</span>
          </div>
        )}
        {brand.has_live_seller_listing ? (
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
    <div
      className={cn(
        "relative flex aspect-video w-full items-center justify-center overflow-hidden border-b border-gray-100 bg-gradient-to-br p-4",
        brand.tier === "tier1"
          ? "from-amber-50/70 via-white to-slate-100"
          : "from-slate-100 via-white to-orange-50/60"
      )}
    >
      {/* Tier Pill */}
      <span
        className={cn(
          "absolute left-3 top-3 z-10 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide",
          brand.tier === "tier1"
            ? "bg-blue-50 text-blue-700 ring-1 ring-blue-200"
            : "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
        )}
      >
        {brand.tier === "tier1" ? "Tier-1 National" : "TS & AP Regional"}
      </span>

      {/* Badge text */}
      <span className="absolute right-3 top-3 z-10 rounded-full bg-white/95 px-2.5 py-0.5 text-[10px] font-black text-etukas-black shadow-xs ring-1 ring-gray-200">
        {brand.badge_text}
      </span>

      {showImage ? (
        <img
          src={brand.image_url}
          alt={brand.name}
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-contain"
        />
      ) : (
        <CementBagGraphic brand={brand} />
      )}

      {/* Bottom Grade Tags */}
      <div className="absolute bottom-2.5 left-3 right-3 flex flex-wrap justify-center gap-1">
        {brand.available_grades.map((grade) => (
          <span
            key={grade}
            className="rounded-md bg-etukas-black/85 px-2 py-0.5 text-[10px] font-extrabold text-white backdrop-blur-xs"
          >
            {grade}
          </span>
        ))}
      </div>
    </div>
  );
}
