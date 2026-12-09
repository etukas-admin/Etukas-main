import { useEffect, useState } from "react";
import type { BricksCatalogItem, BricksSubCategory } from "../../../types/bricks";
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

function SubCategoryMasonryArtwork({ subCategory }: { subCategory: BricksSubCategory }) {
  if (subCategory === "red-clay-bricks") {
    return (
      <svg
        viewBox="0 0 180 110"
        className="h-24 w-40 drop-shadow-md transition-transform duration-300 group-hover:scale-105"
        aria-hidden="true"
      >
        {/* Bottom Row */}
        <rect x="14" y="68" width="48" height="24" rx="3" fill="#b91c1c" stroke="#7f1d1d" strokeWidth="1.5" />
        <rect x="66" y="68" width="48" height="24" rx="3" fill="#c2410c" stroke="#7c2d12" strokeWidth="1.5" />
        <rect x="118" y="68" width="48" height="24" rx="3" fill="#b91c1c" stroke="#7f1d1d" strokeWidth="1.5" />
        {/* Middle Row */}
        <rect x="36" y="42" width="52" height="24" rx="3" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.5" />
        <rect x="92" y="42" width="52" height="24" rx="3" fill="#ea580c" stroke="#7c2d12" strokeWidth="1.5" />
        {/* Top Hero Brick with Frog */}
        <rect x="54" y="14" width="72" height="26" rx="4" fill="#ef4444" stroke="#7f1d1d" strokeWidth="1.5" />
        <rect x="70" y="19" width="40" height="8" rx="2" fill="#991b1b" opacity="0.65" />
      </svg>
    );
  }

  if (subCategory === "fly-ash-bricks") {
    return (
      <svg
        viewBox="0 0 180 110"
        className="h-24 w-40 drop-shadow-md transition-transform duration-300 group-hover:scale-105"
        aria-hidden="true"
      >
        <rect x="14" y="68" width="48" height="24" rx="2" fill="#64748b" stroke="#334155" strokeWidth="1.5" />
        <rect x="66" y="68" width="48" height="24" rx="2" fill="#475569" stroke="#1e293b" strokeWidth="1.5" />
        <rect x="118" y="68" width="48" height="24" rx="2" fill="#64748b" stroke="#334155" strokeWidth="1.5" />
        <rect x="36" y="42" width="52" height="24" rx="2" fill="#94a3b8" stroke="#334155" strokeWidth="1.5" />
        <rect x="92" y="42" width="52" height="24" rx="2" fill="#64748b" stroke="#334155" strokeWidth="1.5" />
        <rect x="52" y="14" width="76" height="26" rx="2.5" fill="#cbd5e1" stroke="#334155" strokeWidth="1.5" />
        <line x1="56" y1="20" x2="124" y2="20" stroke="#94a3b8" strokeWidth="1.2" />
      </svg>
    );
  }

  if (subCategory === "aac-blocks") {
    return (
      <svg
        viewBox="0 0 180 110"
        className="h-24 w-40 drop-shadow-md transition-transform duration-300 group-hover:scale-105"
        aria-hidden="true"
      >
        <rect x="20" y="58" width="66" height="34" rx="3" fill="#e2e8f0" stroke="#64748b" strokeWidth="1.5" />
        <rect x="92" y="58" width="66" height="34" rx="3" fill="#f1f5f9" stroke="#64748b" strokeWidth="1.5" />
        <rect x="40" y="18" width="100" height="38" rx="3" fill="#ffffff" stroke="#475569" strokeWidth="1.6" />
        {/* Aerated micro-pore dots */}
        <circle cx="56" cy="30" r="1.5" fill="#94a3b8" />
        <circle cx="72" cy="40" r="1.5" fill="#94a3b8" />
        <circle cx="94" cy="28" r="1.5" fill="#94a3b8" />
        <circle cx="114" cy="39" r="1.5" fill="#94a3b8" />
        <circle cx="126" cy="29" r="1.5" fill="#94a3b8" />
        <text x="90" y="42" textAnchor="middle" fontSize="9" fontWeight="800" fill="#334155">
          600 × 200 mm
        </text>
      </svg>
    );
  }

  if (subCategory === "cement-bricks") {
    return (
      <svg
        viewBox="0 0 180 110"
        className="h-24 w-40 drop-shadow-md transition-transform duration-300 group-hover:scale-105"
        aria-hidden="true"
      >
        <rect x="14" y="68" width="48" height="24" rx="2.5" fill="#475569" stroke="#1e293b" strokeWidth="1.5" />
        <rect x="66" y="68" width="48" height="24" rx="2.5" fill="#334155" stroke="#0f172a" strokeWidth="1.5" />
        <rect x="118" y="68" width="48" height="24" rx="2.5" fill="#475569" stroke="#1e293b" strokeWidth="1.5" />
        <rect x="36" y="42" width="52" height="24" rx="2.5" fill="#64748b" stroke="#1e293b" strokeWidth="1.5" />
        <rect x="92" y="42" width="52" height="24" rx="2.5" fill="#475569" stroke="#1e293b" strokeWidth="1.5" />
        <rect x="52" y="14" width="76" height="26" rx="3" fill="#94a3b8" stroke="#1e293b" strokeWidth="1.5" />
      </svg>
    );
  }

  // Concrete Blocks (Solid & Hollow)
  return (
    <svg
      viewBox="0 0 180 110"
      className="h-24 w-40 drop-shadow-md transition-transform duration-300 group-hover:scale-105"
      aria-hidden="true"
    >
      <rect x="22" y="58" width="64" height="34" rx="3" fill="#52525b" stroke="#27272a" strokeWidth="1.5" />
      <rect x="94" y="58" width="64" height="34" rx="3" fill="#3f3f46" stroke="#18181b" strokeWidth="1.5" />
      <rect x="38" y="18" width="104" height="38" rx="3" fill="#71717a" stroke="#27272a" strokeWidth="1.6" />
      {/* Twin Hollow Cores */}
      <rect x="52" y="25" width="30" height="24" rx="2" fill="#27272a" opacity="0.72" />
      <rect x="98" y="25" width="30" height="24" rx="2" fill="#27272a" opacity="0.72" />
    </svg>
  );
}

export function BricksVisualBadge({ item, mode = "card" }: BricksVisualBadgeProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [item.image_url]);

  const showImage = Boolean(item.image_url && !imgFailed);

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
              src={item.image_url}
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

  // Card Hero Visual (16:9 high-contrast showcase)
  const bgGradient =
    item.sub_category === "red-clay-bricks"
      ? "from-orange-50 via-red-50/70 to-amber-50"
      : item.sub_category === "fly-ash-bricks"
      ? "from-slate-100 via-gray-50 to-slate-200/70"
      : item.sub_category === "cement-bricks"
      ? "from-zinc-100 via-slate-100 to-stone-200/70"
      : item.sub_category === "aac-blocks"
      ? "from-sky-50 via-white to-slate-100"
      : "from-stone-100 via-zinc-100 to-stone-200/80";

  return (
    <div
      className={cn(
        "relative flex aspect-[4/3] sm:aspect-video w-full flex-col items-center justify-center overflow-hidden border-b border-gray-100 bg-gradient-to-br p-2 sm:p-3",
        bgGradient
      )}
    >
      {/* Top-left Origin / Brand Tag */}
      <span
        className="absolute left-2 top-2 sm:left-3 sm:top-3 z-10 max-w-[56%] truncate rounded-full px-2 py-0.5 text-[9px] sm:text-[10px] font-extrabold tracking-wide text-white shadow-xs"
        style={{
          backgroundImage: `linear-gradient(135deg, ${item.accent_from}, ${item.accent_to})`
        }}
      >
        {item.origin_or_brand}
      </span>

      {/* Top-right IS Code Badge */}
      <span className="absolute right-2 top-2 sm:right-3 sm:top-3 z-10 rounded-full bg-white/95 px-2 py-0.5 text-[9px] sm:text-[10px] font-black uppercase tracking-wide text-etukas-black shadow-xs ring-1 ring-gray-200">
        {item.is_code}
      </span>

      {showImage ? (
        <img
          src={item.image_url}
          alt={item.name}
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="h-full w-full rounded-xl object-cover"
        />
      ) : (
        <SubCategoryMasonryArtwork subCategory={item.sub_category} />
      )}

      {/* Bottom Quick-Spec Pill */}
      <span className="absolute bottom-2 left-2 right-2 sm:bottom-2.5 sm:left-3 sm:right-3 mx-auto w-fit max-w-[92%] truncate rounded-full bg-etukas-black/85 px-2.5 py-0.5 sm:px-3 sm:py-1 text-[9px] sm:text-[10px] font-bold text-white backdrop-blur-xs shadow-xs">
        {item.quick_spec_pill}
      </span>
    </div>
  );
}
