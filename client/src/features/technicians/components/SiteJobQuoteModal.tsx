import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Camera, CheckCircle2, ClipboardList, Phone, X } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { queryKeys } from "../../../lib/queryKeys";
import { getStoredUser, marketplaceApi } from "../../../services/api";
import { getSelectedAddress } from "../../location/locationStore";
import { compressImageFileToDataUrl } from "../imageCompress";

type Props = {
  open: boolean;
  onClose: () => void;
};

export function SiteJobQuoteModal({ open, onClose }: Props) {
  const queryClient = useQueryClient();
  const user = getStoredUser();
  const address = getSelectedAddress();
  const fileRef = useRef<HTMLInputElement>(null);

  const [tab, setTab] = useState<"new" | "my">("new");
  const [imageUrl, setImageUrl] = useState<string>("");
  const [locationText, setLocationText] = useState(
    [address?.line1, address?.city].filter(Boolean).join(", ")
  );
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState<string | null>(null);

  const myQuotesQuery = useQuery({
    queryKey: queryKeys.technicians.myQuotes(),
    queryFn: ({ signal }) => marketplaceApi.getMySiteJobQuotes({ signal }),
    enabled: open && Boolean(user) && tab === "my"
  });

  const createMutation = useMutation({
    mutationFn: () =>
      marketplaceApi.createSiteJobQuote({
        imageUrl,
        notes: notes.trim() || undefined,
        locationText: locationText.trim(),
        lat: address?.latitude ?? null,
        lng: address?.longitude ?? null
      }),
    onSuccess: () => {
      setOkMsg("Site job posted! Nearby verified pros will send quotes shortly.");
      setImageUrl("");
      setNotes("");
      setTab("my");
      void queryClient.invalidateQueries({ queryKey: queryKeys.technicians.myQuotes() });
    },
    onError: (err: any) => setError(err?.message || "Could not submit site job request.")
  });

  const acceptMutation = useMutation({
    mutationFn: (id: string) => marketplaceApi.acceptSiteJobQuote(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.technicians.myQuotes() });
    }
  });

  if (!open) return null;

  async function onFilePick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const compressed = await compressImageFileToDataUrl(file, { maxDimension: 900, maxBytes: 600_000 });
      setImageUrl(compressed);
    } catch (err: any) {
      setError(err?.message || "Could not process image.");
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-full bg-gray-100 text-gray-600 hover:bg-gray-200"
        >
          <X size={18} />
        </button>

        <div className="flex items-center gap-2.5 pr-8">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-rose-50 text-etukas-red">
            <ClipboardList size={20} />
          </span>
          <div>
            <h3 className="text-base font-extrabold text-gray-900">Post a Site Job — Get 3 Quotes</h3>
            <p className="text-xs text-gray-500">
              Upload a site photo or plan for wiring, painting, tiling, or full remodel estimates.
            </p>
          </div>
        </div>

        <div className="mt-4 flex gap-2 border-b border-gray-100 pb-3">
          <button
            type="button"
            onClick={() => setTab("new")}
            className={`min-h-[40px] flex-1 rounded-xl text-xs font-bold ${
              tab === "new" ? "bg-etukas-black text-white" : "bg-gray-100 text-gray-700"
            }`}
          >
            New Job Request
          </button>
          <button
            type="button"
            onClick={() => setTab("my")}
            className={`min-h-[40px] flex-1 rounded-xl text-xs font-bold ${
              tab === "my" ? "bg-etukas-black text-white" : "bg-gray-100 text-gray-700"
            }`}
          >
            My Quotes
          </button>
        </div>

        {!user ? (
          <div className="py-8 text-center text-xs text-gray-600">
            Please sign in to post a site job and receive verified quotes from local professionals.
          </div>
        ) : tab === "new" ? (
          <form
            className="mt-4 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              setError(null);
              if (!imageUrl) {
                setError("Please upload a photo or sketch of the site work.");
                return;
              }
              if (locationText.trim().length < 3) {
                setError("Please enter your site area or address.");
                return;
              }
              createMutation.mutate();
            }}
          >
            {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">{error}</p>}
            {okMsg && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">{okMsg}</p>}

            <input ref={fileRef} type="file" accept="image/*" onChange={onFilePick} className="hidden" />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex min-h-[96px] w-full flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-gray-300 bg-gray-50 p-3 text-xs font-bold text-gray-600 hover:border-etukas-red hover:bg-rose-50/40"
            >
              {imageUrl ? (
                <img src={imageUrl} alt="Site preview" className="max-h-36 rounded-lg object-contain" />
              ) : (
                <>
                  <Camera size={22} className="text-etukas-red" />
                  <span>Tap to Upload Site Photo / Plan</span>
                  <span className="text-[10px] font-normal text-gray-400">Auto-compressed under 500KB</span>
                </>
              )}
            </button>

            <label className="block text-xs font-bold text-gray-700">
              Site Location *
              <input
                value={locationText}
                onChange={(e) => setLocationText(e.target.value)}
                required
                placeholder="Area, landmark, or city"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-gray-300 px-3 text-xs"
              />
            </label>

            <label className="block text-xs font-bold text-gray-700">
              Work Details & Approx. Budget
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
                placeholder="e.g. 2BHK full interior painting + ceiling putty, approx 1200 sq.ft, budget ₹45,000..."
                className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 text-xs"
              />
            </label>

            <Button type="submit" disabled={createMutation.isPending} className="min-h-[44px] w-full text-xs font-bold">
              {createMutation.isPending ? "Posting..." : "Request Quotes from Nearby Pros"}
            </Button>
          </form>
        ) : (
          <div className="mt-4 space-y-3">
            {myQuotesQuery.isLoading ? (
              <p className="py-6 text-center text-xs text-gray-500">Loading your job requests...</p>
            ) : !myQuotesQuery.data?.length ? (
              <p className="py-6 text-center text-xs text-gray-500">No site job requests yet.</p>
            ) : (
              myQuotesQuery.data.map((req) => (
                <div key={req.id} className="rounded-xl border border-gray-200 p-3 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5">
                      <img src={req.imageUrl} alt="Job" className="h-14 w-14 rounded-lg border object-cover" />
                      <div>
                        <p className="font-bold text-gray-900">{req.locationText}</p>
                        {req.notes && <p className="text-[11px] text-gray-600">{req.notes}</p>}
                      </div>
                    </div>
                    <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-bold uppercase text-gray-700">
                      {req.status}
                    </span>
                  </div>

                  {req.responses.length > 0 ? (
                    <div className="mt-2.5 space-y-2 border-t border-gray-100 pt-2">
                      {req.responses.map((resp) => (
                        <div key={resp.id} className="flex items-center justify-between gap-2 rounded-lg bg-gray-50 p-2">
                          <div>
                            <p className="font-bold text-gray-900">{resp.storeName}</p>
                            <p className="text-[11px] text-gray-600">
                              ETA: {resp.deliveryEta}
                              {resp.partnerNotes ? ` • ${resp.partnerNotes}` : ""}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="font-black text-gray-900 tabular-nums">
                              ₹{Math.round(resp.totalQuoteAmount).toLocaleString("en-IN")}
                            </p>
                            {resp.storePhone && (
                              <a
                                href={`tel:${resp.storePhone}`}
                                className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700"
                              >
                                <Phone size={10} /> Call
                              </a>
                            )}
                          </div>
                        </div>
                      ))}
                      {req.status !== "accepted" && (
                        <button
                          type="button"
                          onClick={() => acceptMutation.mutate(req.id)}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-emerald-600 px-3 text-[11px] font-bold text-white"
                        >
                          <CheckCircle2 size={12} /> Accept Best Quote
                        </button>
                      )}
                    </div>
                  ) : (
                    <p className="mt-2 border-t border-gray-100 pt-2 text-[11px] text-gray-400">
                      Waiting for nearby verified technicians to respond...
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
