import { Link } from "react-router-dom";
import { ArrowRight, BadgeCheck, MapPin, Star, Wrench } from "lucide-react";
import { getTradeMeta } from "@etukas/shared";
import { useTechnicians } from "../../../hooks/useTechnicians";
import { createSafeImageHandler, FALLBACK_TECHNICIAN_IMAGE } from "../../../utils/imageFallback";
import { getSelectedAddress } from "../../location/locationStore";

type Props = {
  tradeSlug: string;
  heading?: string;
  className?: string;
};

/**
 * Compact Material + Pro Cross-Sell Strip:
 * Surfaces top-ranked nearby verified technicians inside material hubs & cart.
 */
export function NearbyProsStrip({ tradeSlug, heading, className = "" }: Props) {
  const address = getSelectedAddress();
  const trade = getTradeMeta(tradeSlug);
  const { data: pros = [] } = useTechnicians({
    category: trade.slug,
    lat: address?.latitude,
    lng: address?.longitude,
    sort: "recommended"
  });

  if (pros.length === 0) return null;
  const visible = pros.slice(0, 4);

  return (
    <section className={`rounded-2xl border border-gray-200 bg-white p-3.5 shadow-xs sm:p-4 ${className}`}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-xl bg-rose-50 text-etukas-red">
            <Wrench size={16} />
          </span>
          <div>
            <h3 className="text-sm font-extrabold text-gray-900">
              {heading || `Need Installation? Hire a Verified ${trade.name}`}
            </h3>
            <p className="text-[11px] text-gray-500">Top-ranked local experts ready to visit your site</p>
          </div>
        </div>
        <Link
          to={`/technicians/${trade.slug}`}
          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-rose-50 px-3 py-1.5 text-[11px] font-bold text-etukas-red hover:bg-rose-100"
        >
          View All <ArrowRight size={12} />
        </Link>
      </div>

      <div className="no-scrollbar mt-3 flex gap-2.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-2 lg:grid-cols-4">
        {visible.map((pro) => (
          <Link
            key={pro.id}
            to={`/technicians/${trade.slug}?techId=${encodeURIComponent(pro.id)}`}
            className="flex min-w-[210px] shrink-0 items-center gap-2.5 rounded-xl border border-gray-200 bg-gray-50/70 p-2.5 transition hover:border-etukas-red/40 hover:bg-white sm:min-w-0"
          >
            <img
              src={pro.avatar || FALLBACK_TECHNICIAN_IMAGE}
              alt={pro.name}
              onError={createSafeImageHandler(FALLBACK_TECHNICIAN_IMAGE)}
              className="h-12 w-12 shrink-0 rounded-lg bg-white object-contain p-0.5 shadow-2xs"
            />
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1 truncate text-xs font-extrabold text-gray-900">
                <BadgeCheck size={12} className="shrink-0 text-blue-600" />
                <span className="truncate">{pro.name}</span>
              </p>
              <p className="flex items-center gap-1.5 text-[10px] text-gray-600 tabular-nums">
                {pro.reviewCount > 0 ? (
                  <span className="inline-flex items-center gap-0.5 font-bold text-emerald-700">
                    <Star size={10} className="fill-emerald-600 text-emerald-600" /> {pro.rating.toFixed(1)}
                  </span>
                ) : (
                  <span className="font-bold text-blue-700">New Pro</span>
                )}
                {pro.distanceKm != null && (
                  <span className="inline-flex items-center gap-0.5">
                    <MapPin size={9} /> {pro.distanceKm} km
                  </span>
                )}
              </p>
              <p className="mt-0.5 text-[11px] font-bold text-etukas-red tabular-nums">
                {pro.pricingMode === "VISIT_INSPECTION"
                  ? `Visit ₹${pro.visitCharge}`
                  : pro.pricingMode === "DAILY"
                  ? `₹${pro.chargePerDay}/day`
                  : `₹${pro.chargePerHour}/hr`}
              </p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
