import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, Calendar, CheckCircle2, Clock, KeyRound, MapPin, Phone, RefreshCw, Star, Wrench, XCircle } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { queryKeys } from "../../../lib/queryKeys";
import { marketplaceApi, type TechnicianBookingDto } from "../../../services/api";

const STATUS_BADGE: Record<string, string> = {
  REQUESTED: "bg-amber-100 text-amber-900",
  ACCEPTED: "bg-blue-100 text-blue-900",
  ON_THE_WAY: "bg-indigo-100 text-indigo-900",
  IN_PROGRESS: "bg-purple-100 text-purple-900",
  COMPLETED: "bg-emerald-100 text-emerald-900",
  DECLINED: "bg-red-100 text-red-800",
  CANCELLED: "bg-gray-100 text-gray-700"
};

type Props = {
  bookings: TechnicianBookingDto[];
  isLoading: boolean;
  isError?: boolean;
  errorMessage?: string;
  onRetry?: () => void;
  searchQuery?: string;
};

export function CustomerServiceBookingsList({
  bookings,
  isLoading,
  isError,
  errorMessage,
  onRetry,
  searchQuery
}: Props) {
  const safeBookings = Array.isArray(bookings) ? bookings : [];
  const queryClient = useQueryClient();
  const [reviewBooking, setReviewBooking] = useState<TechnicianBookingDto | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);

  const cancelMutation = useMutation({
    mutationFn: (bookingId: string) =>
      marketplaceApi.updateTechnicianBookingStatus(bookingId, "CANCELLED", {
        cancellationReason: "Cancelled by customer"
      }),
    onSuccess: () => {
      setActionError(null);
      void queryClient.invalidateQueries({ queryKey: queryKeys.technicians.customerBookings() });
    },
    onError: (err: any) => setActionError(err?.message || "Could not cancel booking.")
  });

  const reviewMutation = useMutation({
    mutationFn: () =>
      marketplaceApi.submitTechnicianReview(reviewBooking!.id, {
        rating,
        comment: comment.trim() || undefined
      }),
    onSuccess: () => {
      setReviewBooking(null);
      setRating(5);
      setComment("");
      setActionError(null);
      void queryClient.invalidateQueries({ queryKey: queryKeys.technicians.customerBookings() });
      void queryClient.invalidateQueries({ queryKey: ["technicians"] });
    },
    onError: (err: any) => setActionError(err?.message || "Could not submit review.")
  });

  if (isLoading) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500">
        Loading your technician bookings...
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50/70 p-8 text-center">
        <AlertCircle className="mx-auto text-etukas-red" size={28} />
        <h3 className="mt-2 text-sm font-extrabold text-red-900">
          Could not load your technician bookings
        </h3>
        <p className="mt-1 text-xs text-red-700">
          {errorMessage || "Please check your connection and try again."}
        </p>
        {onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-etukas-red px-4 py-2 text-xs font-bold text-white hover:bg-red-700"
          >
            <RefreshCw size={13} />
            <span>Retry</span>
          </button>
        ) : null}
      </div>
    );
  }

  if (safeBookings.length === 0) {
    const isSearching = Boolean(searchQuery?.trim());
    return (
      <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center shadow-xs">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-etukas-pink text-etukas-red">
          <Wrench size={24} />
        </div>
        <h3 className="mt-3 text-base font-extrabold text-etukas-black">
          {isSearching ? "No matching technician bookings" : "No Technician Services Booked"}
        </h3>
        <p className="mx-auto mt-1 max-w-sm text-xs text-gray-500">
          {isSearching
            ? "Try searching with a different service type, technician name, or booking ID."
            : "Book verified plumbers, electricians, masons, painters, and site engineers near you."}
        </p>
        <Link
          to="/technicians"
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-etukas-red px-5 py-2.5 text-xs font-extrabold text-white shadow-sm hover:bg-red-700"
        >
          <Wrench size={14} /> Find Technicians
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {actionError && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
          {actionError}
        </p>
      )}
      <div className="grid gap-3.5 sm:grid-cols-2">
        {safeBookings.map((booking, idx) => {
          const reqId = booking.serviceRequestId || booking.bookingId || booking.id || `booking-${idx}`;
          const status = String(booking?.status || "REQUESTED");
          const canCancel = status === "REQUESTED" || status === "ACCEPTED" || status === "ON_THE_WAY";
          const showPin = Boolean(
            booking.completionPin && ["ACCEPTED", "ON_THE_WAY", "IN_PROGRESS", "REQUESTED"].includes(status)
          );
          const canReview = status === "COMPLETED" && !booking.hasReview;

          return (
            <article key={reqId} className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
              <div className="flex items-center justify-between border-b border-gray-100 pb-2">
                <span className="rounded bg-etukas-pink px-2 py-0.5 font-mono text-xs font-black text-etukas-red">
                  #{reqId}
                </span>
                <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${STATUS_BADGE[status] ?? "bg-gray-100 text-gray-800"}`}>
                  {status.replace(/_/g, " ")}
                </span>
              </div>

              <div>
                <span className="inline-block rounded-md bg-gray-100 px-2 py-0.5 text-[11px] font-bold text-gray-700">
                  {booking.serviceCategory}
                </span>
                <h3 className="mt-1 text-sm font-extrabold text-etukas-black">{booking.technicianName}</h3>
                {booking.arrivalEta && (
                  <p className="mt-0.5 text-[11px] font-bold text-blue-700">ETA: {booking.arrivalEta}</p>
                )}
              </div>

              <div className="space-y-1.5 border-t border-gray-100 pt-2.5 text-xs text-gray-600">
                <p className="flex items-center gap-2"><Calendar size={13} className="text-gray-400" /> {booking.bookingDate}</p>
                <p className="flex items-center gap-2"><Clock size={13} className="text-gray-400" /> {booking.timeSlot}</p>
                <p className="flex items-start gap-2"><MapPin size={13} className="mt-0.5 shrink-0 text-gray-400" /> <span className="line-clamp-2">{booking.customerAddress || booking.address}</span></p>
              </div>

              {showPin && (
                <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-900">
                    <KeyRound size={13} /> Completion PIN
                  </span>
                  <span className="font-mono text-sm font-black tracking-widest text-emerald-950">
                    {booking.completionPin}
                  </span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-2.5 text-xs">
                <span className="font-extrabold text-etukas-black tabular-nums">
                  Est. ₹{Number(booking.estimatedTotalInr ?? booking.estimatedTotal ?? 0).toLocaleString("en-IN")}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {booking.technicianPhone && (
                    <a
                      href={`tel:${booking.technicianPhone}`}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-etukas-black px-3 text-[11px] font-bold text-white"
                    >
                      <Phone size={11} /> Call
                    </a>
                  )}
                  {canCancel && (
                    <button
                      type="button"
                      disabled={cancelMutation.isPending}
                      onClick={() => cancelMutation.mutate(booking.id)}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 text-[11px] font-bold text-red-700"
                    >
                      <XCircle size={12} /> Cancel
                    </button>
                  )}
                  {canReview && (
                    <button
                      type="button"
                      onClick={() => setReviewBooking(booking)}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-amber-500 px-3 text-[11px] font-bold text-white"
                    >
                      <Star size={12} /> Rate Pro
                    </button>
                  )}
                  {booking.hasReview && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                      <CheckCircle2 size={12} /> Reviewed ({booking.review?.rating}/5)
                    </span>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Review Modal */}
      {reviewBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl">
            <h3 className="text-base font-extrabold text-gray-900">Rate {reviewBooking.technicianName}</h3>
            <p className="mt-0.5 text-xs text-gray-500">Booking #{reviewBooking.serviceRequestId}</p>

            <div className="mt-4 flex justify-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  className="rounded-lg p-1.5 transition hover:scale-110"
                >
                  <Star
                    size={28}
                    className={star <= rating ? "fill-amber-400 text-amber-400" : "text-gray-300"}
                  />
                </button>
              ))}
            </div>

            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={3}
              placeholder="How was punctuality, quality of work, and pricing?"
              className="mt-4 w-full rounded-xl border border-gray-300 p-2.5 text-xs"
            />

            <div className="mt-4 flex gap-2">
              <Button variant="secondary" className="min-h-[42px] flex-1 text-xs" onClick={() => setReviewBooking(null)}>
                Close
              </Button>
              <Button
                className="min-h-[42px] flex-1 text-xs font-bold"
                disabled={reviewMutation.isPending}
                onClick={() => reviewMutation.mutate()}
              >
                {reviewMutation.isPending ? "Submitting..." : "Submit Review"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
