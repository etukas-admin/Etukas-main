import { CheckCircle2, Printer, ShieldCheck, X } from "lucide-react";
import { getStateSandPolicy, type RiverSandBookingRecord } from "../../../types/sand";

interface RiverSandInvoiceModalProps {
  booking: RiverSandBookingRecord;
  onClose: () => void;
}

export function RiverSandInvoiceModal({
  booking,
  onClose
}: RiverSandInvoiceModalProps) {
  const invoice = booking.invoiceSummary;
  const policy = getStateSandPolicy({ state: booking.pickupState });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-xs sm:p-4">
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl sm:p-6">
        <div className="flex items-start justify-between gap-3 border-b border-gray-200 pb-3">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-emerald-700">
              <CheckCircle2 size={12} />
              {booking.isAssistedBooking
                ? `${policy.stateName} Assisted Booking Requested`
                : "Transport Booking Confirmed"}
            </span>
            <h3 className="mt-1.5 text-lg font-black text-gray-900">
              {invoice.documentTitle}
            </h3>
            <p className="font-mono text-xs font-bold text-gray-500">
              Booking Ref: {booking.bookingNumber}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close summary"
            className="rounded-full p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
          >
            <X size={20} />
          </button>
        </div>

        {/* Legal Compliance Notice */}
        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/90 p-3 text-xs font-semibold text-amber-950">
          <div className="flex items-start gap-2">
            <ShieldCheck size={16} className="mt-0.5 shrink-0 text-amber-700" />
            <span>{invoice.complianceNotice}</span>
          </div>
        </div>

        {/* Dispatch Metadata */}
        <div className="mt-4 grid grid-cols-1 gap-2.5 rounded-2xl border border-gray-200 bg-gray-50/70 p-3.5 text-xs sm:grid-cols-2">
          <div>
            <span className="text-[10px] font-bold uppercase text-gray-500">
              Sand Grade ({policy.sandCostShortBadge})
            </span>
            <p className="font-bold text-gray-900">{invoice.sandTypeLabel}</p>
          </div>
          <div>
            <span className="text-[10px] font-bold uppercase text-gray-500">
              Pickup Stockyard / Sand Bazaar
            </span>
            <p className="font-bold text-gray-900">
              {booking.pickupStockyard} ({booking.pickupState})
            </p>
          </div>
          <div>
            <span className="text-[10px] font-bold uppercase text-gray-500">
              Vehicle &amp; Capacity
            </span>
            <p className="font-bold text-gray-900">{invoice.vehicleLabel}</p>
          </div>
          <div>
            <span className="text-[10px] font-bold uppercase text-gray-500">
              {booking.govtOrderId ? policy.orderIdLabel.replace(" *", "") : "Assistance Mode"}
            </span>
            <p className="font-mono font-bold text-gray-900">
              {booking.govtOrderId || policy.assistedFlowTitle}
            </p>
          </div>
          {invoice.vehicleRcNumber && (
            <div>
              <span className="text-[10px] font-bold uppercase text-gray-500">
                Vehicle RC Number
              </span>
              <p className="font-mono font-bold text-gray-900">
                {invoice.vehicleRcNumber}
              </p>
            </div>
          )}
          {invoice.minesRegistrationId && (
            <div>
              <span className="text-[10px] font-bold uppercase text-gray-500">
                Mines Dept. Reg ID
              </span>
              <p className="font-mono font-bold text-gray-900">
                {invoice.minesRegistrationId}
              </p>
            </div>
          )}
          <div className="sm:col-span-2">
            <span className="text-[10px] font-bold uppercase text-gray-500">
              Site Delivery Address
            </span>
            <p className="font-semibold text-gray-800">
              {booking.deliveryAddress}
              {booking.deliveryCity ? `, ${booking.deliveryCity}` : ""}
              {booking.deliveryState ? `, ${booking.deliveryState}` : ""} — PIN{" "}
              <span className="font-mono font-bold">{booking.deliveryPin}</span>
            </p>
          </div>
        </div>

        {/* Compliant Itemized Billing Breakdown */}
        <div className="mt-4 overflow-hidden rounded-2xl border border-gray-200">
          <div className="bg-gray-100/80 px-4 py-2 text-[11px] font-black uppercase tracking-wider text-gray-700">
            Billable Breakdown
          </div>
          <div className="divide-y divide-gray-100 bg-white">
            {invoice.lineItems.map((line) => (
              <div
                key={line.code}
                className="flex items-start justify-between gap-3 px-4 py-3 text-xs"
              >
                <div>
                  <p className="font-extrabold text-gray-900">{line.label}</p>
                  <p className="mt-0.5 text-[11px] text-gray-500">{line.note}</p>
                </div>
                <span
                  className={
                    line.amountInr === 0
                      ? "shrink-0 rounded-lg bg-emerald-50 px-2.5 py-1 font-black text-emerald-700"
                      : "shrink-0 font-black text-gray-900 text-sm"
                  }
                >
                  ₹{line.amountInr.toLocaleString("en-IN")}
                </span>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between border-t border-gray-200 bg-gray-50 px-4 py-3">
            <span className="text-xs font-extrabold uppercase text-gray-700">
              Total Service Payable (Loading + Transport)
            </span>
            <span className="text-lg font-black text-etukas-red">
              ₹{invoice.totalPayableInr.toLocaleString("en-IN")}
            </span>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-xs font-extrabold text-gray-800 hover:bg-gray-50"
          >
            <Printer size={14} />
            <span>Print / Save Summary</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center rounded-xl bg-etukas-red px-5 py-2.5 text-xs font-black text-white shadow-sm hover:bg-red-700"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
