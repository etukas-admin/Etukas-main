import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  LocateFixed,
  MapPin,
  Phone,
  ShoppingBag,
  Users
} from "lucide-react";
import {
  TECHNICIAN_PRICING_MODE_META,
  TECHNICIAN_PRICING_MODES,
  type TechnicianPricingMode
} from "@etukas/shared";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { queryKeys } from "../../lib/queryKeys";
import { marketplaceApi, type Technician, type TechnicianBookingDto } from "../../services/api";
import { AVAILABLE_SKILLS, DAYS_OF_WEEK, DISTANCE_OPTIONS } from "../technicians/technicianAvatars";

const STATUS_BADGE: Record<string, string> = {
  REQUESTED: "bg-amber-100 text-amber-900",
  ACCEPTED: "bg-blue-100 text-blue-900",
  ON_THE_WAY: "bg-indigo-100 text-indigo-900",
  IN_PROGRESS: "bg-purple-100 text-purple-900",
  COMPLETED: "bg-emerald-100 text-emerald-900",
  DECLINED: "bg-red-100 text-red-800",
  CANCELLED: "bg-gray-100 text-gray-600"
};

export function TechnicianBookingsPanel({
  bookings,
  isApproved
}: {
  bookings: TechnicianBookingDto[];
  isApproved: boolean;
}) {
  const queryClient = useQueryClient();
  const [etaDrafts, setEtaDrafts] = useState<Record<string, string>>({});
  const [pinDrafts, setPinDrafts] = useState<Record<string, string>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const statusMutation = useMutation({
    mutationFn: (vars: {
      bookingId: string;
      status: string;
      arrivalEta?: string;
      cancellationReason?: string;
      completionPin?: string;
    }) =>
      marketplaceApi.updateTechnicianBookingStatus(vars.bookingId, vars.status, {
        arrivalEta: vars.arrivalEta,
        cancellationReason: vars.cancellationReason,
        completionPin: vars.completionPin
      }),
    onSuccess: () => {
      setErrorMsg(null);
      void queryClient.invalidateQueries({ queryKey: ["technician-bookings"] });
    },
    onError: (err: any) => setErrorMsg(err?.message || "Failed to update booking status.")
  });

  if (bookings.length === 0) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-white p-12 text-center shadow-sm">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-orange-50 text-orange-500">
          <ShoppingBag size={32} />
        </div>
        <h3 className="mt-4 text-lg font-bold text-gray-900">No Bookings Yet</h3>
        <p className="mx-auto mt-1 max-w-md text-sm text-gray-500">
          {isApproved
            ? "New customer service requests will appear here with site location, issue photo, and estimated charge."
            : "Once approved by Admin, local customers can discover your profile and send booking requests."}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {errorMsg && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700">
          {errorMsg}
        </p>
      )}
      {bookings.map((b) => {
        const key = b.id || b.serviceRequestId;
        const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.customerAddress || b.address)}`;
        return (
          <div key={key} className="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs text-xs">
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-gray-100 pb-2.5">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-orange-100 px-2 py-0.5 font-mono text-xs font-black text-orange-900">
                    #{b.serviceRequestId}
                  </span>
                  <span className="rounded bg-gray-100 px-2 py-0.5 font-bold text-gray-700">
                    {b.serviceCategory}
                  </span>
                </div>
                <p className="mt-1.5 text-sm font-extrabold text-gray-900">{b.customerName}</p>
                {b.customerPhone && (
                  <a href={`tel:${b.customerPhone}`} className="mt-0.5 inline-flex items-center gap-1 font-mono font-bold text-orange-700">
                    <Phone size={12} /> {b.customerPhone}
                  </a>
                )}
              </div>
              <div className="text-right">
                <span className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${STATUS_BADGE[b.status] ?? "bg-gray-100 text-gray-800"}`}>
                  {b.status.replace(/_/g, " ")}
                </span>
                <p className="mt-1 text-base font-black text-gray-900 tabular-nums">
                  ₹{Number(b.estimatedTotalInr ?? b.estimatedTotal ?? 0).toLocaleString("en-IN")}
                </p>
                <p className="text-[10px] text-gray-500 capitalize">
                  {b.bookingType.replace(/_/g, " ").toLowerCase()}
                </p>
              </div>
            </div>

            <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
              <div className="space-y-1 text-gray-700">
                <p className="flex items-center gap-1.5 font-semibold"><Clock size={12} /> {b.bookingDate} • {b.timeSlot}</p>
                <p className="flex items-start gap-1.5"><MapPin size={12} className="mt-0.5 shrink-0 text-red-500" /> {b.customerAddress || b.address}</p>
                <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="inline-block text-[11px] font-bold text-blue-600 hover:underline">
                  Open in Google Maps ↗
                </a>
              </div>
              <div>
                {b.notes && <p className="rounded-lg bg-gray-50 p-2 italic text-gray-600">&ldquo;{b.notes}&rdquo;</p>}
                {b.issuePhotoUrl && (
                  <a href={b.issuePhotoUrl} target="_blank" rel="noreferrer" className="mt-2 inline-block">
                    <img src={b.issuePhotoUrl} alt="Issue" className="h-16 w-16 rounded-lg border object-cover" />
                  </a>
                )}
              </div>
            </div>

            {/* Workflow actions */}
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-gray-100 pt-3">
              {b.status === "REQUESTED" && (
                <>
                  <input
                    placeholder="ETA (e.g. 45 mins)"
                    value={etaDrafts[key] ?? ""}
                    onChange={(e) => setEtaDrafts((p) => ({ ...p, [key]: e.target.value }))}
                    className="min-h-[38px] w-40 rounded-lg border border-gray-300 px-2.5 text-xs"
                  />
                  <button
                    type="button"
                    disabled={statusMutation.isPending}
                    onClick={() =>
                      statusMutation.mutate({
                        bookingId: b.id,
                        status: "ACCEPTED",
                        arrivalEta: etaDrafts[key]?.trim() || "Confirmed for slot"
                      })
                    }
                    className="min-h-[38px] rounded-lg bg-blue-600 px-3 font-bold text-white"
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    disabled={statusMutation.isPending}
                    onClick={() =>
                      statusMutation.mutate({
                        bookingId: b.id,
                        status: "DECLINED",
                        cancellationReason: "Slot unavailable"
                      })
                    }
                    className="min-h-[38px] rounded-lg border border-red-200 bg-red-50 px-3 font-bold text-red-700"
                  >
                    Decline
                  </button>
                </>
              )}
              {b.status === "ACCEPTED" && (
                <button
                  type="button"
                  disabled={statusMutation.isPending}
                  onClick={() => statusMutation.mutate({ bookingId: b.id, status: "ON_THE_WAY" })}
                  className="min-h-[38px] rounded-lg bg-indigo-600 px-3 font-bold text-white"
                >
                  Mark On the Way
                </button>
              )}
              {(b.status === "ACCEPTED" || b.status === "ON_THE_WAY") && (
                <button
                  type="button"
                  disabled={statusMutation.isPending}
                  onClick={() => statusMutation.mutate({ bookingId: b.id, status: "IN_PROGRESS" })}
                  className="min-h-[38px] rounded-lg bg-purple-600 px-3 font-bold text-white"
                >
                  Start Work
                </button>
              )}
              {["ACCEPTED", "ON_THE_WAY", "IN_PROGRESS"].includes(b.status) && (
                <>
                  <input
                    placeholder="4-digit PIN"
                    maxLength={4}
                    value={pinDrafts[key] ?? ""}
                    onChange={(e) => setPinDrafts((p) => ({ ...p, [key]: e.target.value.replace(/\D/g, "") }))}
                    className="min-h-[38px] w-28 rounded-lg border border-gray-300 px-2.5 text-center font-mono text-xs font-bold"
                  />
                  <button
                    type="button"
                    disabled={statusMutation.isPending}
                    onClick={() =>
                      statusMutation.mutate({
                        bookingId: b.id,
                        status: "COMPLETED",
                        completionPin: pinDrafts[key]?.length === 4 ? pinDrafts[key] : undefined
                      })
                    }
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-lg bg-emerald-600 px-3 font-bold text-white"
                  >
                    <CheckCircle2 size={14} /> Complete Job
                  </button>
                </>
              )}
              {b.status === "COMPLETED" && (
                <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                  <CheckCircle2 size={14} /> Completed
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function TechnicianQuotesInbox() {
  const queryClient = useQueryClient();
  const [drafts, setDrafts] = useState<Record<string, { amount: string; eta: string; notes: string }>>({});
  const [notice, setNotice] = useState<string | null>(null);

  const quotesQuery = useQuery({
    queryKey: queryKeys.technicians.sellerQuotes(),
    queryFn: ({ signal }) => marketplaceApi.getTechnicianSiteJobQuotes({ signal })
  });

  const respondMutation = useMutation({
    mutationFn: (vars: { requestId: string; totalQuoteAmount: number; deliveryEta: string; partnerNotes?: string }) =>
      marketplaceApi.respondSiteJobQuote(vars.requestId, {
        totalQuoteAmount: vars.totalQuoteAmount,
        deliveryEta: vars.deliveryEta,
        partnerNotes: vars.partnerNotes
      }),
    onSuccess: () => {
      setNotice("Quote sent to customer!");
      void queryClient.invalidateQueries({ queryKey: queryKeys.technicians.sellerQuotes() });
    }
  });

  return (
    <div className="space-y-3 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="flex items-center gap-2 border-b border-gray-100 pb-3">
        <ClipboardList size={18} className="text-orange-600" />
        <div>
          <h3 className="text-base font-extrabold text-gray-900">Site Job Quote Requests</h3>
          <p className="text-xs text-gray-500">Reply to customer project photos with your labor/project estimate</p>
        </div>
      </div>

      {notice && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800">{notice}</p>}

      {quotesQuery.isLoading ? (
        <p className="py-6 text-center text-xs text-gray-500">Loading site job requests...</p>
      ) : !quotesQuery.data?.length ? (
        <p className="py-6 text-center text-xs text-gray-500">No open site job quote requests right now.</p>
      ) : (
        quotesQuery.data.map((req) => {
          const myResp = req.responses[0];
          const d = drafts[req.id] ?? {
            amount: myResp ? String(myResp.totalQuoteAmount) : "",
            eta: myResp?.deliveryEta ?? "Can start tomorrow",
            notes: myResp?.partnerNotes ?? ""
          };
          return (
            <div key={req.id} className="rounded-xl border border-gray-200 p-3.5 text-xs">
              <div className="flex items-start gap-3">
                <a href={req.imageUrl} target="_blank" rel="noreferrer">
                  <img src={req.imageUrl} alt="Site job" className="h-16 w-16 rounded-lg border object-cover" />
                </a>
                <div className="flex-1">
                  <p className="font-extrabold text-gray-900">{req.customerName || "Buyer"} • {req.locationText}</p>
                  {req.distanceKm != null && <p className="text-[11px] font-semibold text-emerald-700">{req.distanceKm} km away</p>}
                  {req.notes && <p className="mt-1 text-gray-600">{req.notes}</p>}
                </div>
              </div>
              <div className="mt-3 grid gap-2 border-t border-gray-100 pt-2.5 sm:grid-cols-[130px_160px_1fr_auto]">
                <input
                  type="number"
                  min={1}
                  placeholder="Quote ₹"
                  value={d.amount}
                  onChange={(e) => setDrafts((p) => ({ ...p, [req.id]: { ...d, amount: e.target.value } }))}
                  className="min-h-[40px] rounded-lg border border-gray-300 px-2.5 tabular-nums"
                />
                <input
                  placeholder="Availability / ETA"
                  value={d.eta}
                  onChange={(e) => setDrafts((p) => ({ ...p, [req.id]: { ...d, eta: e.target.value } }))}
                  className="min-h-[40px] rounded-lg border border-gray-300 px-2.5"
                />
                <input
                  placeholder="Scope / material note"
                  value={d.notes}
                  onChange={(e) => setDrafts((p) => ({ ...p, [req.id]: { ...d, notes: e.target.value } }))}
                  className="min-h-[40px] rounded-lg border border-gray-300 px-2.5"
                />
                <button
                  type="button"
                  disabled={!d.amount || Number(d.amount) <= 0 || respondMutation.isPending}
                  onClick={() =>
                    respondMutation.mutate({
                      requestId: req.id,
                      totalQuoteAmount: Number(d.amount),
                      deliveryEta: d.eta || "Same / Next Day",
                      partnerNotes: d.notes || undefined
                    })
                  }
                  className="min-h-[40px] rounded-lg bg-orange-600 px-4 font-bold text-white disabled:opacity-50"
                >
                  {myResp ? "Update" : "Send Quote"}
                </button>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}

export function TechnicianProfileEditor({
  technician,
  onSave,
  isSaving,
  isSuccess,
  errorMsg
}: {
  technician: Technician;
  onSave: (payload: Record<string, unknown>) => void;
  isSaving: boolean;
  isSuccess: boolean;
  errorMsg?: string | null;
}) {
  const [categories, setCategories] = useState<string[]>(technician.categories);
  const [pricingMode, setPricingMode] = useState<TechnicianPricingMode>(technician.pricingMode || "HOURLY");
  const [serviceRadiusKm, setServiceRadiusKm] = useState<number>(technician.serviceRadiusKm || 25);
  const [lat, setLat] = useState<string>(technician.latitude != null ? String(technician.latitude) : "");
  const [lng, setLng] = useState<string>(technician.longitude != null ? String(technician.longitude) : "");

  const toggleCategory = (cat: string) => {
    setCategories((prev) =>
      prev.includes(cat) ? (prev.length > 1 ? prev.filter((c) => c !== cat) : prev) : [...prev, cat]
    );
  };

  const captureGps = () => {
    navigator.geolocation?.getCurrentPosition((pos) => {
      setLat(pos.coords.latitude.toFixed(6));
      setLng(pos.coords.longitude.toFixed(6));
    });
  };

  return (
    <form
      className="mt-6 grid gap-4 sm:grid-cols-2"
      onSubmit={(event) => {
        event.preventDefault();
        const fd = new FormData(event.currentTarget);
        onSave({
          name: String(fd.get("name")),
          businessName: String(fd.get("businessName")),
          categories,
          pricingMode,
          visitCharge: Number(fd.get("visitCharge")),
          chargePerHour: Number(fd.get("chargePerHour")),
          chargePerDay: Number(fd.get("chargePerDay")),
          crewSize: Number(fd.get("crewSize")),
          serviceRadiusKm,
          experienceYears: Number(fd.get("experienceYears")),
          bio: String(fd.get("bio") || "").trim() || null,
          workingHours: String(fd.get("workingHours")),
          availableDays: fd.getAll("availableDays").map(String),
          isAvailableToday: fd.get("isAvailableToday") === "on",
          addressLine1: String(fd.get("addressLine1")),
          city: String(fd.get("city")),
          state: String(fd.get("state")),
          postalCode: String(fd.get("postalCode")),
          latitude: lat.trim() ? Number(lat) : null,
          longitude: lng.trim() ? Number(lng) : null
        });
      }}
    >
      <label className="text-xs font-bold text-gray-700">
        Contact Person Name
        <Input name="name" defaultValue={technician.name} required className="mt-1" />
      </label>
      <label className="text-xs font-bold text-gray-700">
        Business / Trade Name
        <Input name="businessName" defaultValue={technician.businessName} required className="mt-1" />
      </label>

      <div className="sm:col-span-2">
        <p className="text-xs font-bold text-gray-700">Skills / Trades Offered</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {AVAILABLE_SKILLS.map((skill) => (
            <button
              key={skill}
              type="button"
              onClick={() => toggleCategory(skill)}
              className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                categories.includes(skill) ? "bg-orange-500 text-white" : "border border-gray-300 bg-white text-gray-700"
              }`}
            >
              {skill}
            </button>
          ))}
        </div>
      </div>

      <label className="text-xs font-bold text-gray-700 sm:col-span-2">
        Primary Pricing Model
        <select
          value={pricingMode}
          onChange={(e) => setPricingMode(e.target.value as TechnicianPricingMode)}
          className="mt-1 h-10 w-full rounded-md border border-gray-300 bg-white px-3 text-xs font-semibold"
        >
          {TECHNICIAN_PRICING_MODES.map((m) => (
            <option key={m} value={m}>{TECHNICIAN_PRICING_MODE_META[m].label} — {TECHNICIAN_PRICING_MODE_META[m].hint}</option>
          ))}
        </select>
      </label>

      <label className="text-xs font-bold text-gray-700">
        Visit / Inspection Fee (₹)
        <Input name="visitCharge" type="number" min={0} defaultValue={String(technician.visitCharge ?? 199)} className="mt-1 tabular-nums" />
      </label>
      <label className="text-xs font-bold text-gray-700">
        Hourly Charge (₹)
        <Input name="chargePerHour" type="number" min={0} defaultValue={String(technician.chargePerHour)} className="mt-1 tabular-nums" />
      </label>
      <label className="text-xs font-bold text-gray-700">
        Full Day Charge (₹)
        <Input name="chargePerDay" type="number" min={0} defaultValue={String(technician.chargePerDay)} className="mt-1 tabular-nums" />
      </label>
      <label className="text-xs font-bold text-gray-700">
        <span className="inline-flex items-center gap-1"><Users size={12} /> Crew Size</span>
        <Input name="crewSize" type="number" min={1} max={50} defaultValue={String(technician.crewSize ?? 1)} className="mt-1 tabular-nums" />
      </label>

      <label className="text-xs font-bold text-gray-700">
        Service Radius
        <select
          value={serviceRadiusKm}
          onChange={(e) => setServiceRadiusKm(Number(e.target.value))}
          className="mt-1 h-10 w-full rounded-md border border-gray-300 bg-white px-3 text-xs"
        >
          {DISTANCE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </label>
      <label className="text-xs font-bold text-gray-700">
        Experience (Years)
        <Input name="experienceYears" type="number" min={0} max={60} defaultValue={String(technician.experienceYears ?? 1)} className="mt-1 tabular-nums" />
      </label>

      <label className="text-xs font-bold text-gray-700 sm:col-span-2">
        Working Hours
        <Input name="workingHours" defaultValue={technician.workingHours} required className="mt-1" />
      </label>

      <label className="text-xs font-bold text-gray-700 sm:col-span-2">
        Bio / Specialization
        <textarea name="bio" defaultValue={technician.bio ?? ""} rows={2} className="mt-1 w-full rounded-md border border-gray-300 p-2 text-xs" />
      </label>

      <label className="text-xs font-bold text-gray-700 sm:col-span-2">
        Address Line
        <Input name="addressLine1" defaultValue={technician.addressLine1} required className="mt-1" />
      </label>
      <label className="text-xs font-bold text-gray-700">
        City / Town
        <Input name="city" defaultValue={technician.city} required className="mt-1" />
      </label>
      <label className="text-xs font-bold text-gray-700">
        State
        <Input name="state" defaultValue={technician.state} required className="mt-1" />
      </label>
      <label className="text-xs font-bold text-gray-700">
        Postal Code
        <Input name="postalCode" defaultValue={technician.postalCode} required className="mt-1" />
      </label>
      <div className="flex items-end gap-2">
        <Input value={lat} onChange={(e) => setLat(e.target.value)} placeholder="Lat" className="text-xs tabular-nums" />
        <Input value={lng} onChange={(e) => setLng(e.target.value)} placeholder="Lng" className="text-xs tabular-nums" />
        <Button type="button" variant="secondary" onClick={captureGps} className="h-10 shrink-0 px-3 text-xs">
          <LocateFixed size={14} /> GPS
        </Button>
      </div>

      <fieldset className="sm:col-span-2">
        <legend className="text-xs font-bold text-gray-700">Available Days</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {DAYS_OF_WEEK.map((day) => (
            <label key={day} className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-gray-50 px-3 py-1.5 text-xs">
              <input name="availableDays" type="checkbox" value={day} defaultChecked={technician.availableDays.includes(day)} />
              <span>{day}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <label className="flex items-center gap-2 rounded-xl border border-orange-200 bg-orange-50/50 p-3 text-xs font-bold sm:col-span-2">
        <input name="isAvailableToday" type="checkbox" defaultChecked={technician.isAvailableToday} className="h-4 w-4 rounded text-orange-600" />
        Available for incoming bookings today
      </label>

      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Button disabled={isSaving} className="min-h-[44px] bg-orange-500 px-6 font-bold hover:bg-orange-600">
          {isSaving ? "Saving..." : "Save Service Profile"}
        </Button>
        {isSuccess && <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700"><CheckCircle2 size={15} /> Saved!</span>}
        {errorMsg && <span role="alert" className="text-xs text-red-700">{errorMsg}</span>}
      </div>
    </form>
  );
}
