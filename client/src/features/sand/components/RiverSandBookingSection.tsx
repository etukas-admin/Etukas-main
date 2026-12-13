import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BadgeCheck,
  Clock,
  Info,
  MapPin,
  Navigation,
  PhoneCall,
  ShieldCheck,
  Truck
} from "lucide-react";
import { marketplaceApi } from "../../../services/api";
import {
  estimateRiverSandTransportCharges,
  RIVER_SAND_CUSTOMER_VEHICLES,
  validateRiverSandGeoFence,
  type PublicRiverSandPartnerOffer,
  type RiverSandBookingRecord,
  type RiverSandType,
  type SandVehicleLoadKey,
  type StateSandPolicyConfig
} from "../../../types/sand";
import type { DeliveryAddress } from "../../location/locationStore";
import { cn } from "../../../lib/utils";
import { RiverSandInvoiceModal } from "./RiverSandInvoiceModal";
import { SandEmptyState } from "./SandEmptyState";

interface RiverSandBookingSectionProps {
  activeAddress: DeliveryAddress;
  locationLabel: string;
  statePolicy: StateSandPolicyConfig;
  partners: PublicRiverSandPartnerOffer[];
  isLoadingPartners: boolean;
}

export function RiverSandBookingSection({
  activeAddress,
  locationLabel,
  statePolicy,
  partners,
  isLoadingPartners
}: RiverSandBookingSectionProps) {
  const [sandType, setSandType] = useState<RiverSandType>(
    statePolicy.riverSandTypes[0]?.id ?? "godavari_coarse_concrete"
  );
  const [vehicleType, setVehicleType] = useState<SandVehicleLoadKey>("tipper_10t");
  const [pickupStockyard, setPickupStockyard] = useState<string>(
    statePolicy.stockyards[0]?.name ?? "Rajahmundry"
  );
  const [selectedPartnerId, setSelectedPartnerId] = useState<string>("");
  const [bookingMode, setBookingMode] = useState<"govt_order" | "assisted">("govt_order");

  const [govtOrderId, setGovtOrderId] = useState("");
  const [customerName, setCustomerName] = useState(activeAddress.recipient || "");
  const [customerPhone, setCustomerPhone] = useState("");
  const [deliveryAddressText, setDeliveryAddressText] = useState(
    [activeAddress.line1, activeAddress.line2, activeAddress.city]
      .filter(Boolean)
      .join(", ")
  );
  const [deliveryPin, setDeliveryPin] = useState(activeAddress.postalCode || "");

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] =
    useState<RiverSandBookingRecord | null>(null);

  useEffect(() => {
    setDeliveryAddressText(
      [activeAddress.line1, activeAddress.line2, activeAddress.city]
        .filter(Boolean)
        .join(", ")
    );
    setDeliveryPin(activeAddress.postalCode || "");
  }, [activeAddress]);

  useEffect(() => {
    setSandType(statePolicy.riverSandTypes[0]?.id ?? "godavari_coarse_concrete");
    setPickupStockyard(statePolicy.stockyards[0]?.name ?? "Rajahmundry");
    setSelectedPartnerId("");
    setErrorMessage(null);
  }, [statePolicy.stateCode]);

  const matchingPartners = useMemo(() => {
    return partners.filter((p) => {
      const vehicleOk = !p.vehicleType || p.vehicleType === vehicleType;
      const stockyardOk =
        pickupStockyard === "Other" ||
        p.operatingStockyards.length === 0 ||
        p.operatingStockyards.some(
          (s) => s.toLowerCase() === pickupStockyard.toLowerCase()
        );
      return vehicleOk && stockyardOk;
    });
  }, [partners, vehicleType, pickupStockyard]);

  const activePartner = useMemo(() => {
    if (selectedPartnerId) {
      const found = partners.find((p) => p.id === selectedPartnerId);
      if (found) return found;
    }
    return matchingPartners[0] ?? partners[0] ?? null;
  }, [matchingPartners, partners, selectedPartnerId]);

  const vehicleDefaults =
    RIVER_SAND_CUSTOMER_VEHICLES.find((v) => v.key === vehicleType) ??
    RIVER_SAND_CUSTOMER_VEHICLES[0];

  const estimatedDistanceKm = activePartner?.distanceKm ?? 25;
  const priceEstimate = useMemo(() => {
    return estimateRiverSandTransportCharges({
      baseLoadingChargeInr:
        activePartner?.baseLoadingChargeInr ?? vehicleDefaults.defaultLoadingChargeInr,
      perKmTransportRateInr:
        activePartner?.perKmTransportRateInr ?? vehicleDefaults.defaultPerKmRateInr,
      distanceKm: estimatedDistanceKm
    });
  }, [activePartner, estimatedDistanceKm, vehicleDefaults]);

  // Real-time state-aware inter-state geo-fencing guardrail
  const geoFence = useMemo(() => {
    if (!deliveryPin.trim()) return null;
    return validateRiverSandGeoFence({
      pickupStockyard,
      pickupState: activePartner?.stockyardState ?? statePolicy.stateCode,
      deliveryPin,
      deliveryState: activeAddress.state
    });
  }, [
    activeAddress.state,
    activePartner?.stockyardState,
    deliveryPin,
    pickupStockyard,
    statePolicy.stateCode
  ]);

  const isGeoBlocked = geoFence !== null && !geoFence.allowed;

  const handleBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const fenceCheck = validateRiverSandGeoFence({
      pickupStockyard,
      pickupState: activePartner?.stockyardState ?? statePolicy.stateCode,
      deliveryPin,
      deliveryState: activeAddress.state
    });
    if (!fenceCheck.allowed) {
      setErrorMessage(
        fenceCheck.reason || "Inter-state river sand transport is prohibited."
      );
      return;
    }

    if (bookingMode === "govt_order" && govtOrderId.trim().length < 4) {
      setErrorMessage(
        `Enter a valid ${statePolicy.orderIdLabel.replace(" *", "")} (minimum 4 characters).`
      );
      return;
    }

    setSubmitting(true);
    try {
      const created = await marketplaceApi.createRiverSandBooking({
        partnerId: activePartner?.id,
        customerName: customerName.trim() || "Site Customer",
        customerPhone: customerPhone.trim(),
        sandType,
        vehicleType,
        pickupStockyard,
        pickupState: activePartner?.stockyardState ?? statePolicy.stateCode,
        deliveryAddress: deliveryAddressText.trim(),
        deliveryCity: activeAddress.city || undefined,
        deliveryDistrict: activeAddress.district || undefined,
        deliveryState: activeAddress.state || statePolicy.stateName,
        deliveryPin: deliveryPin.trim(),
        estimatedDistanceKm,
        govtOrderId: bookingMode === "govt_order" ? govtOrderId.trim() : undefined,
        isAssistedBooking: bookingMode === "assisted"
      });
      setConfirmedBooking(created);
    } catch (err: any) {
      setErrorMessage(
        err?.message || "Could not submit river sand logistics booking."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* State-Specific Compliance Info Banner */}
      <div className="rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50 via-white to-amber-50 p-4 shadow-xs">
        <div className="flex items-start gap-3">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-600 text-white shadow-xs">
            <ShieldCheck size={20} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-emerald-800">
                {statePolicy.complianceBadge}
              </span>
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-black text-amber-900">
                {statePolicy.sandCostShortBadge}
              </span>
              {statePolicy.requiresAis140GpsAndHsrp && (
                <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-[10px] font-black text-blue-900">
                  AIS-140 GPS &amp; HSRP Mandatory
                </span>
              )}
            </div>
            <p className="mt-1.5 text-xs font-extrabold text-gray-900 sm:text-sm">
              {statePolicy.complianceBannerTitle}
            </p>
            <p className="mt-0.5 text-[11px] text-gray-600">
              {statePolicy.complianceBannerBody}
            </p>
            <p className="mt-1 text-[10px] font-medium text-gray-500">
              {statePolicy.monsoonBaselineNote}
            </p>
          </div>
        </div>
      </div>

      {/* Interactive Booking Card */}
      <form
        onSubmit={handleBookingSubmit}
        className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xs"
      >
        <div className="border-b border-gray-100 bg-gray-50/70 px-4 py-3.5 sm:px-6">
          <h2 className="text-base font-black text-gray-900 sm:text-lg">
            {statePolicy.riverTabTitle} — Transport &amp; Booking ({statePolicy.stateName})
          </h2>
          <p className="text-xs text-gray-500">
            Authority: <strong>{statePolicy.authorityName}</strong> • Portal: {statePolicy.portalName}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 p-4 sm:p-6 lg:grid-cols-12">
          {/* Left Configuration Column */}
          <div className="space-y-4 lg:col-span-7">
            {/* Sand Type */}
            <div>
              <label className="block text-xs font-black uppercase tracking-wide text-gray-700">
                1. Sand Type ({statePolicy.stateName} Stockyard / Reach)
              </label>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                {statePolicy.riverSandTypes.map((type) => (
                  <button
                    key={type.id}
                    type="button"
                    onClick={() => setSandType(type.id)}
                    className={cn(
                      "rounded-xl border p-3 text-left transition",
                      sandType === type.id
                        ? "border-etukas-red bg-red-50/70 shadow-2xs"
                        : "border-gray-200 bg-white hover:border-gray-300"
                    )}
                  >
                    <p
                      className={cn(
                        "text-xs font-extrabold",
                        sandType === type.id ? "text-etukas-red" : "text-gray-900"
                      )}
                    >
                      {type.label}
                    </p>
                    <p className="mt-0.5 text-[10px] font-medium text-gray-500">
                      {type.useCase}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            {/* Vehicle Size Selector */}
            <div>
              <label className="block text-xs font-black uppercase tracking-wide text-gray-700">
                2. Vehicle Size Selector
              </label>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {RIVER_SAND_CUSTOMER_VEHICLES.map((veh) => (
                  <button
                    key={veh.key}
                    type="button"
                    onClick={() => {
                      setVehicleType(veh.key);
                      setSelectedPartnerId("");
                    }}
                    className={cn(
                      "rounded-xl border px-3 py-2.5 text-center transition",
                      vehicleType === veh.key
                        ? "border-etukas-red bg-red-50/70 text-etukas-red"
                        : "border-gray-200 bg-white text-gray-800 hover:border-gray-300"
                    )}
                  >
                    <Truck size={16} className="mx-auto mb-1" />
                    <span className="block text-xs font-extrabold">{veh.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Pickup Stockyard */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold text-gray-700">
                  Pickup Stockyard / Reach ({statePolicy.stateCode})
                </label>
                <select
                  value={pickupStockyard}
                  onChange={(e) => {
                    setPickupStockyard(e.target.value);
                    setSelectedPartnerId("");
                  }}
                  className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-xs font-bold text-gray-900 focus:border-etukas-red focus:outline-none"
                >
                  {statePolicy.stockyards.map((sy) => (
                    <option key={sy.name} value={sy.name}>
                      {sy.name} ({sy.district})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700">
                  Delivery Site PIN Code *
                </label>
                <input
                  type="text"
                  maxLength={6}
                  required
                  value={deliveryPin}
                  onChange={(e) => setDeliveryPin(e.target.value.replace(/\D/g, ""))}
                  placeholder="e.g. 533462"
                  className={cn(
                    "mt-1 w-full rounded-xl border px-3 py-2.5 font-mono text-xs font-bold focus:outline-none",
                    isGeoBlocked
                      ? "border-red-500 bg-red-50 text-red-900"
                      : "border-gray-300 bg-white text-gray-900 focus:border-etukas-red"
                  )}
                />
              </div>
            </div>

            {/* Geo-fencing Guardrail Warning */}
            {isGeoBlocked && geoFence?.reason && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-red-300 bg-red-50 p-3 text-xs font-bold text-red-800"
              >
                <AlertTriangle size={16} className="mt-0.5 shrink-0 text-red-600" />
                <span>{geoFence.reason}</span>
              </div>
            )}

            {/* Delivery Site & Contact Details */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold text-gray-700">
                  Your Name *
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Site Supervisor / Customer"
                  className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-900 focus:border-etukas-red focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700">
                  Mobile Number *
                </label>
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="10-digit mobile number"
                  className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-900 focus:border-etukas-red focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700">
                Delivery Address (Unloading Point) *
              </label>
              <input
                type="text"
                required
                value={deliveryAddressText}
                onChange={(e) => setDeliveryAddressText(e.target.value)}
                placeholder="Plot/House No., Village/Ward, Mandal"
                className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-900 focus:border-etukas-red focus:outline-none"
              />
            </div>

            {/* Matched Mines-Registered Transport Partners */}
            {partners.length > 0 && (
              <div>
                <p className="text-xs font-black uppercase tracking-wide text-gray-700">
                  Verified Mines-Registered Vehicles Nearby ({matchingPartners.length || partners.length})
                </p>
                <div className="mt-2 space-y-2">
                  {(matchingPartners.length > 0 ? matchingPartners : partners)
                    .slice(0, 3)
                    .map((p) => {
                      const isSelected = activePartner?.id === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setSelectedPartnerId(p.id)}
                          className={cn(
                            "flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left transition",
                            isSelected
                              ? "border-etukas-red bg-red-50/50"
                              : "border-gray-200 bg-white hover:border-gray-300"
                          )}
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <BadgeCheck size={14} className="text-emerald-600" />
                              <span className="text-xs font-extrabold text-gray-900">
                                {p.storeName}
                              </span>
                              {p.hasActiveGps && (
                                <span className="inline-flex items-center gap-0.5 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-extrabold text-emerald-700">
                                  <Navigation size={9} /> GPS Live
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 text-[11px] text-gray-600">
                              RC: <strong className="font-mono">{p.vehicleRcNumber}</strong> • Mines ID:{" "}
                              <strong className="font-mono">{p.minesRegistrationId}</strong>
                            </p>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="text-xs font-black text-gray-900">
                              ₹{p.estimatedCharges.totalServiceChargeInr.toLocaleString("en-IN")}
                            </p>
                            <p className="text-[10px] font-semibold text-gray-500">
                              ₹{p.perKmTransportRateInr}/km
                            </p>
                          </div>
                        </button>
                      );
                    })}
                </div>
              </div>
            )}
          </div>

          {/* Right Upfront Breakdown + 2 Booking Flows Column */}
          <div className="space-y-4 lg:col-span-5">
            {/* Upfront Price Breakdown */}
            <div className="rounded-2xl border border-gray-200 bg-gray-50/80 p-4">
              <h3 className="text-xs font-black uppercase tracking-wider text-gray-700">
                Upfront Price Breakdown
              </h3>
              <div className="mt-3 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/80 px-3 py-2">
                  <div>
                    <p className="font-extrabold text-emerald-900">Sand Mineral Cost</p>
                    <p className="text-[10px] font-semibold text-emerald-700">
                      {statePolicy.authorityName}
                    </p>
                  </div>
                  <span className="text-right text-xs font-black text-emerald-700 sm:text-sm">
                    {statePolicy.sandCostDisplayLabel}
                  </span>
                </div>

                <div className="flex items-center justify-between px-1">
                  <span className="font-semibold text-gray-600">
                    Stockyard Loading Charges
                  </span>
                  <span className="font-bold text-gray-900">
                    ₹{priceEstimate.loadingChargeInr.toLocaleString("en-IN")}
                  </span>
                </div>
                <div className="flex items-center justify-between px-1">
                  <span className="font-semibold text-gray-600">
                    Transport ({priceEstimate.distanceKm} km @ ₹{priceEstimate.perKmRateInr}/km)
                  </span>
                  <span className="font-bold text-gray-900">
                    ₹{priceEstimate.transportCostInr.toLocaleString("en-IN")}
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-gray-200 pt-2.5 px-1">
                  <span className="font-black text-gray-900">
                    Estimated Loading + Transport
                  </span>
                  <span className="text-base font-black text-etukas-red">
                    ₹{priceEstimate.totalServiceChargeInr.toLocaleString("en-IN")}
                  </span>
                </div>
              </div>
            </div>

            {/* Two Booking Flows */}
            <div className="rounded-2xl border border-gray-200 bg-white p-4">
              <p className="text-xs font-black uppercase tracking-wide text-gray-800">
                Choose Booking Flow
              </p>

              <div className="mt-2.5 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setBookingMode("govt_order")}
                  className={cn(
                    "rounded-xl border px-3 py-2 text-left text-xs font-extrabold transition",
                    bookingMode === "govt_order"
                      ? "border-etukas-red bg-red-50 text-etukas-red"
                      : "border-gray-200 bg-gray-50 text-gray-700"
                  )}
                >
                  Have Govt Order ID
                </button>
                <button
                  type="button"
                  onClick={() => setBookingMode("assisted")}
                  className={cn(
                    "rounded-xl border px-3 py-2 text-left text-xs font-extrabold transition",
                    bookingMode === "assisted"
                      ? "border-etukas-red bg-red-50 text-etukas-red"
                      : "border-gray-200 bg-gray-50 text-gray-700"
                  )}
                >
                  Need Help Booking
                </button>
              </div>

              {errorMessage && (
                <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
                  {errorMessage}
                </div>
              )}

              {bookingMode === "govt_order" ? (
                <div className="mt-3.5 space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-700">
                      {statePolicy.orderIdLabel}
                    </label>
                    <input
                      type="text"
                      value={govtOrderId}
                      onChange={(e) => setGovtOrderId(e.target.value)}
                      placeholder={statePolicy.orderIdPlaceholder}
                      className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 font-mono text-xs font-bold text-gray-900 focus:border-etukas-red focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting || isGeoBlocked}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-etukas-red px-4 py-3 text-xs font-black text-white shadow-sm transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
                  >
                    <Truck size={16} />
                    <span>
                      {submitting
                        ? "Booking Transport..."
                        : statePolicy.primaryFlowButtonLabel}
                    </span>
                  </button>
                </div>
              ) : (
                <div className="mt-3.5 space-y-3">
                  <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-xs text-amber-950">
                    <div className="flex items-start gap-2">
                      <Clock size={15} className="mt-0.5 shrink-0 text-amber-700" />
                      <p>
                        <strong>{statePolicy.assistedFlowTitle}:</strong>{" "}
                        {statePolicy.assistedFlowDescription}
                      </p>
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={submitting || isGeoBlocked}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-etukas-red px-4 py-3 text-xs font-black text-white shadow-sm transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
                  >
                    <PhoneCall size={16} />
                    <span>
                      {submitting
                        ? "Submitting Request..."
                        : statePolicy.assistedFlowButtonLabel}
                    </span>
                  </button>
                </div>
              )}

              <p className="mt-2.5 flex items-center gap-1 text-[10px] font-medium text-gray-500">
                <Info size={12} className="shrink-0 text-gray-400" />
                {statePolicy.sandCostInvoiceNote}
              </p>
            </div>
          </div>
        </div>
      </form>

      {/* Smart Empty State when no local transport partners cover the selected area */}
      {!isLoadingPartners && partners.length === 0 && (
        <SandEmptyState
          sandTab="river_sand"
          activeAddress={activeAddress}
          locationLabel={locationLabel}
          statePolicy={statePolicy}
        />
      )}

      {confirmedBooking && (
        <RiverSandInvoiceModal
          booking={confirmedBooking}
          onClose={() => setConfirmedBooking(null)}
        />
      )}
    </div>
  );
}
