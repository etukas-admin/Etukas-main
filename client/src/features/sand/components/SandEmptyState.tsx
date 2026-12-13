import { useState } from "react";
import { CheckCircle2, MapPin, PhoneCall, Truck } from "lucide-react";
import { Link } from "react-router-dom";
import { marketplaceApi } from "../../../services/api";
import {
  RIVER_SAND_CUSTOMER_VEHICLES,
  RIVER_SAND_TYPES,
  SAND_CATEGORIES,
  SAND_VEHICLE_LOADS,
  type StateSandPolicyConfig
} from "../../../types/sand";
import type { DeliveryAddress } from "../../location/locationStore";

interface SandEmptyStateProps {
  sandTab: "m_sand" | "river_sand";
  activeAddress: DeliveryAddress;
  locationLabel: string;
  statePolicy?: StateSandPolicyConfig;
}

export function SandEmptyState({
  sandTab,
  activeAddress,
  locationLabel,
  statePolicy
}: SandEmptyStateProps) {
  const riverTypeList = statePolicy?.riverSandTypes ?? RIVER_SAND_TYPES;
  const [showCallbackForm, setShowCallbackForm] = useState(false);
  const [phone, setPhone] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [sandType, setSandType] = useState(
    sandTab === "river_sand"
      ? riverTypeList[0]?.label ?? RIVER_SAND_TYPES[0].label
      : SAND_CATEGORIES[0].label
  );
  const [preferredVehicle, setPreferredVehicle] = useState(
    sandTab === "river_sand"
      ? RIVER_SAND_CUSTOMER_VEHICLES[0].label
      : SAND_VEHICLE_LOADS[1].label
  );
  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);

  const sandTypeOptions =
    sandTab === "river_sand"
      ? riverTypeList.map((t) => t.label)
      : SAND_CATEGORIES.map((c) => c.label);

  const vehicleOptions =
    sandTab === "river_sand"
      ? RIVER_SAND_CUSTOMER_VEHICLES.map((v) => v.label)
      : SAND_VEHICLE_LOADS.map((v) => v.label);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    if (!/^\+?[0-9\s-]{10,15}$/.test(phone.trim())) {
      setErrorMessage("Please enter a valid 10-digit phone number.");
      return;
    }

    setIsSubmitting(true);
    try {
      await marketplaceApi.createSandCallback({
        customerName: customerName.trim() || undefined,
        phone: phone.trim(),
        locationLabel,
        city: activeAddress.city || undefined,
        district: activeAddress.district || undefined,
        state: activeAddress.state || undefined,
        postalCode: activeAddress.postalCode || undefined,
        sandTab,
        sandType,
        preferredVehicle,
        notes: notes.trim() || undefined
      });
      setSubmittedSuccess(true);
      setShowCallbackForm(false);
    } catch (err: any) {
      setErrorMessage(err?.message || "Unable to submit request. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-6 text-center shadow-xs sm:p-8">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-etukas-red">
        <Truck size={26} />
      </div>

      <h3 className="mt-3 text-base font-black text-gray-900 sm:text-lg">
        {sandTab === "river_sand"
          ? `No River Sand Transport Partners live in ${activeAddress.city || locationLabel}`
          : `No M-Sand / P-Sand crushers live in ${activeAddress.city || locationLabel}`}
      </h3>
      <p className="mx-auto mt-1.5 max-w-md text-xs text-gray-600 sm:text-sm">
        Our crusher yards and mines-registered tipper fleet are expanding rapidly across Andhra Pradesh &amp; Telangana. Leave your number and our local dispatch desk will arrange sand delivery for your site.
      </p>

      {submittedSuccess ? (
        <div className="mx-auto mt-5 max-w-md rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-left text-emerald-900">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-600" />
            <div>
              <p className="text-sm font-extrabold">Callback Request Received!</p>
              <p className="mt-0.5 text-xs text-emerald-800">
                Our sand dispatch desk will contact <strong>{phone}</strong> shortly regarding{" "}
                <strong>{sandType}</strong> delivery to <strong>{locationLabel}</strong>.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-5 flex flex-col items-center justify-center gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={() => setShowCallbackForm((prev) => !prev)}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-etukas-red px-5 py-2.5 text-xs font-black text-white shadow-sm transition hover:bg-red-700 sm:w-auto sm:text-sm"
          >
            <PhoneCall size={15} />
            <span>Request Callback / Pre-Book Sand</span>
          </button>
          <Link
            to="/location"
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-gray-300 bg-white px-5 py-2.5 text-xs font-extrabold text-gray-800 transition hover:bg-gray-50 sm:w-auto sm:text-sm"
          >
            <MapPin size={15} className="text-etukas-red" />
            <span>Change Delivery Location</span>
          </Link>
        </div>
      )}

      {showCallbackForm && !submittedSuccess && (
        <form
          onSubmit={handleSubmit}
          className="mx-auto mt-5 max-w-lg space-y-3 rounded-2xl border border-gray-200 bg-gray-50/80 p-4 text-left"
        >
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-black uppercase tracking-wide text-gray-800">
              Pre-Book Sand / Request Dispatch Callback
            </h4>
            <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-gray-600 border border-gray-200">
              {activeAddress.city || locationLabel}
            </span>
          </div>

          {errorMessage && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
              {errorMessage}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-bold text-gray-700">
                Mobile Number *
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="10-digit mobile number"
                className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-900 focus:border-etukas-red focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-gray-700">
                Your Name
              </label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Site Engineer / Owner"
                className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-900 focus:border-etukas-red focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-bold text-gray-700">
                Sand Type *
              </label>
              <select
                value={sandType}
                onChange={(e) => setSandType(e.target.value)}
                className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-900 focus:border-etukas-red focus:outline-none"
              >
                {sandTypeOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-gray-700">
                Preferred Vehicle
              </label>
              <select
                value={preferredVehicle}
                onChange={(e) => setPreferredVehicle(e.target.value)}
                className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-900 focus:border-etukas-red focus:outline-none"
              >
                {vehicleOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-gray-700">
              Site Location
            </label>
            <input
              type="text"
              readOnly
              value={locationLabel}
              className="mt-1 w-full rounded-xl border border-gray-200 bg-gray-100 px-3 py-2 text-xs font-semibold text-gray-700"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-gray-700">
              Notes (Optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Required delivery date or quantity"
              className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-900 focus:border-etukas-red focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowCallbackForm(false)}
              className="rounded-xl border border-gray-300 bg-white px-4 py-2 text-xs font-bold text-gray-700 hover:bg-gray-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-xl bg-etukas-red px-5 py-2 text-xs font-black text-white shadow-sm hover:bg-red-700 disabled:opacity-60"
            >
              {isSubmitting ? "Submitting..." : "Submit Request"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
