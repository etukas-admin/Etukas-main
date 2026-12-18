import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, ClipboardList, Phone, Upload, X } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "../../../components/ui/Button";
import { queryKeys } from "../../../lib/queryKeys";
import { getStoredUser, marketplaceApi } from "../../../services/api";
import { getSelectedAddress } from "../../location/locationStore";

interface PlumbersSlipModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function PlumbersSlipModal({ isOpen, onClose }: PlumbersSlipModalProps) {
  const user = getStoredUser();
  const address = getSelectedAddress();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<"upload" | "my_quotes">("upload");
  const [imagePreview, setImagePreview] = useState<string>("");
  const [notes, setNotes] = useState("");
  const [locationText, setLocationText] = useState(
    [address?.city, address?.district, address?.state].filter(Boolean).join(", ") || "Hyderabad"
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const myQuotesQuery = useQuery({
    queryKey: queryKeys.plumbing.myQuotes(),
    queryFn: ({ signal }) => marketplaceApi.plumbingMyQuotes({ signal }),
    enabled: isOpen && Boolean(user) && tab === "my_quotes"
  });

  const submitQuoteMutation = useMutation({
    mutationFn: () =>
      marketplaceApi.plumbingCreateQuote({
        imageUrl: imagePreview,
        notes: notes.trim() || undefined,
        locationText: locationText.trim(),
        lat: address?.latitude ?? null,
        lng: address?.longitude ?? null
      }),
    onSuccess: () => {
      setErrorMsg(null);
      setSuccessMsg("Plumber's Slip sent to nearby verified dealers! Watch quotes under My Requests.");
      setImagePreview("");
      setNotes("");
      void queryClient.invalidateQueries({ queryKey: queryKeys.plumbing.myQuotes() });
      setTab("my_quotes");
    },
    onError: (err: any) => {
      setErrorMsg(err?.message || "Could not submit your slip. Please try again.");
    }
  });

  const acceptMutation = useMutation({
    mutationFn: (id: string) => marketplaceApi.plumbingAcceptQuote(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.plumbing.myQuotes() });
    }
  });

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4.5 * 1024 * 1024) {
      setErrorMsg("Please choose an image smaller than 4.5 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setErrorMsg(null);
      setImagePreview(String(reader.result));
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6">
        <div className="flex items-start justify-between gap-3 border-b border-gray-100 pb-3">
          <div className="flex items-center gap-2.5">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-etukas-pink text-etukas-red">
              <ClipboardList size={20} />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-gray-900 sm:text-lg">
                Upload Plumber's Slip & Get Quotes
              </h2>
              <p className="text-xs text-gray-500">
                Snap your handwritten material list — verified dealers reply with total estimates.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
          >
            <X size={18} />
          </button>
        </div>

        <div className="mt-4 flex gap-2 rounded-xl bg-gray-100 p-1">
          <button
            type="button"
            onClick={() => setTab("upload")}
            className={`flex-1 rounded-lg py-2 text-xs font-bold transition ${
              tab === "upload" ? "bg-white text-etukas-red shadow-xs" : "text-gray-600"
            }`}
          >
            Upload New Slip
          </button>
          <button
            type="button"
            onClick={() => setTab("my_quotes")}
            className={`flex-1 rounded-lg py-2 text-xs font-bold transition ${
              tab === "my_quotes" ? "bg-white text-etukas-red shadow-xs" : "text-gray-600"
            }`}
          >
            My Requests & Quotes
          </button>
        </div>

        {!user ? (
          <div className="mt-6 rounded-xl border border-gray-200 bg-gray-50 p-6 text-center">
            <p className="text-sm font-bold text-gray-900">Sign in to send your slip</p>
            <p className="mt-1 text-xs text-gray-500">
              We need your account so local dealers can send price estimates right to you.
            </p>
            <Link
              to="/login"
              className="mt-4 inline-flex items-center justify-center rounded-xl bg-etukas-red px-5 py-2.5 text-xs font-bold text-white hover:bg-red-700"
            >
              Sign In / Register
            </Link>
          </div>
        ) : tab === "upload" ? (
          <div className="mt-4 space-y-4">
            {errorMsg && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                {errorMsg}
              </div>
            )}
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-gray-300 bg-gray-50 px-4 py-6 text-center transition hover:border-etukas-red/60 hover:bg-red-50/30">
              {imagePreview ? (
                <img
                  src={imagePreview}
                  alt="Plumber list preview"
                  className="max-h-56 rounded-lg object-contain"
                />
              ) : (
                <>
                  <Upload size={26} className="text-etukas-red" />
                  <span className="mt-2 text-xs font-bold text-gray-900">
                    Take photo or upload handwritten slip
                  </span>
                  <span className="mt-0.5 text-[11px] text-gray-500">JPG, PNG, or WebP up to 4.5 MB</span>
                </>
              )}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>

            <div>
              <label className="text-xs font-bold text-gray-700">Delivery Location</label>
              <input
                value={locationText}
                onChange={(e) => setLocationText(e.target.value)}
                placeholder="City / Area / Landmark"
                className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-gray-700">Preferred Brands / Notes (Optional)</label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Prefer Sudhakar or Ashirvad CPVC SDR 11, need delivery tomorrow morning"
                className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
              />
            </div>

            <Button
              type="button"
              disabled={!imagePreview || locationText.trim().length < 2 || submitQuoteMutation.isPending}
              onClick={() => submitQuoteMutation.mutate()}
              className="w-full"
            >
              {submitQuoteMutation.isPending ? "Sending to Nearby Dealers..." : "Request Quotes from Local Dealers"}
            </Button>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {successMsg && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
                {successMsg}
              </div>
            )}
            {myQuotesQuery.isLoading ? (
              <p className="py-8 text-center text-xs text-gray-500">Loading your slip requests...</p>
            ) : !myQuotesQuery.data?.length ? (
              <p className="py-8 text-center text-xs text-gray-500">
                You haven't uploaded a plumber's slip yet.
              </p>
            ) : (
              myQuotesQuery.data.map((req) => (
                <div key={req.id} className="rounded-xl border border-gray-200 p-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <img
                        src={req.imageUrl}
                        alt="Uploaded slip"
                        className="h-14 w-14 shrink-0 rounded-lg border border-gray-200 object-cover"
                      />
                      <div>
                        <p className="text-xs font-bold text-gray-900">{req.locationText}</p>
                        {req.notes && <p className="mt-0.5 text-[11px] text-gray-600">{req.notes}</p>}
                        <p className="mt-1 text-[10px] text-gray-400">
                          {new Date(req.createdAt).toLocaleDateString("en-IN")}
                        </p>
                      </div>
                    </div>
                    <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-bold uppercase text-gray-700">
                      {req.status}
                    </span>
                  </div>

                  {req.responses.length > 0 ? (
                    <div className="mt-3 space-y-2 border-t border-gray-100 pt-2.5">
                      {req.responses.map((resp) => (
                        <div
                          key={resp.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-emerald-50/60 px-3 py-2 text-xs"
                        >
                          <div>
                            <p className="font-bold text-gray-900">{resp.storeName || "Verified Plumbing Dealer"}</p>
                            <p className="text-[11px] text-gray-600">
                              ETA: {resp.deliveryEta}
                              {resp.partnerNotes ? ` • ${resp.partnerNotes}` : ""}
                            </p>
                            {resp.storePhone && (
                              <a
                                href={`tel:${resp.storePhone}`}
                                className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-bold text-etukas-red"
                              >
                                <Phone size={11} /> {resp.storePhone}
                              </a>
                            )}
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-black tabular-nums text-emerald-800">
                              ₹{Math.round(resp.totalQuoteAmount).toLocaleString("en-IN")}
                            </p>
                            {req.status !== "accepted" ? (
                              <button
                                type="button"
                                disabled={acceptMutation.isPending}
                                onClick={() => acceptMutation.mutate(req.id)}
                                className="mt-1 rounded-md bg-emerald-700 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-emerald-800"
                              >
                                Accept Quote
                              </button>
                            ) : (
                              <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700">
                                <CheckCircle2 size={11} /> Accepted
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-2 border-t border-gray-100 pt-2 text-[11px] text-amber-700">
                      Waiting for nearby verified dealers to respond with estimates...
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
